import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { UtensilsCrossed, Coffee, Sun, Moon, Sparkles, CheckCircle2, X } from 'lucide-react';
import type { DashboardSnapshot, MessPlan, PipelineStep } from '../types';
import { api } from '../lib/api';
import { SpotlightCard, formatINR } from './MotionPrimitives';

interface Props {
  data: DashboardSnapshot;
  onRefresh: () => Promise<void>;
  onTrace: (trace: { title: string; ok: boolean; sql?: string; durationMs?: number; steps: PipelineStep[] }) => void;
}

export function MessAndDiningView({ data, onRefresh, onTrace }: Props) {
  const [selectedPlan, setSelectedPlan] = useState<MessPlan | null>(null);
  const [studentId, setStudentId] = useState<string>(String(data.students[0]?.student_id || 1));
  const [months, setMonths] = useState<number>(2);
  const [recordPayment, setRecordPayment] = useState(true);
  const [busy, setBusy] = useState(false);

  const handleSubscribe = async () => {
    if (!selectedPlan) return;
    setBusy(true);
    try {
      const res = await api.subscribeMess({
        student_id: Number(studentId),
        plan_id: selectedPlan.plan_id,
        months,
        record_payment: recordPayment,
        payment_method: 'UPI',
      });
      onTrace({
        title: `Subscribed to ${selectedPlan.plan_name}`,
        ok: true,
        durationMs: res.durationMs,
        steps: [
          { step: 'INSERT meal_subscriptions', detail: `Activated ${selectedPlan.plan_name} for ${months} month(s)`, status: 'ok' },
          ...(recordPayment
            ? [{ step: 'CALL record_fee_payment', detail: `Recorded ₹${selectedPlan.monthly_price * months} MESS payment via UPI`, status: 'ok' as const }]
            : []),
        ],
      });
      setSelectedPlan(null);
      await onRefresh();
    } catch (err) {
      onTrace({
        title: 'Subscription Error',
        ok: false,
        steps: [{ step: 'SQL ERROR', detail: (err as Error).message, status: 'error' }],
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="glass-panel relative overflow-hidden rounded-3xl">
        <div className="grid grid-cols-1 lg:grid-cols-12">
          <div className="p-6 sm:p-8 lg:col-span-6">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF3C7] px-3 py-1 font-mono text-[11px] font-bold text-[#B45309]">
              <UtensilsCrossed className="h-3.5 w-3.5" /> active_mess_subscriptions VIEW
            </span>
            <h2 className="font-display mt-3 text-2xl font-extrabold text-[#18181B] sm:text-3xl">
              Campus Dining Commons &amp; Meal Plans
            </h2>
            <p className="mt-2 text-sm text-[#52525B]">
              Manage breakfast, lunch, and dinner subscriptions with instant billing linked directly to{' '}
              <code className="rounded bg-[#F2EFE8] px-1.5 py-0.5 text-[#1B4D3E]">meal_subscriptions</code> and{' '}
              <code className="rounded bg-[#F2EFE8] px-1.5 py-0.5 text-[#1B4D3E]">fee_payments</code>.
            </p>
            <div className="mt-5 flex flex-wrap gap-3 text-xs">
              <div className="rounded-xl border border-[#E4E2DA] bg-[#F8F7F3] px-4 py-2.5">
                <div className="text-[#71717A]">Active Subscribers</div>
                <div className="font-display text-xl font-extrabold text-[#1B4D3E]">{data.kpis.activeMessCount}</div>
              </div>
              <div className="rounded-xl border border-[#E4E2DA] bg-[#F8F7F3] px-4 py-2.5">
                <div className="text-[#71717A]">Plans Available</div>
                <div className="font-display text-xl font-extrabold text-[#B45309]">{data.messPlans.length}</div>
              </div>
            </div>
          </div>
          <div className="relative min-h-[210px] lg:col-span-6">
            <img src="/media/mess-dining.jpg" alt="Campus Dining Hall" className="h-full w-full object-cover" />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        {data.messPlans.map((plan, idx) => (
          <motion.div
            key={plan.plan_id}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.08 }}
          >
            <SpotlightCard
              accent={idx === 2 ? 'amber' : idx === 1 ? 'teal' : 'indigo'}
              className="flex h-full flex-col justify-between p-6"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="rounded-full bg-[#F2EFE8] px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#52525B]">
                    PLAN #{plan.plan_id}
                  </span>
                  <span className="font-mono text-xs font-semibold text-[#1B4D3E]">{plan.active_subscribers} active</span>
                </div>
                <h3 className="font-display mt-3 text-xl font-bold text-[#18181B]">{plan.plan_name}</h3>
                <p className="mt-1 text-xs text-[#71717A]">{plan.description}</p>

                <div className="font-display mt-4 text-3xl font-extrabold text-[#B45309]">
                  {formatINR(plan.monthly_price)}
                  <span className="text-xs font-medium text-[#71717A]"> / month</span>
                </div>

                <div className="mt-4 flex flex-wrap gap-2 text-[11px] font-medium">
                  <span className="inline-flex items-center gap-1 rounded-lg border border-[#E4E2DA] bg-[#F8F7F3] px-2.5 py-1 text-[#27272A]">
                    <Coffee className="h-3 w-3 text-[#B45309]" /> Breakfast
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-lg border border-[#E4E2DA] bg-[#F8F7F3] px-2.5 py-1 text-[#27272A]">
                    <Sun className="h-3 w-3 text-[#1B4D3E]" /> Lunch
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-lg border border-[#E4E2DA] bg-[#F8F7F3] px-2.5 py-1 text-[#27272A]">
                    <Moon className="h-3 w-3 text-[#1E3A8A]" /> Dinner
                  </span>
                </div>
              </div>

              <button
                onClick={() => setSelectedPlan(plan)}
                className="mt-6 flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#1B4D3E] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#143D30]"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Subscribe Student
              </button>
            </SpotlightCard>
          </motion.div>
        ))}
      </div>

      <SpotlightCard accent="teal" className="p-5">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="font-display text-base font-bold text-[#18181B]">Meal Subscriptions Roster</h3>
            <p className="font-mono text-[11px] text-[#71717A]">meal_subscriptions JOIN students JOIN mess_plans</p>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {data.mealSubscriptions.map((sub) => {
            const stCls =
              sub.subscription_status === 'ACTIVE'
                ? 'bg-[#DCFCE7] text-[#166534]'
                : sub.subscription_status === 'EXPIRED'
                ? 'bg-[#FEF3C7] text-[#B45309]'
                : 'bg-[#FFE4E6] text-[#9F1239]';
            return (
              <div key={sub.subscription_id} className="flex items-center justify-between gap-3 rounded-2xl border border-[#E4E2DA] bg-[#F8F7F3] p-3.5">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-bold text-[#18181B]">{sub.full_name}</span>
                    <span className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${stCls}`}>
                      {sub.subscription_status}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-[#71717A]">
                    {sub.plan_name} · {sub.start_date} → {sub.end_date}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <div className="font-mono text-xs font-bold text-[#B45309]">{formatINR(sub.subscription_amount)}</div>
                  {sub.subscription_status === 'ACTIVE' && (
                    <button
                      onClick={async () => {
                        await api.updateMessSubscription(sub.subscription_id, 'CANCELLED');
                        await onRefresh();
                      }}
                      className="mt-1 text-[10px] font-semibold text-[#BE123C] hover:underline"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </SpotlightCard>

      <AnimatePresence>
        {selectedPlan && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/35 p-0 backdrop-blur-xs sm:items-center sm:p-4"
          >
            <motion.div
              initial={{ y: 40, scale: 0.96 }}
              animate={{ y: 0, scale: 1 }}
              exit={{ y: 40, scale: 0.96 }}
              className="w-full max-w-md rounded-t-3xl border border-[#E4E2DA] bg-white p-6 shadow-2xl sm:rounded-3xl"
            >
              <div className="flex items-start justify-between">
                <div>
                  <span className="font-mono text-[11px] font-semibold text-[#B45309]">INSERT INTO meal_subscriptions</span>
                  <h3 className="font-display text-xl font-bold text-[#18181B]">{selectedPlan.plan_name}</h3>
                </div>
                <button onClick={() => setSelectedPlan(null)} className="rounded-xl p-2 text-[#71717A] hover:bg-[#F2EFE8]">
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-4 space-y-3">
                <div>
                  <label className="text-xs font-semibold text-[#52525B]">Select Student</label>
                  <select
                    value={studentId}
                    onChange={(e) => setStudentId(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#D4D0C5] bg-white px-3 py-2.5 text-sm text-[#18181B]"
                  >
                    {data.students.map((s) => (
                      <option key={s.student_id} value={s.student_id}>
                        #{s.student_id} · {s.full_name} ({s.active_mess_plan || 'No Plan'})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-[#52525B]">Duration (Months)</label>
                  <div className="mt-1 flex gap-2">
                    {[1, 2, 3, 6].map((m) => (
                      <button
                        key={m}
                        onClick={() => setMonths(m)}
                        className={`flex-1 rounded-xl py-2 text-xs font-bold ${
                          months === m ? 'bg-[#1B4D3E] text-white' : 'bg-[#F2EFE8] text-[#52525B]'
                        }`}
                      >
                        {m} mo
                      </button>
                    ))}
                  </div>
                </div>

                <label className="flex items-center gap-2 rounded-xl border border-[#E4E2DA] bg-[#F8F7F3] p-3 text-xs text-[#27272A]">
                  <input type="checkbox" checked={recordPayment} onChange={(e) => setRecordPayment(e.target.checked)} />
                  <span>Also record PAID fee transaction ({formatINR(selectedPlan.monthly_price * months)}) via UPI</span>
                </label>
              </div>

              <div className="mt-5 flex justify-end gap-2">
                <button onClick={() => setSelectedPlan(null)} className="rounded-xl px-4 py-2 text-xs font-semibold text-[#52525B]">Cancel</button>
                <button
                  disabled={busy}
                  onClick={handleSubscribe}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#1B4D3E] px-5 py-2.5 text-xs font-bold text-white"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" /> Confirm Plan
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
