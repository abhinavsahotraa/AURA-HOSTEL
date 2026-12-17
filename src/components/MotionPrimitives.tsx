import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence, useMotionValue, useSpring, useTransform } from 'framer-motion';
import { CheckCircle2, XCircle, Database, Building2, ArrowRight, X } from 'lucide-react';
import type { PipelineStep } from '../types';

export function formatINR(value: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(value || 0);
}

// 1. Subtle Warm Architectural Paper Grid + Soft Floating Particles (Solid Light Aesthetic)
export function AuroraCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let rafId = 0;
    let width = 0;
    let height = 0;

    const particles = Array.from({ length: 28 }, (_, i) => ({
      x: ((i * 73) % 100) / 100,
      y: ((i * 41) % 100) / 100,
      vx: ((i % 7) - 3) * 0.00012,
      vy: (((i * 3) % 7) - 3) * 0.00012,
      r: 1.5 + (i % 3) * 0.6,
      accent: i % 3 === 0 ? 'sage' : i % 3 === 1 ? 'ochre' : 'slate',
    }));

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const draw = () => {
      ctx.clearRect(0, 0, width, height);

      // Soft warm architectural drafting grid
      ctx.strokeStyle = 'rgba(24, 24, 27, 0.032)';
      ctx.lineWidth = 1;
      const step = 64;
      for (let x = 0; x < width; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }
      for (let y = 0; y < height; y += step) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (!prefersReduced) {
          p.x += p.vx;
          p.y += p.vy;
          if (p.x < 0 || p.x > 1) p.vx *= -1;
          if (p.y < 0 || p.y > 1) p.vy *= -1;
        }
        const px = p.x * width;
        const py = p.y * height;

        ctx.fillStyle =
          p.accent === 'sage'
            ? 'rgba(27, 77, 62, 0.14)'
            : p.accent === 'ochre'
            ? 'rgba(180, 83, 9, 0.12)'
            : 'rgba(63, 63, 70, 0.10)';
        ctx.beginPath();
        ctx.arc(px, py, p.r, 0, Math.PI * 2);
        ctx.fill();
      }

      if (!prefersReduced) {
        rafId = requestAnimationFrame(draw);
      }
    };

    draw();
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#F6F5F0]">
      <canvas ref={canvasRef} className="h-full w-full" />
    </div>
  );
}

// 2. Tactile Solid Architectural Card with Subtle 3D Tilt & Warm Sunlight Sheen
export function SpotlightCard({
  children,
  className = '',
  accent = 'teal',
  onClick,
}: {
  children: React.ReactNode;
  className?: string;
  accent?: 'teal' | 'amber' | 'indigo' | 'rose';
  onClick?: () => void;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const rx = useSpring(useTransform(my, [-0.5, 0.5], [2.5, -2.5]), { stiffness: 280, damping: 26 });
  const ry = useSpring(useTransform(mx, [-0.5, 0.5], [-2.5, 2.5]), { stiffness: 280, damping: 26 });
  const [spot, setSpot] = useState({ x: 50, y: 50, active: false });

  const topStripe = {
    teal: 'border-t-[#1B4D3E]',
    amber: 'border-t-[#B45309]',
    indigo: 'border-t-[#1E3A8A]',
    rose: 'border-t-[#BE123C]',
  }[accent];

  const handleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!ref.current || e.pointerType === 'touch') return;
    const rect = ref.current.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    mx.set(nx);
    my.set(ny);
    setSpot({ x: (nx + 0.5) * 100, y: (ny + 0.5) * 100, active: true });
  };

  const handleLeave = () => {
    mx.set(0);
    my.set(0);
    setSpot((s) => ({ ...s, active: false }));
  };

  return (
    <motion.div
      ref={ref}
      onClick={onClick}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      style={{ rotateX: rx, rotateY: ry, transformPerspective: 1000 }}
      whileHover={{ y: -2 }}
      transition={{ type: 'spring', stiffness: 320, damping: 26 }}
      className={`glass-panel relative overflow-hidden rounded-2xl border-t-2 ${topStripe} transition-shadow hover:shadow-md ${onClick ? 'cursor-pointer' : ''} ${className}`}
    >
      <div
        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
        style={{
          opacity: spot.active ? 1 : 0,
          background: `radial-gradient(360px circle at ${spot.x}% ${spot.y}%, rgba(27, 77, 62, 0.045), transparent 70%)`,
        }}
      />
      <div className="relative z-10 h-full">{children}</div>
    </motion.div>
  );
}

// 3. Spring-Animated Counter
export function KineticNumber({
  value,
  prefix = '',
  suffix = '',
  decimals = 0,
}: {
  value: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
}) {
  const springVal = useSpring(value, { stiffness: 90, damping: 20, mass: 0.8 });
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    springVal.set(value);
  }, [value, springVal]);

  useEffect(() => {
    const unsub = springVal.on('change', (v) => setDisplay(v));
    return () => unsub();
  }, [springVal]);

  const formatted =
    decimals > 0
      ? display.toFixed(decimals)
      : Math.round(display).toLocaleString('en-IN');

  return (
    <span className="tabular-nums">
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
}

