import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Smartphone, Download, ShieldCheck, X, Copy, Check, KeyRound } from 'lucide-react';
import type { SystemInfo } from '../types';
import { api } from '../lib/api';

interface Props {
  open: boolean;
  onClose: () => void;
  sysInfo: SystemInfo | null;
  canInstallPwa: boolean;
  onInstallPwa: () => Promise<void>;
  loggedInAdmin: { admin_name: string; email: string } | null;
  onAdminLogin: (admin: { admin_name: string; email: string } | null) => void;
}

export function PhonePwaModal({
  open,
  onClose,
  sysInfo,
  canInstallPwa,
  onInstallPwa,
  loggedInAdmin,
  onAdminLogin,
}: Props) {
  const [copied, setCopied] = useState(false);
  const [email, setEmail] = useState('admin1@hostel.edu');
  const [password, setPassword] = useState('AdminDemo#1');
  const [authMsg, setAuthMsg] = useState<string | null>(null);

  const mobileUrl = sysInfo?.primaryMobileUrl || window.location.origin;

  const copyUrl = async () => {
    try {
      await navigator.clipboard.writeText(mobileUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {}
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthMsg(null);
    try {
      const res = await api.adminLogin(email, password);
      onAdminLogin(res.admin);
      setAuthMsg(`Signed in as ${res.admin.admin_name}`);
    } catch (err) {
      setAuthMsg((err as Error).message);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/35 p-0 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={onClose}
        >
          <motion.div
            initial={{ y: 40, scale: 0.96 }}
            animate={{ y: 0, scale: 1 }}
            exit={{ y: 40, scale: 0.96 }}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-t-3xl border border-[#E4E2DA] bg-white p-6 shadow-2xl sm:rounded-3xl"
          >
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#E8F1EE] text-[#1B4D3E]">
                  <Smartphone className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-display text-lg font-bold text-[#18181B]">Mobile PWA &amp; Admin Access</h3>
                  <p className="text-xs text-[#71717A]">Installable phone app + SHA-256 SQL admin auth</p>
                </div>
              </div>
              <button onClick={onClose} className="rounded-xl p-2 text-[#71717A] hover:bg-[#F2EFE8]">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-4 rounded-2xl border border-[#E4E2DA] bg-[#F8F7F3] p-4 sm:grid-cols-12">
              <div className="flex items-center justify-center sm:col-span-5">
                {sysInfo?.qrSvg ? (
                  <div
                    className="h-36 w-36 overflow-hidden rounded-2xl border border-[#E4E2DA] bg-white p-2 shadow-sm [&>svg]:h-full [&>svg]:w-full"
                    dangerouslySetInnerHTML={{ __html: sysInfo.qrSvg }}
                  />
                ) : (
                  <div className="flex h-36 w-36 items-center justify-center rounded-2xl bg-[#EFECE4] text-xs text-[#71717A]">
                    QR Loading
                  </div>
                )}
              </div>
              <div className="flex flex-col justify-between sm:col-span-7">
                <div>
                  <span className="font-mono text-[11px] font-bold text-[#1B4D3E]">OPEN ON PHONE (SAME WI-FI)</span>
                  <p className="mt-1 text-xs text-[#52525B]">
                    Scan with your iPhone or Android camera, then tap <strong>Share → Add to Home Screen</strong> or{' '}
                    <strong>Install App</strong> to run as a standalone mobile PWA.
                  </p>
                  <div className="mt-2.5 flex items-center gap-2 rounded-xl border border-[#D4D0C5] bg-white px-3 py-2 font-mono text-xs font-semibold text-[#B45309]">
                    <span className="flex-1 truncate">{mobileUrl}</span>
                    <button onClick={copyUrl} className="text-[#52525B] hover:text-[#18181B]">
                      {copied ? <Check className="h-3.5 w-3.5 text-[#15803D]" /> : <Copy className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                </div>

                {canInstallPwa && (
                  <button
                    onClick={onInstallPwa}
                    className="mt-3 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#1B4D3E] px-4 py-2 text-xs font-bold text-white"
                  >
                    <Download className="h-3.5 w-3.5" /> Install App on This Device
                  </button>
                )}
              </div>
            </div>

            <form onSubmit={handleLogin} className="mt-5 rounded-2xl border border-[#E4E2DA] bg-[#F8F7F3] p-4">
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <KeyRound className="h-4 w-4 text-[#B45309]" />
                  <span className="font-display text-sm font-bold text-[#18181B]">SQL Admins Verification (SHA-256)</span>
                </div>
                {loggedInAdmin && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[11px] font-semibold text-[#166534]">
                    <ShieldCheck className="h-3 w-3" /> {loggedInAdmin.admin_name}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin1@hostel.edu"
                  className="rounded-xl border border-[#D4D0C5] bg-white px-3 py-2 text-xs text-[#18181B]"
                />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="AdminDemo#1"
                  className="rounded-xl border border-[#D4D0C5] bg-white px-3 py-2 text-xs text-[#18181B]"
                />
              </div>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[10px] text-[#71717A]">Demo: admin1@hostel.edu / AdminDemo#1</span>
                <div className="flex items-center gap-2">
                  {loggedInAdmin && (
                    <button type="button" onClick={() => onAdminLogin(null)} className="text-xs font-semibold text-[#BE123C]">
                      Sign out
                    </button>
                  )}
                  <button type="submit" className="rounded-xl bg-[#B45309] px-4 py-1.5 text-xs font-bold text-white">
                    Verify SHA-256
                  </button>
                </div>
              </div>
              {authMsg && <p className="mt-2 font-mono text-xs font-semibold text-[#1B4D3E]">{authMsg}</p>}
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
