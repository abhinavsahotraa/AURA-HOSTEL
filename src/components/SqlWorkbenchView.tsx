import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Database, Play, RefreshCw, Server, CheckCircle2, Code2, Sparkles, GitBranch } from 'lucide-react';
import type { DashboardSnapshot, SqlPreset, SystemInfo } from '../types';
import { api } from '../lib/api';
import { SpotlightCard } from './MotionPrimitives';

interface Props {
  data: DashboardSnapshot;
  sysInfo: SystemInfo | null;
  onRefresh: () => Promise<void>;
}

const ER_NODES = [
  { name: 'students', x: 14, y: 45, pk: 'student_id', cols: ['full_name', 'email', 'gender', 'department', 'semester'], color: '#1B4D3E' },
  { name: 'room_allocations', x: 42, y: 20, pk: 'allocation_id', cols: ['student_id (FK)', 'room_id (FK)', 'allocation_status', 'check_in_date'], color: '#1E3A8A' },
  { name: 'rooms', x: 70, y: 20, pk: 'room_id', cols: ['hostel_id (FK)', 'room_number', 'total_capacity', 'monthly_rent', 'room_status'], color: '#2563EB' },
  { name: 'hostels', x: 90, y: 20, pk: 'hostel_id', cols: ['hostel_name', 'hostel_type', 'warden_name', 'total_floors'], color: '#B45309' },
  { name: 'meal_subscriptions', x: 42, y: 50, pk: 'subscription_id', cols: ['student_id (FK)', 'plan_id (FK)', 'subscription_status', 'end_date'], color: '#D97706' },
  { name: 'mess_plans', x: 76, y: 50, pk: 'plan_id', cols: ['plan_name', 'monthly_price', 'breakfast/lunch/dinner'], color: '#C2410C' },
  { name: 'fee_payments', x: 42, y: 78, pk: 'payment_id', cols: ['student_id (FK)', 'fee_type', 'amount', 'payment_method', 'payment_status'], color: '#15803D' },
  { name: 'complaints', x: 70, y: 78, pk: 'complaint_id', cols: ['student_id (FK)', 'complaint_category', 'priority', 'complaint_status'], color: '#BE123C' },
  { name: 'admins', x: 14, y: 82, pk: 'admin_id', cols: ['admin_name', 'email', 'password_hash (SHA2)'], color: '#52525B' },
];

const ER_EDGES = [
  ['students', 'room_allocations'],
  ['rooms', 'room_allocations'],
  ['hostels', 'rooms'],
  ['students', 'meal_subscriptions'],
  ['mess_plans', 'meal_subscriptions'],
  ['students', 'fee_payments'],
  ['students', 'complaints'],
];

