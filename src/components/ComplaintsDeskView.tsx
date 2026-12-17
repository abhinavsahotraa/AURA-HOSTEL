import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AlertTriangle, CheckCircle2, Wrench, Plus, X, Zap, Droplets, Sparkles, Utensils, Shield, Armchair, HelpCircle } from 'lucide-react';
import type { DashboardSnapshot, PipelineStep } from '../types';
import { api } from '../lib/api';
import { SpotlightCard } from './MotionPrimitives';

interface Props {
  data: DashboardSnapshot;
  onRefresh: () => Promise<void>;
  onTrace: (trace: { title: string; ok: boolean; sql?: string; durationMs?: number; steps: PipelineStep[] }) => void;
}

const CAT_ICONS: Record<string, React.ReactNode> = {
  ELECTRICAL: <Zap className="h-4 w-4 text-[#B45309]" />,
  PLUMBING: <Droplets className="h-4 w-4 text-[#1D4ED8]" />,
  CLEANLINESS: <Sparkles className="h-4 w-4 text-[#1B4D3E]" />,
  FOOD: <Utensils className="h-4 w-4 text-[#C2410C]" />,
  SECURITY: <Shield className="h-4 w-4 text-[#BE123C]" />,
  FURNITURE: <Armchair className="h-4 w-4 text-[#3730A3]" />,
  OTHER: <HelpCircle className="h-4 w-4 text-[#52525B]" />,
};

