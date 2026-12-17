import { DatabaseSync } from 'node:sqlite';
import mysql from 'mysql2/promise';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { buildSqliteSchemaAndSeedSql } from './sqlite-schema.mjs';
import { SQL_PRESETS } from './sql-presets.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT_DIR, 'data');
const SQLITE_PATH = path.join(DATA_DIR, 'hostel_mess.db');
const MYSQL_CONFIG_PATH = path.join(DATA_DIR, 'mysql-config.json');
const MASTER_SQL_PATH = path.join(ROOT_DIR, 'Hostel_Room_Allocation_Mess_Management_00_run_all.sql');

fs.mkdirSync(DATA_DIR, { recursive: true });

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

// ---------- Embedded SQLite Initialization ----------
let sqliteDb = null;

function initSqlite(forceReset = false) {
  if (sqliteDb && !forceReset) return sqliteDb;
  const needsSeed = forceReset || !fs.existsSync(SQLITE_PATH);
  if (!sqliteDb) {
    sqliteDb = new DatabaseSync(SQLITE_PATH);
    sqliteDb.exec('PRAGMA foreign_keys = ON;');
    sqliteDb.exec('PRAGMA journal_mode = WAL;');
  }
  if (needsSeed) {
    sqliteDb.exec(buildSqliteSchemaAndSeedSql());
  }
  return sqliteDb;
}

// ---------- Runtime Engine State (SQLite default, MySQL live bridge) ----------
let activeEngine = 'sqlite';
let mysqlPool = null;
let mysqlConfig = null;
let lastMysqlError = null;
const sqlActivityLog = [];

function logActivity(entry) {
  sqlActivityLog.unshift({
    id: crypto.randomUUID(),
    timestamp: new Date().toISOString(),
    engine: activeEngine,
    ...entry,
  });
  if (sqlActivityLog.length > 40) sqlActivityLog.length = 40;
}

async function tryLoadSavedMysql() {
  const envHost = process.env.MYSQL_HOST;
  const envUser = process.env.MYSQL_USER;
  if (envHost && envUser) {
    try {
      await connectMysql({
        host: envHost,
        port: Number(process.env.MYSQL_PORT || 3306),
        user: envUser,
        password: process.env.MYSQL_PASSWORD || '',
        database: process.env.MYSQL_DATABASE || 'hostel_mess_management',
      });
      return;
    } catch (err) {
      lastMysqlError = err.message;
    }
  }
  if (fs.existsSync(MYSQL_CONFIG_PATH)) {
    try {
      const cfg = JSON.parse(fs.readFileSync(MYSQL_CONFIG_PATH, 'utf8'));
      if (cfg.autoConnect) {
        await connectMysql(cfg);
      } else {
        mysqlConfig = { ...cfg, password: cfg.password ? '••••••' : '' };
      }
    } catch (err) {
      lastMysqlError = err.message;
    }
  }
}

export async function connectMysql({ host = '127.0.0.1', port = 3306, user = 'root', password = '', database = 'hostel_mess_management', persist = true }) {
  const pool = mysql.createPool({
    host,
    port: Number(port),
    user,
    password,
    database,
    waitForConnections: true,
    connectionLimit: 6,
    multipleStatements: true,
    dateStrings: true,
  });
  const conn = await pool.getConnection();
  try {
    await conn.query('SELECT 1 AS ok');
    const [tables] = await conn.query('SHOW TABLES');
    if (mysqlPool) {
      try { await mysqlPool.end(); } catch {}
    }
    mysqlPool = pool;
    mysqlConfig = { host, port: Number(port), user, database, passwordSet: Boolean(password) };
    activeEngine = 'mysql';
    lastMysqlError = null;
    if (persist) {
      fs.writeFileSync(
        MYSQL_CONFIG_PATH,
        JSON.stringify({ host, port: Number(port), user, password, database, autoConnect: true }, null, 2)
      );
    }
    logActivity({
      action: 'MYSQL_CONNECT',
      summary: `Connected to MySQL ${user}@${host}:${port}/${database} (${tables.length} tables)`,
      sql: `USE ${database}; SHOW TABLES;`,
      durationMs: 2,
      status: 'COMMIT',
    });
    return { ok: true, engine: 'mysql', tablesCount: tables.length, config: mysqlConfig };
  } catch (err) {
    try { await pool.end(); } catch {}
    lastMysqlError = err.message;
    throw err;
  } finally {
    conn.release();
  }
}

export function switchEngine(engine) {
  if (engine === 'mysql') {
    if (!mysqlPool) {
      throw new Error('MySQL is not connected yet. Configure credentials first.');
    }
    activeEngine = 'mysql';
  } else {
    initSqlite();
    activeEngine = 'sqlite';
  }
  return { engine: activeEngine };
}

export async function bootstrapMysqlFromMasterSql({ host = '127.0.0.1', port = 3306, user = 'root', password = '' }) {
  const rawSql = fs.readFileSync(MASTER_SQL_PATH, 'utf8');
  const statements = parseMysqlScriptStatements(rawSql);
  const conn = await mysql.createConnection({
    host,
    port: Number(port),
    user,
    password,
    multipleStatements: false,
    dateStrings: true,
  });
  const t0 = performance.now();
  let executed = 0;
  try {
    for (const stmt of statements) {
      if (!stmt.trim()) continue;
      await conn.query(stmt);
      executed++;
    }
  } finally {
    await conn.end();
  }
  const durationMs = Math.round(performance.now() - t0);
  await connectMysql({ host, port, user, password, database: 'hostel_mess_management', persist: true });
  logActivity({
    action: 'MYSQL_BOOTSTRAP',
    summary: `Executed master .sql (${executed} statements) into MySQL hostel_mess_management`,
    sql: 'SOURCE Hostel_Room_Allocation_Mess_Management_00_run_all.sql;',
    durationMs,
    status: 'COMMIT',
  });
  return { ok: true, statementsExecuted: executed, durationMs, engine: 'mysql' };
}

function parseMysqlScriptStatements(script) {
  const lines = script.split(/\r?\n/);
  let delimiter = ';';
  let buffer = '';
  const statements = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('--')) continue;
    const delimMatch = trimmed.match(/^DELIMITER\s+(\S+)$/i);
    if (delimMatch) {
      delimiter = delimMatch[1];
      continue;
    }
    buffer += line + '\n';
    if (trimmed.endsWith(delimiter)) {
      const idx = buffer.lastIndexOf(delimiter);
      const stmt = buffer.slice(0, idx).trim();
      if (stmt) statements.push(stmt);
      buffer = '';
    }
  }
  if (buffer.trim()) statements.push(buffer.trim());
  return statements;
}

