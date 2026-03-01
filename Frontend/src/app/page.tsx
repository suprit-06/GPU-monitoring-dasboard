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
    vendor?: 'Intel' | 'NVIDIA' | 'AMD' | 'Universal';
}

export default function Dashboard() {
    const [metrics, setMetrics] = useState<GpuMetrics | null>(null);
    const [history, setHistory] = useState<Array<{ time: string; value: number }>>([]);

    const getVendorTheme = (vendor?: string) => {
        switch (vendor) {
            case 'NVIDIA': return { color: '#76B900', secondary: 'rgba(118, 185, 0, 0.1)', shadow: '0 0 20px rgba(118, 185, 0, 0.3)' };
            case 'AMD': return { color: '#ED1C24', secondary: 'rgba(237, 28, 36, 0.1)', shadow: '0 0 20px rgba(237, 28, 36, 0.3)' };
            default: return { color: '#0071C5', secondary: 'rgba(0, 113, 197, 0.1)', shadow: '0 0 20px rgba(0, 113, 197, 0.3)' };
        }
    };

    const theme = getVendorTheme(metrics?.vendor);

    useEffect(() => {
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
                    <div className="w-12 h-12 border-4 border-slate-800 border-t-white rounded-full animate-spin"></div>
                    <p className="text-slate-400 font-medium animate-pulse tracking-widest uppercase text-xs">Discovering Hardware Bridge...</p>
                </div>
            </div>
        );
    }

    // Now safe to use metrics
    const safeMetrics = metrics;

    return (
        <main className="min-h-screen p-4 md:p-8 bg-slate-950 text-slate-200">
            <div className="max-w-6xl mx-auto space-y-6 md:space-y-8">

                {/* Header */}
                <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 glass-card p-6 rounded-2xl border-l-4" style={{ borderLeftColor: theme.color }}>
                    <div>
                        <div className="flex items-center gap-2 mb-1">
                            <div className="w-2 h-2 rounded-full animate-pulse" style={{ backgroundColor: theme.color }}></div>
                            <span className="text-xs uppercase tracking-tighter font-bold" style={{ color: theme.color }}>System Active</span>
                        </div>
                        <h1 className="text-2xl md:text-3xl font-black text-white tracking-tight flex items-center gap-3">
                            <Cpu className="w-8 h-8" style={{ color: theme.color }} />
                            {safeMetrics.name}
                        </h1>
                        <p className="text-slate-400 text-sm mt-1 flex items-center gap-2">
                            <ShieldCheck className="w-4 h-4" style={{ color: theme.color }} />
                            Driver v{safeMetrics.driverVersion} • {safeMetrics.vendor} Archi
                        </p>
                    </div>
                </header>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 md:gap-8">
                    {/* Gauge Section */}
                    <section className="lg:col-span-1 glass-card p-8 rounded-3xl flex flex-col items-center justify-center relative overflow-hidden group">
                        <div className="absolute top-0 left-0 w-full h-1 opacity-20" style={{ background: `linear-gradient(to r, transparent, ${theme.color}, transparent)` }}></div>
                        <GpuGauge value={safeMetrics.utilization} color={theme.color} />
                        <div className="mt-8 grid grid-cols-2 gap-3 w-full">
                            <div className="p-3 bg-white/5 rounded-xl border border-white/10 text-center">
                                <p className="text-[10px] uppercase text-slate-500 font-bold mb-1">Status</p>
                                <p className="text-xs font-bold text-white uppercase italic">{safeMetrics.utilization > 80 ? 'Heavy Load' : 'Stable'}</p>
                            </div>
                            <div className="p-3 bg-white/5 rounded-xl border border-white/10 text-center">
                                <p className="text-[10px] uppercase text-slate-500 font-bold mb-1">Power</p>
                                <p className="text-xs font-bold text-white uppercase italic">Full Performance</p>
                            </div>
                        </div>
                    </section>

                    {/* Chart Section */}
                    <section className="lg:col-span-2 glass-card p-8 rounded-3xl relative overflow-hidden">
                        <div className="flex items-center justify-between mb-6">
                            <h2 className="text-lg font-bold flex items-center gap-2">
                                <Activity className="w-5 h-5" style={{ color: theme.color }} />
                                Performance Timeline
                            </h2>
                            <span className="text-[10px] font-mono p-1 px-2 text-white rounded" style={{ backgroundColor: theme.color }}>LIVE</span>
                        </div>
                        <MetricsChart data={history} color={theme.color} />
                    </section>
                </div>

                {/* Memory Stats */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8">
                    <section className="glass-card p-6 rounded-2xl flex items-center gap-6 group hover:neon-border transition-all duration-300">
                        <div className="p-4 rounded-xl transition-colors" style={{ backgroundColor: theme.secondary, color: theme.color }}>
                            <Zap className="w-8 h-8" />
                        </div>
                        <div>
                            <p className="text-xs uppercase text-slate-500 font-bold tracking-widest">Dedicated VRAM</p>
                            <div className="flex items-baseline gap-2">
                                <h3 className="text-3xl font-black text-white">{Math.round(safeMetrics.dedicatedMemory)}</h3>
                                <span className="text-slate-400 font-medium">MB</span>
                            </div>
                        </div>
                    </section>

                    <section className="glass-card p-6 rounded-2xl flex items-center gap-6 group hover:neon-border transition-all duration-300">
                        <div className="p-4 rounded-xl bg-slate-800 text-slate-400 group-hover:bg-slate-700 transition-colors">
                            <Database className="w-8 h-8" />
                        </div>
                        <div>
                            <p className="text-xs uppercase text-slate-500 font-bold tracking-widest">Shared Memory</p>
                            <div className="flex items-baseline gap-2">
                                <h3 className="text-3xl font-black text-white">{Math.round(safeMetrics.sharedMemory)}</h3>
                                <span className="text-slate-400 font-medium">MB</span>
                            </div>
                        </div>
                    </section>
                </div>

            </div>
        </main>
    );
}
