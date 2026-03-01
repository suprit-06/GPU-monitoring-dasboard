const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electron', {
    onGpuMetrics: (callback) => {
        ipcRenderer.on('gpu-metrics-update', (event, data) => callback(data));
    },
    removeGpuMetricsListener: () => {
        ipcRenderer.removeAllListeners('gpu-metrics-update');
    }
});