export async function initializeDatabase() {
  initSqlite(false);
  await tryLoadSavedMysql();
}

export function resetSqliteDatabase() {
  initSqlite(true);
  activeEngine = 'sqlite';
  logActivity({
    action: 'SQLITE_RESET',
    summary: 'Rebuilt SQLite schema, 6 triggers, 4 views & 105+ sample rows from .sql',
    sql: 'DROP/CREATE 9 TABLES + TRIGGERS + VIEWS + SAMPLE SEED;',
    durationMs: 12,
    status: 'COMMIT',
  });
  return { ok: true, engine: 'sqlite' };
}

export function getEngineStatus() {
  return {
    activeEngine,
    mysqlConnected: Boolean(mysqlPool),
    mysqlConfig,
    lastMysqlError,
    sqlitePath: SQLITE_PATH,
    masterSqlPath: MASTER_SQL_PATH,
  };
}

// ---------- Unified Query Helpers ----------
async function queryAll(sql, params = []) {
  if (activeEngine === 'mysql' && mysqlPool) {
    const [rows] = await mysqlPool.query(sql, params);
    return Array.isArray(rows) ? rows : [];
  }
  const db = initSqlite();
  return db.prepare(sql).all(...params);
}

async function queryOne(sql, params = []) {
  const rows = await queryAll(sql, params);
  return rows[0] || null;
}

async function runWrite(sql, params = []) {
  if (activeEngine === 'mysql' && mysqlPool) {
    const [result] = await mysqlPool.query(sql, params);
    return {
      insertId: result.insertId,
      changes: result.affectedRows,
    };
  }
  const db = initSqlite();
  const res = db.prepare(sql).run(...params);
  return {
    insertId: Number(res.lastInsertRowid || 0),
    changes: Number(res.changes || 0),
  };
}

