const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("pbBle", {
  choose: (deviceId) => ipcRenderer.invoke("ble:choose", deviceId),
  cancel: () => ipcRenderer.invoke("ble:cancel"),
  onDevices: (callback) => {
    const listener = (_event, devices) => callback(devices);
    ipcRenderer.on("ble:devices", listener);
    return () => ipcRenderer.removeListener("ble:devices", listener);
  }
});
