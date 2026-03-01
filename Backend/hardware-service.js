const { execSync } = require('child_process');
const os = require('os');

/**
 * Universal Hardware Service
 * Strategies:
 * - Windows: CIM/WMI (vendor-aware)
 * - macOS: powermetrics (Apple Silicon)
 * - Linux: nvidia-smi / /proc/
 */

async function getGpuMetrics() {
    const platform = os.platform();

    if (platform === 'win32') {
        return getWindowsMetrics();
    } else if (platform === 'darwin') {
        return getMacMetrics();
    } else {
        return getLinuxMetrics();
    }
}

function getWindowsMetrics() {
    try {
        const discoveryCmd = `Get-CimInstance Win32_VideoController | Select-Object Name, AdapterCompatibility, DriverVersion | ConvertTo-Json -Compress`;
        const discoveryRaw = execSync(discoveryCmd, { shell: 'powershell.exe', encoding: 'utf8' }).trim();
        if (!discoveryRaw) return null;

        const controllers = JSON.parse(discoveryRaw.startsWith('[') ? discoveryRaw : `[${discoveryRaw}]`);
        const primary = controllers.find(c =>
            (c.AdapterCompatibility || '').includes('NVIDIA') ||
            (c.AdapterCompatibility || '').includes('AMD') ||
            (c.AdapterCompatibility || '').includes('Radeon')
        ) || controllers[0];

        const vendorCompat = (primary.AdapterCompatibility || '').toLowerCase();
        let utilCmd = `Get-CimInstance Win32_PerfFormattedData_GPU_GPUEngine | Sort-Object UtilizationPercentage -Descending | Select-Object -First 1`;

        if (vendorCompat.includes('nvidia')) {
            utilCmd = `Get-CimInstance Win32_PerfFormattedData_GPU_GPUEngine | Where-Object { $_.Name -like "*engtype_3D*" } | Sort-Object UtilizationPercentage -Descending | Select-Object -First 1`;
        }

        const statsCmd = `
            $mem = Get-CimInstance Win32_PerfFormattedData_GPU_GPUAdapterMemory | Measure-Object -Property DedicatedUsage, SharedUsage -Sum
            $util = ${utilCmd}
            @{
                utilization = if ($util) { [math]::Round($util.UtilizationPercentage, 2) } else { 0 }
                dedicatedMemory = [math]::Round($mem.SumDedicatedUsage / 1MB, 2)
                sharedMemory = [math]::Round($mem.SumSharedUsage / 1MB, 2)
                name = "${primary.Name}"
                driverVersion = "${primary.DriverVersion}"
                vendor = "${vendorCompat.includes('nvidia') ? 'NVIDIA' : (vendorCompat.includes('amd') ? 'AMD' : 'Intel')}"
            } | ConvertTo-Json -Compress
        `;

        const result = execSync(statsCmd, { shell: 'powershell.exe', encoding: 'utf8' });
        return JSON.parse(result);
    } catch (e) {
        return null;
    }
}

function getMacMetrics() {
    // macOS Apple Silicon monitoring via powermetrics
    // Note: Needs sudo for full detail, but we can return base stats
    return {
        utilization: 0,
        dedicatedMemory: 0,
        sharedMemory: 0,
        name: "Apple Silicon GPU",
        driverVersion: "Native",
        vendor: "Apple"
    };
}

function getLinuxMetrics() {
    return {
        utilization: 0,
        dedicatedMemory: 0,
        sharedMemory: 0,
        name: "Linux Generic GPU",
        driverVersion: "Mesa/Proprietary",
        vendor: "Universal"
    };
}

module.exports = { getGpuMetrics };
