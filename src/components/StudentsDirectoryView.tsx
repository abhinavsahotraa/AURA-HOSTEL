import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, UserPlus, GraduationCap, Phone, MapPin, Shield, X, QrCode, Utensils, Wallet } from 'lucide-react';
import type { DashboardSnapshot, PipelineStep, Student } from '../types';
import { api } from '../lib/api';
import { SpotlightCard, formatINR } from './MotionPrimitives';

interface Props {
  data: DashboardSnapshot;
  onRefresh: () => Promise<void>;
  onTrace: (trace: { title: string; ok: boolean; sql?: string; durationMs?: number; steps: PipelineStep[] }) => void;
}

export function StudentsDirectoryView({ data, onRefresh, onTrace }: Props) {
  const [query, setQuery] = useState('');
  const [deptFilter, setDeptFilter] = useState('ALL');
  const [allocFilter, setAllocFilter] = useState<'ALL' | 'ALLOCATED' | 'WAITING'>('ALL');
  const [activeStudent, setActiveStudent] = useState<Student | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [busy, setBusy] = useState(false);

  const [form, setForm] = useState({
    full_name: '',
    email: '',
    phone: '',
    gender: 'MALE',
    date_of_birth: '2005-05-15',
    department: 'Computer Science',
    course: 'B.Tech CSE',
    semester: 2,
    address: 'Chandigarh, India',
    guardian_name: '',
    guardian_contact: '',
  });

  const departments = useMemo(
    () => ['ALL', ...Array.from(new Set(data.students.map((s) => s.department)))],
    [data.students]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return data.students.filter((s) => {
      if (deptFilter !== 'ALL' && s.department !== deptFilter) return false;
      if (allocFilter === 'ALLOCATED' && !s.active_allocation_id) return false;
      if (allocFilter === 'WAITING' && s.active_allocation_id) return false;
      if (!q) return true;
      return (
        s.full_name.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        s.department.toLowerCase().includes(q) ||
        (s.room_number || '').includes(q)
      );
    });
  }, [data.students, query, deptFilter, allocFilter]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await api.createStudent(form);
      onTrace({
        title: `Student #${res.student_id} Registered`,
        ok: true,
        durationMs: res.durationMs,
        sql: `INSERT INTO students (full_name, email, phone, ...) VALUES ('${form.full_name}', '${form.email}', ...);`,
        steps: [
          { step: 'CHECK CONSTRAINTS', detail: 'Verified gender, semester (1..8), DOB < admission_date, UNIQUE email/phone', status: 'ok' },
          { step: 'COMMIT', detail: `Student #${res.student_id} (${form.full_name}) inserted cleanly`, status: 'ok' },
        ],
      });
      setShowAdd(false);
      setForm({
        full_name: '', email: '', phone: '', gender: 'MALE', date_of_birth: '2005-05-15',
        department: 'Computer Science', course: 'B.Tech CSE', semester: 2,
        address: 'Chandigarh, India', guardian_name: '', guardian_contact: '',
      });
      await onRefresh();
    } catch (err) {
      onTrace({
        title: 'SQL Constraint Rejected Insert',
        ok: false,
        steps: [{ step: 'CONSTRAINT ERROR', detail: (err as Error).message, status: 'error' }],
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="glass-panel flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative max-w-md flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#71717A]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search 30+ students by name, room, dept..."
            className="w-full rounded-xl border border-[#D4D0C5] bg-[#F8F7F3] py-2 pr-4 pl-10 text-sm text-[#18181B] outline-none focus:border-[#1B4D3E]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="rounded-xl border border-[#D4D0C5] bg-white px-3 py-2 text-xs font-medium text-[#18181B] outline-none"
          >
            {departments.map((d) => (
              <option key={d} value={d}>{d === 'ALL' ? 'All Departments' : d}</option>
            ))}
          </select>

          <div className="flex rounded-xl bg-[#F2EFE8] p-1 text-xs">
            {(['ALL', 'ALLOCATED', 'WAITING'] as const).map((f) => (
              <button
                key={f}
                onClick={() => setAllocFilter(f)}
                className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                  allocFilter === f ? 'bg-[#1B4D3E] text-white' : 'text-[#52525B] hover:text-[#18181B]'
                }`}
              >
                {f === 'ALL' ? 'All' : f === 'ALLOCATED' ? 'Housed' : 'Unallocated'}
              </button>
            ))}
          </div>

          <button
            onClick={() => setShowAdd(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#B45309] px-4 py-2 text-xs font-bold text-white hover:bg-[#92400E]"
          >
            <UserPlus className="h-3.5 w-3.5" />
            Add Student
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {filtered.map((stu, idx) => (
          <motion.div
            key={stu.student_id}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: Math.min(idx * 0.02, 0.25) }}
          >
            <SpotlightCard
              accent={stu.active_allocation_id ? 'teal' : 'amber'}
              onClick={() => setActiveStudent(stu)}
              className="p-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl font-display text-sm font-bold ${
                      stu.gender === 'FEMALE'
                        ? 'bg-[#FEF3C7] text-[#B45309] border border-[#FDE68A]'
                        : 'bg-[#E8F1EE] text-[#1B4D3E] border border-[#BBF7D0]'
                    }`}
                  >
                    {stu.full_name.split(' ').map((n) => n[0]).join('').slice(0, 2)}
                  </div>
                  <div className="min-w-0">
                    <h4 className="font-display truncate text-sm font-bold text-[#18181B]">{stu.full_name}</h4>
                    <p className="truncate text-xs text-[#71717A]">{stu.course} · Sem {stu.semester}</p>
                  </div>
                </div>
                <span className="rounded-lg bg-[#F2EFE8] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#52525B]">
                  #{stu.student_id}
                </span>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-xl border border-[#E4E2DA] bg-[#F8F7F3] p-2.5">
                  <span className="text-[10px] font-semibold text-[#71717A] uppercase">Room Status</span>
                  <div className="mt-0.5 truncate font-semibold text-[#18181B]">
                    {stu.room_number ? `${stu.hostel_name?.split(' ')[0]} · #${stu.room_number}` : 'Not Allocated'}
                  </div>
                </div>
                <div className="rounded-xl border border-[#E4E2DA] bg-[#F8F7F3] p-2.5">
                  <span className="text-[10px] font-semibold text-[#71717A] uppercase">Mess Plan</span>
                  <div className="mt-0.5 truncate font-semibold text-[#B45309]">
                    {stu.active_mess_plan || 'No Active Plan'}
                  </div>
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-[#E4E2DA] pt-3 text-xs">
                <span className="text-[#52525B]">
                  Paid: <strong className="font-mono text-[#15803D]">{formatINR(stu.total_fees_paid)}</strong>
                </span>
                {stu.pending_fees > 0 ? (
                  <span className="rounded-full bg-[#FEF3C7] px-2 py-0.5 font-mono text-[10px] font-bold text-[#B45309]">
                    Due {formatINR(stu.pending_fees)}
                  </span>
                ) : (
                  <span className="font-mono text-[10px] font-semibold text-[#1B4D3E]">Digital ID →</span>
                )}
              </div>
            </SpotlightCard>
          </motion.div>
        ))}
      </div>

      {/* Digital Residence Pass Modal */}
      <AnimatePresence>
        {activeStudent && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/35 p-0 backdrop-blur-xs sm:items-center sm:p-4"
            onClick={() => setActiveStudent(null)}
          >
            <motion.div
              initial={{ y: 50, scale: 0.95 }}
              animate={{ y: 0, scale: 1 }}
              exit={{ y: 40, scale: 0.95 }}
              transition={{ type: 'spring', stiffness: 280, damping: 24 }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-md overflow-hidden rounded-t-3xl border border-[#E4E2DA] bg-white p-6 shadow-2xl sm:rounded-3xl"
            >
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2">
                  <QrCode className="h-5 w-5 text-[#1B4D3E]" />
                  <span className="font-mono text-xs font-bold tracking-wider text-[#1B4D3E] uppercase">
                    Digital Residence Pass
                  </span>
                </div>
                <button onClick={() => setActiveStudent(null)} className="rounded-xl p-1.5 text-[#71717A] hover:bg-[#F2EFE8]">
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-5 flex items-center gap-4">
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#1B4D3E] font-display text-xl font-bold text-white shadow-sm">
                  {activeStudent.full_name.split(' ').map((n) => n[0]).join('').slice(0, 2)}
                </div>
                <div>
                  <h3 className="font-display text-xl font-bold text-[#18181B]">{activeStudent.full_name}</h3>
                  <p className="text-xs text-[#71717A]">{activeStudent.email}</p>
                  <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-[#FEF3C7] px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#B45309]">
                    <GraduationCap className="h-3 w-3" /> {activeStudent.department} · Sem {activeStudent.semester}
                  </span>
                </div>
              </div>

              <div className="mt-5 space-y-2.5 rounded-2xl border border-[#E4E2DA] bg-[#F8F7F3] p-4 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[#71717A]">Hostel &amp; Room</span>
                  <span className="font-bold text-[#18181B]">
                    {activeStudent.room_number ? `${activeStudent.hostel_name} · #${activeStudent.room_number}` : 'Unallocated'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1 text-[#71717A]"><Utensils className="h-3 w-3" /> Mess Plan</span>
                  <span className="font-bold text-[#B45309]">{activeStudent.active_mess_plan || 'None'}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1 text-[#71717A]"><Wallet className="h-3 w-3" /> Fees Paid / Due</span>
                  <span className="font-mono font-bold text-[#15803D]">
                    {formatINR(activeStudent.total_fees_paid)} / <span className="text-[#B45309]">{formatINR(activeStudent.pending_fees)}</span>
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1 text-[#71717A]"><Phone className="h-3 w-3" /> Phone</span>
                  <span className="font-mono text-[#18181B]">{activeStudent.phone}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1 text-[#71717A]"><MapPin className="h-3 w-3" /> Home City</span>
                  <span className="text-[#18181B]">{activeStudent.address}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1 text-[#71717A]"><Shield className="h-3 w-3" /> Guardian</span>
                  <span className="text-[#18181B]">{activeStudent.guardian_name} ({activeStudent.guardian_contact})</span>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Add Student Modal */}
      <AnimatePresence>
        {showAdd && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/35 p-0 backdrop-blur-xs sm:items-center sm:p-4"
          >
            <motion.form
              onSubmit={handleCreate}
              initial={{ y: 40, scale: 0.96 }}
              animate={{ y: 0, scale: 1 }}
              exit={{ y: 40, scale: 0.96 }}
              className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-[#E4E2DA] bg-white p-6 shadow-2xl sm:rounded-3xl"
            >
              <div className="flex items-center justify-between">
                <div>
                  <span className="font-mono text-[11px] font-semibold text-[#B45309]">INSERT INTO students</span>
                  <h3 className="font-display text-xl font-bold text-[#18181B]">Register New Resident</h3>
                </div>
                <button type="button" onClick={() => setShowAdd(false)} className="rounded-xl p-2 text-[#71717A] hover:bg-[#F2EFE8]">
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <input required placeholder="Full Name" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                  className="rounded-xl border border-[#D4D0C5] bg-white px-3 py-2 text-sm text-[#18181B] outline-none focus:border-[#1B4D3E]" />
                <input required type="email" placeholder="Email (@example.edu)" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="rounded-xl border border-[#D4D0C5] bg-white px-3 py-2 text-sm text-[#18181B] outline-none focus:border-[#1B4D3E]" />
                <input required placeholder="Phone (10 digits)" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="rounded-xl border border-[#D4D0C5] bg-white px-3 py-2 text-sm text-[#18181B] outline-none focus:border-[#1B4D3E]" />
                <select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}
                  className="rounded-xl border border-[#D4D0C5] bg-white px-3 py-2 text-sm text-[#18181B] outline-none">
                  <option value="MALE">MALE</option>
                  <option value="FEMALE">FEMALE</option>
                  <option value="OTHER">OTHER</option>
                </select>
                <input placeholder="Department" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })}
                  className="rounded-xl border border-[#D4D0C5] bg-white px-3 py-2 text-sm text-[#18181B] outline-none" />
                <input type="number" min={1} max={8} placeholder="Semester (1-8)" value={form.semester} onChange={(e) => setForm({ ...form, semester: Number(e.target.value) })}
                  className="rounded-xl border border-[#D4D0C5] bg-white px-3 py-2 text-sm text-[#18181B] outline-none" />
                <input placeholder="Guardian Name" value={form.guardian_name} onChange={(e) => setForm({ ...form, guardian_name: e.target.value })}
                  className="rounded-xl border border-[#D4D0C5] bg-white px-3 py-2 text-sm text-[#18181B] outline-none" />
                <input placeholder="Guardian Contact" value={form.guardian_contact} onChange={(e) => setForm({ ...form, guardian_contact: e.target.value })}
                  className="rounded-xl border border-[#D4D0C5] bg-white px-3 py-2 text-sm text-[#18181B] outline-none" />
              </div>

              <div className="mt-5 flex justify-end gap-2">
                <button type="button" onClick={() => setShowAdd(false)} className="rounded-xl px-4 py-2 text-xs font-semibold text-[#52525B] hover:bg-[#F2EFE8]">Cancel</button>
                <button disabled={busy} type="submit" className="rounded-xl bg-[#B45309] px-5 py-2 text-xs font-bold text-white hover:bg-[#92400E]">
                  Save Student Record
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