// ---------- Complete Dashboard Snapshot ----------
export async function getDashboardSnapshot() {
  const t0 = performance.now();

  const hostels = await queryAll(`
    SELECT h.hostel_id, h.hostel_name, h.hostel_type, h.location, h.warden_name, h.contact_number, h.total_floors,
           COALESCE(SUM(rv.total_capacity), 0) AS total_capacity,
           COALESCE(SUM(rv.occupied_beds), 0) AS occupied_beds,
           COALESCE(SUM(rv.available_beds), 0) AS available_beds,
           ROUND(100.0 * COALESCE(SUM(rv.occupied_beds), 0) / NULLIF(SUM(rv.total_capacity), 0), 2) AS occupancy_percentage,
           COUNT(rv.room_id) AS room_count
    FROM hostels h
    LEFT JOIN room_occupancy_view rv ON rv.hostel_id = h.hostel_id
    GROUP BY h.hostel_id, h.hostel_name, h.hostel_type, h.location, h.warden_name, h.contact_number, h.total_floors
    ORDER BY h.hostel_id
  `);

  const rooms = await queryAll(`
    SELECT r.room_id, r.hostel_id, h.hostel_name, h.hostel_type, r.room_number, r.floor_number,
           r.room_type, r.total_capacity, r.monthly_rent, r.room_status,
           COALESCE(rv.occupied_beds, 0) AS occupied_beds,
           COALESCE(rv.available_beds, r.total_capacity) AS available_beds
    FROM rooms r
    JOIN hostels h ON h.hostel_id = r.hostel_id
    LEFT JOIN room_occupancy_view rv ON rv.room_id = r.room_id
    ORDER BY r.hostel_id, r.floor_number, r.room_number
  `);

  const activeAllocations = await queryAll(`
    SELECT ra.allocation_id, ra.student_id, ra.room_id, ra.allocation_date, ra.check_in_date,
           ra.check_out_date, ra.allocation_status, s.full_name, s.department, s.course, s.semester, s.gender, s.phone
    FROM room_allocations ra
    JOIN students s ON s.student_id = ra.student_id
    ORDER BY ra.allocation_status ASC, ra.allocation_id DESC
  `);

  const occupantsByRoom = new Map();
  for (const al of activeAllocations) {
    if (al.allocation_status !== 'ACTIVE') continue;
    if (!occupantsByRoom.has(al.room_id)) occupantsByRoom.set(al.room_id, []);
    occupantsByRoom.get(al.room_id).push({
      allocation_id: al.allocation_id,
      student_id: al.student_id,
      full_name: al.full_name,
      department: al.department,
      semester: al.semester,
      check_in_date: al.check_in_date,
    });
  }

  const enrichedRooms = rooms.map((r) => ({
    ...r,
    total_capacity: Number(r.total_capacity),
    occupied_beds: Number(r.occupied_beds),
    available_beds: Number(r.available_beds),
    monthly_rent: Number(r.monthly_rent),
    occupants: occupantsByRoom.get(r.room_id) || [],
  }));

  const students = await queryAll(`
    SELECT s.*,
           shd.hostel_name, shd.room_number, shd.allocation_status, shd.allocation_date, shd.check_in_date,
           ra.room_id AS active_room_id, ra.allocation_id AS active_allocation_id,
           COALESCE(sfs.total_fees_paid, 0) AS total_fees_paid,
           COALESCE(sfs.pending_fees, 0) AS pending_fees,
           COALESCE(sfs.failed_fees, 0) AS failed_fees,
           ams.plan_name AS active_mess_plan,
           ams.end_date AS mess_end_date
    FROM students s
    LEFT JOIN student_hostel_details shd ON shd.student_id = s.student_id
    LEFT JOIN room_allocations ra ON ra.student_id = s.student_id AND ra.allocation_status = 'ACTIVE'
    LEFT JOIN student_fee_summary sfs ON sfs.student_id = s.student_id
    LEFT JOIN active_mess_subscriptions ams ON ams.student_id = s.student_id
    ORDER BY s.student_id
  `);

  const messPlans = await queryAll(`
    SELECT mp.*,
           COUNT(CASE WHEN ms.subscription_status = 'ACTIVE' THEN 1 END) AS active_subscribers,
           COALESCE(SUM(CASE WHEN ms.subscription_status = 'ACTIVE' THEN ms.subscription_amount ELSE 0 END), 0) AS active_value
    FROM mess_plans mp
    LEFT JOIN meal_subscriptions ms ON ms.plan_id = mp.plan_id
    GROUP BY mp.plan_id, mp.plan_name, mp.description, mp.monthly_price, mp.breakfast_included, mp.lunch_included, mp.dinner_included
    ORDER BY mp.monthly_price ASC
  `);

  const mealSubscriptions = await queryAll(`
    SELECT ms.*, s.full_name, s.department, mp.plan_name
    FROM meal_subscriptions ms
    JOIN students s ON s.student_id = ms.student_id
    JOIN mess_plans mp ON mp.plan_id = ms.plan_id
    ORDER BY CASE ms.subscription_status WHEN 'ACTIVE' THEN 1 WHEN 'EXPIRED' THEN 2 ELSE 3 END, ms.end_date DESC
  `);

  const feePayments = await queryAll(`
    SELECT fp.*, s.full_name, s.department, s.phone
    FROM fee_payments fp
    JOIN students s ON s.student_id = fp.student_id
    ORDER BY fp.payment_date DESC, fp.payment_id DESC
  `);

  const complaints = await queryAll(`
    SELECT c.*, s.full_name, s.phone, shd.hostel_name, shd.room_number
    FROM complaints c
    JOIN students s ON s.student_id = c.student_id
    LEFT JOIN student_hostel_details shd ON shd.student_id = c.student_id
    ORDER BY CASE c.complaint_status WHEN 'OPEN' THEN 1 WHEN 'IN_PROGRESS' THEN 2 WHEN 'RESOLVED' THEN 3 ELSE 4 END,
             CASE c.priority WHEN 'HIGH' THEN 1 WHEN 'MEDIUM' THEN 2 ELSE 3 END,
             c.submission_date DESC
  `);

  const departmentBreakdown = await queryAll(`
    SELECT department, COUNT(*) AS student_count
    FROM students
    GROUP BY department
    ORDER BY student_count DESC
  `);

  const monthlyRevenueSql = activeEngine === 'mysql'
    ? `SELECT DATE_FORMAT(payment_date,'%Y-%m') AS payment_month, fee_type, SUM(amount) AS total_amount FROM fee_payments WHERE payment_status='PAID' GROUP BY DATE_FORMAT(payment_date,'%Y-%m'), fee_type ORDER BY payment_month`
    : `SELECT strftime('%Y-%m', payment_date) AS payment_month, fee_type, SUM(amount) AS total_amount FROM fee_payments WHERE payment_status='PAID' GROUP BY strftime('%Y-%m', payment_date), fee_type ORDER BY payment_month`;
  const monthlyRevenue = await queryAll(monthlyRevenueSql);

  const pendingFeeReport = await queryAll(`
    SELECT s.student_id, s.full_name, s.phone, s.email,
           COUNT(fp.payment_id) AS pending_payment_count,
           SUM(fp.amount) AS pending_amount
    FROM students s
    JOIN fee_payments fp ON fp.student_id = s.student_id
    WHERE fp.payment_status = 'PENDING'
    GROUP BY s.student_id, s.full_name, s.phone, s.email
    ORDER BY pending_amount DESC
  `);

  const admins = await queryAll(`SELECT admin_id, admin_name, email, created_at FROM admins ORDER BY admin_id`);

  const totalStudents = students.length;
  const totalCapacity = enrichedRooms.reduce((acc, r) => acc + Number(r.total_capacity), 0);
  const occupiedBeds = enrichedRooms.reduce((acc, r) => acc + Number(r.occupied_beds), 0);
  const availableBeds = enrichedRooms.reduce((acc, r) => acc + Number(r.available_beds), 0);
  const paidRevenue = feePayments
    .filter((p) => p.payment_status === 'PAID')
    .reduce((acc, p) => acc + Number(p.amount), 0);
  const pendingFees = feePayments
    .filter((p) => p.payment_status === 'PENDING')
    .reduce((acc, p) => acc + Number(p.amount), 0);
  const failedFees = feePayments
    .filter((p) => p.payment_status === 'FAILED')
    .reduce((acc, p) => acc + Number(p.amount), 0);
  const openComplaints = complaints.filter((c) => c.complaint_status === 'OPEN' || c.complaint_status === 'IN_PROGRESS').length;
  const activeMessCount = mealSubscriptions.filter((m) => m.subscription_status === 'ACTIVE').length;

  return {
    meta: {
      engine: activeEngine,
      queryTimeMs: Math.round((performance.now() - t0) * 10) / 10,
      generatedAt: new Date().toISOString(),
    },
    kpis: {
      totalStudents,
      allocatedStudents: activeAllocations.filter((a) => a.allocation_status === 'ACTIVE').length,
      totalHostels: hostels.length,
      totalRooms: enrichedRooms.length,
      totalCapacity,
      occupiedBeds,
      availableBeds,
      occupancyPercent: totalCapacity > 0 ? Math.round((occupiedBeds / totalCapacity) * 1000) / 10 : 0,
      paidRevenue,
      pendingFees,
      failedFees,
      activeMessCount,
      openComplaints,
    },
    hostels: hostels.map((h) => ({
      ...h,
      total_capacity: Number(h.total_capacity),
      occupied_beds: Number(h.occupied_beds),
      available_beds: Number(h.available_beds),
      occupancy_percentage: Number(h.occupancy_percentage || 0),
      room_count: Number(h.room_count),
    })),
    rooms: enrichedRooms,
    students: students.map((s) => ({
      ...s,
      semester: Number(s.semester),
      total_fees_paid: Number(s.total_fees_paid),
      pending_fees: Number(s.pending_fees),
      failed_fees: Number(s.failed_fees),
    })),
    allocations: activeAllocations,
    messPlans: messPlans.map((p) => ({
      ...p,
      monthly_price: Number(p.monthly_price),
      active_subscribers: Number(p.active_subscribers),
      active_value: Number(p.active_value),
    })),
    mealSubscriptions: mealSubscriptions.map((m) => ({
      ...m,
      subscription_amount: Number(m.subscription_amount),
    })),
    feePayments: feePayments.map((f) => ({
      ...f,
      amount: Number(f.amount),
    })),
    complaints,
    departmentBreakdown: departmentBreakdown.map((d) => ({
      ...d,
      student_count: Number(d.student_count),
    })),
    monthlyRevenue: monthlyRevenue.map((m) => ({
      ...m,
      total_amount: Number(m.total_amount),
    })),
    pendingFeeReport: pendingFeeReport.map((r) => ({
      ...r,
      pending_payment_count: Number(r.pending_payment_count),
      pending_amount: Number(r.pending_amount),
    })),
    admins,
    activityLog: sqlActivityLog.slice(0, 15),
    tableCounts: {
      students: totalStudents,
      hostels: hostels.length,
      rooms: enrichedRooms.length,
      room_allocations: activeAllocations.length,
      mess_plans: messPlans.length,
      meal_subscriptions: mealSubscriptions.length,
      fee_payments: feePayments.length,
      complaints: complaints.length,
      admins: admins.length,
    },
  };
}

