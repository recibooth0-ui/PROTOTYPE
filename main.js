const { app, BrowserWindow, session, ipcMain, nativeImage } = require("electron");
const { execFile } = require("child_process");
const path = require("path");
const fs = require("fs/promises");

// Web Bluetooth is used for the local MXW01 device chooser and GATT connection.
app.commandLine.appendSwitch("enable-web-bluetooth");
let bluetoothChooser = null;

/* Thermal printers get raw ESC/POS dots, so the Windows driver's paper size and scaling cannot crop the strip. */
const RAW_PS1 = `param([string]$Printer, [string]$File)
$ErrorActionPreference = "Stop"
if (-not $Printer) { $Printer = (Get-CimInstance Win32_Printer -Filter "Default=True").Name }
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public static class Raw {
  [StructLayout(LayoutKind.Sequential, CharSet=CharSet.Unicode)]
  public class DocInfo { public string Name; public string OutputFile; public string DataType; }
  [DllImport("winspool.drv", EntryPoint="OpenPrinterW", CharSet=CharSet.Unicode, SetLastError=true)] static extern bool OpenPrinter(string n, out IntPtr h, IntPtr d);
  [DllImport("winspool.drv", EntryPoint="StartDocPrinterW", CharSet=CharSet.Unicode, SetLastError=true)] static extern int StartDocPrinter(IntPtr h, int level, [In] DocInfo di);
  [DllImport("winspool.drv", SetLastError=true)] static extern bool StartPagePrinter(IntPtr h);
  [DllImport("winspool.drv", SetLastError=true)] static extern bool WritePrinter(IntPtr h, byte[] b, int count, out int written);
  [DllImport("winspool.drv")] static extern bool EndPagePrinter(IntPtr h);
  [DllImport("winspool.drv")] static extern bool EndDocPrinter(IntPtr h);
  [DllImport("winspool.drv")] static extern bool ClosePrinter(IntPtr h);
  public static void Send(string printer, byte[] data) {
    IntPtr h;
    if (!OpenPrinter(printer, out h, IntPtr.Zero)) throw new Exception("Cannot open printer: " + printer);
    try {
      var di = new DocInfo { Name = "ReciBooth", DataType = "RAW" };
      if (StartDocPrinter(h, 1, di) == 0) throw new Exception("Cannot start the print job.");
      try {
        int written;
        if (!StartPagePrinter(h) || !WritePrinter(h, data, data.Length, out written) || written != data.Length) throw new Exception("Cannot send data to the printer.");
        EndPagePrinter(h);
      } finally { EndDocPrinter(h); }
    } finally { ClosePrinter(h); }
  }
}
"@
[Raw]::Send($Printer, [System.IO.File]::ReadAllBytes($File))
`;

function escposRaster(dataUrl, dots, darkness) {
  const source = nativeImage.createFromDataURL(dataUrl);
  const size = source.getSize();
  if (!size.width || !size.height) throw new Error("Invalid print data.");
  const width = dots - 16; // 1 mm margin on each side
  const height = Math.round((width * size.height) / size.width);
  const bitmap = source.resize({ width, height, quality: "best" }).toBitmap(); // BGRA
  const gray = new Float32Array(width * height);
  for (let p = 0; p < gray.length; p++) {
    const i = p * 4, a = bitmap[i + 3] / 255;
    gray[p] = (bitmap[i] * 0.114 + bitmap[i + 1] * 0.587 + bitmap[i + 2] * 0.299) * a + 255 * (1 - a);
  }
  // Print darkness: a gamma curve on the shadows and midtones, so pure white and pure black stay as they are.
  const gamma = darkness === "light" ? 0.35 : darkness === "dark" ? 0.65 : 0.45; // below 1 = lighter; thermal dots spread on paper
  if (gamma !== 1) for (let p = 0; p < gray.length; p++) gray[p] = 255 * Math.pow(Math.min(255, gray[p]) / 255, gamma);
  const rowBytes = dots / 8;
  const raster = Buffer.alloc(rowBytes * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) { // Floyd-Steinberg dithering
      const p = y * width + x, ink = gray[p] < 128, error = gray[p] - (ink ? 0 : 255);
      if (ink) raster[y * rowBytes + ((x + 8) >> 3)] |= 0x80 >> ((x + 8) & 7);
      if (x + 1 < width) gray[p + 1] += (error * 7) / 16;
      if (y + 1 < height) {
        if (x) gray[p + width - 1] += (error * 3) / 16;
        gray[p + width] += (error * 5) / 16;
        if (x + 1 < width) gray[p + width + 1] += error / 16;
      }
    }
  }
  const parts = [Buffer.from([0x1b, 0x40])]; // reset
  for (let y = 0; y < height; y += 2303) { // GS v 0: one command for the whole strip, so there are no pauses between small bands
    const rows = Math.min(2303, height - y);
    parts.push(Buffer.from([0x1d, 0x76, 0x30, 0, rowBytes, 0, rows & 255, rows >> 8]), raster.subarray(y * rowBytes, (y + rows) * rowBytes));
  }
  parts.push(Buffer.from([0x1d, 0x56, 66, 0])); // feed and cut
  return Buffer.concat(parts);
}

