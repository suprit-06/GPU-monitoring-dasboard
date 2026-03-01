import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

export interface GpuMetrics {
    utilization: number;
    dedicatedMemory: number;
    sharedMemory: number;
    name: string;
    driverVersion: string;
}

export async function getGpuMetrics(): Promise<GpuMetrics> {
    try {
        // PowerShell command to get GPU performance counters
        const psCommand = `
      $gpuEngine = Get-Counter "\\GPU Engine(*)\Utilization Percentage" -ErrorAction SilentlyContinue;
      $utilization = ($gpuEngine.CounterSamples | Measure-Object -Property CookedValue -Sum).Sum;
      
      $gpuMem = Get-Counter "\\GPU Adapter Memory(*)\Dedicated Usage" -ErrorAction SilentlyContinue;
      $dedicated = ($gpuMem.CounterSamples | Measure-Object -Property CookedValue -Sum).Sum / 1MB;
      
      $gpuShared = Get-Counter "\\GPU Adapter Memory(*)\Shared Usage" -ErrorAction SilentlyContinue;
      $shared = ($gpuShared.CounterSamples | Measure-Object -Property CookedValue -Sum).Sum / 1MB;
      
      $videoController = Get-CimInstance Win32_VideoController | Select-Object Name, DriverVersion | First 1;
      
      @{
        utilization = [math]::Round($utilization, 2)
        dedicatedMemory = [math]::Round($dedicated, 2)
        sharedMemory = [math]::Round($shared, 2)
        name = $videoController.Name
        driverVersion = $videoController.DriverVersion
      } | ConvertTo-Json
    `;

        const { stdout } = await execAsync(`powershell -Command "${psCommand.replace(/\n/g, ' ')}"`);
        return JSON.parse(stdout);
    } catch (error) {
        console.error('Error fetching GPU metrics:', error);
        return {
            utilization: 0,
            dedicatedMemory: 0,
            sharedMemory: 0,
            name: 'Unknown GPU',
            driverVersion: 'Unknown'
        };
    }
}