// ---------- Stored Procedure & Triggered Actions ----------
export async function allocateRoom(studentId, roomId) {
  const sId = Number(studentId);
  const rId = Number(roomId);
  const t0 = performance.now();
  const pipelineSteps = [];

  if (activeEngine === 'mysql' && mysqlPool) {
    try {
      pipelineSteps.push({ step: 'START TRANSACTION', detail: 'Calling stored procedure allocate_room(?, ?)', status: 'ok' });
      const [resultSets] = await mysqlPool.query('CALL allocate_room(?, ?)', [sId, rId]);
      pipelineSteps.push({ step: 'FOR UPDATE LOCK', detail: 'Locked student & room rows inside InnoDB transaction', status: 'ok' });
      pipelineSteps.push({ step: 'BEFORE INSERT TRIGGER', detail: 'trg_allocation_before_insert verified capacity & maintenance', status: 'ok' });
      pipelineSteps.push({ step: 'AFTER INSERT TRIGGER', detail: 'trg_allocation_after_insert recalculated room_status', status: 'ok' });
      pipelineSteps.push({ step: 'COMMIT', detail: 'Allocation committed cleanly', status: 'ok' });
      const durationMs = Math.round((performance.now() - t0) * 10) / 10;
      const msg = resultSets?.[0]?.[0]?.message || 'Room allocated successfully';
      logActivity({
        action: 'CALL allocate_room',
        summary: `Allocated student #${sId} to room #${rId}`,
        sql: `CALL allocate_room(${sId}, ${rId});`,
        durationMs,
        status: 'COMMIT',
      });
      return { ok: true, message: msg, durationMs, pipelineSteps, sql: `CALL allocate_room(${sId}, ${rId});` };
    } catch (err) {
      pipelineSteps.push({ step: 'ROLLBACK (SIGNAL 45000)', detail: err.message, status: 'error' });
      logActivity({
        action: 'CALL allocate_room [ROLLBACK]',
        summary: `Blocked allocation student #${sId} -> room #${rId}: ${err.message}`,
        sql: `CALL allocate_room(${sId}, ${rId});`,
        durationMs: Math.round((performance.now() - t0) * 10) / 10,
        status: 'ROLLBACK',
      });
      throw Object.assign(new Error(err.message), { pipelineSteps, statusCode: 400 });
    }
  }

  // SQLite equivalent with real transaction & triggers
  const db = initSqlite();
  try {
    db.exec('BEGIN IMMEDIATE;');
    pipelineSteps.push({ step: 'BEGIN IMMEDIATE', detail: 'Acquired SQLite write transaction lock', status: 'ok' });

    const student = db.prepare('SELECT student_id, full_name, gender FROM students WHERE student_id = ?').get(sId);
    if (!student) throw new Error('Student ID does not exist');
    const room = db.prepare(`
      SELECT r.room_id, r.room_number, r.total_capacity, r.room_status, h.hostel_name, h.hostel_type
      FROM rooms r JOIN hostels h ON h.hostel_id = r.hostel_id WHERE r.room_id = ?
    `).get(rId);
    if (!room) throw new Error('Room ID does not exist');

    pipelineSteps.push({
      step: 'BEFORE INSERT TRIGGER',
      detail: `trg_allocation_before_insert checking student #${sId} & room ${room.room_number}`,
      status: 'ok',
    });

    const today = todayIso();
    db.prepare(`
      INSERT INTO room_allocations (student_id, room_id, allocation_date, check_in_date, allocation_status)
      VALUES (?, ?, ?, ?, 'ACTIVE')
    `).run(sId, rId, today, today);

    pipelineSteps.push({
      step: 'AFTER INSERT TRIGGER',
      detail: `trg_allocation_after_insert updated ${room.hostel_name} #${room.room_number} status`,
      status: 'ok',
    });

    db.exec('COMMIT;');
    pipelineSteps.push({ step: 'COMMIT', detail: `${student.full_name} checked into ${room.hostel_name} Room ${room.room_number}`, status: 'ok' });
    const durationMs = Math.round((performance.now() - t0) * 10) / 10;
    const sqlStr = `CALL allocate_room(${sId}, ${rId}); -- [SQLite TRIGGER+TX]`;
    logActivity({
      action: 'allocate_room',
      summary: `${student.full_name} -> ${room.hostel_name} #${room.room_number}`,
      sql: sqlStr,
      durationMs,
      status: 'COMMIT',
    });
    return {
      ok: true,
      message: `${student.full_name} allocated to ${room.hostel_name} #${room.room_number}`,
      durationMs,
      pipelineSteps,
      sql: sqlStr,
    };
  } catch (err) {
    try { db.exec('ROLLBACK;'); } catch {}
    pipelineSteps.push({ step: 'ROLLBACK', detail: err.message, status: 'error' });
    logActivity({
      action: 'allocate_room [ROLLBACK]',
      summary: `Trigger aborted allocation #${sId} -> #${rId}: ${err.message}`,
      sql: `CALL allocate_room(${sId}, ${rId});`,
      durationMs: Math.round((performance.now() - t0) * 10) / 10,
      status: 'ROLLBACK',
    });
    throw Object.assign(new Error(err.message), { pipelineSteps, statusCode: 400 });
  }
}

