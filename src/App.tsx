import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LayoutDashboard, BedDouble, Users, UtensilsCrossed, Wallet, AlertTriangle,
  Database, Film, Smartphone, Search, RefreshCw, Menu, X, Building2, ShieldCheck
} from 'lucide-react';
import type { DashboardSnapshot, PipelineStep, Room, SystemInfo, TabKey } from './types';
import { api } from './lib/api';
import { AuroraCanvas, IntroSplash, SqlPipelineModal } from './components/MotionPrimitives';
import { CommandCenterView } from './components/CommandCenterView';
import { RoomsExplorerView } from './components/RoomsExplorerView';
import { StudentsDirectoryView } from './components/StudentsDirectoryView';
import { MessAndDiningView } from './components/MessAndDiningView';
import { FeesLedgerView } from './components/FeesLedgerView';
import { ComplaintsDeskView } from './components/ComplaintsDeskView';
import { SqlWorkbenchView } from './components/SqlWorkbenchView';
import { CampusMediaTourView } from './components/CampusMediaTourView';
import { PhonePwaModal } from './components/PhonePwaModal';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const NAV_ITEMS: { key: TabKey; label: string; short: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { key: 'overview', label: 'Command Center', short: 'Home', icon: LayoutDashboard },
  { key: 'rooms', label: '3D Rooms & Beds', short: 'Rooms', icon: BedDouble },
  { key: 'students', label: 'Students & IDs', short: 'Students', icon: Users },
  { key: 'mess', label: 'Mess & Dining', short: 'Mess', icon: UtensilsCrossed },
  { key: 'fees', label: 'Fee Ledger & UPI', short: 'Fees', icon: Wallet },
  { key: 'complaints', label: 'Tickets Desk', short: 'Tickets', icon: AlertTriangle },
  { key: 'sql', label: 'SQL Lab & ER', short: 'SQL', icon: Database },
  { key: 'tour', label: 'Campus & Video', short: 'Tour', icon: Film },
];

