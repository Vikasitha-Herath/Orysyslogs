import React, { useState } from 'react';
import axios from 'axios';
import BACKEND_URL from '../config';

const Login = ({ onLogin }) => {
    const [step, setStep]               = useState(1); // 1: Login, 2: Forgot, 3: Reset
    const [email, setEmail]             = useState("");
    const [password, setPassword]       = useState("");
    const [otp, setOtp]                 = useState("");
    const [newPassword, setNewPassword] = useState("");

    const API_BASE = `${BACKEND_URL}/api/auth`;

    const handleLogin = async (e) => {
        e.preventDefault();
        try {
            const res = await axios.post(`${API_BASE}/login`, { email, password });
            localStorage.setItem('token', res.data.token);
            localStorage.setItem('role',  res.data.role);
            localStorage.setItem('email', res.data.email);
            onLogin(res.data);
        } catch (err) { alert("Invalid Credentials"); }
    };

    const handleForgot = async () => {
        try {
            await axios.post(`${API_BASE}/forgot-password`, { email });
            alert("OTP Sent to Email!");
            setStep(3);
        } catch (err) { alert("Email not found"); }
    };

    const handleReset = async () => {
        try {
            await axios.post(`${API_BASE}/reset-password`, { email, otp, newPassword });
            alert("Success! Use your new password to login.");
            setStep(1);
        } catch (err) { alert("Invalid OTP"); }
    };

    return (
        <div className="min-h-screen flex items-center justify-center bg-slate-900 font-sans">
            <div className="bg-white p-10 rounded-[2rem] shadow-2xl w-96 border-t-8 border-blue-600">
                {step === 1 && (
                    <form onSubmit={handleLogin} className="space-y-4">
                        <h2 className="text-3xl font-black text-blue-900 text-center uppercase tracking-tighter">Office Login</h2>
                        <input className="w-full border-2 p-3 rounded-xl outline-none focus:border-blue-500" placeholder="Email" onChange={e => setEmail(e.target.value)} />
                        <input className="w-full border-2 p-3 rounded-xl outline-none focus:border-blue-500" type="password" placeholder="Password" onChange={e => setPassword(e.target.value)} />
                        <button className="w-full bg-blue-900 text-white p-4 rounded-xl font-black uppercase tracking-widest hover:bg-black transition-all">Enter Portal</button>
                        <p onClick={() => setStep(2)} className="text-center text-[10px] font-bold text-gray-400 cursor-pointer hover:text-blue-600 uppercase tracking-widest">Forgot Password?</p>
                    </form>
                )}

                {step === 2 && (
                    <div className="space-y-4">
                        <h2 className="text-xl font-black text-blue-900 uppercase">Recover Password</h2>
                        <input className="w-full border-2 p-3 rounded-xl outline-none focus:border-blue-500" placeholder="Your Registered Email" onChange={e => setEmail(e.target.value)} />
                        <button onClick={handleForgot} className="w-full bg-blue-600 text-white p-4 rounded-xl font-bold uppercase text-xs hover:bg-black transition-all">Send OTP</button>
                        <p onClick={() => setStep(1)} className="text-center text-[10px] font-bold text-gray-400 cursor-pointer uppercase hover:text-blue-600">Back to Login</p>
                    </div>
                )}

                {step === 3 && (
                    <div className="space-y-4">
                        <h2 className="text-xl font-black text-blue-900 uppercase">Verify OTP</h2>
                        <input className="w-full border-2 p-3 rounded-xl font-mono text-center text-xl tracking-[1em] outline-none focus:border-blue-500" placeholder="000000" onChange={e => setOtp(e.target.value)} />
                        <input className="w-full border-2 p-3 rounded-xl outline-none focus:border-blue-500" type="password" placeholder="New Password" onChange={e => setNewPassword(e.target.value)} />
                        <button onClick={handleReset} className="w-full bg-green-600 text-white p-4 rounded-xl font-bold uppercase text-xs hover:bg-black transition-all">Update Password</button>
                        <p onClick={() => setStep(1)} className="text-center text-[10px] font-bold text-gray-400 cursor-pointer uppercase hover:text-blue-600">Back to Login</p>
                    </div>
                )}
            </div>
        </div>
    );
};

export default Login;