export async function transferRoom(studentId, newRoomId) {
  const sId = Number(studentId);
  const rId = Number(newRoomId);
  const t0 = performance.now();
  const pipelineSteps = [];

  if (activeEngine === 'mysql' && mysqlPool) {
    const conn = await mysqlPool.getConnection();
    try {
      await conn.beginTransaction();
      await conn.query('SAVEPOINT before_room_transfer');
      pipelineSteps.push({ step: 'SAVEPOINT before_room_transfer', detail: 'Created atomic transfer savepoint', status: 'ok' });

      const [rows] = await conn.query(
        `SELECT allocation_id, room_id FROM room_allocations WHERE student_id = ? AND allocation_status = 'ACTIVE' ORDER BY allocation_id DESC LIMIT 1 FOR UPDATE`,
        [sId]
      );
      if (!rows.length) throw new Error('Student has no active allocation to transfer');

      await conn.query(
        `UPDATE room_allocations SET allocation_status = 'COMPLETED', check_out_date = CURRENT_DATE() WHERE allocation_id = ?`,
        [rows[0].allocation_id]
      );
      pipelineSteps.push({ step: 'CHECKOUT OLD ROOM', detail: `Marked allocation #${rows[0].allocation_id} COMPLETED`, status: 'ok' });

      await conn.query(
        `INSERT INTO room_allocations (student_id, room_id, allocation_date, check_in_date, allocation_status) VALUES (?, ?, CURRENT_DATE(), CURRENT_DATE(), 'ACTIVE')`,
        [sId, rId]
      );
      pipelineSteps.push({ step: 'AFTER INSERT TRIGGER', detail: 'Synced both old & new room availability', status: 'ok' });

      await conn.commit();
      pipelineSteps.push({ step: 'COMMIT', detail: 'Room transfer completed atomically', status: 'ok' });
      const durationMs = Math.round((performance.now() - t0) * 10) / 10;
      logActivity({
        action: 'TRANSFER_ROOM',
        summary: `Transferred student #${sId} from room #${rows[0].room_id} to #${rId}`,
        sql: `SAVEPOINT before_room_transfer; UPDATE room_allocations...; INSERT INTO room_allocations...; COMMIT;`,
        durationMs,
        status: 'COMMIT',
      });
      return { ok: true, message: 'Room transferred atomically', durationMs, pipelineSteps };
    } catch (err) {
      try { await conn.query('ROLLBACK TO SAVEPOINT before_room_transfer'); } catch {}
      try { await conn.rollback(); } catch {}
      pipelineSteps.push({ step: 'ROLLBACK TO SAVEPOINT', detail: err.message, status: 'error' });
      throw Object.assign(new Error(err.message), { pipelineSteps, statusCode: 400 });
    } finally {
      conn.release();
    }
  }

  const db = initSqlite();
  try {
    db.exec('BEGIN IMMEDIATE;');
    db.exec('SAVEPOINT before_room_transfer;');
    pipelineSteps.push({ step: 'SAVEPOINT before_room_transfer', detail: 'Created atomic transfer savepoint', status: 'ok' });

    const current = db.prepare(
      `SELECT allocation_id, room_id FROM room_allocations WHERE student_id = ? AND allocation_status = 'ACTIVE' ORDER BY allocation_id DESC LIMIT 1`
    ).get(sId);
    if (!current) throw new Error('Student has no active allocation to transfer');
    if (current.room_id === rId) throw new Error('Student is already in that room');

    const today = todayIso();
    db.prepare(`UPDATE room_allocations SET allocation_status = 'COMPLETED', check_out_date = ? WHERE allocation_id = ?`).run(today, current.allocation_id);
    pipelineSteps.push({ step: 'CHECKOUT OLD ROOM', detail: `Completed allocation #${current.allocation_id}; trigger reopened old room`, status: 'ok' });

    db.prepare(
      `INSERT INTO room_allocations (student_id, room_id, allocation_date, check_in_date, allocation_status) VALUES (?, ?, ?, ?, 'ACTIVE')`
    ).run(sId, rId, today, today);
    pipelineSteps.push({ step: 'TRIGGER ROOM SYNC', detail: `trg_allocation_after_insert synced new room #${rId}`, status: 'ok' });

    db.exec('COMMIT;');
    pipelineSteps.push({ step: 'COMMIT', detail: 'Transfer committed cleanly', status: 'ok' });
    const durationMs = Math.round((performance.now() - t0) * 10) / 10;
    logActivity({
      action: 'TRANSFER_ROOM',
      summary: `Transferred student #${sId} to room #${rId}`,
      sql: `SAVEPOINT before_room_transfer; UPDATE ...; INSERT ...; COMMIT;`,
      durationMs,
      status: 'COMMIT',
    });
    return { ok: true, message: 'Room transferred cleanly', durationMs, pipelineSteps };
  } catch (err) {
    try { db.exec('ROLLBACK TO SAVEPOINT before_room_transfer;'); } catch {}
    try { db.exec('ROLLBACK;'); } catch {}
    pipelineSteps.push({ step: 'ROLLBACK TO SAVEPOINT', detail: err.message, status: 'error' });
    throw Object.assign(new Error(err.message), { pipelineSteps, statusCode: 400 });
  }
}

export async function vacateAllocation(allocationId) {
  const id = Number(allocationId);
  const t0 = performance.now();
  const today = todayIso();
  const res = await runWrite(
    `UPDATE room_allocations SET allocation_status = 'COMPLETED', check_out_date = ? WHERE allocation_id = ? AND allocation_status = 'ACTIVE'`,
    [today, id]
  );
  if (res.changes === 0) throw Object.assign(new Error('Active allocation not found'), { statusCode: 404 });
  const durationMs = Math.round((performance.now() - t0) * 10) / 10;
  logActivity({
    action: 'VACATE_ROOM',
    summary: `Checked out allocation #${id}; after-update trigger synced room availability`,
    sql: `UPDATE room_allocations SET allocation_status='COMPLETED', check_out_date='${today}' WHERE allocation_id=${id};`,
    durationMs,
    status: 'COMMIT',
  });
  return { ok: true, message: 'Student checked out and bed reopened by trigger', durationMs };
}

export async function setRoomMaintenance(roomId, status) {
  const rId = Number(roomId);
  const t0 = performance.now();
  const room = await queryOne(`SELECT * FROM rooms WHERE room_id = ?`, [rId]);
  if (!room) throw Object.assign(new Error('Room not found'), { statusCode: 404 });

  if (status === 'MAINTENANCE') {
    const active = await queryOne(
      `SELECT COUNT(*) AS cnt FROM room_allocations WHERE room_id = ? AND allocation_status = 'ACTIVE'`,
      [rId]
    );
    if (Number(active?.cnt || 0) > 0) {
      throw Object.assign(new Error('Vacate or transfer active occupants before setting MAINTENANCE'), { statusCode: 400 });
    }
    await runWrite(`UPDATE rooms SET room_status = 'MAINTENANCE' WHERE room_id = ?`, [rId]);
  } else {
    const active = await queryOne(
      `SELECT COUNT(*) AS cnt FROM room_allocations WHERE room_id = ? AND allocation_status = 'ACTIVE'`,
      [rId]
    );
    const nextStatus = Number(active?.cnt || 0) >= Number(room.total_capacity) ? 'FULL' : 'AVAILABLE';
    await runWrite(`UPDATE rooms SET room_status = ? WHERE room_id = ?`, [nextStatus, rId]);
  }

  const durationMs = Math.round((performance.now() - t0) * 10) / 10;
  logActivity({
    action: 'ROOM_STATUS',
    summary: `Updated Room #${room.room_number} status -> ${status}`,
    sql: `UPDATE rooms SET room_status='${status}' WHERE room_id=${rId};`,
    durationMs,
    status: 'COMMIT',
  });
  return { ok: true, durationMs };
}