export function ComplaintsDeskView({ data, onRefresh, onTrace }: Props) {
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [showNew, setShowNew] = useState(false);
  const [form, setForm] = useState({
    student_id: String(data.students[0]?.student_id || 1),
    complaint_category: 'ELECTRICAL',
    subject: '',
    description: '',
    priority: 'MEDIUM',
  });
  const [busy, setBusy] = useState(false);

  const filtered = data.complaints.filter((c) => statusFilter === 'ALL' || c.complaint_status === statusFilter);

  const handleStatusChange = async (id: number, nextStatus: string) => {
    setBusy(true);
    try {
      const notes =
        nextStatus === 'RESOLVED'
          ? 'Issue inspected and resolved by hostel engineering team.'
          : nextStatus === 'IN_PROGRESS'
          ? 'Technician assigned and en route.'
          : undefined;
      const res = await api.updateComplaint(id, { complaint_status: nextStatus, resolution_notes: notes });
      const resolvedDate = res.complaint?.resolved_date;
      onTrace({
        title: `Ticket #${id} → ${nextStatus}`,
        ok: true,
        durationMs: res.durationMs,
        sql: `UPDATE complaints SET complaint_status='${nextStatus}' WHERE complaint_id=${id};`,
        steps: [
          { step: 'UPDATE complaints', detail: `Status transitioned to ${nextStatus}`, status: 'ok' },
          {
            step: 'TRIGGER trg_complaint_update',
            detail: resolvedDate
              ? `Trigger auto-populated resolved_date = ${resolvedDate}`
              : 'Trigger cleared resolved_date = NULL',
            status: 'ok',
          },
        ],
      });
      await onRefresh();
    } finally {
      setBusy(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await api.createComplaint({
        student_id: Number(form.student_id),
        complaint_category: form.complaint_category,
        subject: form.subject,
        description: form.description,
        priority: form.priority,
      });
      onTrace({
        title: `Complaint #${res.complaint_id} Logged`,
        ok: true,
        durationMs: res.durationMs,
        steps: [{ step: 'INSERT INTO complaints', detail: `${form.priority} priority ticket opened`, status: 'ok' }],
      });
      setShowNew(false);
      setForm({ student_id: '1', complaint_category: 'ELECTRICAL', subject: '', description: '', priority: 'MEDIUM' });
      await onRefresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="glass-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
        <div className="flex flex-wrap gap-1.5">
          {['ALL', 'OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'].map((s) => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              className={`rounded-xl px-3 py-1.5 font-mono text-xs font-semibold transition ${
                statusFilter === s ? 'bg-[#1B4D3E] text-white' : 'bg-[#F2EFE8] text-[#52525B] hover:text-[#18181B]'
              }`}
            >
              {s}
            </button>
          ))}
        </div>

        <button
          onClick={() => setShowNew(true)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#BE123C] px-4 py-2 text-xs font-bold text-white hover:bg-[#9F1239]"
        >
          <Plus className="h-3.5 w-3.5" /> Lodge Complaint
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {filtered.map((c, idx) => {
          const prioCls =
            c.priority === 'HIGH'
              ? 'bg-[#FFE4E6] text-[#9F1239] border-[#FECDD3]'
              : c.priority === 'MEDIUM'
              ? 'bg-[#FEF3C7] text-[#B45309] border-[#FDE68A]'
              : 'bg-[#F2EFE8] text-[#52525B] border-[#E4E2DA]';
          return (
            <motion.div
              key={c.complaint_id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(idx * 0.04, 0.28) }}
            >
              <SpotlightCard accent={c.priority === 'HIGH' ? 'rose' : 'teal'} className="p-5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E4E2DA] bg-[#F8F7F3]">
                      {CAT_ICONS[c.complaint_category] || <Wrench className="h-4 w-4" />}
                    </div>
                    <div>
                      <h4 className="font-display text-sm font-bold text-[#18181B]">{c.subject}</h4>
                      <p className="text-xs text-[#71717A]">
                        {c.full_name} {c.room_number ? `· ${c.hostel_name?.split(' ')[0]} #${c.room_number}` : ''}
                      </p>
                    </div>
                  </div>
                  <span className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold ${prioCls}`}>
                    {c.priority}
                  </span>
                </div>

                <p className="mt-3 text-xs leading-relaxed text-[#52525B]">{c.description}</p>

                {c.resolution_notes && (
                  <div className="mt-3 rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] px-3 py-2 text-[11px] text-[#166534]">
                    Note: {c.resolution_notes}
                    {c.resolved_date && <span className="ml-2 font-mono font-semibold">({c.resolved_date})</span>}
                  </div>
                )}

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#E4E2DA] pt-3">
                  <span className="font-mono text-[11px] text-[#71717A]">
                    #{c.complaint_id} · {c.submission_date} · <strong className="text-[#1B4D3E]">{c.complaint_status}</strong>
                  </span>

                  <div className="flex gap-1.5">
                    {c.complaint_status !== 'IN_PROGRESS' && c.complaint_status !== 'RESOLVED' && (
                      <button
                        disabled={busy}
                        onClick={() => handleStatusChange(c.complaint_id, 'IN_PROGRESS')}
                        className="rounded-lg bg-[#FEF3C7] px-2.5 py-1 text-[11px] font-bold text-[#B45309] hover:bg-[#B45309] hover:text-white"
                      >
                        Start Work
                      </button>
                    )}
                    {c.complaint_status !== 'RESOLVED' ? (
                      <button
                        disabled={busy}
                        onClick={() => handleStatusChange(c.complaint_id, 'RESOLVED')}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#DCFCE7] px-2.5 py-1 text-[11px] font-bold text-[#166534] hover:bg-[#15803D] hover:text-white"
                      >
                        <CheckCircle2 className="h-3 w-3" /> Resolve
                      </button>
                    ) : (
                      <button
                        disabled={busy}
                        onClick={() => handleStatusChange(c.complaint_id, 'OPEN')}
                        className="rounded-lg bg-[#F2EFE8] px-2.5 py-1 text-[11px] font-semibold text-[#52525B] hover:bg-[#E4E2DA]"
                      >
                        Reopen
                      </button>
                    )}
                  </div>
                </div>
              </SpotlightCard>
            </motion.div>
          );
        })}
      </div>

      <AnimatePresence>
        {showNew && (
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
              className="w-full max-w-md rounded-t-3xl border border-[#E4E2DA] bg-white p-6 shadow-2xl sm:rounded-3xl"
            >
              <div className="flex items-start justify-between">
                <div>
                  <span className="font-mono text-[11px] font-semibold text-[#BE123C]">INSERT INTO complaints</span>
                  <h3 className="font-display text-xl font-bold text-[#18181B]">Lodge Hostel Ticket</h3>
                </div>
                <button type="button" onClick={() => setShowNew(false)} className="rounded-xl p-2 text-[#71717A] hover:bg-[#F2EFE8]">
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-4 space-y-3">
                <select
                  value={form.student_id}
                  onChange={(e) => setForm({ ...form, student_id: e.target.value })}
                  className="w-full rounded-xl border border-[#D4D0C5] bg-white px-3 py-2.5 text-sm text-[#18181B]"
                >
                  {data.students.map((s) => (
                    <option key={s.student_id} value={s.student_id}>#{s.student_id} · {s.full_name}</option>
                  ))}
                </select>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={form.complaint_category}
                    onChange={(e) => setForm({ ...form, complaint_category: e.target.value })}
                    className="rounded-xl border border-[#D4D0C5] bg-white px-3 py-2.5 text-sm text-[#18181B]"
                  >
                    {['ELECTRICAL', 'PLUMBING', 'CLEANLINESS', 'FOOD', 'SECURITY', 'FURNITURE', 'OTHER'].map((cat) => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                  <select
                    value={form.priority}
                    onChange={(e) => setForm({ ...form, priority: e.target.value })}
                    className="rounded-xl border border-[#D4D0C5] bg-white px-3 py-2.5 text-sm text-[#18181B]"
                  >
                    {['LOW', 'MEDIUM', 'HIGH'].map((p) => <option key={p} value={p}>{p}</option>)}
                  </select>
                </div>
                <input
                  required
                  placeholder="Subject (e.g., Study lamp flickering)"
                  value={form.subject}
                  onChange={(e) => setForm({ ...form, subject: e.target.value })}
                  className="w-full rounded-xl border border-[#D4D0C5] bg-white px-3 py-2.5 text-sm text-[#18181B]"
                />
                <textarea
                  required
                  rows={3}
                  placeholder="Describe the issue..."
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full rounded-xl border border-[#D4D0C5] bg-white px-3 py-2.5 text-sm text-[#18181B]"
                />
              </div>

              <div className="mt-5 flex justify-end gap-2">
                <button type="button" onClick={() => setShowNew(false)} className="rounded-xl px-4 py-2 text-xs font-semibold text-[#52525B]">Cancel</button>
                <button disabled={busy} type="submit" className="inline-flex items-center gap-1.5 rounded-xl bg-[#BE123C] px-5 py-2.5 text-xs font-bold text-white">
                  <AlertTriangle className="h-3.5 w-3.5" /> Submit Ticket
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
