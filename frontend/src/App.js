import React, { useState, useEffect } from 'react';
import Login from './pages/Login';
import LogEntry from './pages/LogEntry';
import RepairSection from './pages/RepairSection';
import BulkUpload from './pages/BulkUpload';
import AdminPortal from './pages/AdminPortal';
import UserManagement from './pages/UserManagement';
import { io } from 'socket.io-client';
import BACKEND_URL from './config';

const socket = io(BACKEND_URL, {
    transports: ['websocket', 'polling'],
    reconnectionAttempts: 5,
    reconnectionDelay: 1000,
});

// ─── Icons ───────────────────────────────────────────────────────────────────
const Icon = ({ name }) => {
    const icons = {
        log:    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>,
        repair: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>,
        upload: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="16 16 12 12 8 16"/><line x1="12" y1="12" x2="12" y2="21"/><path d="M20.39 18.39A5 5 0 0 0 18 9h-1.26A8 8 0 1 0 3 16.3"/></svg>,
        admin:  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>,
        users:  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>,
        logout: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>,
    };
    return <span className="w-5 h-5 flex-shrink-0">{icons[name]}</span>;
};

// ─── Navigation Config ────────────────────────────────────────────────────────
const getNavItems = (role) => {
    const items = [
        { id: 'log',    label: 'New Log',        icon: 'log',    roles: ['SuperAdmin','Admin','User'] },
        { id: 'repair', label: 'Repair & Status', icon: 'repair', roles: ['SuperAdmin','Admin','User'] },
        { id: 'upload', label: 'Excel Sync',      icon: 'upload', roles: ['SuperAdmin','Admin'] },
        { id: 'admin',  label: 'Admin Tools',     icon: 'admin',  roles: ['SuperAdmin','Admin'] },
        { id: 'users',  label: 'User Management', icon: 'users',  roles: ['SuperAdmin'] },
    ];
    return items.filter(i => i.roles.includes(role));
};