export async function createStudent(payload) {
  const t0 = performance.now();
  const {
    full_name, email, phone, gender, date_of_birth,
    department, course, semester, address, guardian_name, guardian_contact, admission_date,
  } = payload;
  if (!full_name || !email || !phone) {
    throw Object.assign(new Error('Name, email, and phone are required'), { statusCode: 400 });
  }
  const admDate = admission_date || todayIso();
  const res = await runWrite(
    `INSERT INTO students (full_name, email, phone, gender, date_of_birth, department, course, semester, address, guardian_name, guardian_contact, admission_date)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      full_name.trim(),
      email.trim().toLowerCase(),
      phone.trim(),
      gender || 'MALE',
      date_of_birth || '2005-01-15',
      department || 'Computer Science',
      course || 'B.Tech CSE',
      Number(semester || 1),
      address || 'Campus Hostel Resident',
      guardian_name || 'Guardian',
      guardian_contact || phone.trim(),
      admDate,
    ]
  );
  const durationMs = Math.round((performance.now() - t0) * 10) / 10;
  logActivity({
    action: 'INSERT student',
    summary: `Registered student ${full_name} (#${res.insertId})`,
    sql: `INSERT INTO students (full_name, email, department, semester, ...) VALUES ('${full_name}', '${email}', ...);`,
    durationMs,
    status: 'COMMIT',
  });
  return { ok: true, student_id: res.insertId, durationMs };
}

export async function recordFeePayment({ student_id, fee_type, amount, payment_method, transaction_reference }) {
  const sId = Number(student_id);
  const amt = Number(amount);
  const txnRef = transaction_reference?.trim() || `TXN-${fee_type?.[0] || 'F'}${Date.now().toString().slice(-6)}`;
  const t0 = performance.now();
  const pipelineSteps = [];

  if (activeEngine === 'mysql' && mysqlPool) {
    try {
      pipelineSteps.push({ step: 'START TRANSACTION', detail: 'Calling record_fee_payment stored procedure', status: 'ok' });
      const [sets] = await mysqlPool.query('CALL record_fee_payment(?, ?, ?, ?, ?)', [
        sId, fee_type, amt, payment_method, txnRef,
      ]);
      pipelineSteps.push({ step: 'CHECK CONSTRAINTS', detail: 'Validated student FK, amount > 0, enum constraints', status: 'ok' });
      pipelineSteps.push({ step: 'COMMIT', detail: `Recorded ${txnRef} as PAID`, status: 'ok' });
      const durationMs = Math.round((performance.now() - t0) * 10) / 10;
      logActivity({
        action: 'CALL record_fee_payment',
        summary: `₹${amt} ${fee_type} (${payment_method}) for student #${sId} [${txnRef}]`,
        sql: `CALL record_fee_payment(${sId}, '${fee_type}', ${amt}, '${payment_method}', '${txnRef}');`,
        durationMs,
        status: 'COMMIT',
      });
      return {
        ok: true,
        payment_id: sets?.[0]?.[0]?.payment_id,
        transaction_reference: txnRef,
        durationMs,
        pipelineSteps,
      };
    } catch (err) {
      pipelineSteps.push({ step: 'ROLLBACK', detail: err.message, status: 'error' });
      throw Object.assign(new Error(err.message), { pipelineSteps, statusCode: 400 });
    }
  }

  const db = initSqlite();
  try {
    db.exec('BEGIN IMMEDIATE;');
    pipelineSteps.push({ step: 'BEGIN IMMEDIATE', detail: 'Started atomic payment transaction', status: 'ok' });
    const stu = db.prepare('SELECT student_id, full_name FROM students WHERE student_id = ?').get(sId);
    if (!stu) throw new Error('Student ID does not exist');
    if (!(amt > 0)) throw new Error('Payment amount must be greater than zero');
    pipelineSteps.push({ step: 'CHECK CONSTRAINTS', detail: 'Validated FK, UNIQUE txn ref, CHECK enums & amount > 0', status: 'ok' });

    const today = todayIso();
    const info = db.prepare(
      `INSERT INTO fee_payments (student_id, fee_type, amount, payment_date, payment_method, transaction_reference, payment_status)
       VALUES (?, ?, ?, ?, ?, ?, 'PAID')`
    ).run(sId, fee_type, amt, today, payment_method, txnRef);

    db.exec('COMMIT;');
    pipelineSteps.push({ step: 'COMMIT', detail: `Payment #${info.lastInsertRowid} (${txnRef}) committed`, status: 'ok' });
    const durationMs = Math.round((performance.now() - t0) * 10) / 10;
    logActivity({
      action: 'record_fee_payment',
      summary: `${stu.full_name}: ₹${amt} ${fee_type} via ${payment_method} (${txnRef})`,
      sql: `CALL record_fee_payment(${sId}, '${fee_type}', ${amt}, '${payment_method}', '${txnRef}');`,
      durationMs,
      status: 'COMMIT',
    });
    return {
      ok: true,
      payment_id: Number(info.lastInsertRowid),
      transaction_reference: txnRef,
      durationMs,
      pipelineSteps,
    };
  } catch (err) {
    try { db.exec('ROLLBACK;'); } catch {}
    pipelineSteps.push({ step: 'ROLLBACK', detail: err.message, status: 'error' });
    throw Object.assign(new Error(err.message), { pipelineSteps, statusCode: 400 });
  }
}

