import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { io } from 'socket.io-client';
import BACKEND_URL from '../config';

const socket = io(BACKEND_URL, {
    transports: ['websocket', 'polling'],
    reconnectionAttempts: 5,
    reconnectionDelay: 1000
});

const API_BASE = `${BACKEND_URL}/api/admin`;

// Format raw hours → "45m" / "2h 30m" / "3d 4h"
const fmtHours = (h) => {
    if (h === null || h === undefined || isNaN(h)) return '—';
    const totalMins = Math.round(h * 60);
    if (totalMins < 60) return `${totalMins}m`;
    const days = Math.floor(h / 24);
    const hrs  = Math.floor(h % 24);
    if (days > 0) return hrs > 0 ? `${days}d ${hrs}h` : `${days}d`;
    const mins = Math.round((h * 60) % 60);
    return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
};

const AdminPortal = () => {
    const [activeTab, setActiveTab] = useState('dashboard');
    const [stats, setStats]         = useState(null);
    const [settings, setSettings]   = useState(null);
    const [saveTimer, setSaveTimer] = useState(null);
    const [saving, setSaving]       = useState(false);
    const [savedMsg, setSavedMsg]   = useState(false);
    const [activeStatTab, setActiveStatTab] = useState(null);
    const [statLogs, setStatLogs]   = useState([]);
    const [loadingLogs, setLoadingLogs] = useState(false);
    const [slaData, setSlaData]     = useState(null);
    const [slaModal, setSlaModal]   = useState(null);

    const fetchSlaData = useCallback(async () => {
        try {
            const res = await axios.get(`${API_BASE}/sla-stats`);
            setSlaData(res.data);
        } catch(err) { console.error('SLA fetch error', err); }
    }, []);

    const fetchData = useCallback(async () => {
        try {
            const [resStats, resSet] = await Promise.all([
                axios.get(`${API_BASE}/stats`),
                axios.get(`${API_BASE}/settings`)
            ]);
            setStats(resStats.data);
            setSettings(resSet.data);
        } catch (err) { console.error("Error fetching admin data", err); }
    }, []);

    useEffect(() => {
        fetchData();
        fetchSlaData();
        socket.on('log_added',        (data) => { if (data?.stats) setStats(data.stats); else fetchData(); fetchSlaData(); });
        socket.on('log_updated',       (data) => { if (data?.stats) setStats(data.stats); else fetchData(); fetchSlaData(); });
        socket.on('settings_updated',  (newSettings) => { setSettings(newSettings); fetchSlaData(); });
        return () => {
            socket.off('log_added');
            socket.off('log_updated');
            socket.off('settings_updated');
        };
    }, [fetchData, fetchSlaData]);

    const fetchStatLogs = async (status) => {
        if (activeStatTab === status) { setActiveStatTab(null); setStatLogs([]); return; }
        setActiveStatTab(status);
        setLoadingLogs(true);
        try {
            const res = await axios.get(`${BACKEND_URL}/api/logs?status=${status}&limit=200`);
            const rawLogs = res.data.logs || res.data;
            setStatLogs(rawLogs);
        } catch (err) { console.error(err); }
        finally { setLoadingLogs(false); }
    };

    // Debounced save — waits 800ms after last change
    const updateSettings = (newSettings) => {
        setSettings(newSettings);
        if (saveTimer) clearTimeout(saveTimer);
        const t = setTimeout(async () => {
            setSaving(true);
            try {
                await axios.post(`${API_BASE}/settings`, newSettings);
                setSavedMsg(true);
                setTimeout(() => setSavedMsg(false), 2000);
            } catch (err) { console.error("Settings save error:", err); }
            finally { setSaving(false); }
        }, 800);
        setSaveTimer(t);
    };

    if (!stats || !settings) return (
        <div className="p-10 text-center uppercase font-black animate-pulse text-blue-900">
            Initializing Admin Engine...
        </div>
    );

    const resolutionRate = stats.total > 0 ? ((stats.completed / stats.total) * 100).toFixed(1) : 0;

    const FIELD_TYPE_OPTIONS = [
        { value: 'text',   label: '📝 Text'   },
        { value: 'date',   label: '📅 Date'   },
        { value: 'time',   label: '🕐 Time'   },
        { value: 'number', label: '🔢 Number' },
    ];

    const logFormCustomKeys = ['custom1','custom2','custom3','custom4','custom5','custom6','custom7','custom8','custom9','custom10'];
    const repairCustomKeys  = ['repairCustom1','repairCustom2','repairCustom3','repairCustom4','repairCustom5'];
    const SLA_JOB_TYPES     = ['Maintenance','Warranty','Project Based','Installation','Other'];
    const getJobHours = (jt) => settings.slaConfig?.jobTypes?.[jt] ?? settings.slaConfig?.targetHours ?? 72;

    return (
        <div className="space-y-0">
            {/* Tab bar */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 mb-6">
                <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
                    <div>
                        <p className="text-[9px] font-black text-blue-500 uppercase tracking-[0.3em]">Control Center</p>
                        <h2 className="text-lg font-black text-slate-800 uppercase tracking-tight">Admin Portal</h2>
                    </div>
                    <div className="flex items-center gap-2">
                        {saving   && <span className="text-[9px] font-black text-blue-500 uppercase animate-pulse px-3 py-1.5 bg-blue-50 rounded-full">● Saving...</span>}
                        {savedMsg && <span className="text-[9px] font-black text-green-600 uppercase px-3 py-1.5 bg-green-50 rounded-full">✓ Saved!</span>}
                    </div>
                </div>
                <div className="flex gap-1 p-3 flex-wrap">
                    {[
                        { id: 'dashboard', icon: '📊', label: 'Dashboard'           },
                        { id: 'form',      icon: '🛠',  label: 'Log Form Fields'     },
                        { id: 'repair',    icon: '🔧',  label: 'Repair Form Fields'  },
                        { id: 'sla',       icon: '⏱',  label: 'SLA Configuration'   },
                        { id: 'email',     icon: '✉️',  label: 'Email Notifications' },
                    ].map(tab => (
                        <button key={tab.id} onClick={() => setActiveTab(tab.id)}
                            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-black transition-all
                                ${activeTab === tab.id ? 'bg-slate-900 text-white shadow-md' : 'text-slate-500 hover:bg-gray-100 hover:text-slate-700'}`}>
                            <span>{tab.icon}</span> {tab.label}
                        </button>
                    ))}
                </div>
            </div>

            <div className="overflow-y-auto">

                {/* ── DASHBOARD ── */}
                {activeTab === 'dashboard' && (
                    <div className="space-y-6">
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                            <StatCard label="Total Volume" val={stats.total}     border="blue"  icon="📁" />
                            <div onClick={() => fetchStatLogs('Pending')} className="cursor-pointer">
                                <StatCard label="Pending" val={stats.pending} border="red" icon="⏳" active={activeStatTab==='Pending'} />
                            </div>
                            <div onClick={() => fetchStatLogs('Onloan')} className="cursor-pointer">
                                <StatCard label="Onloan" val={stats.onloan} border="amber" icon="🔄" active={activeStatTab==='Onloan'} />
                            </div>
                            <StatCard label="Completed" val={stats.completed} border="green" icon="✅" />
                        </div>

                        {/* Stat Log List */}
                        {activeStatTab && (
                            <div className="bg-white rounded-[2rem] shadow-xl border border-gray-100 overflow-hidden">
                                <div className={`p-5 flex justify-between items-center ${activeStatTab==='Pending' ? 'bg-red-50 border-b border-red-100' : 'bg-amber-50 border-b border-amber-100'}`}>
                                    <div>
                                        <h4 className={`font-black uppercase text-sm tracking-widest ${activeStatTab==='Pending' ? 'text-red-700' : 'text-amber-700'}`}>
                                            {activeStatTab} Logs
                                        </h4>
                                        <p className="text-[10px] font-bold text-gray-400 uppercase">{statLogs.length} records</p>
                                    </div>
                                    <button onClick={() => { setActiveStatTab(null); setStatLogs([]); }}
                                        className="text-gray-400 hover:text-red-500 font-black text-lg transition-all">✕</button>
                                </div>
                                {loadingLogs ? (
                                    <div className="p-10 text-center font-black text-gray-300 uppercase animate-pulse">Loading...</div>
                                ) : (
                                    <div className="overflow-x-auto max-h-96 overflow-y-auto">
                                        <table className="w-full text-left">
                                            <thead className="bg-slate-900 text-white sticky top-0">
                                                <tr>
                                                    <th className="p-3 text-[9px] font-black uppercase tracking-widest">OM Ref</th>
                                                    <th className="p-3 text-[9px] font-black uppercase tracking-widest">Serial No</th>
                                                    <th className="p-3 text-[9px] font-black uppercase tracking-widest">Item</th>
                                                    <th className="p-3 text-[9px] font-black uppercase tracking-widest">Location</th>
                                                    <th className="p-3 text-[9px] font-black uppercase tracking-widest">Logged Date</th>
                                                    {activeStatTab === 'Onloan' && <th className="p-3 text-[9px] font-black uppercase tracking-widest">Onloan Date</th>}
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-gray-50">
                                                {statLogs.map(log => (
                                                    <tr key={log._id} className="hover:bg-slate-50 transition-colors">
                                                        <td className="p-3 font-black text-blue-600 text-xs">{log.oneZeroRef || '—'}</td>
                                                        <td className="p-3 font-mono text-xs font-bold text-slate-700">{log.serialNo || '—'}</td>
                                                        <td className="p-3 text-xs text-gray-500 font-bold">{log.item} {log.model}</td>
                                                        <td className="p-3 text-xs text-gray-500 font-bold">{log.location || '—'}</td>
                                                        <td className="p-3 text-xs text-gray-400 font-bold">{log.loggedDate || '—'}</td>
                                                        {activeStatTab === 'Onloan' && <td className="p-3 text-xs text-amber-600 font-bold">{log.repairing?.resDate || '—'}</td>}
                                                    </tr>
                                                ))}
                                                {statLogs.length === 0 && (
                                                    <tr><td colSpan="6" className="p-10 text-center text-gray-300 font-black uppercase">No Records Found</td></tr>
                                                )}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Today's Snapshot */}
                        <div className="grid grid-cols-2 gap-4">
                            <div className="bg-gradient-to-br from-blue-900 to-blue-700 p-6 rounded-[2rem] shadow-xl text-white">
                                <p className="text-[10px] font-black text-blue-300 uppercase tracking-widest mb-1">Today's New Logs</p>
                                <h3 className="text-5xl font-black">{stats.todayNewLogs ?? 0}</h3>
                                <p className="text-[9px] text-blue-300 mt-2 uppercase font-bold">Logged today</p>
                            </div>
                            <div className="bg-gradient-to-br from-green-800 to-green-600 p-6 rounded-[2rem] shadow-xl text-white">
                                <p className="text-[10px] font-black text-green-300 uppercase tracking-widest mb-1">Today's Completed</p>
                                <h3 className="text-5xl font-black">{stats.todayCompleted ?? 0}</h3>
                                <p className="text-[9px] text-green-300 mt-2 uppercase font-bold">Resolved today</p>
                            </div>
                        </div>

                        {/* SLA Performance */}
                        {slaData && (
                            <div className="bg-white p-8 rounded-[2.5rem] shadow-xl border border-gray-50">
                                <div className="flex items-center justify-between mb-6">
                                    <h3 className="text-sm font-black text-blue-900 uppercase tracking-widest border-l-4 border-blue-600 pl-4">SLA Performance</h3>
                                    <span className="text-[9px] font-black text-gray-400 uppercase tracking-widest">
                                        {slaData.totalAnalyzed} logs analysed · Target: {fmtHours(slaData.slaConfig?.targetHours)}
                                    </span>
                                </div>

                                <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-3">Completed Jobs</p>
                                <div className="grid grid-cols-3 gap-3 mb-5">
                                    {[
                                        { label:'Within SLA', count: slaData.completed.achieved, key:'achievedLogs', bg:'bg-green-50',  text:'text-green-700',  border:'border-green-200' },
                                        { label:'At Warning',  count: slaData.completed.warning,  key:'warningLogs',  bg:'bg-amber-50',  text:'text-amber-700',  border:'border-amber-200' },
                                        { label:'Breached',    count: slaData.completed.breached, key:'breachedLogs', bg:'bg-red-50',    text:'text-red-700',    border:'border-red-200'   },
                                    ].map(item => (
                                        <button key={item.key}
                                            onClick={() => setSlaModal({ title:`${item.label} — Completed`, logs: slaData.completed[item.key] })}
                                            className={`${item.bg} border ${item.border} rounded-2xl p-4 text-left hover:shadow-md transition-all active:scale-95 cursor-pointer`}>
                                            <p className={`text-3xl font-black ${item.text}`}>{item.count}</p>
                                            <p className={`text-[9px] font-black uppercase tracking-widest ${item.text} mt-1`}>{item.label}</p>
                                            <p className="text-[8px] text-gray-400 mt-1">Click to view logs</p>
                                        </button>
                                    ))}
                                </div>

                                {(slaData.completed.achieved + slaData.completed.warning + slaData.completed.breached) > 0 && (() => {
                                    const tot    = slaData.completed.achieved + slaData.completed.warning + slaData.completed.breached;
                                    const achPct = ((slaData.completed.achieved / tot) * 100).toFixed(1);
                                    const wrnPct = ((slaData.completed.warning  / tot) * 100).toFixed(1);
                                    const brhPct = ((slaData.completed.breached / tot) * 100).toFixed(1);
                                    return (
                                        <div className="mb-5">
                                            <div className="flex justify-between text-[9px] font-black text-gray-400 uppercase mb-1">
                                                <span>SLA Achievement Rate</span>
                                                <span className="text-green-600">{achPct}%</span>
                                            </div>
                                            <div className="h-3 rounded-full overflow-hidden flex bg-gray-100">
                                                <div className="bg-green-500 h-full transition-all" style={{width:`${achPct}%`}}></div>
                                                <div className="bg-amber-400 h-full transition-all" style={{width:`${wrnPct}%`}}></div>
                                                <div className="bg-red-500  h-full transition-all" style={{width:`${brhPct}%`}}></div>
                                            </div>
                                            <div className="flex gap-4 mt-1.5">
                                                {[['bg-green-500','Within SLA'],['bg-amber-400','Warning'],['bg-red-500','Breached']].map(([c,l]) => (
                                                    <span key={l} className="flex items-center gap-1 text-[8px] text-gray-500">
                                                        <span className={`w-2 h-2 rounded-full ${c}`}></span>{l}
                                                    </span>
                                                ))}
                                            </div>
                                        </div>
                                    );
                                })()}

                                <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-3">Pending / Open Jobs</p>
                                <div className="grid grid-cols-3 gap-3">
                                    {[
                                        { label:'Overdue',  count: slaData.pending.overdue,  key:'overdueLogs',  bg:'bg-red-50',    text:'text-red-700',    border:'border-red-200'   },
                                        { label:'At Risk',  count: slaData.pending.atRisk,   key:'atRiskLogs',   bg:'bg-orange-50', text:'text-orange-700', border:'border-orange-200'},
                                        { label:'On Track', count: slaData.pending.onTrack,  key:'onTrackLogs',  bg:'bg-blue-50',   text:'text-blue-700',   border:'border-blue-200'  },
                                    ].map(item => (
                                        <button key={item.key}
                                            onClick={() => setSlaModal({ title:`${item.label} — Open Jobs`, logs: slaData.pending[item.key] })}
                                            className={`${item.bg} border ${item.border} rounded-2xl p-4 text-left hover:shadow-md transition-all active:scale-95 cursor-pointer`}>
                                            <p className={`text-3xl font-black ${item.text}`}>{item.count}</p>
                                            <p className={`text-[9px] font-black uppercase tracking-widest ${item.text} mt-1`}>{item.label}</p>
                                            <p className="text-[8px] text-gray-400 mt-1">Click to view logs</p>
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Resolution Rate */}
                        <div className="bg-white p-8 rounded-[2.5rem] shadow-xl border border-gray-50">
                            <div className="flex justify-between items-center mb-4">
                                <h3 className="text-sm font-black text-blue-900 uppercase tracking-widest border-l-4 border-blue-600 pl-4">Overall Resolution Rate</h3>
                                <span className="text-2xl font-black text-blue-900">{resolutionRate}%</span>
                            </div>
                            <div className="h-4 bg-gray-100 rounded-full overflow-hidden shadow-inner">
                                <div className="h-full bg-gradient-to-r from-blue-600 to-green-500 rounded-full transition-all duration-1000"
                                    style={{ width: `${resolutionRate}%` }}></div>
                            </div>
                        </div>

                        {/* Branch Stats */}
                        <div className="bg-white p-10 rounded-[3rem] shadow-xl border border-gray-50">
                            <h3 className="text-sm font-black text-blue-900 mb-8 uppercase tracking-widest border-l-4 border-blue-600 pl-4">
                                Distribution by Branch / Location
                            </h3>
                            <div className="space-y-5">
                                {stats.branchStats?.map(b => (
                                    <div key={b._id}>
                                        <div className="flex justify-between items-end mb-2">
                                            <span className="text-[10px] font-black text-slate-500 uppercase tracking-tighter">{b._id || "Unassigned"}</span>
                                            <span className="font-black text-blue-900 text-xs">{b.count} Logs</span>
                                        </div>
                                        <div className="h-3 bg-gray-100 rounded-full overflow-hidden shadow-inner">
                                            <div className="h-full bg-blue-600 rounded-full transition-all duration-1000"
                                                style={{ width: `${(b.count / (stats.total || 1)) * 100}%` }}></div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                )}

                {/* ── LOG FORM FIELDS ── */}
                {activeTab === 'form' && (
                    <div className="bg-white p-10 rounded-[3.5rem] shadow-2xl border border-gray-100">
                        <div className="mb-8">
                            <h3 className="text-2xl font-black text-slate-800 uppercase tracking-tighter">Log Entry Form Fields</h3>
                            <p className="text-gray-400 text-xs font-bold uppercase mt-1">Control visibility, label, section and input type for each field</p>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            {['vendorRef','location','informedBy','problem','jobType'].map(key => (
                                <FixedFieldCard key={key} fieldKey={key} settings={settings} updateSettings={updateSettings} />
                            ))}
                            {logFormCustomKeys.map(key => (
                                <CustomFieldCard key={key} fieldKey={key} settings={settings} updateSettings={updateSettings} typeOptions={FIELD_TYPE_OPTIONS} />
                            ))}
                        </div>
                    </div>
                )}

                {/* ── SLA CONFIGURATION ── */}
                {activeTab === 'sla' && settings && (
                    <div className="bg-white p-10 rounded-[3.5rem] shadow-2xl border border-gray-100">
                        <div className="mb-8">
                            <h3 className="text-2xl font-black text-slate-800 uppercase tracking-tighter">SLA Configuration</h3>
                            <p className="text-gray-400 text-xs font-bold uppercase mt-1">
                                All targets in <span className="text-blue-600 font-black">hours</span> · calculated from logged date &amp; time → completed date &amp; time
                            </p>
                        </div>
                        <div className="space-y-6 max-w-2xl">
                            {/* Global defaults */}
                            <div className="bg-blue-50 border-2 border-blue-100 p-6 rounded-[2rem]">
                                <p className="text-[10px] font-black text-blue-700 uppercase tracking-widest mb-4">Global Defaults</p>
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="text-[9px] font-black text-slate-500 uppercase block mb-2">Default SLA Target <span className="text-blue-600">(hours)</span></label>
                                        <div className="relative">
                                            <input type="number" min="1" max="9999"
                                                value={settings.slaConfig?.targetHours ?? 72}
                                                onChange={e => updateSettings({ ...settings, slaConfig: { ...settings.slaConfig, targetHours: parseInt(e.target.value)||72 }})}
                                                className="w-full border-2 border-blue-200 p-3 pr-12 rounded-xl font-black text-lg text-blue-900 outline-none focus:border-blue-500" />
                                            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-black text-blue-400 pointer-events-none">hrs</span>
                                        </div>
                                        <p className="text-[8px] text-gray-400 mt-1">≈ {fmtHours(settings.slaConfig?.targetHours ?? 72)} · used when no job-type target is set</p>
                                    </div>
                                    <div>
                                        <label className="text-[9px] font-black text-slate-500 uppercase block mb-2">Warning Threshold <span className="text-amber-600">(hours)</span></label>
                                        <div className="relative">
                                            <input type="number" min="1" max="9999"
                                                value={settings.slaConfig?.warningHours ?? 48}
                                                onChange={e => updateSettings({ ...settings, slaConfig: { ...settings.slaConfig, warningHours: parseInt(e.target.value)||1 }})}
                                                className="w-full border-2 border-amber-200 p-3 pr-12 rounded-xl font-black text-lg text-amber-700 outline-none focus:border-amber-400" />
                                            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-black text-amber-400 pointer-events-none">hrs</span>
                                        </div>
                                        <p className="text-[8px] text-gray-400 mt-1">≈ {fmtHours(settings.slaConfig?.warningHours ?? 48)} · logs at or above this age show as "Warning"</p>
                                    </div>
                                </div>
                            </div>

                            {/* Per job type */}
                            <div className="border-2 border-gray-100 p-6 rounded-[2rem]">
                                <p className="text-[10px] font-black text-slate-600 uppercase tracking-widest mb-5">Per Job Type Targets <span className="text-blue-500">(hours)</span></p>
                                <div className="space-y-4">
                                    {SLA_JOB_TYPES.map(jt => {
                                        const val = getJobHours(jt);
                                        const pct = Math.min(100, (val / 720) * 100);
                                        return (
                                            <div key={jt} className="flex items-center gap-3">
                                                <span className="font-black text-sm text-slate-700 w-36 flex-shrink-0">{jt}</span>
                                                <div className="relative flex-shrink-0">
                                                    <input type="number" min="1" max="9999" value={val}
                                                        onChange={e => updateSettings({ ...settings, slaConfig: {
                                                            ...settings.slaConfig,
                                                            jobTypes: { ...settings.slaConfig?.jobTypes, [jt]: parseInt(e.target.value)||1 }
                                                        }})}
                                                        className="w-24 border-2 border-gray-200 p-2 pr-6 rounded-xl font-black text-slate-800 outline-none focus:border-blue-400 text-center text-sm" />
                                                    <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[9px] font-black text-gray-400 pointer-events-none">h</span>
                                                </div>
                                                <span className="text-[10px] text-blue-500 font-black w-16 flex-shrink-0">{fmtHours(val)}</span>
                                                <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
                                                    <div className="h-full bg-blue-500 rounded-full transition-all duration-300" style={{width:`${pct}%`}}></div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>

                            <div className="bg-green-50 border border-green-200 p-5 rounded-2xl">
                                <p className="text-[10px] font-black text-green-800 uppercase tracking-widest mb-2">⏱ How SLA is calculated</p>
                                <p className="text-xs text-green-700 font-bold">✅ Completed jobs: logged date &amp; time → completed date &amp; time</p>
                                <p className="text-xs text-green-700 font-bold mt-1">⏳ Open / pending jobs: logged date &amp; time → current date &amp; time</p>
                                <p className="text-xs text-green-600 mt-2">Elapsed hours &gt; target → <strong>Breached</strong> | Elapsed ≥ warning → <strong>Warning / At Risk</strong> | Otherwise → <strong>Within SLA</strong></p>
                            </div>
                        </div>
                    </div>
                )}

                {/* ── EMAIL NOTIFICATIONS ── */}
                {activeTab === 'email' && settings && (
                    <div className="bg-white p-10 rounded-[3.5rem] shadow-2xl border border-gray-100">
                        <div className="mb-8">
                            <h3 className="text-2xl font-black text-slate-800 uppercase tracking-tighter">Email Notification Config</h3>
                            <p className="text-gray-400 text-xs font-bold uppercase mt-1">Define recipients and template for completion notifications</p>
                        </div>
                        <div className="space-y-6 max-w-2xl">
                            {/* Recipients */}
                            <div className="bg-blue-50 border-2 border-blue-100 p-6 rounded-[2rem] space-y-4">
                                <p className="text-[10px] font-black text-blue-700 uppercase tracking-widest">Recipients</p>
                                <div>
                                    <label className="text-[9px] font-black text-slate-500 uppercase block mb-2">To (comma-separated emails)</label>
                                    <input type="text"
                                        value={settings.emailConfig?.to ?? ''}
                                        onChange={e => updateSettings({ ...settings, emailConfig: { ...settings.emailConfig, to: e.target.value }})}
                                        placeholder="janagan@cbc.lk, someone@cbc.lk"
                                        className="w-full border-2 border-blue-200 p-3 rounded-xl font-bold text-sm outline-none focus:border-blue-500" />
                                </div>
                                <div>
                                    <label className="text-[9px] font-black text-slate-500 uppercase block mb-2">CC (comma-separated, optional)</label>
                                    <input type="text"
                                        value={settings.emailConfig?.cc ?? ''}
                                        onChange={e => updateSettings({ ...settings, emailConfig: { ...settings.emailConfig, cc: e.target.value }})}
                                        placeholder="manager@cbc.lk"
                                        className="w-full border-2 border-blue-200 p-3 rounded-xl font-bold text-sm outline-none focus:border-blue-500" />
                                </div>
                                <div>
                                    <label className="text-[9px] font-black text-slate-500 uppercase block mb-2">Subject Line</label>
                                    <input type="text"
                                        value={settings.emailConfig?.subjectLine ?? 'Completed Tickets – Action Required'}
                                        onChange={e => updateSettings({ ...settings, emailConfig: { ...settings.emailConfig, subjectLine: e.target.value }})}
                                        className="w-full border-2 border-blue-200 p-3 rounded-xl font-bold text-sm outline-none focus:border-blue-500" />
                                </div>
                            </div>

                            {/* Template */}
                            <div className="border-2 border-gray-100 p-6 rounded-[2rem] space-y-4">
                                <p className="text-[10px] font-black text-slate-600 uppercase tracking-widest">Email Template</p>
                                <div>
                                    <label className="text-[9px] font-black text-slate-500 uppercase block mb-2">Recipient Name <span className="text-blue-400 normal-case font-bold">(used in greeting)</span></label>
                                    <input type="text"
                                        value={settings.emailConfig?.recipientName ?? 'Janagan'}
                                        onChange={e => updateSettings({ ...settings, emailConfig: { ...settings.emailConfig, recipientName: e.target.value }})}
                                        placeholder="Janagan"
                                        className="w-full border-2 border-gray-200 p-3 rounded-xl font-bold text-sm outline-none focus:border-blue-400" />
                                    <p className="text-[8px] text-gray-400 mt-1">Appears as: Dear <em>{settings.emailConfig?.recipientName || 'Janagan'}</em>,</p>
                                </div>
                                <div>
                                    <label className="text-[9px] font-black text-slate-500 uppercase block mb-2">Intro Paragraph</label>
                                    <textarea rows={3}
                                        value={settings.emailConfig?.bodyIntro ?? 'The below tickets have been successfully completed. Kindly proceed to close them in the ITSM system at your earliest convenience.'}
                                        onChange={e => updateSettings({ ...settings, emailConfig: { ...settings.emailConfig, bodyIntro: e.target.value }})}
                                        className="w-full border-2 border-gray-200 p-3 rounded-xl font-bold text-sm outline-none focus:border-blue-400 resize-none" />
                                </div>
                                <div>
                                    <label className="text-[9px] font-black text-slate-500 uppercase block mb-2">Signature</label>
                                    <textarea rows={4}
                                        value={settings.emailConfig?.signature ?? 'Best Regards,\nVikasitha Herath\nJunior Associate Engineer - IT Support'}
                                        onChange={e => updateSettings({ ...settings, emailConfig: { ...settings.emailConfig, signature: e.target.value }})}
                                        className="w-full border-2 border-gray-200 p-3 rounded-xl font-bold text-sm outline-none focus:border-blue-400 resize-none font-mono" />
                                </div>
                            </div>

                            {/* Live Preview */}
                            <div className="bg-slate-50 border border-slate-200 p-6 rounded-[2rem]">
                                <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-4">Template Preview</p>
                                <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-3" style={{fontFamily:'Arial, sans-serif'}}>
                                    <p className="text-sm font-bold text-slate-700">Dear {settings.emailConfig?.recipientName || 'Janagan'},</p>
                                    <p className="text-xs text-gray-600">{settings.emailConfig?.bodyIntro || '...'}</p>
                                    <div className="border border-gray-200 rounded-lg overflow-hidden text-xs">
                                        <table className="w-full">
                                            <thead className="bg-slate-900 text-white">
                                                <tr>
                                                    <th className="p-2 text-left font-black uppercase text-[9px]">ORYSYS Ref</th>
                                                    <th className="p-2 text-left font-black uppercase text-[9px]">Branch / Dept</th>
                                                    <th className="p-2 text-left font-black uppercase text-[9px]">Remarks</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                <tr className="border-t border-gray-100">
                                                    <td className="p-2 text-blue-600 font-black">OM260306007</td>
                                                    <td className="p-2 text-gray-600">EHELIYAGODA</td>
                                                    <td className="p-2 text-gray-600">No issue with the monitor.</td>
                                                </tr>
                                            </tbody>
                                        </table>
                                    </div>
                                    <div className="text-xs text-gray-500 whitespace-pre-line">{settings.emailConfig?.signature || '...'}</div>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* ── REPAIR FORM FIELDS ── */}
                {activeTab === 'repair' && (
                    <div className="bg-white p-10 rounded-[3.5rem] shadow-2xl border border-gray-100">
                        <div className="mb-8">
                            <h3 className="text-2xl font-black text-slate-800 uppercase tracking-tighter">Repair Form Custom Fields</h3>
                            <p className="text-gray-400 text-xs font-bold uppercase mt-1">Add extra fields to the repair/engineer section</p>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            {repairCustomKeys.map(key => (
                                <RepairFieldCard key={key} fieldKey={key} settings={settings} updateSettings={updateSettings} typeOptions={FIELD_TYPE_OPTIONS} />
                            ))}
                        </div>
                    </div>
                )}
            </div>

            {/* SLA Drilldown Modal */}
            {slaModal && (
                <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-sm flex items-center justify-center p-4 z-50"
                    onClick={e => e.target === e.currentTarget && setSlaModal(null)}>
                    <div className="bg-white rounded-[2.5rem] w-full max-w-4xl max-h-[85vh] flex flex-col shadow-2xl">
                        <div className="p-6 border-b border-gray-100 flex items-center justify-between flex-shrink-0">
                            <div>
                                <h3 className="font-black text-slate-800 text-lg uppercase tracking-tight">{slaModal.title}</h3>
                                <p className="text-[10px] text-gray-400 font-bold uppercase">{slaModal.logs?.length || 0} records</p>
                            </div>
                            <button onClick={() => setSlaModal(null)}
                                className="w-10 h-10 rounded-full bg-gray-100 hover:bg-red-500 hover:text-white font-black text-gray-400 transition-all flex items-center justify-center text-lg">✕</button>
                        </div>
                        <div className="overflow-auto flex-1">
                            <table className="w-full text-left">
                                <thead className="bg-slate-900 text-white sticky top-0">
                                    <tr>
                                        <th className="p-3 text-[9px] font-black uppercase tracking-widest">OM Ref</th>
                                        <th className="p-3 text-[9px] font-black uppercase tracking-widest">Serial No</th>
                                        <th className="p-3 text-[9px] font-black uppercase tracking-widest">Item</th>
                                        <th className="p-3 text-[9px] font-black uppercase tracking-widest">Location</th>
                                        <th className="p-3 text-[9px] font-black uppercase tracking-widest">Job Type</th>
                                        <th className="p-3 text-[9px] font-black uppercase tracking-widest">Logged Date &amp; Time</th>
                                        <th className="p-3 text-[9px] font-black uppercase tracking-widest">Elapsed</th>
                                        <th className="p-3 text-[9px] font-black uppercase tracking-widest">Target</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-50">
                                    {(slaModal.logs || []).map((log, i) => {
                                        const over = log.slaHours > log.slaTarget;
                                        const warn = !over && log.slaHours >= (log.slaTarget * 0.8);
                                        return (
                                            <tr key={log._id || i} className="hover:bg-slate-50 transition-colors">
                                                <td className="p-3 font-black text-blue-600 text-xs">{log.oneZeroRef || '—'}</td>
                                                <td className="p-3 font-mono text-xs text-slate-700">{log.serialNo || '—'}</td>
                                                <td className="p-3 text-xs text-gray-600 font-bold">{log.item} {log.model}</td>
                                                <td className="p-3 text-xs text-gray-500 font-bold">{log.location || '—'}</td>
                                                <td className="p-3 text-xs text-gray-500 font-bold">{log.jobType || '—'}</td>
                                                <td className="p-3 text-xs text-gray-400 font-bold">
                                                    {log.loggedDate || '—'}
                                                    {log.loggedTime && <span className="ml-1 text-blue-400 font-black">{log.loggedTime}</span>}
                                                </td>
                                                <td className="p-3">
                                                    <span className={`px-2 py-1 rounded-full text-[9px] font-black ${over ? 'bg-red-100 text-red-700' : warn ? 'bg-amber-100 text-amber-700' : 'bg-green-100 text-green-700'}`}>
                                                        {fmtHours(log.slaHours)}
                                                    </span>
                                                </td>
                                                <td className="p-3 text-xs text-gray-400 font-bold">{fmtHours(log.slaTarget)}</td>
                                            </tr>
                                        );
                                    })}
                                    {(!slaModal.logs || slaModal.logs.length === 0) && (
                                        <tr><td colSpan="8" className="p-10 text-center text-gray-300 font-black uppercase">No Records</td></tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

// ── SUB-COMPONENTS ────────────────────────────────────────────────────────────

const StatCard = ({ label, val, border, icon, active }) => {
    const borders = { blue: 'border-blue-600', red: 'border-red-500', amber: 'border-amber-500', green: 'border-green-500' };
    const actives = { blue: '', red: 'bg-red-50', amber: 'bg-amber-50', green: '' };
    return (
        <div className={`p-6 rounded-[2rem] shadow-lg border-b-8 transition-all ${borders[border]} ${active ? actives[border] + ' scale-105 shadow-2xl' : 'bg-white'}`}>
            <div className="flex justify-between items-start">
                <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest">{label}</p>
                <span className="text-xl">{icon}</span>
            </div>
            <h3 className="text-3xl font-black text-slate-800 mt-1 leading-none">{val}</h3>
            {(border === 'red' || border === 'amber') && (
                <p className="text-[8px] font-black text-gray-300 uppercase mt-2">Click to view list</p>
            )}
        </div>
    );
};

const Toggle = ({ value, onChange }) => (
    <button onClick={() => onChange(!value)}
        className={`w-12 h-6 rounded-full relative transition-all shadow-inner flex-shrink-0 ${value ? 'bg-green-500' : 'bg-gray-300'}`}>
        <div className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-all shadow-md ${value ? 'left-7' : 'left-1'}`}></div>
    </button>
);

const LabelInput = ({ value, onChange }) => (
    <div>
        <label className="text-[9px] font-bold text-slate-500 uppercase ml-1 block mb-1">Display Label</label>
        <input className="w-full bg-white border-2 border-slate-100 p-3 rounded-xl font-bold text-xs outline-none focus:border-blue-500 transition-all"
            value={value || ''} onChange={(e) => onChange(e.target.value)} placeholder="Rename Field..." />
    </div>
);

const SectionSelect = ({ value, onChange }) => (
    <div>
        <label className="text-[9px] font-bold text-slate-500 uppercase ml-1 block mb-1">Placement Section</label>
        <select className="w-full bg-blue-50/50 border-2 border-blue-50 p-3 rounded-xl font-black text-[10px] uppercase text-blue-900 outline-none focus:border-blue-300"
            value={value || 'section3'} onChange={(e) => onChange(e.target.value)}>
            <option value="section1">1. System References</option>
            <option value="section2">2. Hardware Details</option>
            <option value="section3">3. Custom & Assignment</option>
            <option value="section4">4. Additional Info (Problem)</option>
        </select>
    </div>
);

const FixedFieldCard = ({ fieldKey, settings, updateSettings }) => (
    <div className="p-6 bg-slate-50 rounded-[2rem] flex flex-col gap-4 border border-slate-100 hover:border-blue-200 transition-all shadow-sm">
        <div className="flex justify-between items-center">
            <div>
                <span className="text-[9px] font-black text-gray-400 uppercase tracking-[0.2em]">Fixed Field</span>
                <p className="text-xs font-black text-blue-900">{fieldKey}</p>
            </div>
            <Toggle value={settings.visibleFields[fieldKey]}
                onChange={(v) => updateSettings({ ...settings, visibleFields: { ...settings.visibleFields, [fieldKey]: v } })} />
        </div>
        <LabelInput value={settings.fieldLabels[fieldKey]}
            onChange={(v) => updateSettings({ ...settings, fieldLabels: { ...settings.fieldLabels, [fieldKey]: v } })} />
        <SectionSelect value={settings.fieldSections[fieldKey]}
            onChange={(v) => updateSettings({ ...settings, fieldSections: { ...settings.fieldSections, [fieldKey]: v } })} />
    </div>
);

const CustomFieldCard = ({ fieldKey, settings, updateSettings, typeOptions }) => (
    <div className="p-6 bg-white rounded-[2rem] flex flex-col gap-4 border-2 border-slate-100 hover:border-blue-300 transition-all shadow-md">
        <div className="flex justify-between items-center">
            <div>
                <span className="text-[9px] font-black text-blue-400 uppercase tracking-[0.2em]">Custom Field</span>
                <p className="text-xs font-black text-blue-900">{fieldKey}</p>
            </div>
            <Toggle value={settings.visibleFields[fieldKey]}
                onChange={(v) => updateSettings({ ...settings, visibleFields: { ...settings.visibleFields, [fieldKey]: v } })} />
        </div>
        <LabelInput value={settings.fieldLabels[fieldKey]}
            onChange={(v) => updateSettings({ ...settings, fieldLabels: { ...settings.fieldLabels, [fieldKey]: v } })} />
        <SectionSelect value={settings.fieldSections[fieldKey]}
            onChange={(v) => updateSettings({ ...settings, fieldSections: { ...settings.fieldSections, [fieldKey]: v } })} />
        <div>
            <label className="text-[9px] font-bold text-slate-500 uppercase ml-1 block mb-2">Input Type</label>
            <div className="grid grid-cols-2 gap-2">
                {typeOptions.map(opt => (
                    <button key={opt.value}
                        onClick={() => updateSettings({ ...settings, fieldTypes: { ...settings.fieldTypes, [fieldKey]: opt.value } })}
                        className={`p-2 rounded-xl text-[10px] font-black border-2 transition-all ${
                            (settings.fieldTypes?.[fieldKey] || 'text') === opt.value
                                ? 'bg-blue-600 text-white border-blue-600 shadow-md'
                                : 'bg-gray-50 text-gray-500 border-gray-100 hover:border-blue-300'
                        }`}>
                        {opt.label}
                    </button>
                ))}
            </div>
        </div>
    </div>
);

const REPAIR_SECTIONS = [
    { value: 'section1', label: '1. Engineer & Assignment' },
    { value: 'section2', label: '2. Completion Details'    },
    { value: 'section3', label: '3. Onloan Details'        },
    { value: 'section4', label: '4. Additional Info'       },
];

const RepairFieldCard = ({ fieldKey, settings, updateSettings, typeOptions }) => (
    <div className="p-6 bg-white rounded-[2rem] flex flex-col gap-4 border-2 border-orange-100 hover:border-orange-300 transition-all shadow-md">
        <div className="flex justify-between items-center">
            <div>
                <span className="text-[9px] font-black text-orange-400 uppercase tracking-[0.2em]">Repair Custom Field</span>
                <p className="text-xs font-black text-slate-800">{fieldKey}</p>
            </div>
            <Toggle value={settings.repairVisibleFields?.[fieldKey] || false}
                onChange={(v) => updateSettings({ ...settings, repairVisibleFields: { ...(settings.repairVisibleFields || {}), [fieldKey]: v } })} />
        </div>
        <div>
            <label className="text-[9px] font-bold text-slate-500 uppercase ml-1 block mb-1">Display Label</label>
            <input className="w-full bg-orange-50 border-2 border-orange-100 p-3 rounded-xl font-bold text-xs outline-none focus:border-orange-400 transition-all"
                value={settings.repairFieldLabels?.[fieldKey] || ''}
                onChange={(e) => updateSettings({ ...settings, repairFieldLabels: { ...(settings.repairFieldLabels || {}), [fieldKey]: e.target.value } })}
                placeholder="Rename Field..." />
        </div>
        <div>
            <label className="text-[9px] font-bold text-slate-500 uppercase ml-1 block mb-1">Placement Section</label>
            <select className="w-full bg-orange-50 border-2 border-orange-100 p-3 rounded-xl font-black text-[10px] uppercase text-orange-900 outline-none focus:border-orange-400 transition-all"
                value={settings.repairFieldSections?.[fieldKey] || 'section4'}
                onChange={(e) => updateSettings({ ...settings, repairFieldSections: { ...(settings.repairFieldSections || {}), [fieldKey]: e.target.value } })}>
                {REPAIR_SECTIONS.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
        </div>
        <div>
            <label className="text-[9px] font-bold text-slate-500 uppercase ml-1 block mb-2">Input Type</label>
            <div className="grid grid-cols-2 gap-2">
                {typeOptions.map(opt => (
                    <button key={opt.value}
                        onClick={() => updateSettings({ ...settings, repairFieldTypes: { ...(settings.repairFieldTypes || {}), [fieldKey]: opt.value } })}
                        className={`p-2 rounded-xl text-[10px] font-black border-2 transition-all ${
                            (settings.repairFieldTypes?.[fieldKey] || 'text') === opt.value
                                ? 'bg-orange-500 text-white border-orange-500 shadow-md'
                                : 'bg-gray-50 text-gray-500 border-gray-100 hover:border-orange-300'
                        }`}>
                        {opt.label}
                    </button>
                ))}
            </div>
        </div>
    </div>
);

export default AdminPortal;