// ─── Main App ─────────────────────────────────────────────────────────────────
export default function App() {
    const [user, setUser]           = useState(null);
    const [page, setPage]           = useState('log');
    const [sidebarOpen, setSidebar] = useState(true);
    const [isLive, setIsLive]       = useState(false);
    const [now, setNow]             = useState(new Date());

    // Restore session
    useEffect(() => {
        let token = localStorage.getItem('token');
        let role  = localStorage.getItem('role');
        let email = localStorage.getItem('email');
        if (!token) {
            try {
                const legacy = JSON.parse(localStorage.getItem('user') || 'null');
                if (legacy?.token) {
                    token = legacy.token; role = legacy.role; email = legacy.email;
                    localStorage.setItem('token', token);
                    localStorage.setItem('role',  role);
                    localStorage.setItem('email', email);
                    localStorage.removeItem('user');
                }
            } catch {}
        }
        if (token && role) setUser({ token, role, email });
    }, []);

    // Live clock
    useEffect(() => {
        const t = setInterval(() => setNow(new Date()), 1000);
        return () => clearInterval(t);
    }, []);

    // Socket live indicator
    useEffect(() => {
        socket.on('connect',    () => setIsLive(true));
        socket.on('disconnect', () => setIsLive(false));
        if (socket.connected) setIsLive(true);
        return () => { socket.off('connect'); socket.off('disconnect'); };
    }, []);

    const handleLogin = ({ token, role, email }) => {
        localStorage.setItem('token', token);
        localStorage.setItem('role',  role);
        localStorage.setItem('email', email);
        setUser({ token, role, email });
        setPage('log');
    };

    const handleLogout = () => {
        localStorage.clear();
        setUser(null);
    };

    if (!user) return <Login onLogin={handleLogin} />;

    const navItems   = getNavItems(user.role);
    const currentNav = navItems.find(n => n.id === page) || navItems[0];

    const pageMap = {
        log:    <LogEntry />,
        repair: <RepairSection role={user.role} />,
        upload: <BulkUpload />,
        admin:  <AdminPortal />,
        users:  <UserManagement />,
    };

    const fmtTime = (d) => d.toLocaleTimeString('en-US',  { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true });
    const fmtDate = (d) => d.toLocaleDateString('en-GB',  { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' });

    return (
        <div className="flex h-screen bg-gray-50 overflow-hidden" style={{fontFamily:"'Segoe UI', system-ui, sans-serif"}}>

            {/* ── SIDEBAR ── */}
            <aside className={`flex-shrink-0 flex flex-col bg-slate-900 text-white transition-all duration-300 ease-in-out ${sidebarOpen ? 'w-64' : 'w-16'} relative z-20`}>
                <div className={`flex items-center gap-3 px-4 py-5 border-b border-slate-700/50 ${!sidebarOpen && 'justify-center'}`}>
                    <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center flex-shrink-0 shadow-lg">
                        <span className="text-white font-black text-xs">OL</span>
                    </div>
                    {sidebarOpen && (
                        <div className="overflow-hidden">
                            <p className="font-black text-sm tracking-tight text-white leading-tight">ORYSYS</p>
                            <p className="text-[9px] text-slate-400 font-bold uppercase tracking-widest">Maintenance Logs</p>
                        </div>
                    )}
                </div>

                <button onClick={() => setSidebar(!sidebarOpen)}
                    className="absolute -right-3 top-6 w-6 h-6 bg-slate-700 hover:bg-blue-600 rounded-full flex items-center justify-center shadow-lg transition-all z-10 border border-slate-600">
                    <svg viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" className="w-3 h-3">
                        {sidebarOpen ? <polyline points="15 18 9 12 15 6"/> : <polyline points="9 18 15 12 9 6"/>}
                    </svg>
                </button>

                {sidebarOpen && (
                    <div className="px-4 pt-5 pb-2">
                        <p className="text-[9px] font-black text-slate-500 uppercase tracking-[0.25em]">Navigation</p>
                    </div>
                )}

                <nav className="flex-1 px-2 py-2 space-y-1 overflow-y-auto">
                    {navItems.map(item => {
                        const active = page === item.id;
                        return (
                            <button key={item.id} onClick={() => setPage(item.id)} title={!sidebarOpen ? item.label : ''}
                                className={`w-full flex items-center gap-3 px-3 py-3 rounded-xl text-left transition-all duration-150 ${active ? 'bg-blue-600 text-white shadow-lg shadow-blue-900/50' : 'text-slate-400 hover:bg-slate-800 hover:text-white'} ${!sidebarOpen && 'justify-center'}`}>
                                <Icon name={item.icon} />
                                {sidebarOpen && <span className="font-bold text-xs tracking-wide truncate">{item.label}</span>}
                                {active && sidebarOpen && <span className="ml-auto w-1.5 h-1.5 rounded-full bg-blue-300 flex-shrink-0"></span>}
                            </button>
                        );
                    })}
                </nav>

                <div className="border-t border-slate-700/50 p-3 space-y-2">
                    <div className={`flex items-center gap-2 px-2 py-1.5 rounded-lg ${isLive ? 'bg-green-900/30' : 'bg-red-900/30'} ${!sidebarOpen && 'justify-center'}`}>
                        <span className={`w-2 h-2 rounded-full flex-shrink-0 ${isLive ? 'bg-green-400 animate-pulse' : 'bg-red-400'}`}></span>
                        {sidebarOpen && <span className={`text-[9px] font-black uppercase tracking-widest ${isLive ? 'text-green-400' : 'text-red-400'}`}>{isLive ? 'Live' : 'Offline'}</span>}
                    </div>
                    {sidebarOpen && (
                        <div className="px-2 py-1">
                            <p className="text-[9px] text-slate-500 uppercase font-bold tracking-wider truncate">{user.email}</p>
                            <p className="text-[10px] font-black text-blue-400 uppercase">{user.role}</p>
                        </div>
                    )}
                    <button onClick={handleLogout} title={!sidebarOpen ? 'Logout' : ''}
                        className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-slate-400 hover:bg-red-900/50 hover:text-red-400 transition-all ${!sidebarOpen && 'justify-center'}`}>
                        <Icon name="logout" />
                        {sidebarOpen && <span className="font-bold text-xs">Sign Out</span>}
                    </button>
                </div>
            </aside>

            {/* ── MAIN AREA ── */}
            <div className="flex-1 flex flex-col overflow-hidden min-w-0">
                <header className="flex-shrink-0 bg-white border-b border-gray-200 px-6 py-3 flex items-center justify-between shadow-sm z-10">
                    <div>
                        <h1 className="font-black text-slate-800 text-base tracking-tight leading-tight">{currentNav?.label}</h1>
                        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">ORYSYS — Maintenance & Support</p>
                    </div>
                    <div className="flex items-center gap-4">
                        <div className="text-right hidden md:block">
                            <p className="font-black text-slate-700 text-sm tabular-nums">{fmtTime(now)}</p>
                            <p className="text-[10px] text-slate-400 font-bold">{fmtDate(now)}</p>
                        </div>
                        <div className={`px-3 py-1.5 rounded-full text-[9px] font-black uppercase tracking-widest ${user.role === 'SuperAdmin' ? 'bg-purple-100 text-purple-700' : user.role === 'Admin' ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-600'}`}>
                            {user.role}
                        </div>
                    </div>
                </header>

                <main className="flex-1 overflow-y-auto p-6 bg-gray-50">
                    {pageMap[page] || pageMap['log']}
                </main>

                <footer className="flex-shrink-0 bg-white border-t border-gray-200 px-6 py-2.5 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="w-5 h-5 bg-blue-600 rounded flex items-center justify-center">
                            <span className="text-white font-black text-[8px]">OL</span>
                        </div>
                        <p className="text-[10px] text-gray-400 font-bold">ORYSYS Maintenance Logs &nbsp;·&nbsp; Developed By zenstack360.</p>
                    </div>
                    <div className="flex items-center gap-4">
                        <p className="text-[10px] text-gray-400 font-bold hidden sm:block">Maintenance & Support Service Division</p>
                        <div className={`flex items-center gap-1.5 px-2 py-1 rounded-full text-[9px] font-black uppercase ${isLive ? 'bg-green-50 text-green-600' : 'bg-red-50 text-red-500'}`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${isLive ? 'bg-green-500 animate-pulse' : 'bg-red-400'}`}></span>
                            {isLive ? 'Connected' : 'Reconnecting...'}
                        </div>
                    </div>
                </footer>
            </div>
        </div>
    );
}