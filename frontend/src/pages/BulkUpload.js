import React, { useState, useEffect } from 'react';
import * as XLSX from 'xlsx';
import axios from 'axios';
import BACKEND_URL from '../config';

const CHUNK_SIZE = 100;
const API_BASE   = `${BACKEND_URL}/api`;

const BulkUpload = () => {
    const [loading, setLoading]   = useState(false);
    const [wiping, setWiping]     = useState(false);
    const [settings, setSettings] = useState(null);
    const [progress, setProgress] = useState(null); // { current, total, imported, skipped }
    const [result, setResult]     = useState(null); // final summary
    const [error, setError]       = useState(null);

    useEffect(() => {
        axios.get(`${API_BASE}/admin/settings`).then(res => setSettings(res.data));
    }, []);

    // ─── Download Template ────────────────────────────────────────────────────
    const downloadTemplate = () => {
        if (!settings) return alert("Settings not loaded yet.");

        const headers = [
            "1Zero Ref (OM Number)", "Vendor", "Job Type", "Vendor Ref",
            "Serial Number", "Location", "Informed By", "Item", "Brand",
            "Model", "Initial Status", "Date", "Time", "Problem"
        ];

        // Dynamic custom fields
        Object.keys(settings.visibleFields)
            .filter(key => key.startsWith('custom') && settings.visibleFields[key])
            .forEach(key => {
                const label = settings.fieldLabels[key] || key;
                if (!headers.includes(label)) headers.push(label);
            });

        // Repair headers
        ["Completed Date", "Completed Time", "Engineer's Name", "Engineer Comment"]
            .forEach(h => { if (!headers.includes(h)) headers.push(h); });

        const sampleRow = new Array(headers.length).fill("");
        const set = (h, v) => { const i = headers.indexOf(h); if (i > -1) sampleRow[i] = v; };
        set("1Zero Ref (OM Number)", "OM12345");
        set("Vendor",         "CB Tech");
        set("Job Type",       "Warranty");
        set("Vendor Ref",     "V-Ref-001");
        set("Serial Number",  "SN123456");
        set("Location",       "Main Branch");
        set("Informed By",    "User");
        set("Item",           "CPU");
        set("Brand",          "DELL");
        set("Model",          "3070 MT");
        set("Initial Status", "Pending");
        set("Date",           "2026-03-01");
        set("Time",           "10:30");
        set("Problem",        "Power Issue");

        const worksheet = XLSX.utils.aoa_to_sheet([headers, sampleRow]);
        worksheet['!cols'] = headers.map(() => ({ wch: 20 }));
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, "LogTemplate");
        XLSX.writeFile(workbook, "Commercial_Bank_Maintenance_Log_Template.xlsx");
    };

    // ─── Chunked Upload ───────────────────────────────────────────────────────
    const handleFileUpload = (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = async (event) => {
            setLoading(true); setResult(null); setError(null); setProgress(null);
            try {
                const data     = new Uint8Array(event.target.result);
                const workbook = XLSX.read(data, { type: 'array' });
                const jsonData = XLSX.utils.sheet_to_json(workbook.Sheets[workbook.SheetNames[0]]);

                if (jsonData.length === 0) {
                    setError("No data rows found in the Excel file.");
                    setLoading(false);
                    return;
                }

                const chunks = [];
                for (let i = 0; i < jsonData.length; i += CHUNK_SIZE) {
                    chunks.push(jsonData.slice(i, i + CHUNK_SIZE));
                }

                let totalImported = 0;
                let totalSkipped  = 0;

                for (let i = 0; i < chunks.length; i++) {
                    setProgress({
                        current:  i + 1,
                        total:    chunks.length,
                        rows:     jsonData.length,
                        imported: totalImported,
                        skipped:  totalSkipped,
                        percent:  Math.round(((i) / chunks.length) * 100)
                    });
                    const res = await axios.post(`${API_BASE}/logs/bulk-import-dynamic`, {
                        data:     chunks[i],
                        settings: settings
                    });
                    totalImported += res.data.imported || 0;
                    totalSkipped  += res.data.skipped  || 0;
                }

                setProgress(null);
                setResult({ total: jsonData.length, imported: totalImported, skipped: totalSkipped });

            } catch (err) {
                console.error("Upload error:", err);
                setError(err.response?.data?.error || "Upload failed. Check Excel column names and try again.");
                setProgress(null);
            } finally {
                setLoading(false);
                e.target.value = "";
            }
        };
        reader.readAsArrayBuffer(file);
    };

    // ─── Wipe All Data ────────────────────────────────────────────────────────
    const handleWipeAll = async () => {
        const confirm1 = window.confirm("⚠️ WARNING: This will permanently delete ALL log records from the database.\n\nThis action CANNOT be undone.\n\nAre you sure?");
        if (!confirm1) return;
        const confirm2 = window.confirm("🔴 FINAL CONFIRMATION: Type OK to confirm you want to wipe ALL data.");
        if (!confirm2) return;

        setWiping(true);
        try {
            const res = await axios.delete(`${API_BASE}/logs/wipe-all`);
            alert(`✅ All data wiped successfully. ${res.data.deleted} records deleted.`);
            setResult(null);
        } catch (err) {
            alert("❌ Wipe failed: " + (err.response?.data?.error || err.message));
        } finally { setWiping(false); }
    };

    return (
        <div className="max-w-5xl mx-auto mt-10 p-10 bg-white rounded-[3rem] shadow-2xl border-t-8 border-blue-900 font-sans">
            <div className="text-center mb-10">
                <h2 className="text-3xl font-black text-slate-800 uppercase tracking-tighter leading-none">Smart Excel Sync</h2>
                <p className="text-gray-400 text-[10px] font-bold uppercase mt-3 tracking-[0.2em]">Commercial Bank Maintenance Data Management</p>
            </div>

            {/* Upload / Download Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-8">
                <div className="p-10 bg-slate-50 rounded-[2.5rem] border-2 border-slate-100 flex flex-col items-center hover:border-blue-400 transition-all">
                    <div className="text-4xl mb-4">📥</div>
                    <h3 className="font-black text-blue-900 uppercase text-xs mb-2">1. Download Template</h3>
                    <p className="text-[9px] text-gray-400 uppercase font-bold mb-6 text-center leading-relaxed">
                        Generates a sheet perfectly aligned with your<br/>current form layout and custom fields.
                    </p>
                    <button onClick={downloadTemplate}
                        className="bg-blue-900 text-white px-10 py-3 rounded-xl font-black uppercase text-[10px] hover:bg-black transition-all shadow-lg active:scale-95">
                        Generate XLSX
                    </button>
                </div>

                <div className="p-10 bg-slate-50 rounded-[2.5rem] border-2 border-slate-100 flex flex-col items-center hover:border-green-400 transition-all">
                    <div className="text-4xl mb-4">📤</div>
                    <h3 className="font-black text-green-900 uppercase text-xs mb-2">2. Upload & Sync</h3>
                    <p className="text-[9px] text-gray-400 uppercase font-bold mb-2 text-center leading-relaxed">
                        Supports large files (4500+ rows).<br/>Uploaded in chunks automatically.
                    </p>
                    <p className="text-[9px] text-blue-500 font-black uppercase mb-6 text-center">
                        Chunk size: {CHUNK_SIZE} rows per batch
                    </p>
                    <input type="file" accept=".xlsx,.xls" onChange={handleFileUpload} id="file-sync" className="hidden" disabled={loading} />
                    <label htmlFor="file-sync"
                        className={`text-white px-10 py-3 rounded-xl font-black uppercase text-[10px] cursor-pointer transition-all shadow-lg ${loading ? 'bg-gray-400 cursor-not-allowed' : 'bg-green-600 hover:bg-black'}`}>
                        {loading ? "Uploading..." : "Process Upload"}
                    </label>
                </div>
            </div>

            {/* Progress Bar */}
            {progress && (
                <div className="mb-8 p-8 bg-blue-50 rounded-[2rem] border-2 border-blue-200">
                    <div className="flex justify-between items-center mb-3">
                        <p className="text-xs font-black text-blue-900 uppercase">Uploading Chunk {progress.current} of {progress.total}</p>
                        <p className="text-xs font-black text-blue-600">{progress.percent}%</p>
                    </div>
                    <div className="h-4 bg-blue-100 rounded-full overflow-hidden shadow-inner mb-3">
                        <div className="h-full bg-gradient-to-r from-blue-600 to-green-500 rounded-full transition-all duration-500"
                            style={{ width: `${progress.percent}%` }}></div>
                    </div>
                    <div className="flex gap-6 text-[10px] font-black uppercase text-gray-500">
                        <span>Total Rows: {progress.rows}</span>
                        <span className="text-green-600">Imported: {progress.imported}</span>
                        <span className="text-red-500">Skipped: {progress.skipped}</span>
                    </div>
                </div>
            )}

            {/* Success Result */}
            {result && (
                <div className="mb-8 p-8 bg-green-50 rounded-[2rem] border-2 border-green-300">
                    <h4 className="text-sm font-black text-green-800 uppercase mb-4">✅ Upload Complete</h4>
                    <div className="grid grid-cols-3 gap-4 text-center">
                        <div className="bg-white p-4 rounded-2xl shadow-sm">
                            <p className="text-[9px] font-black text-gray-400 uppercase">Total Rows</p>
                            <p className="text-3xl font-black text-slate-800">{result.total}</p>
                        </div>
                        <div className="bg-white p-4 rounded-2xl shadow-sm">
                            <p className="text-[9px] font-black text-gray-400 uppercase">Imported</p>
                            <p className="text-3xl font-black text-green-600">{result.imported}</p>
                        </div>
                        <div className="bg-white p-4 rounded-2xl shadow-sm">
                            <p className="text-[9px] font-black text-gray-400 uppercase">Skipped</p>
                            <p className="text-3xl font-black text-red-500">{result.skipped}</p>
                        </div>
                    </div>
                </div>
            )}

            {/* Error */}
            {error && (
                <div className="mb-8 p-6 bg-red-50 rounded-[2rem] border-2 border-red-200">
                    <p className="text-xs font-black text-red-700 uppercase">❌ {error}</p>
                </div>
            )}

            {/* Technical Guidance */}
            <div className="bg-slate-900 p-8 rounded-[2rem] text-white mb-8">
                <h4 className="text-[10px] font-black text-blue-400 uppercase tracking-widest mb-4 border-b border-slate-800 pb-2">Technical Guidance</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-2 text-[10px] text-gray-500 font-bold uppercase leading-relaxed">
                    <p>• Avoid modifying the Column Headers (Row 1).</p>
                    <p>• "1Zero Ref" and "Serial Number" are required per row.</p>
                    <p>• Date format should be YYYY-MM-DD for accuracy.</p>
                    <p>• Custom fields mapped automatically by label name.</p>
                    <p>• Large files are uploaded in {CHUNK_SIZE}-row chunks automatically.</p>
                    <p>• Do not close the browser during upload.</p>
                </div>
            </div>

            {/* Danger Zone */}
            <div className="p-8 bg-red-50 rounded-[2rem] border-2 border-red-200">
                <div className="flex justify-between items-center flex-wrap gap-4">
                    <div>
                        <h4 className="text-sm font-black text-red-700 uppercase tracking-widest">🗑 Danger Zone — Wipe All Data</h4>
                        <p className="text-[10px] text-red-400 font-bold uppercase mt-1">
                            Permanently deletes every log record from the database. This cannot be undone.
                        </p>
                    </div>
                    <button onClick={handleWipeAll} disabled={wiping}
                        className={`px-8 py-4 rounded-2xl font-black uppercase text-xs tracking-widest shadow-xl transition-all ${wiping ? 'bg-gray-300 text-gray-500 cursor-not-allowed' : 'bg-red-600 text-white hover:bg-red-900 active:scale-95'}`}>
                        {wiping ? "Wiping..." : "⚠️ Wipe All Records"}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default BulkUpload;