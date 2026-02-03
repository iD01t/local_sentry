
import React, { useState, useEffect } from 'react';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, AreaChart, Area, ReferenceLine } from 'recharts';
import { Activity, Server, Cpu, Box, AlertTriangle, CheckCircle, Search, Minimize2, X, Settings } from 'lucide-react';

const API_SSE_URL = 'http://localhost:9090/events';

function App() {
    const [data, setData] = useState(null);
    const [history, setHistory] = useState([]);
    const [isConnected, setIsConnected] = useState(false);

    // Persistent Config Simulation
    const [refreshRate, setRefreshRate] = useState(() => localStorage.getItem('ls_rate') || 1000);

    useEffect(() => {
        localStorage.setItem('ls_rate', refreshRate);
    }, [refreshRate]);

    useEffect(() => {
        let eventSource;
        try {
            eventSource = new EventSource(API_SSE_URL);

            eventSource.onopen = () => setIsConnected(true);

            eventSource.onmessage = (e) => {
                try {
                    const parsed = JSON.parse(e.data);
                    setData(parsed);
                    setHistory(prev => {
                        const newState = [...prev, {
                            time: new Date(parsed.timestamp).toLocaleTimeString(),
                            cpu: parsed.system.cpu_usage,
                            ram: parsed.system.ram_usage
                        }];
                        return newState.slice(-20); // Keep last 20 points
                    });
                } catch (err) {
                    console.error("Parse Error", err);
                }
            };

            eventSource.onerror = (err) => {
                console.error("SSE Error", err);
                setIsConnected(false);
                eventSource.close();
            };

        } catch (e) {
            console.error("EventSource failed", e);
        }

        return () => {
            if (eventSource) eventSource.close();
        };
    }, []);

    // Simulation Data Generator for Demo when Backend is offline
    useEffect(() => {
        if (!isConnected) {
            const interval = setInterval(() => {
                const fakeData = {
                    services: [
                        { ID: "srv-1", Name: "Auth Service", Port: 8081, Status: "ONLINE", LatencyMs: 45 },
                        { ID: "srv-2", Name: "Payment Gateway", Port: 9000, Status: Math.random() > 0.8 ? "ERROR" : "ONLINE", LatencyMs: 120 },
                        { ID: "srv-3", Name: "Redis Cache", Port: 6379, Status: "ONLINE", LatencyMs: 5 },
                    ],
                    system: {
                        cpu_usage: 30 + Math.random() * 20,
                        ram_usage: 50 + Math.random() * 10,
                        docker_count: 5
                    },
                    timestamp: new Date()
                };
                setData(fakeData);
                setHistory(prev => {
                    const newState = [...prev, {
                        time: new Date().toLocaleTimeString(),
                        cpu: fakeData.system.cpu_usage,
                        ram: fakeData.system.ram_usage
                    }];
                    return newState.slice(-20);
                });
            }, refreshRate); // Uses dynamic rate
            return () => clearInterval(interval);
        }
    }, [isConnected, refreshRate]);

    // Tray Minimize Simulation
    const minimizeToTray = () => {
        alert("Minimizing to System Tray... (Simulation)");
        // In Wails/Electron this would: Window.Hide(), Tray.Show()
    };

    if (!data) return <div className="flex h-screen items-center justify-center text-slate-500">Initializing Sentry...</div>;

    return (
        <div className="flex h-screen w-full bg-[#0b0c15] text-slate-300 font-sans">

            {/* Sidebar Navigation */}
            <aside className="w-20 border-r border-slate-800 flex flex-col items-center py-6 gap-6 bg-[#0f1019]">
                <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-lg shadow-indigo-900/50">
                    <Activity size={20} />
                </div>
                <nav className="flex flex-col gap-4 mt-4 w-full px-2">
                    <NavItem icon={<Server size={20} />} active />
                    <NavItem icon={<Box size={20} />} />
                    <NavItem icon={<Settings size={20} />} onClick={() => setRefreshRate(refreshRate === 1000 ? 500 : 1000)} />
                </nav>
            </aside>

            {/* Main Dashboard */}
            <main className="flex-1 p-8 overflow-hidden flex flex-col">
                <header className="flex justify-between items-center mb-8 draggable-region">
                    <div>
                        <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-3">
                            LOCAL_SENTRY
                            <span className="text-xs font-normal px-2 py-0.5 rounded border border-slate-700 text-slate-500 bg-slate-900">DEV ENVIRONMENT</span>
                        </h1>
                        <p className="text-slate-500 text-sm mt-1">Real-time infrastructure monitoring • {refreshRate}ms Rate</p>
                    </div>
                    <div className="flex items-center gap-4">
                        {/* Window Controls Simulation */}
                        <div className="flex items-center gap-2 mr-4">
                            <button onClick={minimizeToTray} className="p-2 hover:bg-slate-800 rounded text-slate-500 hover:text-white" title="Minimize to Tray"><Minimize2 size={16} /></button>
                            <button className="p-2 hover:bg-rose-900/50 rounded text-slate-500 hover:text-red-400"><X size={16} /></button>
                        </div>
                        <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold ${isConnected ? 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20' : 'bg-amber-500/10 text-amber-500 border border-amber-500/20'}`}>
                            <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-emerald-500' : 'bg-amber-500 animate-pulse'}`}></div>
                            {isConnected ? 'LIVE CONNECTION' : 'SIMULATION MODE'}
                        </div>
                    </div>
                </header>

                {/* Top Stats Row */}
                <div className="grid grid-cols-4 gap-6 mb-8">
                    <StatCard label="CPU Load" value={`${data.system.cpu_usage.toFixed(1)}%`} icon={<Cpu size={18} />} color="text-indigo-400" />
                    <StatCard label="Memory" value={`${data.system.ram_usage.toFixed(1)}%`} icon={<Server size={18} />} color="text-cyan-400" />
                    <StatCard label="Docker Containers" value={data.system.docker_count} icon={<Box size={18} />} color="text-sky-400" />
                    <StatCard label="Active Services" value={data.services.filter(s => s.Status === 'ONLINE').length} icon={<Activity size={18} />} color="text-emerald-400" />
                </div>

                <div className="flex-1 grid grid-cols-3 gap-6 overflow-hidden">

                    {/* Service List */}
                    <div className="col-span-1 bg-[#13141f] rounded-2xl border border-slate-800/60 p-5 flex flex-col">
                        <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-4">Service Discovery</h3>
                        <div className="flex-1 space-y-3 overflow-y-auto pr-2 custom-scrollbar">
                            {data.services.map((svc) => (
                                <div key={svc.ID} className="bg-slate-900/50 p-4 rounded-xl border border-slate-800 flex items-center justify-between group hover:border-slate-700 transition-colors">
                                    <div className="flex items-center gap-3">
                                        <div className={`w-2 h-2 rounded-full ${svc.Status === 'ONLINE' ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.4)]' : 'bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.4)]'}`} />
                                        <div>
                                            <div className="font-bold text-slate-200 text-sm">{svc.Name}</div>
                                            <div className="text-xs text-slate-500 font-mono">PORT: {svc.Port}</div>
                                        </div>
                                    </div>
                                    <div className="text-right">
                                        <div className={`font-mono text-xs ${svc.LatencyMs < 100 ? 'text-emerald-400' : 'text-amber-400'}`}>{svc.LatencyMs}ms</div>
                                    </div>
                                </div>
                            ))}

                            {/* Placeholder for scanning */}
                            <div className="p-4 rounded-xl border border-dashed border-slate-800 flex items-center justify-center text-slate-600 gap-2 text-sm">
                                <Search size={16} className="animate-spin-slow" />
                                Scanning ports 8000-9000...
                            </div>
                        </div>
                    </div>


                    {/* Charts */}
                    <div className="col-span-2 bg-[#13141f] rounded-2xl border border-slate-800/60 p-5 flex flex-col">
                        <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-4">System Pulse</h3>
                        <div className="flex-1 w-full relative h-48">
                            <ResponsiveContainer width="100%" height="100%">
                                <AreaChart data={history}>
                                    <defs>
                                        <linearGradient id="colorCpu" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                                            <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                                        </linearGradient>
                                    </defs>
                                    <XAxis dataKey="time" hide />
                                    <YAxis domain={[0, 100]} hide />
                                    <Tooltip
                                        contentStyle={{ backgroundColor: '#1e293b', borderColor: '#334155', borderRadius: '8px' }}
                                        itemStyle={{ color: '#e2e8f0' }}
                                    />
                                    <Area type="monotone" dataKey="cpu" stroke="#6366f1" strokeWidth={2} fillOpacity={1} fill="url(#colorCpu)" />
                                    <Area type="monotone" dataKey="ram" stroke="#22d3ee" strokeWidth={2} fillOpacity={0} fill="transparent" strokeDasharray="5 5" />

                                    {/* Critical Threshold Line */}
                                    <ReferenceLine y={80} stroke="#f43f5e" strokeDasharray="3 3" label={{ position: 'right', value: 'CRITICAL', fill: '#f43f5e', fontSize: 10 }} />
                                </AreaChart>
                            </ResponsiveContainer>
                        </div>

                        {/* Alert Log (Extension) */}
                        <div className="mt-4 border-t border-slate-800/60 pt-4 flex gap-4">
                            <div className="flex-1 bg-rose-500/10 border border-rose-500/20 rounded-lg p-3">
                                <div className="flex items-center gap-2 text-rose-400 text-xs font-bold mb-2">
                                    <AlertTriangle size={14} /> RECENT ALERTS
                                </div>
                                <div className="space-y-1 text-[10px] text-rose-300/70 font-mono">
                                    <div>[10:42:01] Service 'Payment' High Latency (140ms)</div>
                                    <div>[10:41:55] CPU Spike &gt; 80%</div>
                                </div>
                            </div>
                            <div className="flex-1 bg-slate-800/20 border border-slate-800/60 rounded-lg p-3">
                                <div className="flex items-center gap-2 text-slate-400 text-xs font-bold mb-2">
                                    <CheckCircle size={14} /> HEALTH SCORE
                                </div>
                                <div className="text-2xl font-bold text-emerald-400">98.2%</div>
                            </div>
                        </div>

                        <div className="flex gap-6 mt-4 justify-end">
                            <div className="flex items-center gap-2 text-xs">
                                <div className="w-3 h-3 rounded bg-indigo-500" />
                                <span className="text-slate-400">CPU Usage</span>
                            </div>
                            <div className="flex items-center gap-2 text-xs">
                                <div className="w-3 h-3 rounded bg-cyan-400" />
                                <span className="text-slate-400">RAM Usage</span>
                            </div>
                        </div>
                    </div>

                </div>
            </main>
        </div>
    );
}

function NavItem({ icon, active, onClick }) {
    return (
        <button
            onClick={onClick}
            className={`p-3 rounded-lg transition-all ${active ? 'bg-slate-800 text-indigo-400' : 'text-slate-600 hover:bg-slate-800/50 hover:text-slate-400'}`}
        >
            {icon}
        </button>
    );
}

function StatCard({ label, value, icon, color }) {
    return (
        <div className="bg-[#13141f] border border-slate-800/60 p-4 rounded-xl flex flex-col relative overflow-hidden group">
            <div className="flex justify-between items-start mb-2">
                <span className="text-slate-500 text-xs font-bold uppercase tracking-wider">{label}</span>
                <div className={`p-1.5 rounded bg-slate-800 ${color}`}>{icon}</div>
            </div>
            <div className={`text-2xl font-mono font-bold ${color}`}>{value}</div>
            <div className="absolute bottom-0 left-0 w-full h-1 bg-slate-800">
                <div className={`h-full opacity-50 ${color.replace('text', 'bg')}`} style={{ width: '40%' }}></div>
            </div>
        </div>
    );
}

export default App;
