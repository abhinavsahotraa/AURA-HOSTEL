import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  BedDouble, Users, Wallet, UtensilsCrossed, AlertTriangle,
  ArrowUpRight, Activity, Database, Play, ShieldCheck
} from 'lucide-react';
import type { DashboardSnapshot, Room, TabKey } from '../types';
import { KineticNumber, SpotlightCard, formatINR } from './MotionPrimitives';
import { Hostel3DViewport } from './Hostel3DViewport';

interface Props {
  data: DashboardSnapshot;
  onNavigate: (tab: TabKey) => void;
  onInspectRoom: (room: Room) => void;
}

const HERO_SLIDES = [
  { src: '/media/hostel-maple.jpg', label: 'Maple Boys Hostel · North Campus', tag: '3 Floors · 8 Rooms' },
  { src: '/media/hostel-cedar.jpg', label: 'Cedar Girls Hostel · East Campus', tag: '3 Floors · 7 Rooms' },
  { src: '/media/hostel-pine.jpg', label: 'Pine Boys Hostel · South Campus', tag: '2 Floors · 5 Rooms' },
  { src: '/media/mess-dining.jpg', label: 'Campus Dining Commons', tag: '3 Meal Plans' },
];

export function CommandCenterView({ data, onNavigate, onInspectRoom }: Props) {
  const [heroIdx, setHeroIdx] = useState(0);
  const [selectedRoomId, setSelectedRoomId] = useState<number | null>(null);

  const revenueByMethod = useMemo(() => {
    const map = new Map<string, number>();
    for (const fp of data.feePayments) {
      if (fp.payment_status !== 'PAID') continue;
      map.set(fp.payment_method, (map.get(fp.payment_method) || 0) + Number(fp.amount));
    }
    const maxVal = Math.max(1, ...Array.from(map.values()));
    return Array.from(map.entries()).map(([method, total]) => ({
      method,
      total,
      pct: Math.round((total / maxVal) * 100),
    }));
  }, [data.feePayments]);

  const currentHero = HERO_SLIDES[heroIdx % HERO_SLIDES.length];

  return (
    <div className="space-y-6">
      {/* Editorial Hero Banner */}
      <motion.section
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="glass-panel relative overflow-hidden rounded-3xl"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12">
          <div className="relative z-10 flex flex-col justify-between p-6 sm:p-8 lg:col-span-7">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E8F1EE] px-3 py-1 text-xs font-semibold text-[#1B4D3E]">
                  <Database className="h-3.5 w-3.5" />
                  {data.meta.engine === 'mysql' ? 'MySQL 8+ Live Server' : 'SQLite Synced Engine'} · {data.meta.queryTimeMs}ms
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF3C7] px-3 py-1 font-mono text-xs font-semibold text-[#B45309]">
                  hostel_mess_management
                </span>
              </div>

              <h1 className="font-display mt-4 text-3xl font-extrabold tracking-tight text-[#18181B] sm:text-4xl lg:text-[42px] lg:leading-[1.12]">
                Hostel Room Allocation &amp;{' '}
                <span className="text-[#1B4D3E]">Mess Operations OS</span>
              </h1>

              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#52525B] sm:text-base">
                Real-time relational command center powered directly by your SQL schema — featuring trigger-enforced bed
                allocations, atomic savepoint transfers, cursor fee audits, and interactive 3D architectural models.
              </p>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => onNavigate('rooms')}
                className="shimmer-sweep relative inline-flex items-center gap-2 overflow-hidden rounded-xl bg-[#1B4D3E] px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#143D30]"
              >
                <BedDouble className="h-4 w-4" />
                Allocate Rooms (3D)
              </motion.button>

              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => onNavigate('sql')}
                className="inline-flex items-center gap-2 rounded-xl border border-[#D4D0C5] bg-[#F2EFE8] px-4 py-2.5 text-sm font-semibold text-[#18181B] hover:bg-[#E8E4DA]"
              >
                <Play className="h-4 w-4 text-[#B45309]" />
                Run SQL Lab &amp; Triggers
              </motion.button>

              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => onNavigate('tour')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E4E2DA] bg-white px-4 py-2.5 text-sm font-semibold text-[#3F3F46] hover:bg-[#F6F5F0]"
              >
                Campus Media &amp; 3D
                <ArrowUpRight className="h-4 w-4" />
              </motion.button>
            </div>
          </div>

          {/* Right Architectural Photography Showcase */}
          <div className="relative min-h-[240px] lg:col-span-5 lg:min-h-[320px]">
            <motion.img
              key={currentHero.src}
              src={currentHero.src}
              alt={currentHero.label}
              initial={{ opacity: 0.5, scale: 1.05 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.85, ease: 'easeOut' }}
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />

            <div className="absolute right-4 bottom-4 left-4 flex items-end justify-between gap-2">
              <div className="rounded-xl border border-[#E4E2DA] bg-white/95 px-3 py-2 shadow-sm">
                <p className="font-display text-xs font-bold text-[#18181B]">{currentHero.label}</p>
                <p className="font-mono text-[10px] font-semibold text-[#1B4D3E]">{currentHero.tag}</p>
              </div>
              <div className="flex gap-1.5 rounded-full bg-white/90 px-2.5 py-1.5 shadow-sm">
                {HERO_SLIDES.map((s, idx) => (
                  <button
                    key={s.src}
                    onClick={() => setHeroIdx(idx)}
                    className={`h-2 rounded-full transition-all ${
                      idx === heroIdx ? 'w-6 bg-[#1B4D3E]' : 'w-2 bg-[#D4D0C5] hover:bg-[#71717A]'
                    }`}
                    aria-label={`View ${s.label}`}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      </motion.section>

      {/* Solid Bento KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SpotlightCard accent="teal" onClick={() => onNavigate('students')} className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold tracking-wide text-[#71717A] uppercase">Registered Students</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E8F1EE] text-[#1B4D3E]">
              <Users className="h-4.5 w-4.5" />
            </span>
          </div>
          <div className="font-display mt-3 text-3xl font-extrabold text-[#18181B]">
            <KineticNumber value={data.kpis.totalStudents} />
          </div>
          <div className="mt-2 flex items-center justify-between text-xs text-[#52525B]">
            <span>{data.kpis.allocatedStudents} actively housed</span>
            <span className="font-mono font-semibold text-[#1B4D3E]">{data.kpis.totalStudents - data.kpis.allocatedStudents} waiting</span>
          </div>
        </SpotlightCard>

        <SpotlightCard accent="indigo" onClick={() => onNavigate('rooms')} className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold tracking-wide text-[#71717A] uppercase">Bed Occupancy</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EEF2FF] text-[#1E3A8A]">
              <BedDouble className="h-4.5 w-4.5" />
            </span>
          </div>
          <div className="font-display mt-3 text-3xl font-extrabold text-[#18181B]">
            <KineticNumber value={data.kpis.occupancyPercent} decimals={1} suffix="%" />
          </div>
          <div className="mt-2 flex items-center justify-between text-xs text-[#52525B]">
            <span>{data.kpis.occupiedBeds} / {data.kpis.totalCapacity} beds occupied</span>
            <span className="font-mono font-semibold text-[#15803D]">{data.kpis.availableBeds} open</span>
          </div>
        </SpotlightCard>

        <SpotlightCard accent="amber" onClick={() => onNavigate('fees')} className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold tracking-wide text-[#71717A] uppercase">Fee Collection (Paid)</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FEF3C7] text-[#B45309]">
              <Wallet className="h-4.5 w-4.5" />
            </span>
          </div>
          <div className="font-display mt-3 text-3xl font-extrabold text-[#B45309]">
            <KineticNumber value={data.kpis.paidRevenue} prefix="₹" />
          </div>
          <div className="mt-2 flex items-center justify-between text-xs text-[#52525B]">
            <span>Pending: {formatINR(data.kpis.pendingFees)}</span>
            <span className="font-mono font-semibold text-[#BE123C]">Failed: {formatINR(data.kpis.failedFees)}</span>
          </div>
        </SpotlightCard>

        <SpotlightCard accent="rose" onClick={() => onNavigate('complaints')} className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold tracking-wide text-[#71717A] uppercase">Mess &amp; Support</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFE4E6] text-[#BE123C]">
              <UtensilsCrossed className="h-4.5 w-4.5" />
            </span>
          </div>
          <div className="font-display mt-3 flex items-baseline gap-2.5 text-3xl font-extrabold text-[#18181B]">
            <span><KineticNumber value={data.kpis.activeMessCount} /></span>
            <span className="text-xs font-medium text-[#71717A]">active mess plans</span>
          </div>
          <div className="mt-2 flex items-center justify-between text-xs text-[#52525B]">
            <span className="inline-flex items-center gap-1 font-medium text-[#BE123C]">
              <AlertTriangle className="h-3.5 w-3.5" />
              {data.kpis.openComplaints} open tickets
            </span>
            <span className="font-mono font-semibold text-[#1B4D3E]">Trigger Synced</span>
          </div>
        </SpotlightCard>
      </div>

      {/* 3D Campus Masterplan */}
      <Hostel3DViewport
        hostels={data.hostels}
        rooms={data.rooms}
        selectedRoomId={selectedRoomId}
        onSelectRoom={(room) => {
          setSelectedRoomId(room.room_id);
          onInspectRoom(room);
        }}
      />

      {/* Hostel Gauges + Payment & Dept Analytics */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <SpotlightCard accent="teal" className="p-5 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="font-display text-base font-bold text-[#18181B]">Hostel Occupancy Gauges</h3>
              <p className="font-mono text-[11px] text-[#71717A]">calculate_hostel_occupancy(hostel_id)</p>
            </div>
            <ShieldCheck className="h-4.5 w-4.5 text-[#1B4D3E]" />
          </div>

          <div className="space-y-3.5">
            {data.hostels.map((h, idx) => {
              const pct = h.occupancy_percentage || 0;
              const radius = 24;
              const circ = 2 * Math.PI * radius;
              const dashOffset = circ - (pct / 100) * circ;
              const strokeColor = idx === 0 ? '#1B4D3E' : idx === 1 ? '#B45309' : '#1E3A8A';
              return (
                <motion.div
                  key={h.hostel_id}
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: idx * 0.08 }}
                  className="flex items-center justify-between rounded-2xl border border-[#E4E2DA] bg-[#F8F7F3] p-3.5"
                >
                  <div className="flex items-center gap-3.5">
                    <div className="relative h-14 w-14 shrink-0">
                      <svg className="h-14 w-14 -rotate-90" viewBox="0 0 60 60">
                        <circle cx="30" cy="30" r={radius} stroke="#E4E2DA" strokeWidth="5" fill="none" />
                        <motion.circle
                          cx="30"
                          cy="30"
                          r={radius}
                          stroke={strokeColor}
                          strokeWidth="5"
                          strokeLinecap="round"
                          fill="none"
                          strokeDasharray={circ}
                          initial={{ strokeDashoffset: circ }}
                          animate={{ strokeDashoffset: dashOffset }}
                          transition={{ duration: 1.0, delay: 0.15 + idx * 0.1, ease: 'easeOut' }}
                        />
                      </svg>
                      <span className="absolute inset-0 flex items-center justify-center font-mono text-[11px] font-bold text-[#18181B]">
                        {Math.round(pct)}%
                      </span>
                    </div>

                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="font-display text-sm font-bold text-[#18181B]">{h.hostel_name}</h4>
                        <span className="rounded-md bg-white px-1.5 py-0.5 text-[10px] font-semibold text-[#52525B] border border-[#E4E2DA]">
                          {h.hostel_type}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-[#71717A]">
                        {h.location} · Warden: {h.warden_name}
                      </p>
                    </div>
                  </div>

                  <div className="text-right font-mono text-xs">
                    <div className="font-bold text-[#18181B]">{h.occupied_beds}/{h.total_capacity}</div>
                    <div className="text-[11px] font-semibold text-[#15803D]">{h.available_beds} free</div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </SpotlightCard>

        <SpotlightCard accent="amber" className="p-5 lg:col-span-7">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <div>
              <h3 className="font-display text-base font-bold text-[#18181B]">Students by Department</h3>
              <p className="font-mono text-[11px] text-[#71717A]">GROUP BY department</p>
              <div className="mt-4 space-y-3">
                {data.departmentBreakdown.map((d, idx) => {
                  const pct = Math.round((d.student_count / Math.max(1, data.kpis.totalStudents)) * 100);
                  return (
                    <div key={d.department}>
                      <div className="mb-1 flex justify-between text-xs">
                        <span className="font-medium text-[#27272A]">{d.department}</span>
                        <span className="font-mono font-semibold text-[#1B4D3E]">{d.student_count} ({pct}%)</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-[#EFECE4]">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${pct}%` }}
                          transition={{ duration: 0.85, delay: idx * 0.08 }}
                          className="h-full rounded-full bg-[#1B4D3E]"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div>
              <h3 className="font-display text-base font-bold text-[#18181B]">Paid Revenue by Channel</h3>
              <p className="font-mono text-[11px] text-[#71717A]">payment_status = 'PAID'</p>
              <div className="mt-4 space-y-3">
                {revenueByMethod.map((r, idx) => (
                  <div key={r.method}>
                    <div className="mb-1 flex justify-between text-xs">
                      <span className="font-medium text-[#27272A]">{r.method}</span>
                      <span className="font-mono font-semibold text-[#B45309]">{formatINR(r.total)}</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-[#EFECE4]">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${r.pct}%` }}
                        transition={{ duration: 0.85, delay: 0.12 + idx * 0.08 }}
                        className="h-full rounded-full bg-[#B45309]"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Live SQL Activity Ticker */}
          <div className="mt-6 border-t border-[#E4E2DA] pt-4">
            <div className="mb-2.5 flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-bold text-[#18181B]">
                <Activity className="h-3.5 w-3.5 text-[#1B4D3E]" />
                Live SQL Mutation &amp; Trigger Stream
              </div>
              <button onClick={() => onNavigate('sql')} className="font-mono text-[11px] font-semibold text-[#1B4D3E] hover:underline">
                Open SQL Console →
              </button>
            </div>
            {data.activityLog.length === 0 ? (
              <p className="rounded-xl border border-[#E4E2DA] bg-[#F8F7F3] px-3 py-2 font-mono text-[11px] text-[#71717A]">
                Database seeded &amp; listening. Allocate a room, pay a fee, or run a SQL query to watch live commits!
              </p>
            ) : (
              <div className="max-h-36 space-y-1.5 overflow-y-auto pr-1">
                {data.activityLog.slice(0, 5).map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#E4E2DA] bg-[#F8F7F3] px-3 py-1.5 text-xs"
                  >
                    <div className="min-w-0">
                      <span
                        className={`mr-2 rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                          item.status === 'COMMIT' ? 'bg-[#DCFCE7] text-[#166534]' : 'bg-[#FFE4E6] text-[#9F1239]'
                        }`}
                      >
                        {item.status}
                      </span>
                      <span className="text-[#27272A]">{item.summary}</span>
                    </div>
                    <span className="shrink-0 font-mono text-[10px] text-[#71717A]">{item.durationMs}ms</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </SpotlightCard>
      </div>
    </div>
  );
}