// 4. Solid Bed Occupancy Dots
export function BedSlots({ total, occupied, status }: { total: number; occupied: number; status: string }) {
  return (
    <div className="flex items-center gap-1.5">
      {Array.from({ length: total }).map((_, idx) => {
        const isTaken = idx < occupied;
        const isMaint = status === 'MAINTENANCE';
        return (
          <motion.span
            key={idx}
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: idx * 0.04, type: 'spring', stiffness: 420, damping: 22 }}
            className={`inline-flex h-3.5 w-3.5 items-center justify-center rounded-full border transition-colors ${
              isMaint
                ? 'border-[#FDA4AF] bg-[#FFE4E6]'
                : isTaken
                ? 'border-[#1B4D3E] bg-[#1B4D3E]'
                : 'border-[#D4D0C5] bg-[#FFFFFF]'
            }`}
            title={isMaint ? 'Maintenance' : isTaken ? `Bed ${idx + 1}: Occupied` : `Bed ${idx + 1}: Available`}
          />
        );
      })}
    </div>
  );
}

// 5. SQL Transaction & Trigger Execution Pipeline Toast/Drawer
export function SqlPipelineModal({
  trace,
  onClose,
}: {
  trace: {
    title: string;
    ok: boolean;
    sql?: string;
    durationMs?: number;
    steps: PipelineStep[];
  } | null;
  onClose: () => void;
}) {
  return (
    <AnimatePresence>
      {trace && (
        <motion.div
          initial={{ opacity: 0, y: 32, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 20, scale: 0.96 }}
          transition={{ type: 'spring', stiffness: 320, damping: 26 }}
          className="fixed right-3 bottom-24 left-3 z-50 mx-auto max-w-xl lg:right-6 lg:bottom-6 lg:left-auto lg:w-[480px]"
        >
          <div
            className={`overflow-hidden rounded-2xl border bg-white p-4 shadow-2xl ${
              trace.ok ? 'border-[#86EFAC]' : 'border-[#FDA4AF]'
            }`}
          >
            <div className="mb-3 flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div
                  className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                    trace.ok ? 'bg-[#E8F1EE] text-[#1B4D3E]' : 'bg-[#FFE4E6] text-[#BE123C]'
                  }`}
                >
                  <Database className="h-4.5 w-4.5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-display text-sm font-bold text-[#18181B]">{trace.title}</span>
                    {trace.durationMs !== undefined && (
                      <span className="rounded-full bg-[#F2EFE8] px-2 py-0.5 font-mono text-[11px] font-medium text-[#52525B]">
                        {trace.durationMs} ms
                      </span>
                    )}
                  </div>
                  {trace.sql && (
                    <p className="mt-0.5 truncate font-mono text-[11px] text-[#71717A] max-w-[330px]">
                      {trace.sql}
                    </p>
                  )}
                </div>
              </div>
              <button
                onClick={onClose}
                className="rounded-lg p-1.5 text-[#71717A] hover:bg-[#F2EFE8] hover:text-[#18181B]"
                aria-label="Close trace"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2">
              {trace.steps.map((s, idx) => (
                <motion.div
                  key={`${s.step}-${idx}`}
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: idx * 0.08, type: 'spring', stiffness: 320, damping: 24 }}
                  className={`flex items-start gap-2.5 rounded-xl border px-3 py-2 text-xs ${
                    s.status === 'ok'
                      ? 'border-[#BBF7D0] bg-[#F0FDF4]'
                      : 'border-[#FECDD3] bg-[#FFF1F2]'
                  }`}
                >
                  {s.status === 'ok' ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]" />
                  ) : (
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#BE123C]" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 font-mono font-semibold text-[11px]">
                      <span className={s.status === 'ok' ? 'text-[#166534]' : 'text-[#9F1239]'}>
                        {s.step}
                      </span>
                      {idx < trace.steps.length - 1 && (
                        <ArrowRight className="h-3 w-3 text-[#A1A1AA]" />
                      )}
                    </div>
                    <p className="mt-0.5 text-[#3F3F46] leading-relaxed">{s.detail}</p>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// 6. Clean Warm Ivory Architectural Preloader
export function IntroSplash({ onComplete }: { onComplete: () => void }) {
  useEffect(() => {
    const timer = setTimeout(onComplete, 1150);
    return () => clearTimeout(timer);
  }, [onComplete]);

  return (
    <motion.div
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 1.02 }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#F6F5F0] px-6 text-center"
    >
      <motion.div
        initial={{ scale: 0.84, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.48, ease: [0.16, 1, 0.3, 1] }}
        className="relative mb-6 flex h-20 w-20 items-center justify-center rounded-2xl border border-[#E4E2DA] bg-white shadow-lg"
      >
        <Building2 className="h-9 w-9 text-[#1B4D3E]" />
        <span className="animate-pulse-ring absolute inset-0 rounded-2xl border border-[#1B4D3E]/30" />
      </motion.div>

      <motion.div
        initial={{ y: 12, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.15, duration: 0.4 }}
      >
        <div className="inline-flex items-center gap-2 rounded-full border border-[#D4D0C5] bg-white px-3 py-1 text-[11px] font-semibold tracking-wider text-[#1B4D3E] uppercase">
          SQL Campus Operations
        </div>
        <h1 className="font-display mt-3 text-3xl font-extrabold tracking-tight text-[#18181B] sm:text-4xl">
          AURA <span className="text-[#1B4D3E]">HOSTEL OS</span>
        </h1>
        <p className="mt-2 font-mono text-xs text-[#71717A]">
          9 Relational Tables · 6 Triggers · 4 Views · 3D Campus Models
        </p>
      </motion.div>

      <motion.div
        initial={{ scaleX: 0 }}
        animate={{ scaleX: 1 }}
        transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
        className="mt-6 h-1 w-48 origin-left rounded-full bg-[#1B4D3E]"
      />

      <button
        onClick={onComplete}
        className="mt-5 text-xs font-medium text-[#71717A] underline-offset-4 hover:text-[#18181B] hover:underline"
      >
        Skip intro
      </button>
    </motion.div>
  );
}
