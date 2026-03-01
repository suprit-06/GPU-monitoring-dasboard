const { app, BrowserWindow, Tray, Menu, ipcMain } = require('electron');
const path = require('path');
const { exec } = require('child_process');
const util = require('util');

const execAsync = util.promisify(exec);

let mainWindow;
let tray;
let metricsInterval;

// Hardware metrics fetching function identical to the API logic
async function fetchHardwareMetrics() {
    try {
        const psCommand = `
      $gpuMem = Get-CimInstance Win32_PerfFormattedData_GPU_GPUAdapterMemory | Measure-Object -Property DedicatedUsage, SharedUsage -Sum
      $gpuUtil = Get-CimInstance Win32_PerfFormattedData_GPU_GPUEngine | Sort-Object UtilizationPercentage -Descending | Select-Object -First 1
      $vc = Get-CimInstance Win32_VideoController | Select-Object Name, DriverVersion -First 1

      @{
        utilization = if ($gpuUtil) { [math]::Round($gpuUtil.UtilizationPercentage, 2) } else { 0 }
        dedicatedMemory = [math]::Round($gpuMem.SumDedicatedUsage / 1MB, 2)
        sharedMemory = [math]::Round($gpuMem.SumSharedUsage / 1MB, 2)
        name = $vc.Name
        driverVersion = $vc.DriverVersion
      } | ConvertTo-Json -Compress
    `;

        const encodedCommand = Buffer.from(psCommand, 'utf16le').toString('base64');
        const { stdout } = await execAsync(`powershell -NoProfile -EncodedCommand ${encodedCommand}`);
        return JSON.parse(stdout);
    } catch (error) {
        console.error('Error fetching GPU metrics in main process:', error);
        return {
            utilization: 0,
            dedicatedMemory: 0,
            sharedMemory: 0,
            name: 'Unknown GPU',
            driverVersion: 'Unknown'
        };
    }
}

function createWindow() {
    mainWindow = new BrowserWindow({
        width: 1000,
        height: 700,
        show: false, // Don't show until ready-to-show
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            nodeIntegration: false,
            contextIsolation: true,
        },
        icon: path.join(__dirname, '../public/favicon.ico'), // Make sure you have an icon
    });

    // Load Next.js dev server or compiled static files
    const isDev = !app.isPackaged;
    if (isDev) {
        mainWindow.loadURL('http://localhost:3000');
        mainWindow.webContents.openDevTools();
    } else {
        mainWindow.loadFile(path.join(__dirname, '../Frontend/out/index.html'));
    }

    mainWindow.once('ready-to-show', () => {
        mainWindow.show();
    });

    // Handle close to hide to tray
    mainWindow.on('close', (event) => {
        if (!app.isQuitting) {
            event.preventDefault();
            mainWindow.hide();
        }
        return false;
    });
}

function createTray() {
    // Use a native icon or generate one if missing
    // Note: Replace with actual path to an icon for production
    tray = new Tray(path.join(__dirname, '../public/favicon.ico'));

    const contextMenu = Menu.buildFromTemplate([
        { label: 'Show Dashboard', click: () => mainWindow.show() },
        { type: 'separator' },
        {
            label: 'Quit', click: () => {
                app.isQuitting = true;
                app.quit();
            }
        }
    ]);

    tray.setToolTip('Intel GPU Monitor');
    tray.setContextMenu(contextMenu);
    tray.on('double-click', () => {
        mainWindow.show();
    });
}

function startMetricsLoop() {
    metricsInterval = setInterval(async () => {
        if (mainWindow && !mainWindow.isDestroyed() && mainWindow.isVisible()) {
            const metrics = await fetchHardwareMetrics();
            mainWindow.webContents.send('gpu-metrics-update', metrics);
        }
    }, 1000);
}

app.whenReady().then(() => {
    createWindow();
    // Wrap tray creation in a try-catch to prevent crash if icon does not exist yet
    try {
        createTray();
    } catch (e) {
        console.log("Could not create tray, checking icon path:", e.message);
    }
    startMetricsLoop();

    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
});

app.on('before-quit', () => {
    clearInterval(metricsInterval);
});

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});
