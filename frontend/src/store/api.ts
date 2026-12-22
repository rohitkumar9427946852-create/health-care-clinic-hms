/**
 * Frontend REST API + Live SSE Sync Client
 * Automatically connects to Health Care Clinic Backend (MongoDB Atlas).
 * Set VITE_API_URL in frontend/.env when deploying live (e.g., Render/Railway).
 */

const envObj = (import.meta as unknown as { env?: { VITE_API_URL?: string; PROD?: boolean } }).env;

export const API_URL: string =
  envObj?.VITE_API_URL || (envObj?.PROD ? '/api' : 'http://localhost:4000/api');

async function request<T>(path: string, options?: RequestInit): Promise<T | null> {
  try {
    const res = await fetch(`${API_URL}${path}`, {
      headers: { 'Content-Type': 'application/json', ...(options?.headers || {}) },
      ...options,
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export const hmsApi = {
  bootstrap: () =>
    request<{
      database: 'mongodb' | 'json';
      doctors: unknown[];
      appointments: unknown[];
      leads: unknown[];
      reports: unknown[];
      feedback: unknown[];
      settings: Record<string, unknown> | null;
      users: unknown[];
      attendance?: unknown[];
      otSchedule?: unknown[];
      salaries?: unknown[];
    }>('/bootstrap'),

  registerUser: (user: unknown) =>
    request('/auth/register', { method: 'POST', body: JSON.stringify(user) }),

  resetPassword: (identifier: string, newPassword: string) =>
    request('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ identifier, newPassword }),
    }),

  updateUser: (id: string, updates: unknown) =>
    request(`/users/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(updates) }),

  createDoctor: (doc: unknown) =>
    request('/doctors', { method: 'POST', body: JSON.stringify(doc) }),

  updateDoctor: (id: string, updates: unknown) =>
    request(`/doctors/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(updates) }),

  createAppointment: (apt: unknown) =>
    request('/appointments', { method: 'POST', body: JSON.stringify(apt) }),

  updateAppointment: (id: string, updates: unknown) =>
    request(`/appointments/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    }),

  createLead: (lead: unknown) =>
    request('/leads', { method: 'POST', body: JSON.stringify(lead) }),

  updateLead: (id: string, updates: unknown) =>
    request(`/leads/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(updates) }),

  createReport: (report: unknown) =>
    request('/reports', { method: 'POST', body: JSON.stringify(report) }),

  updateReport: (id: string, updates: unknown) =>
    request(`/reports/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(updates) }),

  createFeedback: (entry: unknown) =>
    request('/feedback', { method: 'POST', body: JSON.stringify(entry) }),

  updateSettings: (updates: unknown) =>
    request('/settings', { method: 'PATCH', body: JSON.stringify(updates) }),

  upsertAttendance: (entry: unknown) =>
    request('/attendance', { method: 'POST', body: JSON.stringify(entry) }),

  updateAttendance: (id: string, updates: unknown) =>
    request(`/attendance/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    }),

  createOT: (item: unknown) =>
    request('/ot-schedule', { method: 'POST', body: JSON.stringify(item) }),

  updateOT: (id: string, updates: unknown) =>
    request(`/ot-schedule/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    }),

  updateSalary: (userId: string, updates: unknown) =>
    request(`/salaries/${encodeURIComponent(userId)}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    }),

  subscribeLive: (onUpdate: (resource?: string) => void, onStatus?: (connected: boolean, mode?: string) => void) => {
    let source: EventSource | null = null;
    try {
      source = new EventSource(`${API_URL}/events`);
      source.addEventListener('connected', (ev) => {
        try {
          const data = JSON.parse((ev as MessageEvent).data);
          onStatus?.(true, data.mode);
        } catch {
          onStatus?.(true);
        }
      });
      source.addEventListener('data_updated', (ev) => {
        try {
          const data = JSON.parse((ev as MessageEvent).data);
          onUpdate(data.resource);
        } catch {
          onUpdate();
        }
      });
      source.onerror = () => {
        onStatus?.(false);
      };
    } catch {
      onStatus?.(false);
    }
    return () => {
      source?.close();
    };
  },
};