async function printThermal(printer, data, dots, copies, darkness) {
  let dir;
  try {
    dir = await fs.mkdtemp(path.join(app.getPath("temp"), "recibooth-"));
    const job = escposRaster(data, dots, darkness);
    await fs.writeFile(path.join(dir, "job.bin"), Buffer.concat(Array(copies).fill(job)));
    await fs.writeFile(path.join(dir, "raw.ps1"), RAW_PS1);
    await new Promise((resolve, reject) => {
      execFile("powershell.exe", ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", path.join(dir, "raw.ps1"), "-Printer", printer, "-File", path.join(dir, "job.bin")],
        { windowsHide: true, timeout: 25000 }, (error, _out, stderr) => error ? reject(new Error(stderr.split("\n")[0].trim() || error.message)) : resolve());
    });
    return { ok: true };
  } catch (error) {
    return { ok: false, error: String(error.message || error) };
  } finally {
    if (dir) await fs.rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}

async function printImage(job) {
  const { printer = "", data, w, h, copies = 1 } = job || {};
  if (typeof data !== "string" || !data.startsWith("data:image/png;base64,") || !(w > 0) || !(h > 0)) {
    return { ok: false, error: "Invalid print data." };
  }
  if (job.thermalMm === 58 || job.thermalMm === 80) {
    return printThermal(printer, data, job.thermalMm === 58 ? 384 : 576, copies, job.thermalDarkness);
  }
  const widthMm = job.paperWidthIn * 25.4;
  const heightMm = job.paperHeightIn * 25.4;
  if (!(widthMm > 0) || !(heightMm > 0)) return { ok: false, error: "Invalid paper size." };

  const dir = await fs.mkdtemp(path.join(app.getPath("temp"), "recibooth-"));
  let win;
  try {
    await fs.writeFile(path.join(dir, "p.png"), Buffer.from(data.split(",")[1], "base64"));
    await fs.writeFile(path.join(dir, "p.html"),
      `<!doctype html><style>@page{size:${widthMm}mm ${heightMm}mm;margin:0}html,body{margin:0;padding:0;background:#fff}img{display:block;width:${widthMm}mm;height:${heightMm - 0.5}mm}</style><img src="p.png">`);
    win = new BrowserWindow({ show: false });
    await win.loadFile(path.join(dir, "p.html"));
    // Wait until the picture is decoded, otherwise the page can print blank.
    await win.webContents.executeJavaScript("document.images[0].decode().then(() => true)");
    return await new Promise((resolve) => {
      win.webContents.print({
        silent: true,
        deviceName: printer,
        copies,
        printBackground: true,
        color: true,
        margins: { marginType: "none" },
        pageSize: { width: Math.round(widthMm * 1000), height: Math.round(heightMm * 1000) }
      }, (success, reason) => resolve(success ? { ok: true } : { ok: false, error: reason || "Print failed." }));
    });
  } catch (error) {
    return { ok: false, error: String(error.message || error) };
  } finally {
    if (win) win.destroy();
    await fs.rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 850,
    icon: path.join(__dirname, "icon.ico"),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      preload: path.join(__dirname, "preload.js")
    }
  });

  win.webContents.on("select-bluetooth-device", (event, devices, callback) => {
    event.preventDefault();
    bluetoothChooser = callback;
    const seen = new Map();
    for (const device of devices) {
      if (device.deviceId && !seen.has(device.deviceId)) {
        seen.set(device.deviceId, {
          id: device.deviceId,
          name: device.deviceName || "Unnamed BLE device"
        });
      }
    }
    win.webContents.send("ble:devices", [...seen.values()]);
  });

  win.on("closed", () => {
    if (bluetoothChooser) bluetoothChooser("");
    bluetoothChooser = null;
  });

  win.loadFile("index.html");
}
app.setPath("userData", path.join(app.getPath("appData"), "ReciBooth"));
app.setPath("cache", path.join(app.getPath("userData"), "Cache"));
app.whenReady().then(() => {
  ipcMain.handle("ble:choose", (_event, deviceId) => {
    if (!bluetoothChooser || typeof deviceId !== "string" || !deviceId) return false;
    const choose = bluetoothChooser;
    bluetoothChooser = null;
    choose(deviceId);
    return true;
  });
  ipcMain.handle("ble:cancel", () => {
    if (!bluetoothChooser) return false;
    const cancel = bluetoothChooser;
    bluetoothChooser = null;
    cancel("");
    return true;
  });

  ipcMain.handle("print:list", async (event) => {
    const list = await event.sender.getPrintersAsync();
    return list.map((p) => ({ name: p.name, displayName: p.displayName, text: "Installed" }));
  });
  // Checks that the printer is installed. It cannot tell if it is on or has paper.
  ipcMain.handle("print:status", async (event, name) => {
    const list = await event.sender.getPrintersAsync();
    const ok = name ? list.some((p) => p.name === name) : list.length > 0;
    return { ok, text: ok ? "Installed" : "Printer not found" };
  });
  ipcMain.handle("print:image", (_event, job) => printImage(job));

  session.defaultSession.setPermissionRequestHandler(
    (_webContents, permission, callback) => {
      callback(permission === "media" || permission === "bluetooth");
    }
  );

  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
