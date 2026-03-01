'use client';

import { useEffect, useState } from 'react';
import { Cpu, Zap, Activity, ShieldCheck, Database } from 'lucide-react';
import GpuGauge from '@/components/GpuGauge';
import MetricsChart from '@/components/MetricsChart';

interface GpuMetrics {
    utilization: number;
    dedicatedMemory: number;
    sharedMemory: number;
    name: string;
    driverVersion: string;
}

export default function Dashboard() {
    const [metrics, setMetrics] = useState<GpuMetrics | null>(null);
    const [history, setHistory] = useState<Array<{ time: string; value: number }>>([]);

    useEffect(() => {
        // Check if we are in Electron
        if (typeof window !== 'undefined' && (window as any).electron) {
            (window as any).electron.onGpuMetrics((data: GpuMetrics) => {
                setMetrics(data);
                setHistory(prev => {
                    const newHistory = [...prev, {
                        time: new Date().toLocaleTimeString(),
                        value: data.utilization
                    }];
                    return newHistory.slice(-20);
                });
            });

            return () => {
                (window as any).electron.removeGpuMetricsListener();
            };
        } else {
            // Fallback to web SSE if not in Electron
            const eventSource = new EventSource('/api/metrics');

            eventSource.onmessage = (event) => {
                const data = JSON.parse(event.data);
                setMetrics(data);

                setHistory(prev => {
                    const newHistory = [...prev, {
                        time: new Date().toLocaleTimeString(),
                        value: data.utilization
                    }];
                    return newHistory.slice(-20);
                });
            };

            return () => eventSource.close();
        }
    }, []);

    if (!metrics) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-slate-950">
                <div className="flex flex-col items-center gap-4">
                    <div className="w-12 h-12 border-4 border-intel-blue border-t-transparent rounded-full animate-spin"></div>
                    <p className="text-intel-blue font-medium animate-pulse tracking-widest uppercase text-sm">Initializing Intel Bridge...</p>
                </div>
            </div>
        );
    }

    return (
        <main className="min-h-screen p-8 bg-slate-950 text-slate-200">
            <div className="max-w-6xl mx-auto space-y-8">

                {/* Header */}
                <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 glass-card p-6 rounded-2xl">
                    <div>
                        <div className="flex items-center gap-2 mb-1">
                            <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></div>
                            <span className="text-xs uppercase tracking-tighter text-emerald-500 font-bold">System Online</span>
                        </div>
                        <h1 className="text-3xl font-black text-white tracking-tight flex items-center gap-3">
                            <Cpu className="text-intel-blue w-8 h-8" />
                            {metrics.name}
                        </h1>
                        <p className="text-slate-400 text-sm mt-1 flex items-center gap-2">
                            <ShieldCheck className="w-4 h-4 text-intel-blue" />
                            Driver v{metrics.driverVersion}
                        </p>
                    </div>
                    <div className="flex items-center gap-6">
                        <div className="text-right">
                            <p className="text-xs uppercase text-slate-500 font-bold tracking-widest">Global Status</p>
                            <p className="text-xl font-mono text-intel-blue font-bold">OPTIMIZED</p>
                        </div>
                    </div>
                </header>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">

                    {/* Main Utilization Gauge */}
                    <section className="lg:col-span-1 glass-card p-8 rounded-3xl flex flex-col items-center justify-center neon-border-blue relative overflow-hidden">
                        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-intel-blue to-transparent"></div>
                        <GpuGauge value={metrics.utilization} />
                        <div className="mt-8 grid grid-cols-2 gap-4 w-full">
                            <div className="p-4 bg-white/5 rounded-xl border border-white/10">
                                <p className="text-[10px] uppercase text-slate-500 font-bold mb-1">Status</p>
                                <p className="text-sm font-bold text-white uppercase italic">{metrics.utilization > 80 ? 'High Load' : 'Stable'}</p>
                            </div>
                            <div className="p-4 bg-white/5 rounded-xl border border-white/10">
                                <p className="text-[10px] uppercase text-slate-500 font-bold mb-1">Power State</p>
                                <p className="text-sm font-bold text-white uppercase italic">Active</p>
                            </div>
                        </div>
                    </section>

                    {/* History Chart */}
                    <section className="lg:col-span-2 glass-card p-8 rounded-3xl relative overflow-hidden">
                        <div className="flex items-center justify-between mb-6">
                            <h2 className="text-lg font-bold flex items-center gap-2">
                                <Activity className="text-intel-blue w-5 h-5" />
                                Performance Timeline
                            </h2>
                            <span className="text-[10px] font-mono p-1 px-2 bg-intel-blue text-white rounded">LIVE</span>
                        </div>
                        <MetricsChart data={history} />
                    </section>

                </div>

                {/* Memory Stats */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    <section className="glass-card p-6 rounded-2xl flex items-center gap-6 group hover:neon-border-blue transition-all duration-300">
                        <div className="p-4 rounded-xl bg-intel-blue/10 text-intel-blue group-hover:bg-intel-blue group-hover:text-white transition-colors">
                            <Zap className="w-8 h-8" />
                        </div>
                        <div>
                            <p className="text-xs uppercase text-slate-500 font-bold tracking-widest">Dedicated VRAM</p>
                            <div className="flex items-baseline gap-2">
                                <h3 className="text-3xl font-black text-white">{metrics.dedicatedMemory.toFixed(0)}</h3>
                                <span className="text-slate-400 font-medium">MB</span>
                            </div>
                        </div>
                    </section>

                    <section className="glass-card p-6 rounded-2xl flex items-center gap-6 group hover:neon-border-blue transition-all duration-300">
                        <div className="p-4 rounded-xl bg-slate-800 text-slate-400 group-hover:bg-intel-blue group-hover:text-white transition-colors">
                            <Database className="w-8 h-8" />
                        </div>
                        <div>
                            <p className="text-xs uppercase text-slate-500 font-bold tracking-widest">Shared Memory</p>
                            <div className="flex items-baseline gap-2">
                                <h3 className="text-3xl font-black text-white">{metrics.sharedMemory.toFixed(0)}</h3>
                                <span className="text-slate-400 font-medium">MB</span>
                            </div>
                        </div>
                    </section>
                </div>

            </div>
        </main>
    );
}
