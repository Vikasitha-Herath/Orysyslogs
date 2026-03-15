import React, { useState, useEffect } from 'react';
import axios from 'axios';
import BACKEND_URL from '../config';

const API_BASE = `${BACKEND_URL}/api/users`;

const UserManagement = () => {
    const [users, setUsers]           = useState([]);
    const [email, setEmail]           = useState("");
    const [password, setPassword]     = useState("");
    const [role, setRole]             = useState("User");
    const [message, setMessage]       = useState("");
    const [editingUser, setEditingUser] = useState(null);

    const fetchUsers = async () => {
        try {
            const res = await axios.get(API_BASE);
            setUsers(res.data);
        } catch (err) { console.error("Error fetching users:", err); }
    };

    // eslint-disable-next-line react-hooks/exhaustive-deps
    useEffect(() => { fetchUsers(); }, []);

    const handleSaveUser = async (e) => {
        e.preventDefault();
        try {
            if (editingUser) {
                await axios.put(`${API_BASE}/update/${editingUser._id}`, { email, role, password });
                setMessage("✅ User Updated Successfully!");
            } else {
                await axios.post(`${API_BASE}/create`, { email, password, role });
                setMessage("✅ User Created Successfully!");
            }
            resetForm();
            fetchUsers();
        } catch (err) { setMessage("❌ Operation failed. Email might already exist."); }
    };

    const handleDelete = async (id) => {
        if (!window.confirm("Are you sure you want to delete this user?")) return;
        try {
            await axios.delete(`${API_BASE}/delete/${id}`);
            setMessage("🗑️ User Deleted Successfully!");
            fetchUsers();
        } catch (err) { setMessage("❌ Delete failed."); }
    };

    const resetForm = () => {
        setEmail(""); setPassword(""); setRole("User"); setEditingUser(null);
    };

    const startEdit = (user) => {
        setEditingUser(user); setEmail(user.email); setRole(user.role); setPassword("");
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    return (
        <div className="max-w-6xl mx-auto mt-10 p-4 font-sans">
            <div className="bg-white p-8 rounded-[2.5rem] shadow-2xl border-t-8 border-green-600 mb-10">
                <div className="mb-8 text-center">
                    <h2 className="text-3xl font-black text-slate-800 uppercase tracking-tighter">
                        {editingUser ? "Edit User Account" : "System User Control"}
                    </h2>
                    <p className="text-gray-400 text-xs font-bold uppercase tracking-widest mt-2 italic">
                        {editingUser ? `Modifying: ${editingUser.email}` : "SuperAdmin Exclusive Portal"}
                    </p>
                </div>

                {message && (
                    <div className={`mb-6 p-4 rounded-2xl text-center font-bold text-sm ${message.includes('✅') || message.includes('🗑️') ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                        {message}
                    </div>
                )}

                <form onSubmit={handleSaveUser} className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="flex flex-col">
                        <label className="text-[10px] font-black text-gray-400 uppercase mb-2 ml-1 tracking-widest">Account Email</label>
                        <input className="w-full border-2 border-gray-100 p-4 rounded-2xl outline-none focus:border-green-500 transition-all font-semibold"
                            type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
                    </div>
                    <div className="flex flex-col">
                        <label className="text-[10px] font-black text-gray-400 uppercase mb-2 ml-1 tracking-widest">
                            {editingUser ? "New Password (Leave blank to keep current)" : "Temporary Password"}
                        </label>
                        <input className="w-full border-2 border-gray-100 p-4 rounded-2xl outline-none focus:border-green-500 transition-all"
                            type="password" placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} required={!editingUser} />
                    </div>
                    <div className="flex flex-col md:col-span-2">
                        <label className="text-[10px] font-black text-gray-400 uppercase mb-2 ml-1 tracking-widest">Assigned Role</label>
                        <select className="w-full border-2 border-gray-100 p-4 rounded-2xl outline-none focus:border-green-500 font-bold text-slate-700 bg-white"
                            value={role} onChange={(e) => setRole(e.target.value)}>
                            <option value="User">Normal User (Logs & Updates)</option>
                            <option value="Admin">Admin (Customization & Reports)</option>
                            <option value="SuperAdmin">SuperAdmin (Full Control)</option>
                        </select>
                    </div>
                    <div className="md:col-span-2 flex gap-4 justify-center mt-6">
                        <button type="submit" className="bg-green-600 hover:bg-black text-white px-16 py-4 rounded-2xl font-black uppercase tracking-widest shadow-xl transition-all active:scale-95">
                            {editingUser ? "Update Account" : "Create Account"}
                        </button>
                        {editingUser && (
                            <button type="button" onClick={resetForm} className="bg-gray-200 text-gray-600 px-10 py-4 rounded-2xl font-black uppercase tracking-widest hover:bg-gray-300 transition-all">
                                Cancel
                            </button>
                        )}
                    </div>
                </form>
            </div>

            <div className="bg-white rounded-[2.5rem] shadow-xl overflow-hidden border border-gray-100">
                <div className="p-6 border-b bg-slate-50">
                    <h3 className="font-black text-slate-800 uppercase text-sm tracking-widest">Active System Users ({users.length})</h3>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead className="bg-slate-900 text-white text-[10px] font-black uppercase tracking-widest">
                            <tr>
                                <th className="p-5">User Email</th>
                                <th className="p-5">Access Level</th>
                                <th className="p-5 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-50">
                            {users.map(user => (
                                <tr key={user._id} className="hover:bg-slate-50 transition-colors">
                                    <td className="p-5 font-semibold text-slate-700">{user.email}</td>
                                    <td className="p-5">
                                        <span className={`px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-tighter ${user.role === 'SuperAdmin' ? 'bg-purple-100 text-purple-700' : user.role === 'Admin' ? 'bg-orange-100 text-orange-700' : 'bg-blue-100 text-blue-700'}`}>
                                            {user.role}
                                        </span>
                                    </td>
                                    <td className="p-5 text-right flex gap-2 justify-end">
                                        <button onClick={() => startEdit(user)} className="p-2 text-blue-500 hover:bg-blue-50 rounded-lg transition-all font-bold text-xs uppercase">Edit</button>
                                        <button onClick={() => handleDelete(user._id)} className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-all font-bold text-xs uppercase">Delete</button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
};

export default UserManagement;