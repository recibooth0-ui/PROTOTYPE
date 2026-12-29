const { contextBridge, ipcRenderer } = require("electron");

// Silent printing for the normal (Windows) printer.
contextBridge.exposeInMainWorld("pbPrint", {
  printers: () => ipcRenderer.invoke("print:list"),
  status: (name) => ipcRenderer.invoke("print:status", name),
  print: (job) => ipcRenderer.invoke("print:image", job)
});

contextBridge.exposeInMainWorld("pbBle", {
  choose: (deviceId) => ipcRenderer.invoke("ble:choose", deviceId),
  cancel: () => ipcRenderer.invoke("ble:cancel"),
  onDevices: (callback) => {
    const listener = (_event, devices) => callback(devices);
    ipcRenderer.on("ble:devices", listener);
    return () => ipcRenderer.removeListener("ble:devices", listener);
  }
});
