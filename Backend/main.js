const { app, BrowserWindow, Tray, Menu, ipcMain } = require('electron');
const path = require('path');
const { execSync } = require('child_process');
const fs = require('fs');
const http = require('http');
const { getGpuMetrics } = require('./hardware-service');

let mainWindow;
let tray;
let isAppQuitting = false;
let lastMetrics = {
    utilization: 0,
    dedicatedMemory: 0,
    sharedMemory: 0,
    name: 'Initializing...',
    driverVersion: '0.0',
    vendor: 'Universal'
};

// Remote Bridge: Lightweight SSE & Static Server for Cross-Device Support
const server = http.createServer((req, res) => {
    if (req.url === '/api/metrics') {
        res.writeHead(200, {
            'Content-Type': 'text/event-stream',
            'Cache-Control': 'no-cache',
            'Connection': 'keep-alive',
            'Access-Control-Allow-Origin': '*'
        });

        const sendMetrics = () => {
            res.write(`data: ${JSON.stringify(lastMetrics)}\n\n`);
        };

        const interval = setInterval(sendMetrics, 1000);
        req.on('close', () => clearInterval(interval));
        return;
    }

    // Serve static frontend files for remote viewing
    let filePath = req.url === '/' ? '/index.html' : req.url;
    const fullPath = path.join(__dirname, '../Frontend/out', filePath);

    if (fs.existsSync(fullPath) && !fs.statSync(fullPath).isDirectory()) {
        const ext = path.extname(fullPath);
        const mimeTypes = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.ico': 'image/x-icon', '.png': 'image/png' };
        res.writeHead(200, { 'Content-Type': mimeTypes[ext] || 'text/plain' });
        fs.createReadStream(fullPath).pipe(res);
    } else {
        res.writeHead(404);
        res.end('Not Found');
    }
});

server.listen(3001, '0.0.0.0', () => {
    console.log('Universal Remote Bridge active on port 3001');
});

function createWindow() {
    mainWindow = new BrowserWindow({
        width: 1000,
        height: 750,
        show: false,
        backgroundColor: '#020617',
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            contextIsolation: true,
            nodeIntegration: false
        },
        icon: path.join(__dirname, '../public/favicon.ico')
    });

    if (!app.isPackaged) {
        mainWindow.loadURL('http://localhost:3000');
    } else {
        mainWindow.loadFile(path.join(__dirname, '../Frontend/out/index.html'));
    }

    mainWindow.once('ready-to-show', () => mainWindow.show());

    mainWindow.on('close', (event) => {
        if (!isAppQuitting) {
            event.preventDefault();
            mainWindow.hide();
        }
    });

    return mainWindow;
}

function createTray() {
    const iconPath = path.join(__dirname, '../public/favicon.ico');
    if (!fs.existsSync(iconPath)) return;

    tray = new Tray(iconPath);
    const contextMenu = Menu.buildFromTemplate([
        { label: 'Show Monitor', click: () => mainWindow.show() },
        { type: 'separator' },
        { label: 'Exit', click: () => { isAppQuitting = true; app.quit(); } }
    ]);

    tray.setToolTip('Universal GPU Monitor');
    tray.setContextMenu(contextMenu);
    tray.on('double-click', () => mainWindow.show());
}

// Optimized Monitoring Loop
async function startAdaptiveMonitoring() {
    let isMinimized = false;

    mainWindow.on('minimize', () => { isMinimized = true; });
    mainWindow.on('restore', () => { isMinimized = false; });
    mainWindow.on('hide', () => { isMinimized = true; });
    mainWindow.on('show', () => { isMinimized = false; });

    const poll = async () => {
        if (!mainWindow || mainWindow.isDestroyed()) return;

        try {
            const metrics = await getGpuMetrics();
            if (metrics) {
                lastMetrics = metrics;
                if (mainWindow.webContents) {
                    mainWindow.webContents.send('gpu-metrics-update', metrics);
                }
            }
        } catch (e) {
            console.error("Polling Error:", e);
        }

        const nextTick = isMinimized ? 5000 : 1000;
        setTimeout(poll, nextTick);
    };

    poll();
}

app.whenReady().then(() => {
    createWindow();
    createTray();
    startAdaptiveMonitoring();
});

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
});