export function SqlWorkbenchView({ data, sysInfo, onRefresh }: Props) {
  const [presets, setPresets] = useState<SqlPreset[]>([]);
  const [masterSql, setMasterSql] = useState('');
  const [selectedTable, setSelectedTable] = useState('students');
  const [sqlInput, setSqlInput] = useState('SELECT * FROM room_occupancy_view ORDER BY hostel_id, room_number;');
  const [result, setResult] = useState<{
    columns: string[];
    rows: Record<string, unknown>[];
    rowCount: number;
    durationMs: number;
    engine: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [showMaster, setShowMaster] = useState(false);

  const [mysqlForm, setMysqlForm] = useState({
    host: sysInfo?.mysqlConfig?.host || '127.0.0.1',
    port: sysInfo?.mysqlConfig?.port || 3306,
    user: sysInfo?.mysqlConfig?.user || 'root',
    password: '',
    database: sysInfo?.mysqlConfig?.database || 'hostel_mess_management',
  });
  const [mysqlMsg, setMysqlMsg] = useState<string | null>(null);

  useEffect(() => {
    api.getSqlPresets().then((res) => {
      setPresets(res.presets);
      setMasterSql(res.masterSqlPreview);
    });
  }, []);

  const runQuery = async (sqlToRun = sqlInput) => {
    setRunning(true);
    setError(null);
    try {
      const res = await api.executeSql(sqlToRun);
      setResult(res);
    } catch (err) {
      setError((err as Error).message);
      setResult(null);
    } finally {
      setRunning(false);
    }
  };

  const handleConnectMysql = async () => {
    setMysqlMsg(null);
    try {
      const res = await api.connectMysql(mysqlForm);
      setMysqlMsg(`Connected live to MySQL (${res.tablesCount} tables found)`);
      await onRefresh();
    } catch (err) {
      setMysqlMsg(`MySQL Error: ${(err as Error).message}`);
    }
  };

  const handleBootstrapMysql = async () => {
    setMysqlMsg('Bootstrapping master .sql script into MySQL...');
    try {
      const res = await api.bootstrapMysql(mysqlForm);
      setMysqlMsg(`Created & seeded MySQL hostel_mess_management (${res.statementsExecuted} statements in ${res.durationMs}ms)`);
      await onRefresh();
    } catch (err) {
      setMysqlMsg(`Bootstrap Error: ${(err as Error).message}`);
    }
  };

  const activeNode = ER_NODES.find((n) => n.name === selectedTable) || ER_NODES[0];

  return (
    <div className="space-y-6">
      {/* Interactive Animated ER Diagram */}
      <SpotlightCard accent="indigo" className="p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <GitBranch className="h-4.5 w-4.5 text-[#1E3A8A]" />
              <h3 className="font-display text-base font-bold text-[#18181B]">Interactive 9-Table Relational ER Schema</h3>
            </div>
            <p className="text-xs text-[#71717A]">Tap any entity node to inspect keys, constraints &amp; live SQL row counts</p>
          </div>
          <button
            onClick={() => setShowMaster((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#D4D0C5] bg-[#F2EFE8] px-3 py-1.5 font-mono text-xs font-semibold text-[#1B4D3E] hover:bg-[#E8E4DA]"
          >
            <Code2 className="h-3.5 w-3.5" /> {showMaster ? 'Hide' : 'Inspect'} Master .SQL (1,248 lines)
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="relative h-[300px] overflow-hidden rounded-2xl border border-[#E4E2DA] bg-[#F8F7F3] lg:col-span-8">
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-full w-full">
              {ER_EDGES.map(([a, b], i) => {
                const na = ER_NODES.find((n) => n.name === a)!;
                const nb = ER_NODES.find((n) => n.name === b)!;
                const isActive = selectedTable === a || selectedTable === b;
                return (
                  <g key={`${a}-${b}`}>
                    <line
                      x1={na.x} y1={na.y} x2={nb.x} y2={nb.y}
                      stroke={isActive ? '#1B4D3E' : '#CBD5E1'}
                      strokeWidth={isActive ? '0.65' : '0.35'}
                      strokeDasharray={isActive ? '1.5 1' : undefined}
                    />
                    <motion.circle
                      r="0.75"
                      fill="#B45309"
                      initial={{ cx: na.x, cy: na.y }}
                      animate={{ cx: [na.x, nb.x], cy: [na.y, nb.y] }}
                      transition={{ duration: 2.2 + i * 0.25, repeat: Infinity, ease: 'linear' }}
                    />
                  </g>
                );
              })}
            </svg>

            {ER_NODES.map((node) => {
              const isSel = selectedTable === node.name;
              const count = data.tableCounts[node.name] ?? 0;
              return (
                <button
                  key={node.name}
                  onClick={() => {
                    setSelectedTable(node.name);
                    setSqlInput(`SELECT * FROM ${node.name} LIMIT 25;`);
                  }}
                  style={{ left: `${node.x}%`, top: `${node.y}%`, borderColor: isSel ? node.color : '#D4D0C5' }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-xl border bg-white px-2.5 py-1.5 text-left shadow-sm transition ${
                    isSel ? 'scale-105 ring-2 ring-[#1B4D3E]/25' : 'hover:scale-105'
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold text-[#18181B]">
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: node.color }} />
                    {node.name}
                  </div>
                  <div className="font-mono text-[9px] text-[#71717A]">{count} rows</div>
                </button>
              );
            })}
          </div>

          <div className="rounded-2xl border border-[#E4E2DA] bg-[#F8F7F3] p-4 lg:col-span-4">
            <div className="flex items-center justify-between">
              <span className="font-mono text-sm font-bold text-[#1B4D3E]">{activeNode.name}</span>
              <span className="rounded-full bg-white px-2 py-0.5 font-mono text-[10px] font-semibold text-[#52525B] border border-[#E4E2DA]">
                {data.tableCounts[activeNode.name] ?? 0} rows
              </span>
            </div>
            <div className="mt-2 font-mono text-[11px] font-semibold text-[#B45309]">PK: {activeNode.pk}</div>
            <div className="mt-3 space-y-1.5">
              {activeNode.cols.map((col) => (
                <div key={col} className="rounded-lg border border-[#E4E2DA] bg-white px-2.5 py-1 font-mono text-[11px] text-[#27272A]">
                  {col}
                </div>
              ))}
            </div>
            <button
              onClick={() => runQuery(`SELECT * FROM ${activeNode.name} LIMIT 25;`)}
              className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#1B4D3E] px-3 py-2 text-xs font-bold text-white hover:bg-[#143D30]"
            >
              <Play className="h-3.5 w-3.5" /> Query {activeNode.name}
            </button>
          </div>
        </div>

        {showMaster && (
          <pre className="mt-4 max-h-72 overflow-auto rounded-2xl border border-[#E4E2DA] bg-[#F8F7F3] p-4 font-mono text-[11px] text-[#27272A]">
            {masterSql}
          </pre>
        )}
      </SpotlightCard>

      {/* Live SQL Query Workbench */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <SpotlightCard accent="teal" className="p-4 lg:col-span-4">
          <h3 className="mb-3 font-display text-sm font-bold text-[#18181B]">
            Master Script Presets (Sections 07–14)
          </h3>
          <div className="max-h-[420px] space-y-1.5 overflow-y-auto pr-1">
            {presets.map((p) => (
              <button
                key={p.id}
                onClick={() => {
                  const chosen = data.meta.engine === 'mysql' && p.mysqlSql ? p.mysqlSql : p.sql;
                  setSqlInput(chosen);
                  runQuery(chosen);
                }}
                className="w-full rounded-xl border border-[#E4E2DA] bg-[#F8F7F3] p-2.5 text-left transition hover:border-[#1B4D3E] hover:bg-[#E8F1EE]"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] font-bold text-[#B45309]">{p.category}</span>
                  <Play className="h-3 w-3 text-[#1B4D3E]" />
                </div>
                <div className="mt-0.5 font-display text-xs font-bold text-[#18181B]">{p.title}</div>
                <p className="mt-0.5 line-clamp-2 text-[11px] text-[#52525B]">{p.description}</p>
              </button>
            ))}
          </div>
        </SpotlightCard>

        <SpotlightCard accent="amber" className="p-5 lg:col-span-8">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Database className="h-4.5 w-4.5 text-[#1B4D3E]" />
              <h3 className="font-display text-base font-bold text-[#18181B]">Live SQL Execution Console</h3>
            </div>
            <span className="rounded-full bg-[#E8F1EE] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#1B4D3E]">
              Engine: {data.meta.engine.toUpperCase()}
            </span>
          </div>

          <textarea
            value={sqlInput}
            onChange={(e) => setSqlInput(e.target.value)}
            rows={4}
            className="w-full rounded-2xl border border-[#D4D0C5] bg-[#F8F7F3] p-3.5 font-mono text-xs text-[#18181B] outline-none focus:border-[#1B4D3E]"
            placeholder="Write SELECT, JOIN, WITH, EXPLAIN, or CALL get_available_rooms();"
          />

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-[#71717A]">
              Tip: Try <code className="rounded bg-[#F2EFE8] px-1 text-[#B45309]">CALL get_available_rooms();</code> or{' '}
              <code className="rounded bg-[#F2EFE8] px-1 text-[#B45309]">SHOW TABLES;</code>
            </span>
            <button
              disabled={running}
              onClick={() => runQuery()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1B4D3E] px-5 py-2 text-xs font-bold text-white hover:bg-[#143D30]"
            >
              <Play className="h-3.5 w-3.5" /> {running ? 'Running...' : 'Execute SQL'}
            </button>
          </div>

          {error && (
            <div className="mt-4 rounded-xl border border-[#FECDD3] bg-[#FFF1F2] p-3 font-mono text-xs text-[#9F1239]">
              {error}
            </div>
          )}

          {result && (
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-4">
              <div className="mb-2 flex items-center justify-between font-mono text-[11px] text-[#71717A]">
                <span>{result.rowCount} row(s) returned</span>
                <span className="font-bold text-[#15803D]">{result.durationMs} ms · {result.engine}</span>
              </div>
              <div className="max-h-72 overflow-auto rounded-2xl border border-[#E4E2DA]">
                <table className="w-full text-left font-mono text-xs">
                  <thead className="sticky top-0 bg-[#F2EFE8] text-[11px] font-bold text-[#1B4D3E]">
                    <tr>
                      {result.columns.map((c) => (
                        <th key={c} className="border-b border-[#E4E2DA] px-3 py-2">{c}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="bg-white">
                    {result.rows.map((row, idx) => (
                      <tr key={idx} className="border-b border-[#F2EFE8] hover:bg-[#F8F7F3]">
                        {result.columns.map((c) => (
                          <td key={c} className="whitespace-nowrap px-3 py-2 text-[#18181B]">
                            {row[c] === null || row[c] === undefined ? <span className="text-[#A1A1AA]">NULL</span> : String(row[c])}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </motion.div>
          )}
        </SpotlightCard>
      </div>

      {/* Dual-Engine Switcher */}
      <SpotlightCard accent="teal" className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Server className="h-4.5 w-4.5 text-[#B45309]" />
              <h3 className="font-display text-base font-bold text-[#18181B]">SQL Engine Bridge (Embedded SQLite ↔ Local MySQL 8/9 Server)</h3>
            </div>
            <p className="mt-0.5 text-xs text-[#52525B]">
              Out of the box this app runs on a real seeded SQLite SQL database mirrored from your <code>.sql</code> file. Connect to your local MySQL server anytime.
            </p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={async () => {
                await api.resetDb();
                await onRefresh();
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#D4D0C5] bg-[#F2EFE8] px-3 py-2 text-xs font-semibold text-[#18181B] hover:bg-[#E8E4DA]"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Reset Sample Data
            </button>
            {sysInfo?.mysqlConnected && (
              <button
                onClick={async () => {
                  await api.switchEngine(data.meta.engine === 'mysql' ? 'sqlite' : 'mysql');
                  await onRefresh();
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E3A8A] px-3 py-2 text-xs font-bold text-white"
              >
                Switch to {data.meta.engine === 'mysql' ? 'SQLite' : 'MySQL Live'}
              </button>
            )}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-5">
          <input value={mysqlForm.host} onChange={(e) => setMysqlForm({ ...mysqlForm, host: e.target.value })}
            placeholder="Host (127.0.0.1)" className="rounded-xl border border-[#D4D0C5] bg-white px-3 py-2 text-xs text-[#18181B]" />
          <input type="number" value={mysqlForm.port} onChange={(e) => setMysqlForm({ ...mysqlForm, port: Number(e.target.value) })}
            placeholder="Port (3306)" className="rounded-xl border border-[#D4D0C5] bg-white px-3 py-2 text-xs text-[#18181B]" />
          <input value={mysqlForm.user} onChange={(e) => setMysqlForm({ ...mysqlForm, user: e.target.value })}
            placeholder="User (root)" className="rounded-xl border border-[#D4D0C5] bg-white px-3 py-2 text-xs text-[#18181B]" />
          <input type="password" value={mysqlForm.password} onChange={(e) => setMysqlForm({ ...mysqlForm, password: e.target.value })}
            placeholder="MySQL Password" className="rounded-xl border border-[#D4D0C5] bg-white px-3 py-2 text-xs text-[#18181B]" />
          <input value={mysqlForm.database} onChange={(e) => setMysqlForm({ ...mysqlForm, database: e.target.value })}
            placeholder="Database" className="rounded-xl border border-[#D4D0C5] bg-white px-3 py-2 text-xs text-[#18181B]" />
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button onClick={handleConnectMysql} className="inline-flex items-center gap-1.5 rounded-xl bg-[#1B4D3E] px-4 py-2 text-xs font-bold text-white">
            <CheckCircle2 className="h-3.5 w-3.5" /> Connect Live MySQL
          </button>
          <button onClick={handleBootstrapMysql} className="inline-flex items-center gap-1.5 rounded-xl border border-[#FDE68A] bg-[#FEF3C7] px-4 py-2 text-xs font-bold text-[#B45309]">
            <Sparkles className="h-3.5 w-3.5" /> Bootstrap MySQL from .sql Script
          </button>
          {mysqlMsg && <span className="font-mono text-xs font-semibold text-[#1B4D3E]">{mysqlMsg}</span>}
        </div>
      </SpotlightCard>
    </div>
  );
}
