import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Wallet, Smartphone, AlertCircle, Plus, X, Sparkles } from 'lucide-react';
import type { DashboardSnapshot, PipelineStep } from '../types';
import { api } from '../lib/api';
import { KineticNumber, SpotlightCard, formatINR } from './MotionPrimitives';

interface Props {
  data: DashboardSnapshot;
  onRefresh: () => Promise<void>;
  onTrace: (trace: { title: string; ok: boolean; sql?: string; durationMs?: number; steps: PipelineStep[] }) => void;
}

export function FeesLedgerView({ data, onRefresh, onTrace }: Props) {
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PAID' | 'PENDING' | 'FAILED'>('ALL');
  const [showPayModal, setShowPayModal] = useState(false);
  const [payForm, setPayForm] = useState({
    student_id: String(data.students[0]?.student_id || 1),
    fee_type: 'HOSTEL',
    amount: 9000,
    payment_method: 'UPI',
  });
  const [busy, setBusy] = useState(false);

  const filteredPayments = useMemo(
    () => data.feePayments.filter((p) => statusFilter === 'ALL' || p.payment_status === statusFilter),
    [data.feePayments, statusFilter]
  );

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await api.recordPayment({
        student_id: Number(payForm.student_id),
        fee_type: payForm.fee_type,
        amount: Number(payForm.amount),
        payment_method: payForm.payment_method,
      });
      onTrace({
        title: `Payment Recorded (${res.transaction_reference})`,
        ok: true,
        sql: `CALL record_fee_payment(${payForm.student_id}, '${payForm.fee_type}', ${payForm.amount}, '${payForm.payment_method}', '${res.transaction_reference}');`,
        durationMs: res.durationMs,
        steps: res.pipelineSteps,
      });
      setShowPayModal(false);
      await onRefresh();
    } catch (err) {
      onTrace({
        title: 'Payment Rejected by SQL Constraint',
        ok: false,
        steps: [{ step: 'ROLLBACK', detail: (err as Error).message, status: 'error' }],
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSettle = async (paymentId: number, amount: number) => {
    setBusy(true);
    try {
      const res = await api.settlePayment(paymentId, 'PAID', 'UPI');
      onTrace({
        title: `Settled ${formatINR(amount)} via Mobile UPI`,
        ok: true,
        durationMs: res.durationMs,
        sql: `UPDATE fee_payments SET payment_status='PAID', payment_method='UPI' WHERE payment_id=${paymentId};`,
        steps: [{ step: 'UPDATE fee_payments', detail: `Payment #${paymentId} marked PAID`, status: 'ok' }],
      });
      await onRefresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <SpotlightCard accent="teal" className="p-5">
          <div className="text-xs font-semibold text-[#71717A] uppercase">Total Collected (PAID)</div>
          <div className="font-display mt-2 text-3xl font-extrabold text-[#15803D]">
            <KineticNumber value={data.kpis.paidRevenue} prefix="₹" />
          </div>
          <p className="mt-1 font-mono text-[11px] text-[#71717A]">calculate_total_fees_paid()</p>
        </SpotlightCard>

        <SpotlightCard accent="amber" className="p-5">
          <div className="text-xs font-semibold text-[#71717A] uppercase">Pending Dues</div>
          <div className="font-display mt-2 text-3xl font-extrabold text-[#B45309]">
            <KineticNumber value={data.kpis.pendingFees} prefix="₹" />
          </div>
          <p className="mt-1 font-mono text-[11px] text-[#71717A]">{data.pendingFeeReport.length} students via cursor report</p>
        </SpotlightCard>

        <SpotlightCard accent="rose" className="p-5">
          <div className="text-xs font-semibold text-[#71717A] uppercase">Failed Transactions</div>
          <div className="font-display mt-2 text-3xl font-extrabold text-[#BE123C]">
            <KineticNumber value={data.kpis.failedFees} prefix="₹" />
          </div>
          <p className="mt-1 font-mono text-[11px] text-[#71717A]">1-click UPI retry enabled</p>
        </SpotlightCard>
      </div>

      <SpotlightCard accent="amber" className="p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4.5 w-4.5 text-[#B45309]" />
              <h3 className="font-display text-base font-bold text-[#18181B]">Pending Fee Cursor Report</h3>
            </div>
            <p className="font-mono text-[11px] text-[#71717A]">CALL report_pending_fee_students() · Section 09</p>
          </div>
          <button
            onClick={() => setShowPayModal(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#1B4D3E] px-4 py-2 text-xs font-bold text-white hover:bg-[#143D30]"
          >
            <Plus className="h-3.5 w-3.5" /> Record New Payment
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {data.pendingFeeReport.map((row) => (
            <div key={row.student_id} className="flex items-center justify-between rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] p-3.5">
              <div>
                <div className="text-sm font-bold text-[#18181B]">{row.full_name}</div>
                <div className="text-[11px] text-[#71717A]">{row.pending_payment_count} pending invoice(s)</div>
              </div>
              <div className="font-mono text-sm font-bold text-[#B45309]">{formatINR(row.pending_amount)}</div>
            </div>
          ))}
        </div>
      </SpotlightCard>

      <SpotlightCard accent="teal" className="p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Wallet className="h-4.5 w-4.5 text-[#1B4D3E]" />
            <h3 className="font-display text-base font-bold text-[#18181B]">Complete Fee Transactions Ledger</h3>
          </div>
          <div className="flex gap-1.5">
            {(['ALL', 'PAID', 'PENDING', 'FAILED'] as const).map((s) => (
              <button
                key={s}
                onClick={() => setStatusFilter(s)}
                className={`rounded-lg px-2.5 py-1 font-mono text-[11px] font-semibold ${
                  statusFilter === s ? 'bg-[#1B4D3E] text-white' : 'bg-[#F2EFE8] text-[#52525B] hover:text-[#18181B]'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2.5">
          {filteredPayments.map((fp) => {
            const stCls =
              fp.payment_status === 'PAID'
                ? 'bg-[#DCFCE7] text-[#166534]'
                : fp.payment_status === 'PENDING'
                ? 'bg-[#FEF3C7] text-[#B45309]'
                : 'bg-[#FFE4E6] text-[#9F1239]';
            return (
              <div
                key={fp.payment_id}
                className="flex flex-col gap-2 rounded-2xl border border-[#E4E2DA] bg-[#F8F7F3] p-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-center gap-3">
                  <span className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold ${stCls}`}>
                    {fp.payment_status}
                  </span>
                  <div>
                    <div className="text-sm font-bold text-[#18181B]">{fp.full_name}</div>
                    <div className="font-mono text-[11px] text-[#71717A]">
                      {fp.fee_type} · {fp.payment_method} · {fp.transaction_reference || 'N/A'} · {fp.payment_date}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 sm:justify-end">
                  <span className="font-mono text-sm font-bold text-[#18181B]">{formatINR(fp.amount)}</span>
                  {fp.payment_status !== 'PAID' && (
                    <button
                      disabled={busy}
                      onClick={() => handleSettle(fp.payment_id, fp.amount)}
                      className="inline-flex items-center gap-1 rounded-xl bg-[#DCFCE7] px-3 py-1.5 text-xs font-bold text-[#166534] hover:bg-[#15803D] hover:text-white"
                    >
                      <Smartphone className="h-3.5 w-3.5" />
                      Settle UPI
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </SpotlightCard>

      <AnimatePresence>
        {showPayModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/35 p-0 backdrop-blur-xs sm:items-center sm:p-4"
          >
            <motion.form
              onSubmit={handleRecordPayment}
              initial={{ y: 40, scale: 0.96 }}
              animate={{ y: 0, scale: 1 }}
              exit={{ y: 40, scale: 0.96 }}
              className="w-full max-w-md rounded-t-3xl border border-[#E4E2DA] bg-white p-6 shadow-2xl sm:rounded-3xl"
            >
              <div className="flex items-start justify-between">
                <div>
                  <span className="font-mono text-[11px] font-semibold text-[#1B4D3E]">CALL record_fee_payment(...)</span>
                  <h3 className="font-display text-xl font-bold text-[#18181B]">Mobile Fee Terminal</h3>
                </div>
                <button type="button" onClick={() => setShowPayModal(false)} className="rounded-xl p-2 text-[#71717A] hover:bg-[#F2EFE8]">
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-4 space-y-3">
                <select
                  value={payForm.student_id}
                  onChange={(e) => setPayForm({ ...payForm, student_id: e.target.value })}
                  className="w-full rounded-xl border border-[#D4D0C5] bg-white px-3 py-2.5 text-sm text-[#18181B]"
                >
                  {data.students.map((s) => (
                    <option key={s.student_id} value={s.student_id}>#{s.student_id} · {s.full_name}</option>
                  ))}
                </select>

                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={payForm.fee_type}
                    onChange={(e) => setPayForm({ ...payForm, fee_type: e.target.value })}
                    className="rounded-xl border border-[#D4D0C5] bg-white px-3 py-2.5 text-sm text-[#18181B]"
                  >
                    {['HOSTEL', 'MESS', 'SECURITY', 'OTHER'].map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                  <select
                    value={payForm.payment_method}
                    onChange={(e) => setPayForm({ ...payForm, payment_method: e.target.value })}
                    className="rounded-xl border border-[#D4D0C5] bg-white px-3 py-2.5 text-sm text-[#18181B]"
                  >
                    {['UPI', 'CARD', 'CASH', 'BANK_TRANSFER'].map((m) => <option key={m} value={m}>{m}</option>)}
                  </select>
                </div>

                <input
                  type="number"
                  min={1}
                  required
                  value={payForm.amount}
                  onChange={(e) => setPayForm({ ...payForm, amount: Number(e.target.value) })}
                  className="w-full rounded-xl border border-[#D4D0C5] bg-white px-3 py-2.5 font-mono text-sm text-[#18181B]"
                  placeholder="Amount (INR)"
                />
              </div>

              <div className="mt-5 flex justify-end gap-2">
                <button type="button" onClick={() => setShowPayModal(false)} className="rounded-xl px-4 py-2 text-xs font-semibold text-[#52525B]">Cancel</button>
                <button
                  disabled={busy}
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#1B4D3E] px-5 py-2.5 text-xs font-bold text-white"
                >
                  <Sparkles className="h-3.5 w-3.5" /> Execute Payment SP
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
