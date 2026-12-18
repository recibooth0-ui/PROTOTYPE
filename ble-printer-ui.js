/* Local BLE printer discovery and GATT connection for the Settings > Print panel. */
(() => {
  const SERVICE = "0000ae30-0000-1000-8000-00805f9b34fb";
  const CONTROL = "0000ae01-0000-1000-8000-00805f9b34fb";
  const NOTIFY = "0000ae02-0000-1000-8000-00805f9b34fb";
  const DATA = "0000ae03-0000-1000-8000-00805f9b34fb";
  const esc = (s) => String(s).replace(/[&<>\"]/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;"
  }[c]));
  let currentDevice = null;
  let currentServer = null;
  let removeScanListener = null;
  let scanTimer = null;

  function status(message) {
    const el = document.getElementById("blePrinterStatus");
    if (el) el.textContent = message;
  }
  function refreshDisconnectButton() {
    const button = document.getElementById("blePrinterDisconnect");
    if (button) button.disabled = !(currentServer && currentServer.connected);
  }
  function disconnectPrinter() {
    const name = cfg.blePrinterName || "printer";
    if (window.pbBlePrinter && window.pbBlePrinter.resetNotifications) window.pbBlePrinter.resetNotifications();
    if (currentServer && currentServer.connected) currentServer.disconnect();
    currentServer = null;
    currentDevice = null;
    window.pbBlePrinterConnection = null;
    status("Disconnected from " + name);
    refreshDisconnectButton();
  }

  function ensureChooser() {
    if (document.getElementById("blePrinterChooser")) return;
    const modal = document.createElement("div");
    modal.id = "blePrinterChooser";
    modal.style.cssText = "display:none;position:fixed;inset:0;z-index:100000;background:#000b;align-items:center;justify-content:center;padding:20px";
    modal.innerHTML = '<div style="background:#20212a;color:#fff;border:1px solid #555;border-radius:18px;padding:24px;width:min(520px,90vw);max-height:80vh;overflow:auto"><h2 style="margin-top:0">Connect / Switch BLE device</h2><p id="bleScanHint">Scanning nearby BLE devices…</p><div id="bleDeviceList"></div><button class="btn sm" id="bleCancel" style="margin-top:14px">Cancel</button></div>';
    document.body.appendChild(modal);
    document.getElementById("bleCancel").onclick = () => {
      if (window.pbBle) window.pbBle.cancel();
      clearTimeout(scanTimer);
      scanTimer = null;
      modal.style.display = "none";
      if (removeScanListener) removeScanListener();
      removeScanListener = null;
    };
  }

  function renderDevices(devices) {
    const list = document.getElementById("bleDeviceList");
    const hint = document.getElementById("bleScanHint");
    if (!list || !hint) return;
    const rows = (devices || []).filter((d) => d && d.id);
    hint.textContent = rows.length
      ? "Choose MXW01 or another compatible BLE printer."
      : "Scanning… Turn on the printer and keep it nearby.";
    list.innerHTML = rows.map((d) =>
      '<button class="btn sm" data-ble-id="' + esc(d.id) + '" style="display:block;width:100%;margin:8px 0;text-align:left">' +
      esc(d.name || "Unnamed BLE device") + "</button>"
    ).join("");
    list.querySelectorAll("[data-ble-id]").forEach((button) => {
      button.onclick = () => window.pbBle.choose(button.dataset.bleId);
    });
  }

  async function connectOrSwitch() {
    ensureChooser();
    if (!window.pbBle) {
      status("BLE bridge is not loaded. Restart the updated ReciBooth desktop app.");
      return;
    }
    if (!navigator.bluetooth) {
      status("Web Bluetooth is disabled. Restart the updated ReciBooth desktop app.");
      return;
    }
    const modal = document.getElementById("blePrinterChooser");
    modal.style.display = "flex";
    status("Scanning nearby BLE devices…");
    removeScanListener = window.pbBle.onDevices(renderDevices);
    clearTimeout(scanTimer);
    scanTimer = setTimeout(() => {
      if (window.pbBle) window.pbBle.cancel();
    }, 30000);
    try {
      // This call begins directly from the operator's button press, as Web Bluetooth requires.
      const device = await navigator.bluetooth.requestDevice({
        acceptAllDevices: true,
        optionalServices: [SERVICE]
      });
      clearTimeout(scanTimer);
      scanTimer = null;
      if (removeScanListener) removeScanListener();
      removeScanListener = null;
      modal.style.display = "none";
      status("Connecting to " + (device.name || "BLE printer") + "…");

      if (currentServer && currentServer.connected) currentServer.disconnect();
      if (window.pbBlePrinter && window.pbBlePrinter.resetNotifications) window.pbBlePrinter.resetNotifications();
      currentDevice = device;
      currentServer = await device.gatt.connect();
      const service = await currentServer.getPrimaryService(SERVICE);
      const control = await service.getCharacteristic(CONTROL);
      const notifications = await service.getCharacteristic(NOTIFY);
      const data = await service.getCharacteristic(DATA);
      if (window.pbBlePrinter && window.pbBlePrinter.onNotification) {
        notifications.addEventListener("characteristicvaluechanged", window.pbBlePrinter.onNotification);
      }
      if (notifications.properties.notify) await notifications.startNotifications();

      cfg.blePrinterName = device.name || "MXW01";
      save();
      status("Connected: " + cfg.blePrinterName);
      refreshDisconnectButton();
      device.addEventListener("gattserverdisconnected", () => {
        if (window.pbBlePrinter && window.pbBlePrinter.resetNotifications) window.pbBlePrinter.resetNotifications();
        currentServer = null;
        currentDevice = null;
        window.pbBlePrinterConnection = null;
        status("Disconnected from " + (cfg.blePrinterName || "printer"));
        refreshDisconnectButton();
      }, { once: true });
      // Keep the discovered GATT handles available to the later verified print driver.
      window.pbBlePrinterConnection = { device, server: currentServer, service, control, notifications, data };
    } catch (error) {
      clearTimeout(scanTimer);
      scanTimer = null;
      if (removeScanListener) removeScanListener();
      removeScanListener = null;
      modal.style.display = "none";
      status("Not connected: " + ((error && error.message) || "BLE scan or connection failed"));
    }
  }

  const originalSbody = window.sbody || (typeof sbody === "function" ? sbody : null);
  if (originalSbody) {
    window.sbody = sbody = function () {
      originalSbody();
      try {
        const panel = document.querySelector('#sbody .spane[data-t="Print"]');
        if (!panel || document.getElementById("blePrinterPanel")) return;
        const printerBox = panel.querySelector("#prBox");
        const printerHeading = printerBox && printerBox.previousElementSibling;
        if (printerHeading && printerHeading.classList.contains("sec")) printerHeading.textContent = "Windows printer";
        const section =
          '<div class="sec">Fun Print / MXW01 (BLE)</div>' +
          '<div id="blePrinterPanel"><div class="rw"><span>Device</span>' +
          '<b id="blePrinterStatus">' + esc(cfg.blePrinterName ? "Saved: " + cfg.blePrinterName : "Not connected") + '</b>' +
          '<button class="btn sm" id="blePrinterConnect">Connect / Switch device</button>' +
          '<button class="btn sm" id="blePrinterDisconnect" disabled>Disconnect</button></div>' +
          '<div class="rw"><span>Print quality</span><select id="blePrintQuality">' +
          '<option value="graphics">Graphics · faster</option><option value="hd">HD · grayscale, slower</option>' +
          '</select></div>' +
          '<div class="rw"><span>Print darkness</span><select id="blePrintDensity">' +
          '<option value="light">Light</option><option value="normal">Normal</option><option value="dark">Dark</option>' +
          '</select></div>' +
          '<div class="rw"><span>Paper type</span><select id="blePaperType">' +
          '<option value="continuous">Gapless continuous paper</option><option value="label">Label paper with gaps</option>' +
          '</select></div>' +
          '<p class="hint">Prints locally over BLE when Portable printer is selected. Keep the printer powered on and nearby.</p></div>';
        const mode =
          '<div class="sec">Printer mode</div><div class="rw"><span>Use</span><select id="printerMode">' +
          '<option value="windows">Normal printer (Windows)</option><option value="portable">Portable printer (MXW01 BLE)</option>' +
          '</select></div>';
        panel.insertAdjacentHTML("afterbegin", mode);
        if (printerHeading) printerHeading.insertAdjacentHTML("beforebegin", section);
        else panel.insertAdjacentHTML("afterbegin", section);
        const modeSelect = document.getElementById("printerMode");
        modeSelect.value = cfg.printerMode === "portable" ? "portable" : "windows";
        const qualitySelect = document.getElementById("blePrintQuality");
        qualitySelect.value = cfg.blePrintQuality === "hd" ? "hd" : "graphics";
        qualitySelect.onchange = () => {
          cfg.blePrintQuality = qualitySelect.value === "hd" ? "hd" : "graphics";
          save();
        };
        const densitySelect = document.getElementById("blePrintDensity");
        densitySelect.value = cfg.blePrintDensity === "light" || cfg.blePrintDensity === "dark" ? cfg.blePrintDensity : "normal";
        densitySelect.onchange = () => {
          cfg.blePrintDensity = densitySelect.value === "light" || densitySelect.value === "dark" ? densitySelect.value : "normal";
          save();
        };
        const paperSelect = document.getElementById("blePaperType");
        paperSelect.value = cfg.blePaperType === "label" ? "label" : "continuous";
        paperSelect.onchange = () => {
          cfg.blePaperType = paperSelect.value === "label" ? "label" : "continuous";
          save();
        };
        const setMode = () => {
          cfg.printerMode = modeSelect.value;
          save();
          const box = document.getElementById("prBox");
          if (box) {
            box.hidden = cfg.printerMode === "portable";
            if (box.previousElementSibling) box.previousElementSibling.hidden = box.hidden;
          }
          const blePanel = document.getElementById("blePrinterPanel");
          if (blePanel) {
            blePanel.hidden = cfg.printerMode !== "portable";
            if (blePanel.previousElementSibling) blePanel.previousElementSibling.hidden = blePanel.hidden;
          }
        };
        modeSelect.onchange = setMode;
        setMode();
        document.getElementById("blePrinterConnect").onclick = connectOrSwitch;
        document.getElementById("blePrinterDisconnect").onclick = disconnectPrinter;
        refreshDisconnectButton();
        if (typeof fillPrinters === "function") fillPrinters();
      } catch (error) {
        console.warn("BLE printer panel", error);
      }
    };
  }
})();
