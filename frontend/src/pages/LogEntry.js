import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { io } from 'socket.io-client';
import BACKEND_URL from '../config';

const socket = io(BACKEND_URL, {
    transports: ['websocket', 'polling'],
    reconnectionAttempts: 5,
    reconnectionDelay: 1000
});

const API_BASE = `${BACKEND_URL}/api`;

// ─── Device History Modal ─────────────────────────────────────────────────────
const DeviceHistoryModal = ({ history, serialNo, onClose }) => {
    const statusColor = (s = '') => {
        const sl = s.toLowerCase();
        if (sl === 'completed') return 'bg-green-100 text-green-700';
        if (sl === 'onloan')    return 'bg-amber-100 text-amber-700';
        return 'bg-red-100 text-red-700';
    };
    return (
        <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-md flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-[3rem] max-w-3xl w-full max-h-[85vh] overflow-y-auto shadow-2xl border-t-8 border-purple-600">
                <div className="p-8">
                    <div className="flex justify-between items-start mb-6 border-b pb-4">
                        <div>
                            <h3 className="text-2xl font-black text-slate-800 uppercase tracking-tighter">Device History</h3>
                            <p className="text-purple-600 font-mono font-bold mt-1">Serial: {serialNo}</p>
                            <p className="text-gray-400 text-[10px] font-bold uppercase">{history.length} service record{history.length !== 1 ? 's' : ''} found</p>
                        </div>
                        <button onClick={onClose} className="bg-gray-100 hover:bg-red-500 hover:text-white p-2 rounded-full transition-all text-gray-400">
                            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"/></svg>
                        </button>
                    </div>
                    {history.length === 0 ? (
                        <div className="text-center py-16 text-gray-300 font-black uppercase text-xl">No History Found</div>
                    ) : (
                        <div className="space-y-4">
                            {history.map((log, idx) => (
                                <div key={log._id} className="border-2 border-slate-100 rounded-[1.5rem] p-5 hover:border-purple-200 transition-all">
                                    <div className="flex justify-between items-start flex-wrap gap-3 mb-3">
                                        <div>
                                            <span className="text-[9px] font-black text-gray-400 uppercase">#{history.length - idx} Record</span>
                                            <p className="font-black text-blue-600 text-sm">{log.oneZeroRef || '—'}</p>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase ${statusColor(log.status)}`}>{log.status}</span>
                                            <span className="text-[10px] text-gray-400 font-bold">{fmtDate(log.loggedDate)}</span>
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-2 md:grid-cols-3 gap-2 mb-3">
                                        {[['Item',log.item],['Brand',log.brandName],['Model',log.model],['Location',log.location],['Job Type',log.jobType],['Assigned',log.assigned]].map(([l,v]) => v ? (
                                            <div key={l} className="bg-slate-50 rounded-lg p-2">
                                                <p className="text-[8px] font-black text-gray-400 uppercase">{l}</p>
                                                <p className="font-bold text-slate-700 text-xs truncate">{v}</p>
                                            </div>
                                        ) : null)}
                                    </div>
                                    {log.problem && (
                                        <div className="p-3 bg-red-50 rounded-xl mb-2">
                                            <p className="text-[9px] font-black text-red-400 uppercase mb-1">Problem Reported</p>
                                            <p className="text-xs text-slate-600 font-bold">{log.problem}</p>
                                        </div>
                                    )}
                                    {log.repairing?.engineerComment && (
                                        <div className="p-3 bg-green-50 rounded-xl mb-2">
                                            <p className="text-[9px] font-black text-green-600 uppercase mb-1">Engineer Comment</p>
                                            <p className="text-xs text-slate-600 font-bold">{log.repairing.engineerComment}</p>
                                        </div>
                                    )}
                                    {(log.repairing?.completedDate || log.repairing?.repairedBy) && (
                                        <div className="flex flex-wrap gap-2">
                                            {log.repairing?.completedDate && <span className="text-[9px] bg-green-100 text-green-700 px-3 py-1 rounded-full font-black uppercase">Completed: {fmtDate(log.repairing.completedDate)}</span>}
                                            {log.repairing?.repairedBy    && <span className="text-[9px] bg-blue-100 text-blue-700 px-3 py-1 rounded-full font-black uppercase">By: {log.repairing.repairedBy}</span>}
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

// ─── Smart Input ──────────────────────────────────────────────────────────────
const SmartInput = ({ type = 'text', value, onChange, placeholder, className }) => (
    <input
        type={type === 'date' ? 'date' : type === 'time' ? 'time' : type === 'number' ? 'number' : 'text'}
        className={className}
        value={value || ''}
        onChange={onChange}
        placeholder={type === 'text' || type === 'number' ? placeholder : undefined}
    />
);

// ─── Serial Auto-Fill ─────────────────────────────────────────────────────────
const autoFillFromSerial = (serial) => {
    if (!serial) return { model: "", item: "", brandName: "" };
    const sn = serial.trim().toUpperCase();
    let model = "", item = "", brand = "";
    if (sn.startsWith("X23")) model = "PLQ 30";
    else if (sn.startsWith("X7Z")) model = "PLQ 35";
    else if (sn.startsWith("G5AY")) model = "PLQ 20";
    else if (/^\d+$/.test(sn) && sn.length === 7) model = "PR2 PLUS";
    else if (sn.startsWith("GM15") || sn.startsWith("GM14")) model = "NEO 50T G5";
    else if (sn.startsWith("GM0M")) model = "NEO 50T G4";
    else if (sn.startsWith("PC2EY")) model = "NEO 50T";
    else if (sn.startsWith("PC1LA")) model = "V530";
    else if (sn.startsWith("4CE")) model = "400 G5";
    else if (sn.startsWith("SGH")) {
        const c = sn.charAt(3);
        if (c==="6") model="400 G3"; else if (c==="7") model="400 G4";
        else if (c==="8") model="400 G5"; else if (c==="9") model="400 G6";
    }
    else if (sn.startsWith("2")) model = "3070 MT";
    else if (sn.startsWith("1")) model = "3060 MT";
    else if (["CG","CH","CF"].some(p => sn.startsWith(p))) model = "3040 MT";
    else if (sn.startsWith("V90")) model = "D19-10";
    else if (sn.startsWith("3CQ")) model = "V194";
    else if (sn.startsWith("CN0")) model = "E1916H";
    if (["PLQ 30","PLQ 35","PLQ 20","PR2 PLUS"].includes(model)) item = "VALIDATOR";
    else if (["NEO 50T G5","NEO 50T G4","NEO 50T","V530","400 G5","400 G3","400 G4","400 G6","3070 MT","3060 MT","3040 MT"].includes(model)) item = "CPU";
    else if (["D19-10","V194","E1916H"].includes(model)) item = "MONITOR";
    if (model.includes("PLQ") || model==="PR2 PLUS") brand = "Olivetti";
    else if (model.includes("NEO") || model.includes("V530") || model==="D19-10") brand = "Lenovo";
    else if (model.includes("400 G") || model==="V194") brand = "HP";
    else if (model.includes("30") || model==="E1916H") brand = "Dell";
    return { model, item, brandName: brand };
};

// ─── Date/Time Display Helpers ───────────────────────────────────────────────
const isExcelSerial   = (v) => v && !isNaN(v) && Number(v) > 1000 && Number(v) < 100000;
const isExcelTimeFrac = (v) => v && !isNaN(v) && Number(v) >= 0 && Number(v) < 1;
const fmtDate = (v) => {
    if (!v) return '—';
    if (isExcelSerial(v)) {
        const date = new Date(Math.round((Number(v) - 25569) * 86400 * 1000));
        const y = date.getUTCFullYear();
        const m = String(date.getUTCMonth() + 1).padStart(2, '0');
        const d = String(date.getUTCDate()).padStart(2, '0');
        return y + '-' + m + '-' + d;
    }
    return v;
};
// eslint-disable-next-line no-unused-vars
const fmtTime = (v) => {
    if (!v) return '—';
    if (isExcelTimeFrac(v)) {
        const totalMinutes = Math.round(Number(v) * 24 * 60);
        const h = String(Math.floor(totalMinutes / 60)).padStart(2, '0');
        const m = String(totalMinutes % 60).padStart(2, '0');
        return h + ':' + m;
    }
    return v;
};

// ─── Main Component ───────────────────────────────────────────────────────────
const LogEntry = () => {
    const [settings, setSettings]       = useState({ visibleFields: {}, fieldLabels: {}, fieldSections: {}, fieldTypes: {} });
    const [deviceHistory, setDeviceHistory] = useState([]);
    const [showHistory, setShowHistory] = useState(false);
    const [historySerial, setHistorySerial] = useState('');
    const [pasteText, setPasteText]     = useState('');

    const defaultForm = {
        customer: "Commercial Bank", jobType: "Warranty",
        oneZeroRef: "", ownerRef: "", vendorRef: "",
        loggedDate: new Date().toISOString().split('T')[0],
        loggedTime: new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }),
        status: "Pending", assigned: "", attendedType: "On-Site",
        serialNo: "", location: "", informedBy: "",
        item: "", brandName: "", model: "", problem: "",
        custom1:"", custom2:"", custom3:"", custom4:"", custom5:"",
        custom6:"", custom7:"", custom8:"", custom9:"", custom10:"",
        repairing: {
            firstTreat:"", resDate:"", resTime:"", onloanSerial:"",
            engineerComment:"", repairedAt:"", repairedBy:"",
            completedDate:"", completedTime:"", slaStatus:"",
            repairCustom1:"", repairCustom2:"", repairCustom3:"", repairCustom4:"", repairCustom5:""
        }
    };
    const [formData, setFormData] = useState(defaultForm);

    const fetchSettings = useCallback(async () => {
        try {
            const res = await axios.get(`${API_BASE}/admin/settings`);
            if (res.data) setSettings(res.data);
        } catch (err) { console.error("Settings fetch error:", err); }
    }, []);

    useEffect(() => {
        fetchSettings();
        socket.on('settings_updated', (newSettings) => setSettings(newSettings));
        return () => socket.off('settings_updated');
    }, [fetchSettings]);

    const fetchDeviceHistory = async (serial) => {
        if (!serial) return;
        try {
            const res = await axios.get(`${API_BASE}/logs/history/${encodeURIComponent(serial)}`);
            setDeviceHistory(res.data);
        } catch {
            setDeviceHistory([]);
        }
        setHistorySerial(serial);
        setShowHistory(true);
    };

    const handleSerialChange = (e) => {
        const sn = e.target.value;
        const { model, item, brandName } = autoFillFromSerial(sn);
        const upper = sn.trim().toUpperCase();
        const isWarranty = upper.startsWith('GM') || upper.startsWith('PC2');
        setFormData(prev => ({
            ...prev,
            serialNo: sn,
            model: model || prev.model,
            item: item || prev.item,
            brandName: brandName || prev.brandName,
            ...(isWarranty ? { jobType: 'Warranty' } : {})
        }));
    };

    const handleSerialBlur = async () => {
        if (!formData.serialNo) return;
        try {
            const res = await axios.get(`${API_BASE}/logs/inventory/${encodeURIComponent(formData.serialNo)}`);
            if (res.data) setFormData(prev => ({
                ...prev,
                item: res.data.item || prev.item,
                brandName: res.data.brandName || prev.brandName,
                model: res.data.model || prev.model
            }));
        } catch { /* no previous record — silent */ }
    };

    const handlePaste = (e) => {
        const text = e.target.value;
        setPasteText(text);
        const omMatch     = text.match(/Your reference number is\s*(OM\d+)/i);
        const sentMatch   = text.match(/Sent:\s*([A-Za-z]+,\s*[A-Za-z]+\s*\d{1,2},\s*\d{4}\s*\d{1,2}:\d{2})/i);
        const serialMatch = text.match(/Asset\/Serial Number:\s*([^\n\r]+)/i);
        const locMatch    = text.match(/Branch \/ Department:\s*([^\n\r]+)/i);
        const infMatch    = text.match(/Informed By:\s*([^\n\r]+)/i);
        const probMatch   = text.match(/Comments:\s*([\s\S]*?)(?=Best Regards|$)/i);
        const vendorMatch = text.match(/Subject:.*?\|\s*(\d+)/i);
        let extDate = formData.loggedDate, extTime = formData.loggedTime;
        if (sentMatch) {
            const d = new Date(sentMatch[1].trim());
            if (!isNaN(d)) {
                extDate = d.toISOString().split('T')[0];
                extTime = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false });
            }
        }
        const sn = serialMatch ? serialMatch[1].trim() : formData.serialNo;
        const { model, item, brandName } = autoFillFromSerial(sn);
        setFormData(prev => ({
            ...prev,
            oneZeroRef: omMatch     ? omMatch[1].trim()     : prev.oneZeroRef,
            vendorRef:  vendorMatch ? vendorMatch[1].trim() : prev.vendorRef,
            loggedDate: extDate, loggedTime: extTime, serialNo: sn,
            location:   locMatch  ? locMatch[1].trim()  : prev.location,
            informedBy: infMatch  ? infMatch[1].trim()  : prev.informedBy,
            problem:    probMatch ? probMatch[1].trim()  : prev.problem,
            model: model || prev.model, item: item || prev.item, brandName: brandName || prev.brandName
        }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            const res = await axios.post(`${API_BASE}/logs/add`, formData);
            if (res.status === 201 || res.data._id) {
                alert("✅ Log Saved Successfully!");
                setFormData(defaultForm);
                setPasteText('');
            }
        } catch { alert("❌ Error saving log."); }
    };

    const renderField = (key, sectionId) => {
        if (!settings.visibleFields?.[key]) return null;
        if (settings.fieldSections?.[key] !== sectionId) return null;
        const label     = settings.fieldLabels[key] || key;
        const fieldType = settings.fieldTypes?.[key] || 'text';
        const baseClass = "w-full border-2 border-gray-100 p-2 rounded text-sm focus:border-blue-500 outline-none";
        if (key === 'jobType') {
            return (
                <div key={key} className="flex flex-col">
                    <label className="block text-[10px] font-bold text-gray-500 mb-1 uppercase tracking-wider">{label}</label>
                    <select className={baseClass + " font-bold"} value={formData.jobType} onChange={(e) => setFormData({ ...formData, jobType: e.target.value })}>
                        <option value="Warranty">Warranty</option>
                        <option value="Maintain">Maintain</option>
                    </select>
                </div>
            );
        }
        return (
            <div key={key} className="flex flex-col">
                <label className="block text-[10px] font-bold text-gray-500 mb-1 uppercase tracking-wider">
                    {label}
                    {fieldType !== 'text' && <span className="ml-2 text-[8px] bg-blue-100 text-blue-600 px-2 py-0.5 rounded-full font-black uppercase">{fieldType}</span>}
                </label>
                <SmartInput type={fieldType} className={baseClass} value={formData[key] || ''} onChange={(e) => setFormData({ ...formData, [key]: e.target.value })} placeholder={`Enter ${label}...`} />
            </div>
        );
    };

    const renderSectionFields = (sectionId) => {
        if (!settings.visibleFields) return null;
        return Object.keys(settings.visibleFields).map(key => renderField(key, sectionId));
    };

    return (
        <div className="max-w-6xl mx-auto bg-white p-8 rounded-[3rem] shadow-2xl border-t-8 border-blue-900 my-10 font-sans">

            {/* Email auto-fill */}
            <div className="mb-8 p-5 bg-green-50 rounded-2xl border-2 border-dashed border-green-300">
                <label className="block text-green-800 font-black mb-2 uppercase text-[10px] tracking-widest italic">📋 Auto-Fill Form (Paste Email Content):</label>
                <textarea className="w-full h-32 p-4 border-2 border-white rounded-xl focus:border-green-500 outline-none text-sm shadow-inner"
                    placeholder="Paste email content here..." value={pasteText} onChange={handlePaste}></textarea>
            </div>

            {/* Header */}
            <div className="flex justify-between items-end mb-8 border-b pb-4">
                <div>
                    <h2 className="text-3xl font-black text-blue-900 uppercase tracking-tighter leading-none">New Service Request</h2>
                    <p className="text-gray-400 text-[10px] font-bold uppercase mt-2">Commercial Bank Maintenance Log</p>
                </div>
                <div className="text-right text-blue-800 font-black text-xl">{formData.customer}</div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-8">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-8">

                    {/* Section 1 */}
                    <div className="space-y-4 border-r pr-4 border-gray-50">
                        <h3 className="text-[10px] font-black text-blue-600 uppercase tracking-widest border-b pb-2 mb-4 italic">1. System References</h3>
                        <div>
                            <label className="block text-[10px] font-black text-blue-900 mb-1 uppercase italic tracking-wider">1Zero Ref (OM Number)</label>
                            <input type="text" className="w-full border-2 border-blue-200 p-2 rounded-xl bg-blue-50 font-black text-blue-900 focus:ring-2 focus:ring-blue-400 outline-none"
                                value={formData.oneZeroRef} onChange={(e) => setFormData({ ...formData, oneZeroRef: e.target.value })} required />
                        </div>
                        {renderSectionFields('section1')}
                    </div>

                    {/* Section 2 */}
                    <div className="space-y-4 border-r pr-4 border-gray-50">
                        <h3 className="text-[10px] font-black text-amber-600 uppercase tracking-widest border-b pb-2 mb-4 italic">2. Hardware Details</h3>
                        <div className="bg-amber-50 p-4 rounded-2xl border border-amber-100 shadow-sm">
                            <label className="block text-[10px] font-black text-amber-700 mb-1 uppercase tracking-widest text-center">Serial Number</label>
                            <input type="text" className="w-full border-2 border-amber-300 p-2 rounded-lg font-mono font-bold text-amber-900 text-center outline-none"
                                value={formData.serialNo} onChange={handleSerialChange} onBlur={handleSerialBlur} required />
                            {formData.serialNo && (
                                <button type="button" onClick={() => fetchDeviceHistory(formData.serialNo)}
                                    className="w-full mt-2 bg-purple-600 hover:bg-purple-800 text-white text-[10px] font-black uppercase py-2 rounded-lg transition-all">
                                    🕐 View Device History
                                </button>
                            )}
                        </div>
                        <div className="grid grid-cols-1 gap-2">
                            <input placeholder="Item"  className="w-full border border-gray-100 p-2 rounded-lg text-sm bg-gray-50/50 font-bold text-slate-600" value={formData.item}      onChange={(e) => setFormData({ ...formData, item: e.target.value })} />
                            <input placeholder="Brand" className="w-full border border-gray-100 p-2 rounded-lg text-sm bg-gray-50/50 font-bold text-slate-600" value={formData.brandName} onChange={(e) => setFormData({ ...formData, brandName: e.target.value })} />
                            <input placeholder="Model" className="w-full border border-gray-100 p-2 rounded-lg text-sm bg-gray-50/50 font-bold text-slate-600" value={formData.model}     onChange={(e) => setFormData({ ...formData, model: e.target.value })} />
                        </div>
                        {renderSectionFields('section2')}
                    </div>

                    {/* Section 3 */}
                    <div className="space-y-4">
                        <h3 className="text-[10px] font-black text-green-600 uppercase tracking-widest border-b pb-2 mb-4 italic">3. Custom & Assignment</h3>
                        {renderSectionFields('section3')}
                        <div className="p-4 bg-slate-900 rounded-2xl text-white shadow-xl space-y-3">
                            <div className="grid grid-cols-2 gap-2">
                                <div>
                                    <label className="block text-[9px] font-black text-blue-300 uppercase">Date</label>
                                    <input type="date" className="w-full bg-slate-800 border-none text-white font-bold p-2 rounded-lg text-xs" value={formData.loggedDate} onChange={(e) => setFormData({ ...formData, loggedDate: e.target.value })} />
                                </div>
                                <div>
                                    <label className="block text-[9px] font-black text-blue-300 uppercase">Time</label>
                                    <input type="time" className="w-full bg-slate-800 border-none text-white font-bold p-2 rounded-lg text-xs" value={formData.loggedTime} onChange={(e) => setFormData({ ...formData, loggedTime: e.target.value })} />
                                </div>
                            </div>
                        </div>
                        <select className="w-full border-2 border-gray-100 p-2 rounded-xl font-black text-blue-900 text-xs"
                            value={formData.status} onChange={(e) => setFormData({ ...formData, status: e.target.value })}>
                            <option value="Pending">Pending</option>
                            <option value="Onloan">Onloan</option>
                            <option value="Completed">Completed</option>
                        </select>
                    </div>
                </div>

                {/* Section 4 */}
                <div className="space-y-4 bg-gray-50 p-6 rounded-[2rem] border-2 border-dashed border-gray-200">
                    <h3 className="text-[10px] font-black text-purple-600 uppercase tracking-widest">4. Additional Info</h3>
                    {renderSectionFields('section4')}
                    {settings.visibleFields?.problem && !settings.fieldSections?.problem && (
                        <textarea className="w-full border-none rounded-2xl h-32 p-5 shadow-lg outline-none text-sm"
                            placeholder="Problem description..." value={formData.problem} onChange={(e) => setFormData({ ...formData, problem: e.target.value })}></textarea>
                    )}
                </div>

                <div className="flex justify-center pt-6">
                    <button type="submit" className="bg-blue-900 hover:bg-black text-white px-32 py-5 rounded-2xl font-black text-lg shadow-2xl transition-all uppercase tracking-widest active:scale-95">
                        Submit Log Entry
                    </button>
                </div>
            </form>

            {showHistory && <DeviceHistoryModal history={deviceHistory} serialNo={historySerial} onClose={() => setShowHistory(false)} />}
        </div>
    );
};

export default LogEntry;