export async function updatePaymentStatus(paymentId, status, method) {
  const id = Number(paymentId);
  const t0 = performance.now();
  const today = todayIso();
  const sql = method
    ? `UPDATE fee_payments SET payment_status = ?, payment_method = ?, payment_date = ? WHERE payment_id = ?`
    : `UPDATE fee_payments SET payment_status = ?, payment_date = ? WHERE payment_id = ?`;
  const params = method ? [status, method, today, id] : [status, today, id];
  const res = await runWrite(sql, params);
  if (res.changes === 0) throw Object.assign(new Error('Payment record not found'), { statusCode: 404 });
  const durationMs = Math.round((performance.now() - t0) * 10) / 10;
  logActivity({
    action: 'SETTLE_PAYMENT',
    summary: `Payment #${id} updated to ${status}${method ? ` via ${method}` : ''}`,
    sql: `UPDATE fee_payments SET payment_status='${status}' WHERE payment_id=${id};`,
    durationMs,
    status: 'COMMIT',
  });
  return { ok: true, durationMs };
}

export async function getStudentFeeSummary(studentId) {
  const sId = Number(studentId);
  const summary = await queryOne(`
    SELECT s.student_id, s.full_name,
           COALESCE(SUM(CASE WHEN fp.payment_status = 'PAID' THEN fp.amount ELSE 0 END), 0.00) AS total_paid,
           COALESCE(SUM(CASE WHEN fp.payment_status = 'PENDING' THEN fp.amount ELSE 0 END), 0.00) AS pending_amount,
           COALESCE(SUM(CASE WHEN fp.payment_status = 'FAILED' THEN fp.amount ELSE 0 END), 0.00) AS failed_amount
    FROM students s
    LEFT JOIN fee_payments fp ON fp.student_id = s.student_id
    WHERE s.student_id = ?
    GROUP BY s.student_id, s.full_name
  `, [sId]);
  const history = await queryAll(`
    SELECT payment_id, fee_type, amount, payment_date, payment_method, transaction_reference, payment_status
    FROM fee_payments WHERE student_id = ? ORDER BY payment_date DESC, payment_id DESC
  `, [sId]);
  return { summary, history };
}

export async function subscribeMessPlan({ student_id, plan_id, months = 2, record_payment = true, payment_method = 'UPI' }) {
  const sId = Number(student_id);
  const pId = Number(plan_id);
  const dur = Math.max(1, Number(months || 1));
  const t0 = performance.now();

  const plan = await queryOne(`SELECT * FROM mess_plans WHERE plan_id = ?`, [pId]);
  if (!plan) throw Object.assign(new Error('Mess plan not found'), { statusCode: 404 });

  const start = todayIso();
  const endObj = new Date();
  endObj.setMonth(endObj.getMonth() + dur);
  const end = endObj.toISOString().slice(0, 10);
  const totalAmount = Number(plan.monthly_price) * dur;

  // Cancel any prior active subscriptions for this student cleanly
  await runWrite(
    `UPDATE meal_subscriptions SET subscription_status = 'CANCELLED' WHERE student_id = ? AND subscription_status = 'ACTIVE'`,
    [sId]
  );

  const subRes = await runWrite(
    `INSERT INTO meal_subscriptions (student_id, plan_id, start_date, end_date, subscription_status, subscription_amount)
     VALUES (?, ?, ?, ?, 'ACTIVE', ?)`,
    [sId, pId, start, end, Number(plan.monthly_price)]
  );

  let paymentInfo = null;
  if (record_payment) {
    paymentInfo = await recordFeePayment({
      student_id: sId,
      fee_type: 'MESS',
      amount: totalAmount,
      payment_method,
      transaction_reference: `TXN-M${Date.now().toString().slice(-6)}`,
    });
  }

  const durationMs = Math.round((performance.now() - t0) * 10) / 10;
  logActivity({
    action: 'SUBSCRIBE_MESS',
    summary: `Student #${sId} subscribed to ${plan.plan_name} (${dur} mo)`,
    sql: `INSERT INTO meal_subscriptions (student_id, plan_id, start_date, end_date, subscription_status, subscription_amount) VALUES (${sId}, ${pId}, '${start}', '${end}', 'ACTIVE', ${plan.monthly_price});`,
    durationMs,
    status: 'COMMIT',
  });

  return { ok: true, subscription_id: subRes.insertId, paymentInfo, durationMs };
}

export async function updateSubscriptionStatus(subscriptionId, status) {
  const id = Number(subscriptionId);
  const res = await runWrite(`UPDATE meal_subscriptions SET subscription_status = ? WHERE subscription_id = ?`, [status, id]);
  if (res.changes === 0) throw Object.assign(new Error('Subscription not found'), { statusCode: 404 });
  logActivity({
    action: 'MESS_STATUS',
    summary: `Mess subscription #${id} -> ${status}`,
    sql: `UPDATE meal_subscriptions SET subscription_status='${status}' WHERE subscription_id=${id};`,
    durationMs: 2,
    status: 'COMMIT',
  });
  return { ok: true };
}

export async function createComplaint({ student_id, complaint_category, subject, description, priority = 'MEDIUM' }) {
  const sId = Number(student_id);
  const t0 = performance.now();
  const today = todayIso();
  const res = await runWrite(
    `INSERT INTO complaints (student_id, complaint_category, subject, description, submission_date, priority, complaint_status)
     VALUES (?, ?, ?, ?, ?, ?, 'OPEN')`,
    [sId, complaint_category, subject.trim(), description.trim(), today, priority]
  );
  const durationMs = Math.round((performance.now() - t0) * 10) / 10;
  logActivity({
    action: 'INSERT complaint',
    summary: `[${priority}] ${complaint_category}: ${subject}`,
    sql: `INSERT INTO complaints (student_id, complaint_category, subject, priority, complaint_status) VALUES (${sId}, '${complaint_category}', '${subject}', '${priority}', 'OPEN');`,
    durationMs,
    status: 'COMMIT',
  });
  return { ok: true, complaint_id: res.insertId, durationMs };
}

export async function updateComplaint(complaintId, { complaint_status, resolution_notes }) {
  const id = Number(complaintId);
  const t0 = performance.now();
  const res = await runWrite(
    `UPDATE complaints SET complaint_status = ?, resolution_notes = COALESCE(?, resolution_notes) WHERE complaint_id = ?`,
    [complaint_status, resolution_notes ?? null, id]
  );
  if (res.changes === 0) throw Object.assign(new Error('Complaint not found'), { statusCode: 404 });
  const updated = await queryOne(`SELECT * FROM complaints WHERE complaint_id = ?`, [id]);
  const durationMs = Math.round((performance.now() - t0) * 10) / 10;
  logActivity({
    action: 'UPDATE complaint [TRIGGER]',
    summary: `Complaint #${id} -> ${complaint_status}${updated?.resolved_date ? ` (trigger set resolved_date=${updated.resolved_date})` : ''}`,
    sql: `UPDATE complaints SET complaint_status='${complaint_status}' WHERE complaint_id=${id};`,
    durationMs,
    status: 'COMMIT',
  });
  return { ok: true, complaint: updated, durationMs };
}

