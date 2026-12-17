import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowRightLeft, UserPlus, Wrench, LogOut, Sparkles, X, Check, Box, Building2
} from 'lucide-react';
import type { DashboardSnapshot, PipelineStep, Room } from '../types';
import { api, ApiError } from '../lib/api';
import { BedSlots, SpotlightCard, formatINR } from './MotionPrimitives';
import { Hostel3DViewport } from './Hostel3DViewport';
import { Models3DStudio } from './Models3DStudio';

interface Props {
  data: DashboardSnapshot;
  initialRoomId?: number | null;
  onRefresh: () => Promise<void>;
  onTrace: (trace: { title: string; ok: boolean; sql?: string; durationMs?: number; steps: PipelineStep[] }) => void;
}

export function RoomsExplorerView({ data, initialRoomId = null, onRefresh, onTrace }: Props) {
  const [view3DMode, setView3DMode] = useState<'campus' | 'models'>('campus');
  const [hostelFilter, setHostelFilter] = useState<'ALL' | number>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [selectedRoomId, setSelectedRoomId] = useState<number | null>(initialRoomId);
  const [allocModalRoom, setAllocModalRoom] = useState<Room | null>(null);
  const [allocStudentId, setAllocStudentId] = useState<string>('');
  const [transferMode, setTransferMode] = useState<{ studentId: number; studentName: string; fromRoomId: number } | null>(null);
  const [transferTargetRoomId, setTransferTargetRoomId] = useState<string>('');
  const [busy, setBusy] = useState(false);

  const filteredRooms = useMemo(() => {
    return data.rooms.filter((r) => {
      if (hostelFilter !== 'ALL' && r.hostel_id !== hostelFilter) return false;
      if (statusFilter !== 'ALL' && r.room_status !== statusFilter) return false;
      return true;
    });
  }, [data.rooms, hostelFilter, statusFilter]);

  const unallocatedStudents = useMemo(
    () => data.students.filter((s) => !s.active_allocation_id),
    [data.students]
  );

  const handleAllocate = async (studentIdNum: number, room: Room) => {
    setBusy(true);
    try {
      const res = await api.allocateRoom(studentIdNum, room.room_id);
      onTrace({
        title: `Room ${room.room_number} Allocation Committed`,
        ok: true,
        sql: res.sql,
        durationMs: res.durationMs,
        steps: res.pipelineSteps,
      });
      setAllocModalRoom(null);
      await onRefresh();
    } catch (err) {
      const apiErr = err as ApiError;
      onTrace({
        title: `SQL Trigger Blocked Allocation (${room.room_number})`,
        ok: false,
        sql: `CALL allocate_room(${studentIdNum}, ${room.room_id});`,
        steps: apiErr.pipelineSteps || [{ step: 'TRIGGER ABORT', detail: apiErr.message, status: 'error' }],
      });
    } finally {
      setBusy(false);
    }
  };

  const handleTransfer = async () => {
    if (!transferMode || !transferTargetRoomId) return;
    setBusy(true);
    try {
      const res = await api.transferRoom(transferMode.studentId, Number(transferTargetRoomId));
      onTrace({
        title: `Atomic Savepoint Transfer Complete`,
        ok: true,
        sql: `SAVEPOINT before_room_transfer; -- student ${transferMode.studentId} -> room ${transferTargetRoomId}`,
        durationMs: res.durationMs,
        steps: res.pipelineSteps,
      });
      setTransferMode(null);
      await onRefresh();
    } catch (err) {
      const apiErr = err as ApiError;
      onTrace({
        title: `Savepoint Rolled Back Transfer`,
        ok: false,
        steps: apiErr.pipelineSteps || [{ step: 'ROLLBACK TO SAVEPOINT', detail: apiErr.message, status: 'error' }],
      });
    } finally {
      setBusy(false);
    }
  };

  const handleVacate = async (allocationId: number, studentName: string, roomNumber: string) => {
    setBusy(true);
    try {
      const res = await api.vacateAllocation(allocationId);
      onTrace({
        title: `Checked Out ${studentName} (Room ${roomNumber})`,
        ok: true,
        durationMs: res.durationMs,
        steps: [
          { step: 'UPDATE room_allocations', detail: `Set allocation_status = 'COMPLETED'`, status: 'ok' },
          { step: 'AFTER UPDATE TRIGGER', detail: 'trg_allocation_after_update reopened bed availability', status: 'ok' },
        ],
      });
      await onRefresh();
    } catch (err) {
      onTrace({
        title: 'Vacate Failed',
        ok: false,
        steps: [{ step: 'ERROR', detail: (err as Error).message, status: 'error' }],
      });
    } finally {
      setBusy(false);
    }
  };

  const handleToggleMaintenance = async (room: Room) => {
    const next = room.room_status === 'MAINTENANCE' ? 'AVAILABLE' : 'MAINTENANCE';
    setBusy(true);
    try {
      const res = await api.setRoomStatus(room.room_id, next);
      onTrace({
        title: `Room ${room.room_number} Status → ${next}`,
        ok: true,
        durationMs: res.durationMs,
        steps: [{ step: 'UPDATE rooms', detail: `room_status updated to ${next}`, status: 'ok' }],
      });
      await onRefresh();
    } catch (err) {
      onTrace({
        title: `Cannot Mark Maintenance`,
        ok: false,
        steps: [{ step: 'GUARD CHECK', detail: (err as Error).message, status: 'error' }],
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-2xl border border-[#E4E2DA] bg-white p-1 shadow-xs">
          <button
            onClick={() => setView3DMode('campus')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition ${
              view3DMode === 'campus' ? 'bg-[#1B4D3E] text-white' : 'text-[#52525B] hover:text-[#18181B]'
            }`}
          >
            <Building2 className="h-3.5 w-3.5" /> 3D Campus Masterplan
          </button>
          <button
            onClick={() => setView3DMode('models')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition ${
              view3DMode === 'models' ? 'bg-[#B45309] text-white' : 'text-[#52525B] hover:text-[#18181B]'
            }`}
          >
            <Box className="h-3.5 w-3.5" /> Interactive 3D Room &amp; Mess Models
          </button>
        </div>
        <span className="font-mono text-[11px] text-[#71717A]">
          {view3DMode === 'campus'
            ? '3 Hostel Towers · Trees · Solar Roofs · Live Bed Colors'
            : 'Live Furnished Cutaway · Spinning Fan · Student Desks'}
        </span>
      </div>

      {view3DMode === 'campus' ? (
        <Hostel3DViewport
          hostels={data.hostels}
          rooms={data.rooms}
          selectedRoomId={selectedRoomId}
          onSelectRoom={(room) => {
            setSelectedRoomId(room.room_id);
            setAllocModalRoom(room);
            setAllocStudentId(unallocatedStudents[0] ? String(unallocatedStudents[0].student_id) : '1');
          }}
          heightClass="h-[340px] sm:h-[400px]"
        />
      ) : (
        <Models3DStudio
          rooms={data.rooms}
          complaints={data.complaints}
          messPlans={data.messPlans}
          activeMessCount={data.kpis.activeMessCount}
          selectedRoomId={selectedRoomId}
          onSelectRoom={(room) => setSelectedRoomId(room.room_id)}
          onAllocateRoom={(room) => {
            setAllocModalRoom(room);
            setAllocStudentId(unallocatedStudents[0] ? String(unallocatedStudents[0].student_id) : '1');
          }}
        />
      )}

      {/* Filter Bar */}
      <div className="glass-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setHostelFilter('ALL')}
            className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
              hostelFilter === 'ALL' ? 'bg-[#1B4D3E] text-white' : 'bg-[#F2EFE8] text-[#3F3F46] hover:bg-[#E4E2DA]'
            }`}
          >
            All Hostels ({data.rooms.length})
          </button>
          {data.hostels.map((h) => (
            <button
              key={h.hostel_id}
              onClick={() => setHostelFilter(h.hostel_id)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                hostelFilter === h.hostel_id ? 'bg-[#B45309] text-white' : 'bg-[#F2EFE8] text-[#3F3F46] hover:bg-[#E4E2DA]'
              }`}
            >
              {h.hostel_name}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {['ALL', 'AVAILABLE', 'FULL', 'MAINTENANCE'].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`rounded-lg px-2.5 py-1 font-mono text-[11px] font-semibold transition ${
                statusFilter === st ? 'bg-[#1E3A8A] text-white' : 'bg-[#F2EFE8] text-[#52525B] hover:text-[#18181B]'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Room Cards Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {filteredRooms.map((room, idx) => {
          const isSelected = selectedRoomId === room.room_id;
          const badgeCls =
            room.room_status === 'MAINTENANCE'
              ? 'bg-[#FFE4E6] text-[#9F1239] border-[#FECDD3]'
              : room.room_status === 'FULL'
              ? 'bg-[#DBEAFE] text-[#1E40AF] border-[#BFDBFE]'
              : 'bg-[#DCFCE7] text-[#166534] border-[#BBF7D0]';

          return (
            <motion.div
              key={room.room_id}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(idx * 0.03, 0.3) }}
            >
              <SpotlightCard
                accent={room.room_status === 'MAINTENANCE' ? 'rose' : room.room_status === 'FULL' ? 'indigo' : 'teal'}
                className={`p-5 ${isSelected ? 'ring-2 ring-[#1B4D3E]' : ''}`}
                onClick={() => setSelectedRoomId(room.room_id)}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-display text-lg font-bold text-[#18181B]">Room {room.room_number}</span>
                      <span className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold ${badgeCls}`}>
                        {room.room_status}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-[#71717A]">
                      {room.hostel_name} · Floor {room.floor_number} · {room.room_type.replace('_', ' ')}
                    </p>
                  </div>
                  <div className="text-right">
                    <div className="font-mono text-sm font-bold text-[#B45309]">{formatINR(room.monthly_rent)}</div>
                    <div className="text-[10px] text-[#71717A]">per month</div>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between rounded-xl border border-[#E4E2DA] bg-[#F8F7F3] px-3 py-2">
                  <BedSlots total={room.total_capacity} occupied={room.occupied_beds} status={room.room_status} />
                  <span className="font-mono text-xs font-medium text-[#3F3F46]">
                    {room.available_beds} of {room.total_capacity} free
                  </span>
                </div>

                <div className="mt-3 min-h-[58px] space-y-1.5">
                  {room.occupants.length === 0 ? (
                    <div className="flex h-[54px] items-center justify-center rounded-xl border border-dashed border-[#D4D0C5] text-xs text-[#71717A]">
                      Ready for student allocation
                    </div>
                  ) : (
                    room.occupants.map((occ) => (
                      <div
                        key={occ.allocation_id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-[#E4E2DA] bg-[#F8F7F3] px-2.5 py-1.5 text-xs"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="min-w-0 truncate">
                          <span className="font-semibold text-[#18181B]">{occ.full_name}</span>
                          <span className="ml-1.5 text-[10px] text-[#71717A]">Sem {occ.semester}</span>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            onClick={() => {
                              setTransferMode({
                                studentId: occ.student_id,
                                studentName: occ.full_name,
                                fromRoomId: room.room_id,
                              });
                              const firstOpen = data.rooms.find(
                                (r) => r.room_id !== room.room_id && r.available_beds > 0 && r.room_status !== 'MAINTENANCE'
                              );
                              setTransferTargetRoomId(firstOpen ? String(firstOpen.room_id) : '');
                            }}
                            className="rounded-lg bg-[#EEF2FF] p-1 text-[#1E3A8A] hover:bg-[#DBEAFE]"
                            title="Transfer room (SAVEPOINT)"
                          >
                            <ArrowRightLeft className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() => handleVacate(occ.allocation_id, occ.full_name, room.room_number)}
                            className="rounded-lg bg-[#FFE4E6] p-1 text-[#BE123C] hover:bg-[#FECDD3]"
                            title="Check out / vacate"
                          >
                            <LogOut className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <div className="mt-4 flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                  <button
                    onClick={() => {
                      setAllocModalRoom(room);
                      setAllocStudentId(unallocatedStudents[0] ? String(unallocatedStudents[0].student_id) : '1');
                    }}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#E8F1EE] px-3 py-2 text-xs font-bold text-[#1B4D3E] transition hover:bg-[#1B4D3E] hover:text-white"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    Allocate / Test Trigger
                  </button>
                  <button
                    onClick={() => handleToggleMaintenance(room)}
                    disabled={busy}
                    className={`rounded-xl border px-2.5 py-2 text-xs transition ${
                      room.room_status === 'MAINTENANCE'
                        ? 'border-[#BBF7D0] bg-[#DCFCE7] text-[#166534]'
                        : 'border-[#E4E2DA] bg-[#F2EFE8] text-[#52525B] hover:bg-[#E4E2DA]'
                    }`}
                    title="Toggle Maintenance Status"
                  >
                    <Wrench className="h-3.5 w-3.5" />
                  </button>
                </div>
              </SpotlightCard>
            </motion.div>
          );
        })}
      </div>

      {/* Allocate Room Modal */}
      <AnimatePresence>
        {allocModalRoom && (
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
              className="w-full max-w-lg rounded-t-3xl border border-[#E4E2DA] bg-white p-6 shadow-2xl sm:rounded-3xl"
            >
              <div className="flex items-start justify-between">
                <div>
                  <span className="font-mono text-[11px] font-semibold text-[#1B4D3E]">CALL allocate_room(student_id, room_id)</span>
                  <h3 className="font-display mt-1 text-xl font-bold text-[#18181B]">
                    Allocate into {allocModalRoom.hostel_name} · #{allocModalRoom.room_number}
                  </h3>
                </div>
                <button onClick={() => setAllocModalRoom(null)} className="rounded-xl p-2 text-[#71717A] hover:bg-[#F2EFE8]">
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-4 rounded-2xl border border-[#E4E2DA] bg-[#F8F7F3] p-3.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#71717A]">Room Status / Capacity</span>
                  <span className="font-mono font-bold text-[#18181B]">
                    {allocModalRoom.room_status} ({allocModalRoom.occupied_beds}/{allocModalRoom.total_capacity})
                  </span>
                </div>
                <div className="mt-1 flex justify-between">
                  <span className="text-[#71717A]">Active SQL Trigger</span>
                  <span className="font-mono font-semibold text-[#B45309]">trg_allocation_before_insert</span>
                </div>
              </div>

              <label className="mt-4 block text-xs font-semibold text-[#3F3F46]">
                Select Student (unallocated or test trigger guard with already-housed student)
              </label>
              <select
                value={allocStudentId}
                onChange={(e) => setAllocStudentId(e.target.value)}
                className="mt-2 w-full rounded-xl border border-[#D4D0C5] bg-white px-3.5 py-2.5 text-sm text-[#18181B] outline-none focus:border-[#1B4D3E]"
              >
                {data.students.map((s) => (
                  <option key={s.student_id} value={s.student_id}>
                    #{s.student_id} · {s.full_name} ({s.gender}, {s.department}) —{' '}
                    {s.active_allocation_id ? `Already in ${s.hostel_name} #${s.room_number}` : 'Unallocated'}
                  </option>
                ))}
              </select>

              <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
                <button
                  onClick={() => setAllocModalRoom(null)}
                  className="rounded-xl px-4 py-2 text-xs font-semibold text-[#52525B] hover:bg-[#F2EFE8]"
                >
                  Cancel
                </button>
                <button
                  disabled={busy || !allocStudentId}
                  onClick={() => handleAllocate(Number(allocStudentId), allocModalRoom)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#1B4D3E] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#143D30] disabled:opacity-50"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Execute Stored Procedure
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Atomic Savepoint Transfer Modal */}
      <AnimatePresence>
        {transferMode && (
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
              className="w-full max-w-lg rounded-t-3xl border border-[#E4E2DA] bg-white p-6 shadow-2xl sm:rounded-3xl"
            >
              <div className="flex items-start justify-between">
                <div>
                  <span className="font-mono text-[11px] font-semibold text-[#1E3A8A]">SAVEPOINT before_room_transfer</span>
                  <h3 className="font-display mt-1 text-xl font-bold text-[#18181B]">Transfer {transferMode.studentName}</h3>
                </div>
                <button onClick={() => setTransferMode(null)} className="rounded-xl p-2 text-[#71717A] hover:bg-[#F2EFE8]">
                  <X className="h-4 w-4" />
                </button>
              </div>

              <p className="mt-2 text-xs text-[#52525B]">
                Atomically checks out current room, inserts new allocation, and rolls back to SAVEPOINT if target room triggers fail.
              </p>

              <select
                value={transferTargetRoomId}
                onChange={(e) => setTransferTargetRoomId(e.target.value)}
                className="mt-4 w-full rounded-xl border border-[#D4D0C5] bg-white px-3.5 py-2.5 text-sm text-[#18181B] outline-none focus:border-[#1E3A8A]"
              >
                {data.rooms
                  .filter((r) => r.room_id !== transferMode.fromRoomId)
                  .map((r) => (
                    <option key={r.room_id} value={r.room_id}>
                      {r.hostel_name} · Room {r.room_number} ({r.room_status} · {r.available_beds} free · {formatINR(r.monthly_rent)})
                    </option>
                  ))}
              </select>

              <div className="mt-5 flex justify-end gap-2">
                <button
                  onClick={() => setTransferMode(null)}
                  className="rounded-xl px-4 py-2 text-xs font-semibold text-[#52525B] hover:bg-[#F2EFE8]"
                >
                  Cancel
                </button>
                <button
                  disabled={busy || !transferTargetRoomId}
                  onClick={handleTransfer}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E3A8A] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#172554] disabled:opacity-50"
                >
                  <Check className="h-3.5 w-3.5" />
                  Commit Transfer
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