export default function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [tab, setTab] = useState<TabKey>('overview');
  const [data, setData] = useState<DashboardSnapshot | null>(null);
  const [sysInfo, setSysInfo] = useState<SystemInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [inspectRoomId, setInspectRoomId] = useState<number | null>(null);

  const [trace, setTrace] = useState<{
    title: string;
    ok: boolean;
    sql?: string;
    durationMs?: number;
    steps: PipelineStep[];
  } | null>(null);

  const [showPhoneModal, setShowPhoneModal] = useState(false);
  const [showMobileMore, setShowMobileMore] = useState(false);
  const [showCmdPalette, setShowCmdPalette] = useState(false);
  const [cmdQuery, setCmdQuery] = useState('');
  const [loggedInAdmin, setLoggedInAdmin] = useState<{ admin_name: string; email: string } | null>(null);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowCmdPalette((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  const loadAll = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true);
    try {
      const [snap, sys] = await Promise.all([api.getDashboard(), api.getSystemInfo()]);
      setData(snap);
      setSysInfo(sys);
      setError(null);
    } catch (err) {
      setError((err as Error).message || 'Failed to connect to SQL server');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadAll(false);
  }, [loadAll]);

  const handleInstallPwa = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    setDeferredPrompt(null);
  };

  const handleInspectRoom = (room: Room) => {
    setInspectRoomId(room.room_id);
    setTab('rooms');
  };

  const quickSearchMatches = useMemo(() => {
    if (!data) return [];
    const q = cmdQuery.trim().toLowerCase();
    const results: { label: string; sub: string; action: () => void }[] = [];
    NAV_ITEMS.forEach((n) => {
      if (!q || n.label.toLowerCase().includes(q)) {
        results.push({
          label: n.label,
          sub: 'Navigate to module',
          action: () => {
            setTab(n.key);
            setShowCmdPalette(false);
          },
        });
      }
    });
    if (q) {
      data.students
        .filter((s) => s.full_name.toLowerCase().includes(q) || s.department.toLowerCase().includes(q))
        .slice(0, 5)
        .forEach((s) => {
          results.push({
            label: s.full_name,
            sub: `Student #${s.student_id} · ${s.room_number ? `Room #${s.room_number}` : 'Unallocated'}`,
            action: () => {
              setTab('students');
              setShowCmdPalette(false);
            },
          });
        });
      data.rooms
        .filter((r) => r.room_number.includes(q) || r.hostel_name.toLowerCase().includes(q))
        .slice(0, 4)
        .forEach((r) => {
          results.push({
            label: `Room ${r.room_number} (${r.hostel_name})`,
            sub: `${r.room_status} · ${r.available_beds}/${r.total_capacity} free`,
            action: () => {
              handleInspectRoom(r);
              setShowCmdPalette(false);
            },
          });
        });
    }
    return results.slice(0, 10);
  }, [data, cmdQuery]);

  return (
    <div className="relative min-h-screen overflow-x-hidden pb-24 text-[#18181B] lg:pb-8">
      <AuroraCanvas />

      <AnimatePresence>
        {showSplash && <IntroSplash onComplete={() => setShowSplash(false)} />}
      </AnimatePresence>

      {/* Desktop Left Sidebar + Content Frame */}
      <div className="mx-auto flex max-w-[1600px] gap-6 px-3 pt-3 sm:px-6 sm:pt-5">
        {/* Desktop Navigation Rail */}
        <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:gap-4">
          <div className="glass-panel sticky top-5 flex h-[calc(100vh-2.5rem)] flex-col justify-between rounded-3xl p-4">
            <div>
              <div className="flex items-center gap-3 px-2 py-2">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#1B4D3E] text-white shadow-sm">
                  <Building2 className="h-5 w-5" />
                </div>
                <div>
                  <div className="font-display text-base font-extrabold tracking-tight text-[#18181B]">
                    AURA <span className="text-[#1B4D3E]">HOSTEL</span>
                  </div>
                  <div className="font-mono text-[10px] font-medium text-[#71717A]">SQL + 3D PWA OS</div>
                </div>
              </div>

              <nav className="mt-5 space-y-1">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = tab === item.key;
                  return (
                    <button
                      key={item.key}
                      onClick={() => setTab(item.key)}
                      className={`relative flex w-full items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-medium transition ${
                        active ? 'font-semibold text-white' : 'text-[#52525B] hover:bg-[#F2EFE8] hover:text-[#18181B]'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="desktop-nav-pill"
                          transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                          className="absolute inset-0 rounded-2xl bg-[#1B4D3E] shadow-sm"
                        />
                      )}
                      <Icon className="relative z-10 h-4 w-4 shrink-0" />
                      <span className="relative z-10">{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>

            {loggedInAdmin && (
              <div className="border-t border-[#E4E2DA] pt-4">
                <div className="flex items-center gap-2 rounded-xl bg-[#DCFCE7] px-3 py-2 text-[11px] font-medium text-[#166534]">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{loggedInAdmin.admin_name}</span>
                </div>
              </div>
            )}
          </div>
        </aside>

        {/* Main Workspace */}
        <main className="min-w-0 flex-1 space-y-5">
          {/* Top Solid Architectural Header */}
          <header className="glass-panel pt-safe sticky top-2 z-30 flex items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5 sm:px-5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#1B4D3E] text-white lg:hidden">
                <Building2 className="h-4 w-4" />
              </div>
              <div>
                <h2 className="font-display text-sm font-bold text-[#18181B] sm:text-base">
                  {NAV_ITEMS.find((n) => n.key === tab)?.label}
                </h2>
                <div className="flex items-center gap-2 font-mono text-[10px] font-medium text-[#71717A]">
                  <span className="inline-flex items-center gap-1 text-[#15803D]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#15803D]" />
                    {data?.meta.engine === 'mysql' ? 'MySQL Live' : 'SQLite Active'}
                  </span>
                  {data && <span className="hidden sm:inline">· {data.kpis.availableBeds} beds free · {data.kpis.openComplaints} tickets</span>}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2">
              <button
                onClick={() => setShowCmdPalette(true)}
                className="inline-flex items-center gap-2 rounded-xl border border-[#E4E2DA] bg-[#F2EFE8] px-2.5 py-1.5 text-xs font-medium text-[#3F3F46] hover:bg-[#E8E4DA] sm:px-3"
              >
                <Search className="h-3.5 w-3.5 text-[#1B4D3E]" />
                <span className="hidden md:inline">Quick Search</span>
                <kbd className="hidden rounded bg-white px-1.5 py-0.5 font-mono text-[10px] text-[#71717A] md:inline">⌘K</kbd>
              </button>

              <button
                onClick={() => setShowPhoneModal(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#1B4D3E]/25 bg-[#E8F1EE] px-2.5 py-1.5 text-xs font-semibold text-[#1B4D3E] hover:bg-[#DCEAE5] lg:hidden"
                aria-label="Open on Phone"
              >
                <Smartphone className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">PWA</span>
              </button>

              <button
                onClick={() => loadAll(true)}
                className="rounded-xl border border-[#E4E2DA] bg-[#F2EFE8] p-2 text-[#52525B] hover:bg-[#E8E4DA] hover:text-[#18181B]"
                title="Refresh SQL data"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin text-[#1B4D3E]' : ''}`} />
              </button>
            </div>
          </header>

          {/* Content Area */}
          {loading ? (
            <div className="glass-panel flex h-80 flex-col items-center justify-center rounded-3xl p-8 text-center">
              <Building2 className="h-8 w-8 animate-pulse text-[#1B4D3E]" />
              <p className="mt-3 font-mono text-xs text-[#71717A]">Connecting to Hostel &amp; Mess SQL Engine...</p>
            </div>
          ) : error || !data ? (
            <div className="glass-panel rounded-3xl border border-[#FDA4AF] p-8 text-center">
              <p className="font-display text-lg font-bold text-[#BE123C]">SQL Connection Error</p>
              <p className="mt-1 text-xs text-[#52525B]">{error}</p>
              <button onClick={() => loadAll(true)} className="mt-4 rounded-xl bg-[#1B4D3E] px-4 py-2 text-xs font-bold text-white">
                Retry Connection
              </button>
            </div>
          ) : (
            <AnimatePresence mode="wait">
              <motion.div
                key={tab}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0, transitionEnd: { transform: 'none' } }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              >
                {tab === 'overview' && (
                  <CommandCenterView data={data} onNavigate={setTab} onInspectRoom={handleInspectRoom} />
                )}
                {tab === 'rooms' && (
                  <RoomsExplorerView
                    data={data}
                    initialRoomId={inspectRoomId}
                    onRefresh={() => loadAll(false)}
                    onTrace={setTrace}
                  />
                )}
                {tab === 'students' && (
                  <StudentsDirectoryView data={data} onRefresh={() => loadAll(false)} onTrace={setTrace} />
                )}
                {tab === 'mess' && (
                  <MessAndDiningView data={data} onRefresh={() => loadAll(false)} onTrace={setTrace} />
                )}
                {tab === 'fees' && (
                  <FeesLedgerView data={data} onRefresh={() => loadAll(false)} onTrace={setTrace} />
                )}
                {tab === 'complaints' && (
                  <ComplaintsDeskView data={data} onRefresh={() => loadAll(false)} onTrace={setTrace} />
                )}
                {tab === 'sql' && (
                  <SqlWorkbenchView data={data} sysInfo={sysInfo} onRefresh={() => loadAll(false)} />
                )}
                {tab === 'tour' && <CampusMediaTourView data={data} />}
              </motion.div>
            </AnimatePresence>
          )}
        </main>
      </div>

      {/* Mobile PWA Bottom Dock */}
      <nav className="glass-panel pb-safe fixed right-3 bottom-2 left-3 z-40 flex items-center justify-around rounded-2xl px-2 pt-2 lg:hidden">
        {(['overview', 'rooms', 'fees', 'sql'] as TabKey[]).map((key) => {
          const item = NAV_ITEMS.find((n) => n.key === key)!;
          const Icon = item.icon;
          const active = tab === key;
          return (
            <button
              key={key}
              onClick={() => {
                setTab(key);
                setShowMobileMore(false);
              }}
              className={`relative flex flex-col items-center gap-0.5 rounded-xl px-3 py-1.5 text-[10px] font-semibold transition ${
                active ? 'text-white' : 'text-[#52525B]'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="mobile-dock-pill"
                  className="absolute inset-0 rounded-xl bg-[#1B4D3E]"
                />
              )}
              <Icon className="relative z-10 h-4.5 w-4.5" />
              <span className="relative z-10">{item.short}</span>
            </button>
          );
        })}

        <button
          onClick={() => setShowMobileMore((v) => !v)}
          className={`flex flex-col items-center gap-0.5 rounded-xl px-3 py-1.5 text-[10px] font-semibold ${
            ['students', 'mess', 'complaints', 'tour'].includes(tab) ? 'text-[#B45309]' : 'text-[#52525B]'
          }`}
        >
          <Menu className="h-4.5 w-4.5" />
          <span>More</span>
        </button>
      </nav>

      {/* Mobile More Drawer Sheet */}
      <AnimatePresence>
        {showMobileMore && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowMobileMore(false)}
            className="fixed inset-0 z-50 flex items-end bg-black/35 backdrop-blur-xs lg:hidden"
          >
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', stiffness: 320, damping: 28 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full rounded-t-3xl border-t border-[#E4E2DA] bg-white p-5 pb-safe shadow-2xl"
            >
              <div className="mb-4 flex items-center justify-between">
                <span className="font-display text-base font-bold text-[#18181B]">All Modules</span>
                <button onClick={() => setShowMobileMore(false)} className="rounded-xl p-1.5 text-[#71717A]">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {NAV_ITEMS.filter((n) => ['students', 'mess', 'complaints', 'tour'].includes(n.key)).map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.key}
                      onClick={() => {
                        setTab(item.key);
                        setShowMobileMore(false);
                      }}
                      className="flex items-center gap-2.5 rounded-2xl border border-[#E4E2DA] bg-[#F6F5F0] p-3 text-left text-xs font-semibold text-[#18181B]"
                    >
                      <Icon className="h-4 w-4 text-[#1B4D3E]" />
                      {item.label}
                    </button>
                  );
                })}
                <button
                  onClick={() => {
                    setShowMobileMore(false);
                    setShowPhoneModal(true);
                  }}
                  className="col-span-2 flex items-center justify-center gap-2 rounded-2xl bg-[#1B4D3E] p-3 text-xs font-semibold text-white"
                >
                  <Smartphone className="h-4 w-4" /> Install Mobile App / Admin Sign-In
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Command Palette (Cmd+K) */}
      <AnimatePresence>
        {showCmdPalette && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowCmdPalette(false)}
            className="fixed inset-0 z-50 flex items-start justify-center bg-black/30 px-4 pt-20 backdrop-blur-xs"
          >
            <motion.div
              initial={{ y: -20, scale: 0.96 }}
              animate={{ y: 0, scale: 1 }}
              exit={{ y: -20, scale: 0.96 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg overflow-hidden rounded-3xl border border-[#E4E2DA] bg-white p-4 shadow-2xl"
            >
              <div className="flex items-center gap-2.5 border-b border-[#E4E2DA] pb-3">
                <Search className="h-4 w-4 text-[#1B4D3E]" />
                <input
                  autoFocus
                  value={cmdQuery}
                  onChange={(e) => setCmdQuery(e.target.value)}
                  placeholder="Jump to room, student, module..."
                  className="flex-1 bg-transparent text-sm text-[#18181B] outline-none placeholder:text-[#A1A1AA]"
                />
                <button onClick={() => setShowCmdPalette(false)} className="text-xs font-mono text-[#71717A]">ESC</button>
              </div>
              <div className="mt-2 max-h-72 space-y-1 overflow-y-auto">
                {quickSearchMatches.map((m, idx) => (
                  <button
                    key={idx}
                    onClick={m.action}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs hover:bg-[#F2EFE8]"
                  >
                    <span className="font-semibold text-[#18181B]">{m.label}</span>
                    <span className="font-mono text-[10px] text-[#71717A]">{m.sub}</span>
                  </button>
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* SQL Execution Pipeline Overlay */}
      <SqlPipelineModal trace={trace} onClose={() => setTrace(null)} />

      {/* Mobile PWA + QR + Admin Auth Modal */}
      <PhonePwaModal
        open={showPhoneModal}
        onClose={() => setShowPhoneModal(false)}
        sysInfo={sysInfo}
        canInstallPwa={Boolean(deferredPrompt)}
        onInstallPwa={handleInstallPwa}
        loggedInAdmin={loggedInAdmin}
        onAdminLogin={setLoggedInAdmin}
      />
    </div>
  );
}
