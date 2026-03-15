import React, { useState, useEffect, useCallback } from 'react';
import * as XLSX from 'xlsx';
import axios from 'axios';
import { io } from 'socket.io-client';
import BACKEND_URL from '../config';

const socket = io(BACKEND_URL, {
    transports: ['websocket', 'polling'],
    reconnectionAttempts: 5,
    reconnectionDelay: 1000
});

const API_BASE = `${BACKEND_URL}/api`;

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

// ─── Device History Modal ─────────────────────────────────────────────────────
const DeviceHistoryModal = ({ history, serialNo, onClose }) => {
    const statusColor = (s = '') => {
        const sl = s.toLowerCase();
        if (sl === 'completed') return 'bg-green-100 text-green-700';
        if (sl === 'onloan')    return 'bg-amber-100 text-amber-700';
        return 'bg-red-100 text-red-700';
    };
    return (
        <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-md flex items-center justify-center p-4 z-[60]">
            <div className="bg-white rounded-[3rem] max-w-3xl w-full max-h-[85vh] overflow-y-auto shadow-2xl border-t-8 border-purple-600">
                <div className="p-8">
                    <div className="flex justify-between items-start mb-6 border-b pb-4">
                        <div>
                            <h3 className="text-2xl font-black text-slate-800 uppercase tracking-tighter">Device Repair History</h3>
                            <p className="text-purple-600 font-mono font-bold mt-1">Serial: {serialNo}</p>
                            <p className="text-gray-400 text-[10px] font-bold uppercase">{history.length} service record{history.length !== 1 ? 's' : ''}</p>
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
                                    {log.problem && <div className="p-3 bg-red-50 rounded-xl mb-2"><p className="text-[9px] font-black text-red-400 uppercase mb-1">Problem</p><p className="text-xs text-slate-600 font-bold">{log.problem}</p></div>}
                                    {log.repairing?.engineerComment && <div className="p-3 bg-green-50 rounded-xl mb-2"><p className="text-[9px] font-black text-green-600 uppercase mb-1">Engineer Comment</p><p className="text-xs text-slate-600 font-bold">{log.repairing.engineerComment}</p></div>}
                                    {(log.repairing?.completedDate || log.repairing?.repairedBy) && (
                                        <div className="flex flex-wrap gap-2">
                                            {log.repairing?.completedDate && <span className="text-[9px] bg-green-100 text-green-700 px-3 py-1 rounded-full font-black uppercase">Completed: {fmtDate(log.repairing.completedDate)}</span>}
                                            {log.repairing?.repairedBy    && <span className="text-[9px] bg-blue-100 text-blue-700 px-3 py-1 rounded-full font-black uppercase">By: {log.repairing.repairedBy}</span>}
                                            {log.repairing?.slaStatus     && <span className="text-[9px] bg-purple-100 text-purple-700 px-3 py-1 rounded-full font-black uppercase">SLA: {log.repairing.slaStatus}</span>}
                                            {log.repairing?.onloanSerial  && <span className="text-[9px] bg-amber-100 text-amber-700 px-3 py-1 rounded-full font-black uppercase">Onloan SN: {log.repairing.onloanSerial}</span>}
                                            {log.repairing?.resDate       && <span className="text-[9px] bg-amber-100 text-amber-700 px-3 py-1 rounded-full font-black uppercase">Onloan Date: {fmtDate(log.repairing.resDate)}</span>}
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
        className={className} value={value || ''} onChange={onChange}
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

// ─── Field Service Report Print Modal ────────────────────────────────────────
// eslint-disable-next-line no-unused-vars
const ENGINEERS = ["Tharindu","Rukshan","Ashen","Dulan","Ruchira","Shenal","Akilan","Kanishka","Anita","Sulakshan","Thevindu","Vikasitha","Musanik","Malisha","Deneth","Sudeeptha","Dilshan","Kaveesh","Eranda"];

const FieldServiceReport = ({ log, onClose }) => {
    const [d, setD] = React.useState(() => {
        const up = v => (v || '').toUpperCase();
        return {
            customer:      'COMMERCIAL BANK',
            contactPerson: up(log.informedBy),
            location:      up(log.location),
            telephone:     '',
            refNo:         up(log.oneZeroRef),
            date:          log.loggedDate || '',
            jobType:       up(log.jobType),
            engineer:      up(log.repairing?.repairedBy),
            item:          up(`${log.item || ''} ${log.brandName ? '('+log.brandName+')' : ''}`.trim()),
            model:         up(log.model),
            serialNo:      up(log.serialNo),
            faultDesc:     up(log.problem),
            remark:        '',
            completedDate: '', timeIn: '', timeOut: '',
            engReturned: false, engInspected: false, engWorkshop: false, engServiced: false,
            jobDiscontinued: false, jobPending: false, jobOnloan: false, jobCompleted: false,
            svcExcellent: false, svcVeryGood: false, svcGood: false, svcSatisfactory: false, svcPoor: false,
            customerCommence: '',
        };
    });

    const upd = (k, v) => {
        const noUp = ['completedDate','timeIn','timeOut','date'];
        setD(prev => ({ ...prev, [k]: noUp.includes(k) ? v : (typeof v === 'string' ? v.toUpperCase() : v) }));
    };

    const CB = ({ name, label }) => (
        <label className="flex items-center gap-2 mb-1 cursor-pointer select-none no-print">
            <div onClick={() => upd(name, !d[name])}
                className={`w-4 h-4 border border-gray-400 flex-shrink-0 flex items-center justify-center cursor-pointer ${d[name] ? 'bg-blue-600 border-blue-600' : ''}`}>
                {d[name] && <span className="text-white text-[10px] font-black leading-none">✓</span>}
            </div>
            <span className="text-sm text-gray-600">{label}</span>
        </label>
    );

    const handlePrint = () => window.print();
    const [offset, setOffset] = React.useState({ x: 0, y: 0 });

    const pos = (top, left) => ({
        position: 'absolute',
        top:  `${top  + offset.y}mm`,
        left: `${left + offset.x}mm`,
        fontSize: '11px',
        fontFamily: 'Courier New, monospace',
        fontWeight: 'bold',
        background: 'transparent',
        border: 'none',
        outline: 'none',
        padding: 0,
        margin: 0,
        lineHeight: 1,
        color: '#000',
    });

    return (
        <div className="fixed inset-0 bg-slate-900/90 backdrop-blur-md flex z-[70]" style={{overflowY:'auto'}}>
            <style>{`
                @media print {
                    body > * { display: none !important; }
                    #fsr-print-area {
                        display: block !important;
                        position: fixed !important;
                        top: 0; left: 0;
                        width: 210mm;
                        height: 297mm;
                        margin: 0; padding: 0;
                        background: transparent !important;
                    }
                    .no-print { display: none !important; }
                    @page { margin: 0; size: A4; }
                }
            `}</style>

            {/* Sidebar */}
            <div className="no-print w-72 flex-shrink-0 bg-slate-900 p-6 flex flex-col gap-4 sticky top-0 h-screen overflow-y-auto">
                <h3 className="text-white font-black uppercase text-sm tracking-widest border-b border-slate-700 pb-3">🖨 FSR Print</h3>
                <p className="text-slate-400 text-[10px] font-bold leading-relaxed">Values will print on top of your pre-printed form. Use offset controls to align precisely.</p>

                <button onClick={handlePrint}
                    className="w-full bg-blue-600 hover:bg-blue-400 text-white py-3 rounded-2xl font-black uppercase text-xs tracking-widest shadow-2xl transition-all active:scale-95">
                    🖨 Print
                </button>
                <button onClick={onClose}
                    className="w-full bg-slate-700 hover:bg-red-600 text-white py-3 rounded-2xl font-black uppercase text-xs transition-all">
                    ✕ Close
                </button>

                {/* Position offset */}
                <div className="border-t border-slate-700 pt-4 space-y-3">
                    <p className="text-slate-400 text-[9px] uppercase font-black tracking-widest">Position Offset (mm)</p>
                    <div className="grid grid-cols-2 gap-2">
                        <div>
                            <label className="text-[9px] text-slate-400 block mb-1">← → X</label>
                            <input type="number" value={offset.x} onChange={e => setOffset(o => ({...o, x: parseFloat(e.target.value)||0}))}
                                className="w-full bg-slate-800 text-white text-xs p-2 rounded-xl border border-slate-600 outline-none" />
                        </div>
                        <div>
                            <label className="text-[9px] text-slate-400 block mb-1">↑ ↓ Y</label>
                            <input type="number" value={offset.y} onChange={e => setOffset(o => ({...o, y: parseFloat(e.target.value)||0}))}
                                className="w-full bg-slate-800 text-white text-xs p-2 rounded-xl border border-slate-600 outline-none" />
                        </div>
                    </div>
                    <p className="text-slate-500 text-[8px]">Positive X = right, Positive Y = down</p>
                </div>

                {/* Quick edits */}
                <div className="border-t border-slate-700 pt-4 space-y-3">
                    <p className="text-slate-400 text-[9px] uppercase font-black tracking-widest">Edit Fields</p>
                    {[
                        {l:'Contact Person', n:'contactPerson'},
                        {l:'Telephone',      n:'telephone'},
                        {l:'Engineer',       n:'engineer'},
                        {l:'Date',           n:'date'},
                        {l:'Time In',        n:'timeIn'},
                        {l:'Time Out',       n:'timeOut'},
                        {l:'Remark',         n:'remark'},
                    ].map(({l,n}) => (
                        <div key={n}>
                            <label className="text-[9px] text-slate-400 uppercase font-bold block mb-1">{l}</label>
                            <input value={d[n]} onChange={e => upd(n, e.target.value)}
                                className="w-full bg-slate-800 text-white text-xs p-2 rounded-xl border border-slate-600 outline-none" />
                        </div>
                    ))}
                </div>

                {/* Checkboxes */}
                <div className="border-t border-slate-700 pt-4 space-y-2">
                    <p className="text-slate-400 text-[9px] uppercase font-black tracking-widest">Engineer Actions</p>
                    <CB name="engReturned"  label="Returned"          />
                    <CB name="engInspected" label="Inspected"         />
                    <CB name="engWorkshop"  label="Taken to Workshop" />
                    <CB name="engServiced"  label="Serviced"          />
                    <p className="text-slate-400 text-[9px] uppercase font-black tracking-widest mt-3">Job Status</p>
                    <CB name="jobDiscontinued" label="Discontinued"     />
                    <CB name="jobPending"      label="Pending"          />
                    <CB name="jobOnloan"       label="Given an on loan" />
                    <CB name="jobCompleted"    label="Completed"        />
                    <p className="text-slate-400 text-[9px] uppercase font-black tracking-widest mt-3">Service Rating</p>
                    <CB name="svcExcellent"    label="Excellent"    />
                    <CB name="svcVeryGood"     label="Very Good"    />
                    <CB name="svcGood"         label="Good"         />
                    <CB name="svcSatisfactory" label="Satisfactory" />
                    <CB name="svcPoor"         label="Poor"         />
                </div>
            </div>

            {/* Preview — A4 white page simulating pre-printed form */}
            <div className="flex-1 overflow-auto p-8 flex justify-center items-start" style={{background:'#888'}}>
                <div style={{position:'relative', width:'210mm', minHeight:'297mm', background:'white', boxShadow:'0 4px 40px rgba(0,0,0,0.4)'}}>

                    {/* Faint guide text (no-print) showing field labels for alignment */}
                    <div className="no-print" style={{position:'absolute',top:0,left:0,width:'100%',height:'100%',opacity:0.08,fontSize:'9px',fontFamily:'Arial',pointerEvents:'none',padding:'38mm 10mm 0 15mm'}}>
                        <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:'2mm 30mm',lineHeight:'8.5mm'}}>
                            <div>Customer :</div><div>Ref. No :</div>
                            <div>Contact Person :</div><div>Date :</div>
                            <div>Location :</div><div>Job Type :</div>
                            <div>Telephone :</div><div>Engineer :</div>
                        </div>
                    </div>

                    {/* ── PRINTABLE DATA VALUES ONLY ── */}
                    <div id="fsr-print-area" style={{position:'absolute',top:0,left:0,width:'100%',height:'100%'}}>

                        {/* Row 1 — Customer / Ref No */}
                        <span style={pos(38.5, 56)}>{d.customer}</span>
                        <span style={pos(38.5, 148)}>{d.refNo}</span>

                        {/* Row 2 — Contact Person / Date */}
                        <span style={pos(46.5, 56)}>{d.contactPerson}</span>
                        <span style={pos(46.5, 148)}>{d.date}</span>

                        {/* Row 3 — Location / Job Type */}
                        <span style={pos(54.5, 56)}>{d.location}</span>
                        <span style={pos(54.5, 148)}>{d.jobType}</span>

                        {/* Row 4 — Telephone / Engineer */}
                        <span style={pos(62.5, 56)}>{d.telephone}</span>
                        <span style={pos(62.5, 148)}>{d.engineer}</span>

                        {/* Item table row */}
                        <span style={pos(80, 10)}>{d.item}</span>
                        <span style={pos(83, 10)} className="text-xs">{d.model}</span>
                        <span style={pos(80, 58)}>{d.serialNo}</span>
                        <span style={{...pos(79, 105), maxWidth:'90mm', whiteSpace:'pre-wrap'}}>{d.faultDesc}</span>

                        {/* Engineer checkboxes */}
                        {d.engReturned  && <span style={pos(138, 14)}>X</span>}
                        {d.engInspected && <span style={pos(144, 14)}>X</span>}
                        {d.engWorkshop  && <span style={pos(150, 14)}>X</span>}
                        {d.engServiced  && <span style={pos(156, 14)}>X</span>}

                        {/* Job Status checkboxes */}
                        {d.jobDiscontinued && <span style={pos(136, 135)}>X</span>}
                        {d.jobPending      && <span style={pos(142, 135)}>X</span>}
                        {d.jobOnloan       && <span style={pos(148, 135)}>X</span>}
                        {d.jobCompleted    && <span style={pos(154, 135)}>X</span>}

                        {/* Remark */}
                        <span style={{...pos(168, 38), maxWidth:'160mm', whiteSpace:'pre-wrap'}}>{d.remark}</span>

                        {/* Date / Time In / Time Out */}
                        <span style={pos(192, 14)}>{d.completedDate}</span>
                        <span style={pos(192, 65)}>{d.timeIn}</span>
                        <span style={pos(192, 118)}>{d.timeOut}</span>

                        {/* Service rating */}
                        {d.svcExcellent    && <span style={pos(202, 33)}>X</span>}
                        {d.svcVeryGood     && <span style={pos(202, 63)}>X</span>}
                        {d.svcGood         && <span style={pos(202, 92)}>X</span>}
                        {d.svcSatisfactory && <span style={pos(202, 117)}>X</span>}
                        {d.svcPoor         && <span style={pos(202, 148)}>X</span>}

                        {/* Customer Commence */}
                        <span style={{...pos(212, 10), maxWidth:'190mm', whiteSpace:'pre-wrap'}}>{d.customerCommence}</span>
                    </div>
                </div>
            </div>
        </div>
    );
};

// ─── Status Normalization ────────────────────────────────────────────────────
const normalizeStatus = (s) => {
    const sl = (s || '').toLowerCase().replace(/\s+/g, '').trim();
    if (sl === 'completed')  return 'Completed';
    if (sl === 'onloan')     return 'Onloan';
    return 'Pending';
};
const normalizeLogs = (logs) => logs.map(l => ({ ...l, status: normalizeStatus(l.status) }));

// ─── Main Component ───────────────────────────────────────────────────────────
const RepairSection = ({ role }) => {
    const [logs, setLogs]               = useState([]);
    const [settings, setSettings]       = useState(null);
    const [searchTerm, setSearchTerm]   = useState('');
    const [searchInput, setSearchInput] = useState('');
    const [statusFilter, setStatusFilter] = useState('All');
    const [selectedLog, setSelectedLog] = useState(null);
    const [deviceHistory, setDeviceHistory] = useState([]);
    const [showHistory, setShowHistory] = useState(false);
    const [historySerial, setHistorySerial] = useState('');
    const [serialSearchInput, setSerialSearchInput] = useState('');
    const [reportDate, setReportDate] = useState(new Date().toISOString().split('T')[0]);
    const [fsrLog, setFsrLog] = useState(null);
    const [notifyModal, setNotifyModal] = useState(null);
    const [notifySending, setNotifySending] = useState(false);
    const [notifiedLogs, setNotifiedLogs] = useState(new Set());
    const [deleteModal, setDeleteModal]   = useState(false);
    const [deleteInput, setDeleteInput]   = useState('');
    const [deleteResult, setDeleteResult] = useState(null);
    const [deleteLoading, setDeleteLoading] = useState(false);
    const [confirmDelete, setConfirmDelete] = useState(null);
    const [page, setPage]             = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [totalCount, setTotalCount] = useState(0);
    const [loading, setLoading]       = useState(false);
    const [statusCounts, setStatusCounts] = useState({ All: 0, Pending: 0, Onloan: 0, Completed: 0 });
    const [navLogs, setNavLogs] = useState([]);

    const PAGE_SIZE = 25;

    const fetchPage = useCallback(async (pg, status, search) => {
        setLoading(true);
        try {
            const params = new URLSearchParams({
                page: pg, limit: PAGE_SIZE,
                ...(status && status !== 'All' ? { status } : {}),
                ...(search ? { search } : {})
            });
            const [logRes, settingsRes, statsRes] = await Promise.all([
                axios.get(`${API_BASE}/logs?${params}`),
                settings ? Promise.resolve({ data: settings }) : axios.get(`${API_BASE}/admin/settings`),
                axios.get(`${API_BASE}/admin/stats`)
            ]);
            const { logs: rawLogs, total, pages } = logRes.data;
            setLogs(normalizeLogs(rawLogs));
            setTotalCount(total);
            setTotalPages(pages);
            setPage(pg);
            if (!settings) setSettings(settingsRes.data);
            const s = statsRes.data;
            setStatusCounts({ All: s.total, Pending: s.pending, Onloan: s.onloan, Completed: s.completed });
        } catch (err) { console.error('Fetch error:', err); }
        finally { setLoading(false); }
    }, [settings]);

    const fetchNavLogs = useCallback(async () => {
        try {
            const [pendingRes, onloanRes] = await Promise.all([
                axios.get(`${API_BASE}/logs?page=1&limit=9999&status=Pending`),
                axios.get(`${API_BASE}/logs?page=1&limit=9999&status=Onloan`),
            ]);
            const combined = [
                ...normalizeLogs(pendingRes.data.logs || []),
                ...normalizeLogs(onloanRes.data.logs  || []),
            ].sort((a, b) => (a.oneZeroRef || '').localeCompare(b.oneZeroRef || ''));
            setNavLogs(combined);
        } catch (err) { console.error('fetchNavLogs error:', err); }
    }, []);

    useEffect(() => {
        fetchPage(1, 'All', '');
        fetchNavLogs();
        socket.on('log_added',   () => { fetchPage(1, statusFilter, searchTerm); fetchNavLogs(); });
        socket.on('log_updated', ({ log: updated }) => {
            setLogs(prev => prev.map(l => l._id === (updated?._id) ? { ...normalizeLogs([updated])[0] } : l));
            fetchNavLogs();
        });
        socket.on('settings_updated', (newSettings) => setSettings(newSettings));
        return () => {
            socket.off('log_added');
            socket.off('log_updated');
            socket.off('settings_updated');
        };
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const handleStatusFilter = (status) => { setStatusFilter(status); fetchPage(1, status, searchTerm); };
    const handleSearch = (val) => { setSearchTerm(val); fetchPage(1, statusFilter, val); };

    const fetchDeviceHistory = async (serial) => {
        if (!serial) return;
        try {
            const res = await axios.get(`${API_BASE}/logs/history/${encodeURIComponent(serial)}`);
            setDeviceHistory(res.data);
        } catch { setDeviceHistory([]); }
        setHistorySerial(serial);
        setShowHistory(true);
    };

    const handleSerialChangeInModal = (e) => {
        const sn = e.target.value;
        const { model, item, brandName } = autoFillFromSerial(sn);
        setSelectedLog(prev => ({ ...prev, serialNo: sn, model: model || prev.model, item: item || prev.item, brandName: brandName || prev.brandName }));
    };

    const handleUpdate = async (e) => {
        e.preventDefault();
        try {
            const normalizedLog = {
                ...selectedLog,
                status: (() => {
                    const s = (selectedLog.status || '').toLowerCase();
                    if (s === 'completed') return 'Completed';
                    if (s === 'onloan')    return 'Onloan';
                    return 'Pending';
                })()
            };
            await axios.put(`${API_BASE}/logs/update/${selectedLog._id}`, normalizedLog);
            alert("✅ Record Updated Successfully!");
            setSelectedLog(null);
            fetchNavLogs();
        } catch { alert("❌ Update failed."); }
    };

    const filteredLogs = [...logs].sort((a, b) => {
        const aRef = (a.oneZeroRef || '').toUpperCase();
        const bRef = (b.oneZeroRef || '').toUpperCase();
        return aRef < bRef ? -1 : aRef > bRef ? 1 : 0;
    });

    const selectedIndex = selectedLog ? navLogs.findIndex(l => l._id === selectedLog._id) : -1;
    const goToLog = (idx) => {
        if (idx < 0 || idx >= navLogs.length) return;
        setSelectedLog({ ...navLogs[idx], status: normalizeStatus(navLogs[idx].status) });
    };

    // Keyboard left/right arrow navigation
    // eslint-disable-next-line react-hooks/exhaustive-deps
    useEffect(() => {
        const handleKey = (e) => {
            if (!selectedLog) return;
            if (['INPUT','TEXTAREA','SELECT'].includes(e.target.tagName)) return;
            if (e.key === 'ArrowLeft')  goToLog(selectedIndex - 1);
            if (e.key === 'ArrowRight') goToLog(selectedIndex + 1);
        };
        window.addEventListener('keydown', handleKey);
        return () => window.removeEventListener('keydown', handleKey);
    }, [selectedLog, selectedIndex]);

    const renderSectionFields = (sectionId) => {
        if (!settings?.visibleFields) return null;
        return Object.keys(settings.visibleFields).map(key => {
            if (!settings.visibleFields[key] || settings.fieldSections?.[key] !== sectionId) return null;
            const label     = settings.fieldLabels[key] || key;
            const fieldType = settings.fieldTypes?.[key] || 'text';
            const cls       = "w-full border-2 border-gray-100 p-2 rounded-xl text-sm focus:border-blue-500 outline-none";
            if (key === 'jobType') {
                return (
                    <div key={key}>
                        <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wider block mb-1">{label}</label>
                        <select className={cls + " font-bold"} value={selectedLog.jobType || "Warranty"} onChange={e => setSelectedLog({ ...selectedLog, jobType: e.target.value })}>
                            <option value="Warranty">Warranty</option><option value="Maintain">Maintain</option>
                        </select>
                    </div>
                );
            }
            return (
                <div key={key}>
                    <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wider block mb-1">
                        {label}
                        {fieldType !== 'text' && <span className="ml-2 text-[8px] bg-blue-100 text-blue-600 px-2 py-0.5 rounded-full font-black uppercase">{fieldType}</span>}
                    </label>
                    <SmartInput type={fieldType} className={cls} value={selectedLog[key] || ""} onChange={e => setSelectedLog({ ...selectedLog, [key]: e.target.value })} placeholder={`Enter ${label}...`} />
                </div>
            );
        });
    };

    const renderRepairCustomFields = (sectionId = null) => {
        if (!settings?.repairVisibleFields) return null;
        const cls = "w-full border-2 border-orange-100 p-2 rounded-xl text-sm focus:border-orange-400 outline-none";
        return Object.keys(settings.repairVisibleFields).map(key => {
            if (!settings.repairVisibleFields[key]) return null;
            const fieldSection = settings.repairFieldSections?.[key] || 'section4';
            if (sectionId && fieldSection !== sectionId) return null;
            const label     = settings.repairFieldLabels?.[key] || key;
            const fieldType = settings.repairFieldTypes?.[key] || 'text';
            return (
                <div key={key}>
                    <label className="text-[10px] font-bold text-orange-600 uppercase tracking-wider block mb-1">
                        {label}
                        {fieldType !== 'text' && <span className="ml-2 text-[8px] bg-orange-100 text-orange-600 px-2 py-0.5 rounded-full font-black uppercase">{fieldType}</span>}
                    </label>
                    <SmartInput type={fieldType} className={cls} value={selectedLog?.repairing?.[key] || ""} onChange={e => setSelectedLog({ ...selectedLog, repairing: { ...selectedLog.repairing, [key]: e.target.value } })} placeholder={`Enter ${label}...`} />
                </div>
            );
        });
    };

    const generateReport = () => {
        const reportLogs = logs
            .filter(l => {
                const s = normalizeStatus(l.status);
                if (s === 'Pending' || s === 'Onloan') return true;
                if (s === 'Completed') return l.repairing?.completedDate === reportDate;
                return false;
            })
            .sort((a, b) => {
                const refA = (a.oneZeroRef || '').toLowerCase();
                const refB = (b.oneZeroRef || '').toLowerCase();
                if (refA < refB) return -1;
                if (refA > refB) return 1;
                return (a.loggedDate || '').localeCompare(b.loggedDate || '');
            });

        if (reportLogs.length === 0) { alert('No records found for the selected criteria.'); return; }

        const rows = reportLogs.map(log => ({
            'ORYSYS Ref':     log.oneZeroRef || '',
            'Problem Logged': log.loggedDate ? `${log.loggedDate} ${log.loggedTime || ''}`.trim() : '',
            'Equipment':      log.item       || '',
            'Model':          log.model      || '',
            'Serial No':      log.serialNo   || '',
            'Branch/Dept.':   log.location   || '',
            'Problem':        log.problem    || '',
            'Completed Date': log.repairing?.completedDate || '',
            'Completed Time': log.repairing?.completedTime || '',
            'Status':         normalizeStatus(log.status),
            'Remarks':        log.repairing?.engineerComment || '',
            'On-loan Given':  log.repairing?.onloanSerial   || '',
            'On-loan Date':   log.repairing?.resDate        || '',
        }));

        const ws = XLSX.utils.json_to_sheet(rows);
        ws['!cols'] = [
            {wch:16},{wch:20},{wch:12},{wch:14},{wch:16},
            {wch:30},{wch:35},{wch:16},{wch:14},{wch:12},{wch:40},{wch:16},{wch:16}
        ];
        const range = XLSX.utils.decode_range(ws['!ref']);
        for (let C = range.s.c; C <= range.e.c; C++) {
            const cell = ws[XLSX.utils.encode_cell({r:0, c:C})];
            if (cell) cell.s = { font: { bold: true } };
        }
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'ORYSYS Report');
        XLSX.writeFile(wb, `ORYSYS_Report_${reportDate}.xlsx`);
    };

    const buildEmailHtml = (emailConfig, rows, isReminder = false) => {
        const name    = emailConfig?.recipientName || 'Team';
        const intro   = emailConfig?.bodyIntro || '';
        const sig     = (emailConfig?.signature || '').split('\n').join('<br/>');
        const reminderBanner = isReminder ? `<div style="background:#fef3c7;border-left:4px solid #f59e0b;padding:10px 16px;margin-bottom:16px;border-radius:4px;font-family:Arial;font-size:12px;color:#92400e;font-weight:bold;">⚠ REMINDER — This is a follow-up notification. Please action at your earliest convenience.</div>` : '';
        const rowsHtml = rows.map(r => `
            <tr>
                <td style="padding:8px 12px;border-bottom:1px solid #f0f0f0;font-family:Arial;font-size:13px;color:#1e40af;font-weight:bold;">${r.ref}</td>
                <td style="padding:8px 12px;border-bottom:1px solid #f0f0f0;font-family:Arial;font-size:13px;color:#374151;">${r.location}</td>
                <td style="padding:8px 12px;border-bottom:1px solid #f0f0f0;font-family:Arial;font-size:13px;color:#374151;">${r.remarks}</td>
            </tr>`).join('');
        return `<div style="font-family:Arial,sans-serif;max-width:700px;margin:0 auto;padding:20px;">
            ${reminderBanner}
            <p style="font-size:14px;color:#1f2937;font-weight:bold;">Dear ${name},</p>
            <p style="font-size:13px;color:#4b5563;margin:12px 0;">${intro}</p>
            <table style="width:100%;border-collapse:collapse;margin:16px 0;border:1px solid #e5e7eb;border-radius:8px;overflow:hidden;">
                <thead>
                    <tr style="background:#0f172a;">
                        <th style="padding:10px 12px;text-align:left;font-family:Arial;font-size:10px;font-weight:900;color:#fff;text-transform:uppercase;letter-spacing:0.1em;">ORYSYS Ref</th>
                        <th style="padding:10px 12px;text-align:left;font-family:Arial;font-size:10px;font-weight:900;color:#fff;text-transform:uppercase;letter-spacing:0.1em;">Branch / Dept</th>
                        <th style="padding:10px 12px;text-align:left;font-family:Arial;font-size:10px;font-weight:900;color:#fff;text-transform:uppercase;letter-spacing:0.1em;">Remarks</th>
                    </tr>
                </thead>
                <tbody>${rowsHtml}</tbody>
            </table>
            <p style="font-size:13px;color:#4b5563;margin-top:16px;">${sig}</p>
        </div>`;
    };

    const openNotifyModal = async (log, isReminder = false) => {
        try {
            const settingsRes = await axios.get(`${API_BASE}/admin/settings`);
            const emailConfig = settingsRes.data?.emailConfig || {};
            const row = {
                ref:      log.oneZeroRef || '—',
                location: log.location   || '—',
                remarks:  log.repairing?.engineerComment || '—',
            };
            const baseSubject = emailConfig.subjectLine || 'Completed Tickets – Action Required';
            setNotifyModal({
                emailConfig, logId: log._id, isReminder, rows: [row],
                to:      emailConfig.to   || '',
                cc:      emailConfig.cc   || '',
                subject: isReminder ? `REMINDER: ${baseSubject}` : baseSubject,
            });
        } catch (err) { alert('Could not load email config'); }
    };

    const sendNotify = async () => {
        if (!notifyModal) return;
        setNotifySending(true);
        try {
            const html = buildEmailHtml(notifyModal.emailConfig, notifyModal.rows, notifyModal.isReminder);
            await axios.post(`${API_BASE}/admin/send-notify`, {
                to: notifyModal.to, cc: notifyModal.cc, subject: notifyModal.subject, html,
            });
            if (notifyModal.logId) setNotifiedLogs(prev => new Set([...prev, notifyModal.logId]));
            alert(notifyModal.isReminder ? '✅ Reminder sent!' : '✅ Notification sent!');
            setNotifyModal(null);
        } catch (err) {
            alert('❌ Failed to send: ' + (err.response?.data?.error || err.message));
        } finally { setNotifySending(false); }
    };

    const handleDeleteByOM = async () => {
        const omRef = deleteInput.trim();
        if (!omRef) return;
        setDeleteLoading(true); setDeleteResult(null);
        try {
            await axios.delete(`${API_BASE}/logs/by-omref/${encodeURIComponent(omRef)}`);
            setDeleteResult({ success: true, message: `✅ Log "${omRef}" deleted successfully.` });
            setDeleteInput('');
            fetchPage(1, statusFilter, searchInput);
            fetchNavLogs();
        } catch (err) {
            const msg = err.response?.data?.error || err.message;
            setDeleteResult({ success: false, message: `❌ ${msg}` });
        } finally { setDeleteLoading(false); }
    };

    const handleDeleteRow = async () => {
        if (!confirmDelete) return;
        setDeleteLoading(true);
        try {
            await axios.delete(`${API_BASE}/logs/by-omref/${encodeURIComponent(confirmDelete.oneZeroRef)}`);
            setConfirmDelete(null);
            fetchPage(1, statusFilter, searchInput);
            fetchNavLogs();
        } catch (err) {
            alert('❌ Failed to delete: ' + (err.response?.data?.error || err.message));
        } finally { setDeleteLoading(false); }
    };

    return (
        <div className="w-full font-sans">
            {/* Device History Lookup */}
            <div className="mb-6 bg-purple-50 p-6 rounded-[2rem] border-2 border-purple-100 flex gap-4 items-end flex-wrap">
                <div className="flex-1 min-w-48">
                    <label className="text-[10px] font-black text-purple-600 uppercase tracking-widest block mb-2">🔍 Device History Lookup by Serial No</label>
                    <input type="text" placeholder="Enter Serial Number..."
                        className="w-full p-3 border-2 border-purple-200 rounded-xl font-mono font-bold text-purple-900 outline-none focus:border-purple-500 bg-white"
                        value={serialSearchInput} onChange={e => setSerialSearchInput(e.target.value)}
                        onKeyDown={e => e.key === 'Enter' && fetchDeviceHistory(serialSearchInput)} />
                </div>
                <button onClick={() => fetchDeviceHistory(serialSearchInput)}
                    className="bg-purple-700 hover:bg-purple-900 text-white px-8 py-3 rounded-xl font-black uppercase text-xs transition-all shadow-md">
                    View History
                </button>
            </div>

            {/* Header & Filters */}
            <div className="flex flex-col md:flex-row justify-between items-end mb-8 gap-6 bg-white p-8 rounded-[2.5rem] shadow-sm border border-gray-100">
                <div className="w-full md:w-auto">
                    <h2 className="text-2xl font-black text-blue-900 tracking-tighter uppercase leading-none mb-4">Service & Repair Management</h2>
                    <div className="flex flex-wrap gap-2 items-center">
                        {["All","Pending","Onloan","Completed"].map(status => (
                            <button key={status} onClick={() => handleStatusFilter(status)}
                                className={`px-6 py-2 rounded-full text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-1.5 ${statusFilter === status ? 'bg-blue-900 text-white shadow-lg scale-105' : 'bg-gray-100 text-gray-400 hover:bg-gray-200'}`}>
                                {status}
                                <span className={`px-1.5 py-0.5 rounded-full text-[9px] font-black ${statusFilter === status ? 'bg-white/20' : 'bg-gray-200'}`}>{statusCounts[status]}</span>
                            </button>
                        ))}
                        {navLogs.length > 0 && (
                            <button onClick={() => setSelectedLog({ ...navLogs[0] })}
                                className="ml-2 px-5 py-2 rounded-full text-[10px] font-black uppercase tracking-widest bg-orange-100 text-orange-700 hover:bg-orange-600 hover:text-white transition-all flex items-center gap-1.5">
                                ⚡ Oldest Pending
                            </button>
                        )}
                        {(role === 'Admin' || role === 'SuperAdmin') && (
                            <button onClick={() => { setDeleteModal(true); setDeleteInput(''); setDeleteResult(null); }}
                                className="ml-2 px-5 py-2 rounded-full text-[10px] font-black uppercase tracking-widest bg-red-100 text-red-700 hover:bg-red-600 hover:text-white transition-all flex items-center gap-1.5">
                                🗑 Delete Log
                            </button>
                        )}
                    </div>
                </div>
                <div className="flex flex-col gap-3 w-full md:w-96">
                    <div className="bg-green-50 border-2 border-green-200 rounded-2xl p-4 space-y-2">
                        <p className="text-[9px] font-black text-green-700 uppercase tracking-widest">
                            Report = All Pending/Onloan + Completed on selected date
                        </p>
                        <div className="flex gap-2 items-center">
                            <input type="date" value={reportDate} onChange={e => setReportDate(e.target.value)}
                                className="flex-1 border-2 border-green-300 p-2 rounded-xl text-sm font-bold outline-none focus:border-green-500" />
                            <button onClick={generateReport}
                                className="bg-green-600 hover:bg-green-800 text-white px-4 py-2 rounded-xl font-black uppercase text-[10px] tracking-widest transition-all shadow-lg active:scale-95 whitespace-nowrap">
                                📊 Export
                            </button>
                        </div>
                    </div>
                    <div className="relative">
                        <input type="text" placeholder="Search Serial No or OM Reference..."
                            className="w-full p-4 pl-12 border-2 border-blue-50 rounded-2xl focus:border-blue-500 outline-none bg-blue-50/30 font-bold text-sm shadow-inner"
                            value={searchInput}
                            onChange={(e) => {
                                setSearchInput(e.target.value);
                                clearTimeout(window._srTimer);
                                window._srTimer = setTimeout(() => handleSearch(e.target.value), 400);
                            }} />
                        <span className="absolute left-4 top-4 text-gray-400 text-xl">🔍</span>
                    </div>
                </div>
            </div>

            {/* Table */}
            <div className="overflow-hidden bg-white shadow-2xl rounded-[3rem] border border-gray-100">
                {/* Pagination Bar */}
                <div className="px-6 py-3 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
                    <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">
                        {loading ? '⏳ Loading...' : `Showing ${logs.length} of ${totalCount} records`}
                    </span>
                    <div className="flex items-center gap-2">
                        <button onClick={() => fetchPage(page - 1, statusFilter, searchTerm)} disabled={page <= 1 || loading}
                            className="w-8 h-8 rounded-full bg-blue-900 text-white font-black text-sm disabled:opacity-20 hover:bg-blue-700 transition-all active:scale-95 flex items-center justify-center">‹</button>
                        <span className="text-[10px] font-black text-slate-600 uppercase">Page {page} / {totalPages}</span>
                        <button onClick={() => fetchPage(page + 1, statusFilter, searchTerm)} disabled={page >= totalPages || loading}
                            className="w-8 h-8 rounded-full bg-blue-900 text-white font-black text-sm disabled:opacity-20 hover:bg-blue-700 transition-all active:scale-95 flex items-center justify-center">›</button>
                    </div>
                </div>
                <table className="w-full text-left border-collapse">
                    <thead className="bg-slate-900 text-white">
                        <tr>
                            <th className="p-4 pl-6 uppercase text-[10px] font-black tracking-widest">Device Identity</th>
                            <th className="p-4 uppercase text-[10px] font-black tracking-widest text-center">OM Reference</th>
                            <th className="p-4 uppercase text-[10px] font-black tracking-widest text-center">Status</th>
                            <th className="p-4 pr-6 uppercase text-[10px] font-black tracking-widest text-center w-64">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50">
                        {filteredLogs.length > 0 ? filteredLogs.map(log => (
                            <tr key={log._id} className="hover:bg-blue-50/40 transition-colors group">
                                <td className="p-4 pl-6">
                                    <div className="font-mono text-base font-black text-slate-700 tracking-tight">{log.serialNo || "---"}</div>
                                    <div className="text-[10px] text-gray-400 font-bold uppercase tracking-tighter">{log.brandName} {log.model}</div>
                                </td>
                                <td className="p-4 text-center">
                                    <div className="text-blue-600 font-black text-sm">{log.oneZeroRef}</div>
                                    <div className="text-[9px] text-gray-400 font-bold uppercase tracking-widest">{fmtDate(log.loggedDate)}</div>
                                </td>
                                <td className="p-4 text-center">
                                    <span className={`px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest ${
                                        normalizeStatus(log.status) === 'Completed' ? 'bg-green-100 text-green-700' :
                                        normalizeStatus(log.status) === 'Onloan'    ? 'bg-amber-100 text-amber-700' : 'bg-red-100 text-red-700'
                                    }`}>
                                        {normalizeStatus(log.status)}
                                    </span>
                                </td>
                                <td className="p-4 pr-6 w-64">
                                    <div className="flex gap-2 items-center justify-center">
                                        <button onClick={() => setSelectedLog({ ...log, status: normalizeStatus(log.status) })}
                                            className="w-20 bg-blue-900 hover:bg-black text-white py-2 rounded-xl text-[10px] font-black transition-all active:scale-95 text-center">MODIFY</button>
                                        {normalizeStatus(log.status) === 'Completed' ? (
                                            notifiedLogs.has(log._id) ? (
                                                <button onClick={() => openNotifyModal(log, true)}
                                                    className="w-20 bg-amber-500 hover:bg-amber-700 text-white py-2 rounded-xl text-[10px] font-black transition-all active:scale-95 text-center">🔔 Remind</button>
                                            ) : (
                                                <button onClick={() => openNotifyModal(log, false)}
                                                    className="w-20 bg-indigo-600 hover:bg-indigo-800 text-white py-2 rounded-xl text-[10px] font-black transition-all active:scale-95 text-center">✉ Notify</button>
                                            )
                                        ) : (
                                            <button onClick={() => setFsrLog(log)}
                                                className="w-20 bg-green-700 hover:bg-green-900 text-white py-2 rounded-xl text-[10px] font-black transition-all active:scale-95 text-center">🖨 FSR</button>
                                        )}
                                        {(role === 'Admin' || role === 'SuperAdmin') && (
                                            <button onClick={() => setConfirmDelete(log)}
                                                className="w-8 h-8 flex items-center justify-center bg-red-50 hover:bg-red-600 text-red-500 hover:text-white rounded-xl text-xs font-black transition-all active:scale-95">🗑</button>
                                        )}
                                    </div>
                                </td>
                            </tr>
                        )) : (
                            <tr><td colSpan="4" className="p-20 text-center text-gray-300 font-black uppercase tracking-widest text-xl">No Matching Records Found</td></tr>
                        )}
                    </tbody>
                </table>
            </div>

            {/* Edit Modal */}
            {selectedLog && (
                <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-md flex items-center justify-center p-4 z-50">
                    <div className="bg-white rounded-[3rem] max-w-6xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border-t-[12px] border-blue-900">
                        <div className="p-10">
                            <div className="flex justify-between items-start mb-8 border-b pb-6">
                                <div>
                                    <h3 className="text-3xl font-black text-slate-800 uppercase tracking-tighter leading-none">Full Service Modification</h3>
                                    <p className="text-blue-600 font-bold mt-2 font-mono">Log ID: {selectedLog.oneZeroRef}</p>
                                </div>
                                <div className="flex items-center gap-3">
                                    {/* Prev / Next navigation */}
                                    <div className="flex items-center gap-1 bg-gray-100 rounded-2xl p-1">
                                        <button type="button" onClick={() => goToLog(selectedIndex - 1)} disabled={selectedIndex <= 0}
                                            title="Previous log (← key)"
                                            className="w-9 h-9 flex items-center justify-center rounded-xl text-sm font-black transition-all disabled:opacity-30 disabled:cursor-not-allowed hover:bg-blue-900 hover:text-white text-slate-600">
                                            ←
                                        </button>
                                        <span className="px-2 text-[10px] font-black text-gray-500 min-w-[3.5rem] text-center">
                                            {selectedIndex >= 0 ? `${selectedIndex + 1} / ${navLogs.length}` : `— / ${navLogs.length}`}
                                        </span>
                                        <button type="button" onClick={() => goToLog(selectedIndex + 1)} disabled={selectedIndex < 0 || selectedIndex >= navLogs.length - 1}
                                            title="Next log (→ key)"
                                            className="w-9 h-9 flex items-center justify-center rounded-xl text-sm font-black transition-all disabled:opacity-30 disabled:cursor-not-allowed hover:bg-blue-900 hover:text-white text-slate-600">
                                            →
                                        </button>
                                    </div>
                                    <button onClick={() => setSelectedLog(null)} className="bg-gray-100 hover:bg-red-500 hover:text-white p-2 rounded-full transition-all text-gray-400">
                                        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"/></svg>
                                    </button>
                                </div>
                            </div>
                            <form onSubmit={handleUpdate} className="space-y-10">
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                                    {/* Section 1 */}
                                    <div className="space-y-4">
                                        <h4 className="text-[10px] font-black text-blue-600 uppercase tracking-[0.2em] border-b pb-2 italic">1. System References</h4>
                                        <input placeholder="1Zero Ref" required className="w-full border-2 border-blue-100 p-2 rounded-xl bg-blue-50 font-black text-blue-700" value={selectedLog.oneZeroRef || ""} onChange={e => setSelectedLog({ ...selectedLog, oneZeroRef: e.target.value })} />
                                        {renderSectionFields('section1')}
                                        <div className="grid grid-cols-2 gap-2">
                                            <input type="date" className="w-full border p-2 rounded-xl text-xs bg-gray-50" value={selectedLog.loggedDate || ""} onChange={e => setSelectedLog({ ...selectedLog, loggedDate: e.target.value })} />
                                            <input type="time" className="w-full border p-2 rounded-xl text-xs bg-gray-50" value={selectedLog.loggedTime || ""} onChange={e => setSelectedLog({ ...selectedLog, loggedTime: e.target.value })} />
                                        </div>
                                    </div>
                                    {/* Section 2 */}
                                    <div className="space-y-4">
                                        <h4 className="text-[10px] font-black text-amber-600 uppercase tracking-[0.2em] border-b pb-2 italic">2. Hardware Details</h4>
                                        <div className="bg-amber-50 p-4 rounded-2xl border border-amber-100">
                                            <label className="text-[10px] font-black text-amber-700 uppercase tracking-widest text-center block mb-1">Serial Number</label>
                                            <input className="w-full border-2 border-amber-200 p-2 rounded-xl font-mono font-bold text-center" value={selectedLog.serialNo || ""} onChange={handleSerialChangeInModal} />
                                            {selectedLog.serialNo && (
                                                <button type="button" onClick={() => fetchDeviceHistory(selectedLog.serialNo)}
                                                    className="w-full mt-2 bg-purple-600 hover:bg-purple-800 text-white text-[10px] font-black uppercase py-2 rounded-lg transition-all">
                                                    🕐 View History
                                                </button>
                                            )}
                                        </div>
                                        <div className="grid grid-cols-1 gap-3">
                                            <input placeholder="Item"  className="w-full border p-2 rounded-lg text-sm bg-gray-50 font-bold" value={selectedLog.item || ""}      onChange={e => setSelectedLog({ ...selectedLog, item: e.target.value })} />
                                            <input placeholder="Brand" className="w-full border p-2 rounded-lg text-sm bg-gray-50 font-bold" value={selectedLog.brandName || ""} onChange={e => setSelectedLog({ ...selectedLog, brandName: e.target.value })} />
                                            <input placeholder="Model" className="w-full border p-2 rounded-lg text-sm bg-gray-50 font-bold" value={selectedLog.model || ""}     onChange={e => setSelectedLog({ ...selectedLog, model: e.target.value })} />
                                        </div>
                                        {renderSectionFields('section2')}
                                    </div>
                                    {/* Section 3 */}
                                    <div className="space-y-4">
                                        <h4 className="text-[10px] font-black text-green-600 uppercase tracking-[0.2em] border-b pb-2 italic">3. Custom & Assignment</h4>
                                        {renderSectionFields('section3')}
                                        <div className="bg-slate-900 p-5 rounded-2xl shadow-lg">
                                            <label className="text-[9px] font-black text-blue-300 uppercase tracking-widest mb-2 block">Workflow Status</label>
                                            <select className="w-full border-none p-3 rounded-xl font-black text-blue-900"
                                                value={(() => {
                                                    const s = (selectedLog.status || '').toLowerCase();
                                                    if (s === 'completed') return 'Completed';
                                                    if (s === 'onloan')    return 'Onloan';
                                                    return 'Pending';
                                                })()}
                                                onChange={e => setSelectedLog({ ...selectedLog, status: e.target.value })}>
                                                <option value="Pending">Pending</option>
                                                <option value="Onloan">Onloan</option>
                                                <option value="Completed">Completed</option>
                                            </select>
                                        </div>
                                        <div className="grid grid-cols-2 gap-2">
                                            <input placeholder="Assigned To" className="w-full border p-2 rounded-xl text-xs bg-gray-50" value={selectedLog.assigned || ""} onChange={e => setSelectedLog({ ...selectedLog, assigned: e.target.value })} />
                                            <input placeholder="Type" className="w-full border p-2 rounded-xl text-xs bg-gray-50" value={selectedLog.attendedType || ""} onChange={e => setSelectedLog({ ...selectedLog, attendedType: e.target.value })} />
                                        </div>
                                    </div>
                                </div>

                                {/* Problem + Engineer Comment */}
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-slate-50 p-8 rounded-[2rem] border border-gray-200">
                                    <div>
                                        {renderSectionFields('section4')}
                                        {!settings?.fieldSections?.problem && (
                                            <div className="mt-4">
                                                <label className="text-[10px] font-black text-slate-500 uppercase mb-3 block ml-2 tracking-widest">Initial Problem</label>
                                                <textarea className="w-full border-none p-5 rounded-2xl shadow-inner h-32 text-sm outline-none" value={selectedLog.problem || ""} onChange={e => setSelectedLog({ ...selectedLog, problem: e.target.value })} />
                                            </div>
                                        )}
                                    </div>
                                    <div>
                                        <label className="text-[10px] font-black text-slate-500 uppercase mb-3 block ml-2 tracking-widest">Engineer's Comment</label>
                                        <textarea className="w-full border-none p-5 rounded-2xl shadow-inner h-32 text-sm outline-none focus:ring-4 focus:ring-blue-100"
                                            value={selectedLog.repairing?.engineerComment || ""}
                                            onChange={e => setSelectedLog({ ...selectedLog, repairing: { ...selectedLog.repairing, engineerComment: e.target.value } })} />
                                    </div>
                                </div>

                                {/* Repair Details */}
                                <div className="bg-orange-50 p-8 rounded-[2rem] border-2 border-orange-100 space-y-5">
                                    <h4 className="text-[10px] font-black text-orange-600 uppercase tracking-widest border-b border-orange-200 pb-3">🔧 Repair & Resolution Details</h4>

                                    {/* Section 1 — Engineer & Assignment */}
                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                        <div>
                                            <label className="text-[10px] font-bold text-orange-700 uppercase block mb-1">Engineer's Name</label>
                                            <select className="w-full border-2 border-orange-100 p-2 rounded-xl text-sm bg-white font-bold"
                                                value={selectedLog.repairing?.repairedBy || ""}
                                                onChange={e => setSelectedLog({ ...selectedLog, repairing: { ...selectedLog.repairing, repairedBy: e.target.value } })}>
                                                <option value="">-- Select Engineer --</option>
                                                {["Tharindu","Rukshan","Ashen","Dulan","Ruchira","Shenal","Akilan","Kanishka","Anita","Sulakshan","Thevindu","Vikasitha","Musanik","Malisha","Deneth","Sudeeptha","Dilshan","Kaveesh","Eranda"].map(n => (
                                                    <option key={n} value={n}>{n}</option>
                                                ))}
                                            </select>
                                        </div>
                                        {renderRepairCustomFields('section1')}
                                    </div>

                                    {/* Section 2 — Completion Details */}
                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t border-orange-200">
                                        <div>
                                            <label className="text-[10px] font-bold text-orange-700 uppercase block mb-1">Completed Date</label>
                                            <input type="date" className="w-full border-2 border-orange-100 p-2 rounded-xl text-sm bg-white"
                                                value={selectedLog.repairing?.completedDate || ""}
                                                onChange={e => setSelectedLog({ ...selectedLog, repairing: { ...selectedLog.repairing, completedDate: e.target.value } })} />
                                        </div>
                                        <div>
                                            <label className="text-[10px] font-bold text-orange-700 uppercase block mb-1">Completed Time</label>
                                            <input type="time" className="w-full border-2 border-orange-100 p-2 rounded-xl text-sm bg-white"
                                                value={selectedLog.repairing?.completedTime || ""}
                                                onChange={e => setSelectedLog({ ...selectedLog, repairing: { ...selectedLog.repairing, completedTime: e.target.value } })} />
                                        </div>
                                        <div>
                                            <label className="text-[10px] font-bold text-orange-700 uppercase block mb-1">SLA Status</label>
                                            <select className="w-full border-2 border-orange-100 p-2 rounded-xl text-sm bg-white font-bold"
                                                value={selectedLog.repairing?.slaStatus || ""}
                                                onChange={e => setSelectedLog({ ...selectedLog, repairing: { ...selectedLog.repairing, slaStatus: e.target.value } })}>
                                                <option value="">-- Select --</option>
                                                <option value="Within SLA">Within SLA</option>
                                                <option value="Breached SLA">Breached SLA</option>
                                                <option value="N/A">N/A</option>
                                            </select>
                                        </div>
                                        {renderRepairCustomFields('section2')}
                                    </div>

                                    {/* Section 3 — Onloan Details */}
                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t border-orange-200">
                                        <div>
                                            <label className="text-[10px] font-bold text-orange-700 uppercase block mb-1">Onloan Serial No</label>
                                            <input className="w-full border-2 border-orange-100 p-2 rounded-xl text-sm bg-white font-mono"
                                                value={selectedLog.repairing?.onloanSerial || ""}
                                                onChange={e => setSelectedLog({ ...selectedLog, repairing: { ...selectedLog.repairing, onloanSerial: e.target.value } })} />
                                        </div>
                                        <div>
                                            <label className="text-[10px] font-bold text-orange-700 uppercase block mb-1">Onloan Date</label>
                                            <input type="date" className="w-full border-2 border-orange-100 p-2 rounded-xl text-sm bg-white"
                                                value={selectedLog.repairing?.resDate || ""}
                                                onChange={e => setSelectedLog({ ...selectedLog, repairing: { ...selectedLog.repairing, resDate: e.target.value } })} />
                                        </div>
                                        {renderRepairCustomFields('section3')}
                                    </div>

                                    {/* Section 4 — Additional Info */}
                                    {settings?.repairVisibleFields && Object.entries(settings.repairVisibleFields).some(([k,v]) => v && (settings.repairFieldSections?.[k] || 'section4') === 'section4') && (
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-orange-200">
                                            <p className="col-span-full text-[9px] font-black text-orange-400 uppercase tracking-widest">Additional Info</p>
                                            {renderRepairCustomFields('section4')}
                                        </div>
                                    )}
                                </div>

                                <div className="flex justify-end gap-6 pt-6 border-t">
                                    <button type="button" onClick={() => setSelectedLog(null)} className="px-10 py-4 text-gray-400 font-black uppercase tracking-widest hover:text-black transition-all">DISCARD</button>
                                    <button type="submit" className="bg-blue-900 text-white px-16 py-4 rounded-2xl font-black shadow-2xl hover:bg-black transition-all uppercase tracking-[0.2em]">Commit Changes</button>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>
            )}

            {fsrLog && <FieldServiceReport log={fsrLog} onClose={() => setFsrLog(null)} />}
            {showHistory && <DeviceHistoryModal history={deviceHistory} serialNo={historySerial} onClose={() => setShowHistory(false)} />}

            {/* ── NOTIFY EMAIL MODAL ── */}
            {notifyModal && (
                <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-md flex items-center justify-center p-4 z-50">
                    <div className={`bg-white rounded-[2.5rem] w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl border-t-8 ${notifyModal.isReminder ? 'border-amber-500' : 'border-indigo-600'}`}>
                        <div className="px-8 py-6 border-b border-gray-100 flex items-center justify-between flex-shrink-0">
                            <div>
                                <p className={`text-[9px] font-black uppercase tracking-[0.3em] ${notifyModal.isReminder ? 'text-amber-500' : 'text-indigo-500'}`}>
                                    {notifyModal.isReminder ? '🔔 Reminder Email' : '✉ Completion Notification'}
                                </p>
                                <h3 className="text-lg font-black text-slate-800 uppercase tracking-tight">
                                    {notifyModal.isReminder ? 'Send Reminder' : 'Send Email'}
                                </h3>
                            </div>
                            <button onClick={() => setNotifyModal(null)}
                                className="w-9 h-9 rounded-full bg-gray-100 hover:bg-red-500 hover:text-white font-black text-gray-400 transition-all flex items-center justify-center">✕</button>
                        </div>
                        <div className="flex-1 overflow-y-auto px-8 py-6 space-y-5">
                            <div className="space-y-3">
                                <div>
                                    <label className="text-[9px] font-black text-slate-500 uppercase tracking-widest block mb-1">To</label>
                                    <input type="text" value={notifyModal.to} onChange={e => setNotifyModal(p => ({...p, to: e.target.value}))}
                                        className="w-full border-2 border-indigo-100 p-2.5 rounded-xl text-sm font-bold outline-none focus:border-indigo-400" />
                                </div>
                                <div>
                                    <label className="text-[9px] font-black text-slate-500 uppercase tracking-widest block mb-1">CC</label>
                                    <input type="text" value={notifyModal.cc} onChange={e => setNotifyModal(p => ({...p, cc: e.target.value}))}
                                        className="w-full border-2 border-gray-100 p-2.5 rounded-xl text-sm font-bold outline-none focus:border-indigo-300" />
                                </div>
                                <div>
                                    <label className="text-[9px] font-black text-slate-500 uppercase tracking-widest block mb-1">Subject</label>
                                    <input type="text" value={notifyModal.subject} onChange={e => setNotifyModal(p => ({...p, subject: e.target.value}))}
                                        className="w-full border-2 border-gray-100 p-2.5 rounded-xl text-sm font-bold outline-none focus:border-indigo-300" />
                                </div>
                            </div>
                            <div>
                                <label className="text-[9px] font-black text-slate-500 uppercase tracking-widest block mb-2">Log Details</label>
                                <div className="border-2 border-gray-100 rounded-2xl overflow-hidden">
                                    <table className="w-full text-left">
                                        <thead className="bg-slate-900 text-white">
                                            <tr>
                                                <th className="p-3 text-[9px] font-black uppercase tracking-widest">ORYSYS Ref</th>
                                                <th className="p-3 text-[9px] font-black uppercase tracking-widest">Branch / Dept</th>
                                                <th className="p-3 text-[9px] font-black uppercase tracking-widest">Remarks</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {notifyModal.rows.map((row, i) => (
                                                <tr key={i} className="border-t border-gray-50">
                                                    <td className="p-2">
                                                        <input value={row.ref} onChange={e => setNotifyModal(p => { const rows=[...p.rows]; rows[i]={...rows[i],ref:e.target.value}; return {...p,rows}; })}
                                                            className="w-full border border-blue-100 p-1.5 rounded-lg text-xs font-black text-blue-700 outline-none focus:border-blue-400" />
                                                    </td>
                                                    <td className="p-2">
                                                        <input value={row.location} onChange={e => setNotifyModal(p => { const rows=[...p.rows]; rows[i]={...rows[i],location:e.target.value}; return {...p,rows}; })}
                                                            className="w-full border border-gray-100 p-1.5 rounded-lg text-xs font-bold text-gray-700 outline-none focus:border-blue-300" />
                                                    </td>
                                                    <td className="p-2">
                                                        <input value={row.remarks} onChange={e => setNotifyModal(p => { const rows=[...p.rows]; rows[i]={...rows[i],remarks:e.target.value}; return {...p,rows}; })}
                                                            className="w-full border border-gray-100 p-1.5 rounded-lg text-xs font-bold text-gray-700 outline-none focus:border-blue-300" />
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                            <div>
                                <label className="text-[9px] font-black text-slate-500 uppercase tracking-widest block mb-2">Email Preview</label>
                                <div className="border-2 border-gray-100 rounded-2xl overflow-hidden bg-gray-50 p-4"
                                    dangerouslySetInnerHTML={{ __html: buildEmailHtml(notifyModal.emailConfig, notifyModal.rows) }} />
                            </div>
                        </div>
                        <div className="px-8 py-5 border-t border-gray-100 flex gap-3 justify-end flex-shrink-0">
                            <button onClick={() => setNotifyModal(null)} className="px-8 py-3 text-gray-400 font-black uppercase text-xs hover:text-slate-700 transition-all">Cancel</button>
                            <button onClick={sendNotify} disabled={notifySending || !notifyModal.to}
                                className={`disabled:opacity-40 text-white px-10 py-3 rounded-2xl font-black uppercase text-xs shadow-lg transition-all active:scale-95 flex items-center gap-2 ${notifyModal.isReminder ? 'bg-amber-500 hover:bg-amber-700' : 'bg-indigo-600 hover:bg-indigo-800'}`}>
                                {notifySending
                                    ? <span className="animate-pulse">Sending...</span>
                                    : notifyModal.isReminder
                                        ? <><span>🔔</span> Send Reminder</>
                                        : <><span>✉</span> Send Email</>
                                }
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ── DELETE LOG MODAL ── */}
            {deleteModal && (
                <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-[2.5rem] w-full max-w-md shadow-2xl border-t-8 border-red-600 overflow-hidden">
                        <div className="px-8 py-6 border-b border-gray-100 flex items-center justify-between">
                            <div>
                                <p className="text-[9px] font-black text-red-500 uppercase tracking-[0.3em]">⚠ Permanent Action</p>
                                <h3 className="text-lg font-black text-slate-800 uppercase tracking-tight">Delete Log by OM Ref</h3>
                            </div>
                            <button onClick={() => setDeleteModal(false)} className="text-gray-300 hover:text-gray-700 text-3xl font-black leading-none transition-colors">×</button>
                        </div>
                        <div className="px-8 py-6 space-y-4">
                            <p className="text-xs text-gray-500 font-bold">Enter the OM Reference number of the log you want to permanently delete. This action cannot be undone.</p>
                            <div className="flex gap-3">
                                <input type="text" placeholder="e.g. OM260306010"
                                    value={deleteInput}
                                    onChange={e => { setDeleteInput(e.target.value); setDeleteResult(null); }}
                                    onKeyDown={e => e.key === 'Enter' && handleDeleteByOM()}
                                    className="flex-1 border-2 border-gray-200 focus:border-red-400 rounded-xl px-4 py-3 text-sm font-mono font-black outline-none uppercase tracking-wider" />
                                <button onClick={handleDeleteByOM} disabled={deleteLoading || !deleteInput.trim()}
                                    className="bg-red-600 hover:bg-red-800 disabled:opacity-40 text-white px-6 py-3 rounded-xl font-black uppercase text-xs transition-all active:scale-95">
                                    {deleteLoading ? '...' : '🗑 Delete'}
                                </button>
                            </div>
                            {deleteResult && (
                                <div className={`rounded-xl px-4 py-3 text-xs font-black ${deleteResult.success ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-red-50 text-red-700 border border-red-200'}`}>
                                    {deleteResult.message}
                                </div>
                            )}
                        </div>
                        <div className="px-8 py-5 border-t border-gray-100 flex justify-end">
                            <button onClick={() => { setDeleteModal(false); setDeleteResult(null); setDeleteInput(''); }}
                                className="bg-gray-100 hover:bg-gray-200 text-gray-700 px-8 py-3 rounded-2xl font-black uppercase text-xs transition-all">
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ── CONFIRM DELETE ROW MODAL ── */}
            {confirmDelete && (
                <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-[2.5rem] w-full max-w-sm shadow-2xl border-t-8 border-red-600 overflow-hidden">
                        <div className="px-8 py-6 border-b border-gray-100">
                            <p className="text-[9px] font-black text-red-500 uppercase tracking-[0.3em] mb-1">⚠ Permanent Action</p>
                            <h3 className="text-lg font-black text-slate-800 uppercase tracking-tight">Delete Log</h3>
                        </div>
                        <div className="px-8 py-6 space-y-3">
                            <p className="text-sm text-gray-600 font-bold">Are you sure you want to delete this log?</p>
                            <div className="bg-red-50 border border-red-200 rounded-2xl p-4 space-y-1">
                                <p className="text-xs font-black text-red-700 uppercase tracking-widest">{confirmDelete.oneZeroRef}</p>
                                <p className="text-[10px] text-gray-500 font-bold">{confirmDelete.serialNo} — {confirmDelete.brandName} {confirmDelete.model}</p>
                                <p className="text-[10px] text-gray-500 font-bold">{confirmDelete.location}</p>
                            </div>
                            <p className="text-[10px] text-red-500 font-black">This cannot be undone.</p>
                        </div>
                        <div className="px-8 py-5 border-t border-gray-100 flex gap-3 justify-end">
                            <button onClick={() => setConfirmDelete(null)}
                                className="bg-gray-100 hover:bg-gray-200 text-gray-700 px-6 py-3 rounded-2xl font-black uppercase text-xs transition-all">
                                Cancel
                            </button>
                            <button onClick={handleDeleteRow} disabled={deleteLoading}
                                className="bg-red-600 hover:bg-red-800 disabled:opacity-40 text-white px-6 py-3 rounded-2xl font-black uppercase text-xs transition-all active:scale-95">
                                {deleteLoading ? 'Deleting...' : '🗑 Delete'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default RepairSection;