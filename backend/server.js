const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const mongoose = require('mongoose');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const nodemailer = require('nodemailer');
require('dotenv').config();

const app = express();

// --- 1. ALLOWED ORIGINS ---
const ALLOWED_ORIGINS = [
    'http://localhost:3000',
    /\.vercel\.app$/,   // allows ALL *.vercel.app subdomains automatically
];

// --- 2. CORS & MIDDLEWARE ---
app.use(cors({
    origin: (origin, callback) => {
        // Allow requests with no origin (curl, server-to-server, mobile)
        if (!origin) return callback(null, true);
        const allowed = ALLOWED_ORIGINS.some(o =>
            typeof o === 'string' ? o === origin : o.test(origin)
        );
        callback(null, allowed);
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"]
}));
app.options(/(.*)/, cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// --- 3. HTTP SERVER + SOCKET.IO ---
const server = http.createServer(app);

const io = new Server(server, {
    cors: {
        origin: (origin, callback) => {
            if (!origin) return callback(null, true);
            const allowed = ALLOWED_ORIGINS.some(o =>
                typeof o === 'string' ? o === origin : o.test(origin)
            );
            callback(null, allowed);
        },
        methods: ["GET", "POST", "PUT", "DELETE"],
        credentials: true
    },
    transports: ['websocket', 'polling']
});

// --- 4. SECRETS & CONFIG ---
const JWT_SECRET = process.env.JWT_SECRET || "office_log_secret_key_2026";

// --- 5. EMAIL CONFIGURATION ---
const transporter = nodemailer.createTransport({
    service: 'gmail',
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    auth: {
        user: process.env.EMAIL_USER || 'zenstack0@gmail.com',
        pass: process.env.EMAIL_PASS || 'acrd cuqo nnyy jcua'
    }
});

transporter.verify((error) => {
    if (error) console.log("Email Configuration Error:", error);
    else console.log("Email Server is ready to send OTPs");
});

// --- 6. MONGODB CONNECTION ---
const MONGO_URI = process.env.MONGO_URI || "mongodb+srv://zenstack0_db_user:zTY6VnhCfxuT89lv@logs.penacmb.mongodb.net/logSystem?retryWrites=true&w=majority";

mongoose.connect(MONGO_URI)
    .then(() => console.log("System Connected to MongoDB Atlas"))
    .catch(err => console.error("MongoDB Connection Error:", err));

// --- 7. DATABASE SCHEMAS ---

const UserSchema = new mongoose.Schema({
    email:      { type: String, required: true, unique: true },
    password:   { type: String, required: true },
    role:       { type: String, enum: ['SuperAdmin', 'Admin', 'User'], default: 'User' },
    otp:        String,
    otpExpires: Date
});

const LogSchema = new mongoose.Schema({
    customer:     { type: String, default: "Commercial Bank" },
    jobType:      String,
    oneZeroRef:   String,
    ownerRef:     String,
    vendorRef:    String,
    loggedDate:   String,
    loggedTime:   String,
    status:       { type: String, default: 'Pending' },
    assigned:     String,
    attendedType: String,
    serialNo:     String,
    location:     String,
    informedBy:   String,
    item:         String,
    brandName:    String,
    model:        String,
    problem:      String,
    custom1:      { type: String, default: "" },
    custom2:      { type: String, default: "" },
    custom3:      { type: String, default: "" },
    custom4:      { type: String, default: "" },
    custom5:      { type: String, default: "" },
    custom6:      { type: String, default: "" },
    custom7:      { type: String, default: "" },
    custom8:      { type: String, default: "" },
    custom9:      { type: String, default: "" },
    custom10:     { type: String, default: "" },
    repairing: {
        firstTreat:      String,
        repairedBy:      String,
        repairedAt:      String,
        engineerComment: String,
        completedDate:   String,
        completedTime:   String,
        onloanSerial:    String,
        resDate:         String,
        resTime:         String,
        slaStatus:       String,
        repairCustom1:   String,
        repairCustom2:   String,
        repairCustom3:   String,
        repairCustom4:   String,
        repairCustom5:   String
    }
}, { timestamps: true });

const SettingsSchema = new mongoose.Schema({
    visibleFields: {
        vendorRef:  { type: Boolean, default: true  },
        location:   { type: Boolean, default: true  },
        informedBy: { type: Boolean, default: true  },
        problem:    { type: Boolean, default: true  },
        jobType:    { type: Boolean, default: true  },
        custom1:    { type: Boolean, default: false },
        custom2:    { type: Boolean, default: false },
        custom3:    { type: Boolean, default: false },
        custom4:    { type: Boolean, default: false },
        custom5:    { type: Boolean, default: false },
        custom6:    { type: Boolean, default: false },
        custom7:    { type: Boolean, default: false },
        custom8:    { type: Boolean, default: false },
        custom9:    { type: Boolean, default: false },
        custom10:   { type: Boolean, default: false }
    },
    fieldLabels: {
        vendorRef:  { type: String, default: "Vendor Ref"    },
        location:   { type: String, default: "Location"      },
        informedBy: { type: String, default: "Informed By"   },
        problem:    { type: String, default: "Problem"       },
        jobType:    { type: String, default: "Job Type"      },
        custom1:    { type: String, default: "Extra Field 1" },
        custom2:    { type: String, default: "Extra Field 2" },
        custom3:    { type: String, default: "Extra Field 3" },
        custom4:    { type: String, default: "Extra Field 4" },
        custom5:    { type: String, default: "Extra Field 5" },
        custom6:    { type: String, default: "Extra Field 6" },
        custom7:    { type: String, default: "Extra Field 7" },
        custom8:    { type: String, default: "Extra Field 8" },
        custom9:    { type: String, default: "Extra Field 9" },
        custom10:   { type: String, default: "Extra Field 10"}
    },
    fieldSections: {
        vendorRef:  { type: String, default: "section1" },
        jobType:    { type: String, default: "section1" },
        location:   { type: String, default: "section2" },
        informedBy: { type: String, default: "section2" },
        problem:    { type: String, default: "section4" },
        custom1:    { type: String, default: "section3" },
        custom2:    { type: String, default: "section3" },
        custom3:    { type: String, default: "section3" },
        custom4:    { type: String, default: "section3" },
        custom5:    { type: String, default: "section3" },
        custom6:    { type: String, default: "section3" },
        custom7:    { type: String, default: "section3" },
        custom8:    { type: String, default: "section3" },
        custom9:    { type: String, default: "section3" },
        custom10:   { type: String, default: "section3" }
    },
    fieldTypes: {
        custom1:    { type: String, default: "text" },
        custom2:    { type: String, default: "text" },
        custom3:    { type: String, default: "text" },
        custom4:    { type: String, default: "text" },
        custom5:    { type: String, default: "text" },
        custom6:    { type: String, default: "text" },
        custom7:    { type: String, default: "text" },
        custom8:    { type: String, default: "text" },
        custom9:    { type: String, default: "text" },
        custom10:   { type: String, default: "text" }
    },
    repairVisibleFields: {
        repairCustom1: { type: Boolean, default: false },
        repairCustom2: { type: Boolean, default: false },
        repairCustom3: { type: Boolean, default: false },
        repairCustom4: { type: Boolean, default: false },
        repairCustom5: { type: Boolean, default: false }
    },
    repairFieldLabels: {
        repairCustom1: { type: String, default: "Repair Extra 1" },
        repairCustom2: { type: String, default: "Repair Extra 2" },
        repairCustom3: { type: String, default: "Repair Extra 3" },
        repairCustom4: { type: String, default: "Repair Extra 4" },
        repairCustom5: { type: String, default: "Repair Extra 5" }
    },
    repairFieldTypes: {
        repairCustom1: { type: String, default: "text" },
        repairCustom2: { type: String, default: "text" },
        repairCustom3: { type: String, default: "text" },
        repairCustom4: { type: String, default: "text" },
        repairCustom5: { type: String, default: "text" }
    },
    repairFieldSections: {
        repairCustom1: { type: String, default: "section4" },
        repairCustom2: { type: String, default: "section4" },
        repairCustom3: { type: String, default: "section4" },
        repairCustom4: { type: String, default: "section4" },
        repairCustom5: { type: String, default: "section4" }
    },
    slaConfig: {
        enabled:      { type: Boolean, default: true  },
        targetHours:  { type: Number,  default: 72    },
        warningHours: { type: Number,  default: 48    },
        jobTypes: {
            Maintenance:     { type: Number, default: 72  },
            Warranty:        { type: Number, default: 168 },
            'Project Based': { type: Number, default: 336 },
            Installation:    { type: Number, default: 48  },
            Other:           { type: Number, default: 72  },
        }
    },
    emailConfig: {
        to:            { type: String, default: '' },
        cc:            { type: String, default: '' },
        subjectLine:   { type: String, default: 'Completed Tickets – Action Required' },
        greeting:      { type: String, default: 'Dear {name},' },
        recipientName: { type: String, default: 'Janagan' },
        bodyIntro:     { type: String, default: 'The below tickets have been successfully completed. Kindly proceed to close them in the ITSM system at your earliest convenience.' },
        signature:     { type: String, default: 'Best Regards,\nVikasitha Herath\nJunior Associate Engineer - IT Support' },
    }
});

const User     = mongoose.model('User',     UserSchema);
const Log      = mongoose.model('Log',      LogSchema);
const Settings = mongoose.model('Settings', SettingsSchema);

// --- 8. SOCKET.IO ---
io.on('connection', (socket) => {
    console.log('Client connected:', socket.id);
    socket.on('disconnect', () => console.log('Client disconnected:', socket.id));
});

// --- 9. HELPERS ---

const parseDatetime = (dateStr, timeStr) => {
    if (!dateStr) return null;
    const d = String(dateStr).trim();
    const t = timeStr && /^\d{1,2}:\d{2}/.test(String(timeStr).trim())
        ? String(timeStr).trim()
        : '00:00';
    const dt = new Date(`${d}T${t}:00`);
    return isNaN(dt.getTime()) ? null : dt;
};

const calcHours = (startDate, startTime, endDate, endTime) => {
    const start = parseDatetime(startDate, startTime);
    const end   = parseDatetime(endDate,   endTime);
    if (!start || !end) return null;
    const diffMs = end.getTime() - start.getTime();
    return diffMs < 0 ? null : diffMs / 3600000;
};

const getStats = async () => {
    const todayStr = new Date().toISOString().split('T')[0];
    const [allDocs, branchStats, oldestPending, todayNewLogs, todayCompleted] = await Promise.all([
        Log.find({}, { status: 1 }).lean(),
        Log.aggregate([
            { $group: { _id: "$location", count: { $sum: 1 } } },
            { $sort:  { count: -1 } },
            { $limit: 10 }
        ]),
        Log.findOne({ status: { $regex: /^pending$/i } }).sort({ createdAt: 1 }),
        Log.countDocuments({ loggedDate: todayStr }),
        Log.countDocuments({ loggedDate: todayStr, status: { $regex: /^completed$/i } })
    ]);
    const total     = allDocs.length;
    const onloan    = allDocs.filter(d => {
        const s = (d.status||'').toLowerCase().replace(/\s+/g,'');
        return s === 'onloan';
    }).length;
    const completed = allDocs.filter(d => (d.status||'').toLowerCase().trim() === 'completed').length;
    const pending   = total - onloan - completed;
    return {
        total, pending, completed, onloan, todayNewLogs, todayCompleted,
        branchStats: branchStats.length > 0 ? branchStats : [{ _id: "No Data", count: 0 }],
        oldestLogDate: oldestPending ? oldestPending.createdAt : null
    };
};

const broadcastUpdate = async (event = 'data_updated', updatedLog = null) => {
    try {
        const stats = await getStats();
        io.emit(event, { stats, log: updatedLog });
    } catch (err) { console.error('Broadcast error:', err); }
};

// --- 10. AUTH ROUTES ---

app.get('/api/auth/setup', async (req, res) => {
    try {
        if (await User.findOne({ email: "super@office.com" })) return res.status(400).send("SuperAdmin already exists.");
        const hashedPassword = await bcrypt.hash("super123", 10);
        await new User({ email: "super@office.com", password: hashedPassword, role: "SuperAdmin" }).save();
        res.send("Root SuperAdmin Activated!");
    } catch (err) { res.status(500).send(err.message); }
});

app.post('/api/auth/login', async (req, res) => {
    const { email, password } = req.body;
    try {
        const user = await User.findOne({ email });
        if (!user) return res.status(404).json({ message: "User not found" });
        if (!await bcrypt.compare(password, user.password)) return res.status(400).json({ message: "Invalid credentials" });
        const token = jwt.sign({ id: user._id, role: user.role }, JWT_SECRET, { expiresIn: '1d' });
        res.json({ token, role: user.role, email: user.email });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/auth/forgot-password', async (req, res) => {
    const { email } = req.body;
    try {
        const user = await User.findOne({ email });
        if (!user) return res.status(404).json({ message: "User not found" });
        const otp = Math.floor(100000 + Math.random() * 900000).toString();
        user.otp = otp;
        user.otpExpires = Date.now() + 600000;
        await user.save();
        await transporter.sendMail({
            from: '"Office System Support" <zenstack0@gmail.com>', to: email,
            subject: 'Password Reset OTP',
            html: `<div style="font-family:Arial;padding:20px;border:1px solid #ddd;border-radius:10px;"><h2 style="color:#1e3a8a;">OTP Code: ${otp}</h2><p>Valid for 10 minutes.</p></div>`
        });
        res.json({ success: true, message: "OTP sent" });
    } catch (err) { res.status(500).json({ error: "Email delivery failed." }); }
});

app.post('/api/auth/reset-password', async (req, res) => {
    const { email, otp, newPassword } = req.body;
    try {
        const user = await User.findOne({ email, otp, otpExpires: { $gt: Date.now() } });
        if (!user) return res.status(400).json({ message: "Invalid/Expired OTP" });
        user.password = await bcrypt.hash(newPassword, 10);
        user.otp = undefined; user.otpExpires = undefined;
        await user.save();
        res.json({ success: true });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// --- 11. USER ROUTES ---

app.post('/api/users/create', async (req, res) => {
    const { email, password, role } = req.body;
    try {
        await new User({ email, password: await bcrypt.hash(password, 10), role }).save();
        res.json({ success: true });
    } catch (err) { res.status(400).json({ error: "User creation failed" }); }
});

app.get('/api/users', async (req, res) => {
    try {
        res.json(await User.find({}, { password: 0, otp: 0, otpExpires: 0 }).sort({ createdAt: -1 }));
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.put('/api/users/update/:id', async (req, res) => {
    const { email, role, password } = req.body;
    try {
        const updateData = { email, role };
        if (password && password.trim() !== "") updateData.password = await bcrypt.hash(password, 10);
        const updated = await User.findByIdAndUpdate(req.params.id, { $set: updateData }, { new: true, runValidators: false });
        if (!updated) return res.status(404).json({ error: "User not found" });
        res.json({ success: true });
    } catch (err) { res.status(400).json({ error: "Update failed. Email may already be taken." }); }
});

app.delete('/api/users/delete/:id', async (req, res) => {
    try {
        await User.findByIdAndDelete(req.params.id);
        res.json({ success: true });
    } catch (err) { res.status(400).json({ error: err.message }); }
});

// --- 12. ADMIN ROUTES ---

app.get('/api/admin/sla-stats', async (req, res) => {
    try {
        const settings  = await Settings.findOne().lean();
        const slaConfig = settings?.slaConfig || { targetHours: 72, warningHours: 48, jobTypes: {} };

        const completedLogs = await Log.find({
            status: { $regex: /^completed$/i },
            loggedDate: { $exists: true, $ne: '' },
            'repairing.completedDate': { $exists: true, $ne: '' }
        }, {
            oneZeroRef:1, serialNo:1, location:1, item:1, model:1, jobType:1,
            loggedDate:1, loggedTime:1,
            'repairing.completedDate':1, 'repairing.completedTime':1,
            'repairing.slaStatus':1, status:1, problem:1, brandName:1
        }).lean();

        const achieved = [], breached = [], warning = [];
        completedLogs.forEach(log => {
            const hours  = calcHours(log.loggedDate, log.loggedTime, log.repairing?.completedDate, log.repairing?.completedTime);
            if (hours === null) return;
            const target = slaConfig.jobTypes?.[log.jobType] ?? slaConfig.targetHours ?? 72;
            const warnAt = slaConfig.warningHours ?? Math.max(1, target - 24);
            const entry  = { ...log, slaHours: parseFloat(hours.toFixed(2)), slaTarget: target };
            if (hours > target)       breached.push(entry);
            else if (hours >= warnAt) warning.push(entry);
            else                      achieved.push(entry);
        });

        const pendingLogs = await Log.find({
            status: { $not: { $regex: /^completed$/i } },
            loggedDate: { $exists: true, $ne: '' }
        }, { oneZeroRef:1, serialNo:1, location:1, item:1, model:1, jobType:1, loggedDate:1, loggedTime:1, status:1, problem:1, brandName:1 }).lean();

        const now     = new Date();
        const nowDate = now.toISOString().split('T')[0];
        const nowTime = `${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;
        const overdue = [], atRisk = [], onTrack = [];
        pendingLogs.forEach(log => {
            const hours  = calcHours(log.loggedDate, log.loggedTime, nowDate, nowTime);
            if (hours === null) return;
            const target = slaConfig.jobTypes?.[log.jobType] ?? slaConfig.targetHours ?? 72;
            const warnAt = slaConfig.warningHours ?? Math.max(1, target - 24);
            const entry  = { ...log, slaHours: parseFloat(hours.toFixed(2)), slaTarget: target };
            if (hours > target)       overdue.push(entry);
            else if (hours >= warnAt) atRisk.push(entry);
            else                      onTrack.push(entry);
        });

        res.json({
            completed: { achieved: achieved.length, warning: warning.length, breached: breached.length,
                         achievedLogs: achieved, warningLogs: warning, breachedLogs: breached },
            pending:   { overdue: overdue.length, atRisk: atRisk.length, onTrack: onTrack.length,
                         overdueLogs: overdue, atRiskLogs: atRisk, onTrackLogs: onTrack },
            slaConfig,
            totalAnalyzed: completedLogs.length + pendingLogs.length
        });
    } catch(err) { res.status(500).json({ error: err.message }); }
});

app.get('/api/admin/stats', async (req, res) => {
    try { res.json(await getStats()); }
    catch (err) { res.status(500).json({ error: err.message }); }
});

app.get('/api/admin/settings', async (req, res) => {
    try {
        let s = await Settings.findOne();
        if (!s) s = await Settings.create({});
        res.json(s);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/admin/settings', async (req, res) => {
    try {
        const updated = await Settings.findOneAndUpdate({}, { $set: req.body }, { new: true, upsert: true, runValidators: false });
        io.emit('settings_updated', updated);
        res.json(updated);
    } catch (err) {
        console.error("Settings save error:", err);
        res.status(500).json({ error: err.message });
    }
});

// --- 13. LOG ROUTES ---

app.post('/api/logs/add', async (req, res) => {
    try {
        const savedLog = await new Log(req.body).save();
        await broadcastUpdate('log_added');
        res.status(201).json(savedLog);
    } catch (err) { res.status(400).json({ error: err.message }); }
});

app.get('/api/logs', async (req, res) => {
    try {
        const page   = Math.max(1, parseInt(req.query.page)  || 1);
        const limit  = Math.min(100, parseInt(req.query.limit) || 25);
        const status = req.query.status || '';
        const search = req.query.search || '';

        let filter = {};
        if (status) {
            if (status.toLowerCase() === 'onloan') {
                filter.status = { $regex: /^on.?loan$/i };
            } else if (status.toLowerCase() === 'completed') {
                filter.status = { $regex: /^completed$/i };
            } else if (status.toLowerCase() === 'pending') {
                filter.$and = [
                    { status: { $not: { $regex: /^completed$/i } } },
                    { status: { $not: { $regex: /^on.?loan$/i  } } }
                ];
            }
        }
        if (search) {
            filter.$or = [
                { serialNo:   { $regex: search, $options: 'i' } },
                { oneZeroRef: { $regex: search, $options: 'i' } }
            ];
        }

        const [logs, total] = await Promise.all([
            Log.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
            Log.countDocuments(filter)
        ]);
        res.json({ logs, total, page, pages: Math.ceil(total / limit) });
    }
    catch (err) { res.status(500).json({ error: err.message }); }
});

app.put('/api/logs/update/:id', async (req, res) => {
    try {
        const updated = await Log.findByIdAndUpdate(req.params.id, { $set: req.body }, { new: true, runValidators: false });
        await broadcastUpdate('log_updated', updated);
        res.json(updated);
    } catch (err) { res.status(400).json({ error: err.message }); }
});

// IMPORTANT: specific routes before wildcard /:serial routes
app.get('/api/logs/history/:serial', async (req, res) => {
    try { res.json(await Log.find({ serialNo: req.params.serial }).sort({ createdAt: -1 })); }
    catch (err) { res.status(500).json({ error: err.message }); }
});

app.get('/api/logs/inventory/:serial', async (req, res) => {
    try {
        const data = await Log.findOne({ serialNo: req.params.serial }).sort({ createdAt: -1 });
        if (data) res.json(data);
        else res.status(404).json({ message: "Not found" });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// --- 14. WIPE ALL LOGS ---
app.delete('/api/logs/wipe-all', async (req, res) => {
    try {
        const result = await Log.deleteMany({});
        await broadcastUpdate('log_updated');
        res.json({ success: true, deleted: result.deletedCount });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.delete('/api/logs/by-omref/:omRef', async (req, res) => {
    try {
        const omRef = req.params.omRef.trim();
        const log = await Log.findOne({ oneZeroRef: { $regex: new RegExp(`^${omRef}$`, 'i') } });
        if (!log) return res.status(404).json({ error: `No log found with OM Ref: ${omRef}` });
        await Log.deleteOne({ _id: log._id });
        await broadcastUpdate('log_updated');
        res.json({ success: true, deleted: omRef });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// --- 15. BULK IMPORT ---

app.post('/api/logs/bulk-import-dynamic', async (req, res) => {
    try {
        const { data, settings } = req.body;
        if (!data || !Array.isArray(data) || data.length === 0)
            return res.status(400).json({ error: "No data received. Ensure the Excel file has data rows below the header." });

        const fieldLabels = settings?.fieldLabels || {};
        const reverseLabelMap = {};
        Object.keys(fieldLabels).forEach(key => {
            if (fieldLabels[key]) reverseLabelMap[fieldLabels[key].toLowerCase().trim()] = key;
        });

        const isExcelSerial = (v) => !isNaN(v) && Number(v) > 1000 && Number(v) < 100000;
        const isExcelTime   = (v) => !isNaN(v) && Number(v) >= 0 && Number(v) < 1;
        const excelSerialToDate = (serial) => {
            const date = new Date(Math.round((Number(serial) - 25569) * 86400 * 1000));
            const y = date.getUTCFullYear();
            const m = String(date.getUTCMonth() + 1).padStart(2, '0');
            const d = String(date.getUTCDate()).padStart(2, '0');
            return y + '-' + m + '-' + d;
        };
        const excelFractionToTime = (frac) => {
            const totalMinutes = Math.round(Number(frac) * 24 * 60);
            const h = String(Math.floor(totalMinutes / 60)).padStart(2, '0');
            const m = String(totalMinutes % 60).padStart(2, '0');
            return h + ':' + m;
        };
        const dateFields = new Set(["loggedDate", "repairing.completedDate", "repairing.resDate"]);
        const timeFields = new Set(["loggedTime", "repairing.completedTime", "repairing.resTime"]);
        const convertValue = (field, value) => {
            if (dateFields.has(field) && isExcelSerial(value)) return excelSerialToDate(value);
            if (timeFields.has(field) && isExcelTime(value))   return excelFractionToTime(value);
            return value;
        };

        const fixedMap = {
            "1zero ref (om number)": "oneZeroRef", "1zero ref": "oneZeroRef", "om number": "oneZeroRef",
            "vendor": "customer", "job type": "jobType", "vendor ref": "vendorRef",
            "serial number": "serialNo", "serial no": "serialNo",
            "location": "location", "informed by": "informedBy",
            "item": "item", "brand": "brandName", "brand name": "brandName", "model": "model",
            "initial status": "status", "status": "status",
            "date": "loggedDate", "logged date": "loggedDate",
            "time": "loggedTime", "logged time": "loggedTime",
            "problem": "problem",
            "completed date": "repairing.completedDate", "completed time": "repairing.completedTime",
            "engineer's name": "repairing.repairedBy", "engineer name": "repairing.repairedBy", "repaired by": "repairing.repairedBy",
            "engineer comment": "repairing.engineerComment", "engineer's comment": "repairing.engineerComment",
            "onloan serial": "repairing.onloanSerial", "onloan serial no": "repairing.onloanSerial",
            "onloan date": "repairing.resDate", "onloan time": "repairing.resTime", "sla status": "repairing.slaStatus"
        };

        const logs = data.map(row => {
            const log = {};
            Object.keys(row).forEach(colHeader => {
                const lowerHeader = colHeader.toLowerCase().trim();
                const value = String(row[colHeader] ?? "").trim();
                if (!value) return;
                if (fixedMap[lowerHeader]) {
                    const field = fixedMap[lowerHeader];
                    const converted = convertValue(field, value);
                    if (field.startsWith("repairing.")) {
                        if (!log.repairing) log.repairing = {};
                        log.repairing[field.split(".")[1]] = converted;
                    } else { log[field] = converted; }
                    return;
                }
                if (reverseLabelMap[lowerHeader]) log[reverseLabelMap[lowerHeader]] = value;
            });
            if (!log.status)   log.status   = "Pending";
            if (!log.customer) log.customer = "Commercial Bank";
            return log;
        });

        const validLogs = logs.filter(l => l.oneZeroRef || l.serialNo);
        if (validLogs.length === 0)
            return res.status(400).json({ error: "No valid rows found. Each row must have at least '1Zero Ref (OM Number)' or 'Serial Number' filled in." });

        const result = await Log.insertMany(validLogs, { ordered: false });
        await broadcastUpdate('log_added');
        res.json({ success: true, imported: result.length, total: data.length, skipped: data.length - result.length });

    } catch (err) {
        if (err.name === 'BulkWriteError' && err.insertedDocs?.length > 0) {
            await broadcastUpdate('log_added');
            return res.json({ success: true, imported: err.insertedDocs.length, warning: "Some rows were skipped." });
        }
        console.error("Bulk Import Error:", err);
        res.status(500).json({ error: err.message || "Bulk import failed." });
    }
});

// --- 16. SEND NOTIFY EMAIL ---
app.post('/api/admin/send-notify', async (req, res) => {
    try {
        const { to, cc, subject, html } = req.body;
        if (!to) return res.status(400).json({ error: 'No recipient specified' });
        const mailOptions = {
            from: '"ORYSYS Notification" <zenstack0@gmail.com>',
            to, subject, html,
        };
        if (cc && cc.trim()) mailOptions.cc = cc;
        await transporter.sendMail(mailOptions);
        res.json({ success: true });
    } catch (err) {
        console.error('Email send error:', err);
        res.status(500).json({ error: err.message });
    }
});

// --- 17. SERVER START ---
const PORT = process.env.PORT || 5001;
server.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
});