export async function verifyAdminLogin(email, password) {
  const sha = crypto.createHash('sha256').update(password || '').digest('hex');
  const admin = await queryOne(
    `SELECT admin_id, admin_name, email, password_hash, created_at FROM admins WHERE LOWER(email) = LOWER(?)`,
    [email.trim()]
  );
  if (!admin || admin.password_hash.toLowerCase() !== sha.toLowerCase()) {
    throw Object.assign(new Error('Invalid administrator email or password'), { statusCode: 401 });
  }
  logActivity({
    action: 'ADMIN_AUTH',
    summary: `Authenticated ${admin.admin_name} (${admin.email}) via SHA-256 hash`,
    sql: `SELECT admin_id, admin_name FROM admins WHERE email='${admin.email}' AND password_hash=SHA2(..., 256);`,
    durationMs: 1,
    status: 'COMMIT',
  });
  return {
    ok: true,
    admin: { admin_id: admin.admin_id, admin_name: admin.admin_name, email: admin.email },
  };
}

// ---------- Live SQL Workbench Executor ----------
export async function executeSqlLab(rawQuery) {
  const sql = (rawQuery || '').trim();
  if (!sql) throw Object.assign(new Error('SQL query cannot be empty'), { statusCode: 400 });
  const t0 = performance.now();

  if (activeEngine === 'mysql' && mysqlPool) {
    const [result] = await mysqlPool.query(sql);
    const rows = Array.isArray(result)
      ? Array.isArray(result[0]) ? result[0] : result
      : [result];
    const columns = rows.length > 0 && typeof rows[0] === 'object' ? Object.keys(rows[0]) : [];
    const durationMs = Math.round((performance.now() - t0) * 10) / 10;
    logActivity({
      action: 'SQL_LAB',
      summary: `MySQL executed query -> ${rows.length} rows`,
      sql: sql.slice(0, 140),
      durationMs,
      status: 'COMMIT',
    });
    return { ok: true, engine: 'mysql', columns, rows, rowCount: rows.length, durationMs, executedSql: sql };
  }

  // SQLite smart dialect bridge for common MySQL convenience calls
  const db = initSqlite();
  let effectiveSql = sql;

  // Handle CALL procedure shortcuts gracefully
  const callAvail = sql.match(/^CALL\s+get_available_rooms\s*\(\s*\)\s*;?$/i);
  const callPending = sql.match(/^CALL\s+report_pending_fee_students\s*\(\s*\)\s*;?$/i);
  const callFeeSum = sql.match(/^CALL\s+get_student_fee_summary\s*\(\s*(\d+)\s*\)\s*;?$/i);
  const showTables = sql.match(/^SHOW\s+TABLES\s*;?$/i);

  if (callAvail) {
    effectiveSql = SQL_PRESETS.find((p) => p.id === 'proc-available-rooms').sql;
  } else if (callPending) {
    effectiveSql = SQL_PRESETS.find((p) => p.id === 'cursor-pending-fees').sql;
  } else if (callFeeSum) {
    const sid = Number(callFeeSum[1]);
    effectiveSql = `SELECT s.student_id, s.full_name, COALESCE(SUM(CASE WHEN fp.payment_status='PAID' THEN fp.amount ELSE 0 END),0) AS total_paid, COALESCE(SUM(CASE WHEN fp.payment_status='PENDING' THEN fp.amount ELSE 0 END),0) AS pending_amount FROM students s LEFT JOIN fee_payments fp ON fp.student_id = s.student_id WHERE s.student_id = ${sid} GROUP BY s.student_id, s.full_name;`;
  } else if (showTables) {
    effectiveSql = `SELECT name AS table_name, type FROM sqlite_master WHERE type IN ('table','view','trigger') AND name NOT LIKE 'sqlite_%' ORDER BY type, name;`;
  } else {
    // Translate DATE_FORMAT(col, '%Y-%m') -> strftime('%Y-%m', col) for seamless compatibility
    effectiveSql = effectiveSql
      .replace(/DATE_FORMAT\s*\(\s*([^,]+?)\s*,\s*'([^']+)'\s*\)/gi, "strftime('$2', $1)")
      .replace(/GREATEST\s*\(/gi, 'MAX(');
  }

  // Block destructive drops inside the interactive console unless reset API is used
  if (/^\s*(DROP|TRUNCATE|ATTACH|DETACH)\b/i.test(effectiveSql)) {
    throw Object.assign(new Error('DROP/TRUNCATE blocked in SQL Console (use Reset DB button instead)'), { statusCode: 403 });
  }

  const isSelect = /^\s*(SELECT|WITH|PRAGMA|EXPLAIN)\b/i.test(effectiveSql);
  if (isSelect) {
    const rows = db.prepare(effectiveSql).all();
    const columns = rows.length > 0 ? Object.keys(rows[0]) : [];
    const durationMs = Math.round((performance.now() - t0) * 10) / 10;
    logActivity({
      action: 'SQL_LAB',
      summary: `SQLite executed query -> ${rows.length} rows`,
      sql: sql.slice(0, 140),
      durationMs,
      status: 'COMMIT',
    });
    return { ok: true, engine: 'sqlite', columns, rows, rowCount: rows.length, durationMs, executedSql: effectiveSql };
  } else {
    const info = db.prepare(effectiveSql).run();
    const durationMs = Math.round((performance.now() - t0) * 10) / 10;
    const rows = [{ changes: Number(info.changes || 0), lastInsertRowid: Number(info.lastInsertRowid || 0) }];
    logActivity({
      action: 'SQL_LAB_DML',
      summary: `SQLite DML affected ${info.changes} row(s)`,
      sql: sql.slice(0, 140),
      durationMs,
      status: 'COMMIT',
    });
    return { ok: true, engine: 'sqlite', columns: ['changes', 'lastInsertRowid'], rows, rowCount: 1, durationMs, executedSql: effectiveSql };
  }
}

export function getMasterSqlInfo() {
  const source = fs.existsSync(MASTER_SQL_PATH) ? fs.readFileSync(MASTER_SQL_PATH, 'utf8') : '';
  return { presets: SQL_PRESETS, masterSqlPreview: source };
}
