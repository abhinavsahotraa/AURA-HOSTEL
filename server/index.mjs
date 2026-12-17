import express from 'express';
import cors from 'cors';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import QRCode from 'qrcode';
import 'dotenv/config';
import {
  initializeDatabase,
  getEngineStatus,
  connectMysql,
  switchEngine,
  bootstrapMysqlFromMasterSql,
  resetSqliteDatabase,
  getDashboardSnapshot,
  allocateRoom,
  transferRoom,
  vacateAllocation,
  setRoomMaintenance,
  createStudent,
  recordFeePayment,
  updatePaymentStatus,
  getStudentFeeSummary,
  subscribeMessPlan,
  updateSubscriptionStatus,
  createComplaint,
  updateComplaint,
  verifyAdminLogin,
  executeSqlLab,
  getMasterSqlInfo,
} from './db.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const PORT = Number(process.env.PORT || 3000);

function getLanUrls(port) {
  const interfaces = os.networkInterfaces();
  const urls = [];
  for (const name of Object.keys(interfaces)) {
    for (const net of interfaces[name] || []) {
      if (net.family === 'IPv4' && !net.internal) {
        urls.push({ interface: name, ip: net.address, url: `http://${net.address}:${port}` });
      }
    }
  }
  return urls;
}

const app = express();
app.use(cors());
app.use(express.json({ limit: '1mb' }));

function wrap(fn) {
  return async (req, res) => {
    try {
      const data = await fn(req, res);
      if (!res.headersSent) res.json(data);
    } catch (err) {
      const status = err.statusCode || 500;
      res.status(status).json({
        ok: false,
        error: err.message || 'Database error',
        pipelineSteps: err.pipelineSteps || undefined,
      });
    }
  };
}

app.get('/api/health', wrap(async () => ({ ok: true, ...getEngineStatus() })));

app.get('/api/system/info', wrap(async (req) => {
  const hostHeader = req.headers.host;
  const lanUrls = getLanUrls(PORT);
  const primaryMobileUrl = lanUrls[0]?.url || (hostHeader ? `http://${hostHeader}` : `http://localhost:${PORT}`);
  const qrSvg = await QRCode.toString(primaryMobileUrl, {
    type: 'svg',
    margin: 1,
    color: { dark: '#080A0F', light: '#FFFFFF' },
  });
  return {
    ok: true,
    ...getEngineStatus(),
    port: PORT,
    lanUrls,
    primaryMobileUrl,
    qrSvg,
  };
}));

app.post('/api/system/mysql/connect', wrap(async (req) => connectMysql(req.body || {})));
app.post('/api/system/mysql/bootstrap', wrap(async (req) => bootstrapMysqlFromMasterSql(req.body || {})));
app.post('/api/system/engine', wrap(async (req) => switchEngine(req.body?.engine)));
app.post('/api/system/reset', wrap(async () => resetSqliteDatabase()));

app.get('/api/dashboard', wrap(async () => getDashboardSnapshot()));

app.post('/api/students', wrap(async (req) => createStudent(req.body || {})));
app.get('/api/students/:id/fee-summary', wrap(async (req) => getStudentFeeSummary(req.params.id)));

app.post('/api/rooms/allocate', wrap(async (req) => allocateRoom(req.body?.student_id, req.body?.room_id)));
app.post('/api/rooms/transfer', wrap(async (req) => transferRoom(req.body?.student_id, req.body?.room_id)));
app.post('/api/rooms/vacate', wrap(async (req) => vacateAllocation(req.body?.allocation_id)));
app.patch('/api/rooms/:id/status', wrap(async (req) => setRoomMaintenance(req.params.id, req.body?.room_status)));

app.post('/api/payments', wrap(async (req) => recordFeePayment(req.body || {})));
app.patch('/api/payments/:id/status', wrap(async (req) => updatePaymentStatus(req.params.id, req.body?.payment_status, req.body?.payment_method)));

app.post('/api/mess/subscribe', wrap(async (req) => subscribeMessPlan(req.body || {})));
app.patch('/api/mess/subscriptions/:id', wrap(async (req) => updateSubscriptionStatus(req.params.id, req.body?.subscription_status)));

app.post('/api/complaints', wrap(async (req) => createComplaint(req.body || {})));
app.patch('/api/complaints/:id', wrap(async (req) => updateComplaint(req.params.id, req.body || {})));

app.post('/api/auth/admin-login', wrap(async (req) => verifyAdminLogin(req.body?.email, req.body?.password)));

app.get('/api/sql/presets', wrap(async () => getMasterSqlInfo()));
app.post('/api/sql/execute', wrap(async (req) => executeSqlLab(req.body?.sql)));

// Serve static media & built PWA bundle
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR, { maxAge: '1h' }));
}
app.use(express.static(PUBLIC_DIR));

app.use((req, res, next) => {
  if (req.path.startsWith('/api')) return res.status(404).json({ ok: false, error: 'Endpoint not found' });
  const indexHtml = fs.existsSync(path.join(DIST_DIR, 'index.html'))
    ? path.join(DIST_DIR, 'index.html')
    : path.join(ROOT_DIR, 'index.html');
  res.sendFile(indexHtml);
});

await initializeDatabase();

app.listen(PORT, '0.0.0.0', () => {
  const lan = getLanUrls(PORT);
  console.log(`AURA Hostel & Mess SQL OS running on http://localhost:${PORT}`);
  if (lan.length) {
    console.log(`Mobile / Phone PWA URL: ${lan.map((l) => l.url).join(' , ')}`);
  }
});
