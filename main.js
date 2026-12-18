const { app, BrowserWindow, session, ipcMain } = require("electron");
const path = require("path");

// Web Bluetooth is used for the local MXW01 device chooser and GATT connection.
app.commandLine.appendSwitch("enable-web-bluetooth");
let bluetoothChooser = null;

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
