import type { DashboardSnapshot, PipelineStep, SqlPreset, SystemInfo } from '../types';

export class ApiError extends Error {
  pipelineSteps?: PipelineStep[];
  statusCode: number;
  constructor(message: string, statusCode = 500, pipelineSteps?: PipelineStep[]) {
    super(message);
    this.statusCode = statusCode;
    this.pipelineSteps = pipelineSteps;
  }
}

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(options?.headers || {}) },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.ok === false) {
    throw new ApiError(data.error || `HTTP ${res.status}`, res.status, data.pipelineSteps);
  }
  return data as T;
}

export const api = {
  getDashboard: () => request<DashboardSnapshot>('/api/dashboard'),
  getSystemInfo: () => request<SystemInfo>('/api/system/info'),
  connectMysql: (payload: { host: string; port: number; user: string; password: string; database: string }) =>
    request<{ ok: boolean; engine: string; tablesCount: number }>('/api/system/mysql/connect', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  bootstrapMysql: (payload: { host: string; port: number; user: string; password: string }) =>
    request<{ ok: boolean; statementsExecuted: number; durationMs: number }>('/api/system/mysql/bootstrap', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  switchEngine: (engine: 'sqlite' | 'mysql') =>
    request<{ engine: string }>('/api/system/engine', {
      method: 'POST',
      body: JSON.stringify({ engine }),
    }),
  resetDb: () => request<{ ok: boolean }>('/api/system/reset', { method: 'POST' }),

  allocateRoom: (student_id: number, room_id: number) =>
    request<{ ok: boolean; message: string; durationMs: number; pipelineSteps: PipelineStep[]; sql: string }>(
      '/api/rooms/allocate',
      { method: 'POST', body: JSON.stringify({ student_id, room_id }) }
    ),
  transferRoom: (student_id: number, room_id: number) =>
    request<{ ok: boolean; message: string; durationMs: number; pipelineSteps: PipelineStep[] }>(
      '/api/rooms/transfer',
      { method: 'POST', body: JSON.stringify({ student_id, room_id }) }
    ),
  vacateAllocation: (allocation_id: number) =>
    request<{ ok: boolean; message: string; durationMs: number }>('/api/rooms/vacate', {
      method: 'POST',
      body: JSON.stringify({ allocation_id }),
    }),
  setRoomStatus: (room_id: number, room_status: 'AVAILABLE' | 'MAINTENANCE') =>
    request<{ ok: boolean; durationMs: number }>(`/api/rooms/${room_id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ room_status }),
    }),

  createStudent: (payload: Record<string, unknown>) =>
    request<{ ok: boolean; student_id: number; durationMs: number }>('/api/students', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getStudentFeeSummary: (student_id: number) =>
    request<{ summary: Record<string, unknown>; history: Record<string, unknown>[] }>(`/api/students/${student_id}/fee-summary`),

  recordPayment: (payload: {
    student_id: number;
    fee_type: string;
    amount: number;
    payment_method: string;
    transaction_reference?: string;
  }) =>
    request<{ ok: boolean; payment_id: number; transaction_reference: string; durationMs: number; pipelineSteps: PipelineStep[] }>(
      '/api/payments',
      { method: 'POST', body: JSON.stringify(payload) }
    ),
  settlePayment: (payment_id: number, payment_status: 'PAID' | 'PENDING' | 'FAILED', payment_method?: string) =>
    request<{ ok: boolean; durationMs: number }>(`/api/payments/${payment_id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ payment_status, payment_method }),
    }),

  subscribeMess: (payload: {
    student_id: number;
    plan_id: number;
    months: number;
    record_payment: boolean;
    payment_method: string;
  }) =>
    request<{ ok: boolean; subscription_id: number; durationMs: number }>('/api/mess/subscribe', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateMessSubscription: (id: number, subscription_status: 'ACTIVE' | 'EXPIRED' | 'CANCELLED') =>
    request<{ ok: boolean }>(`/api/mess/subscriptions/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ subscription_status }),
    }),

  createComplaint: (payload: {
    student_id: number;
    complaint_category: string;
    subject: string;
    description: string;
    priority: string;
  }) =>
    request<{ ok: boolean; complaint_id: number; durationMs: number }>('/api/complaints', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateComplaint: (id: number, payload: { complaint_status: string; resolution_notes?: string }) =>
    request<{ ok: boolean; complaint: Record<string, unknown>; durationMs: number }>(`/api/complaints/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  adminLogin: (email: string, password: string) =>
    request<{ ok: boolean; admin: { admin_id: number; admin_name: string; email: string } }>('/api/auth/admin-login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  getSqlPresets: () => request<{ presets: SqlPreset[]; masterSqlPreview: string }>('/api/sql/presets'),
  executeSql: (sql: string) =>
    request<{
      ok: boolean;
      engine: string;
      columns: string[];
      rows: Record<string, unknown>[];
      rowCount: number;
      durationMs: number;
      executedSql: string;
    }>('/api/sql/execute', { method: 'POST', body: JSON.stringify({ sql }) }),
};
