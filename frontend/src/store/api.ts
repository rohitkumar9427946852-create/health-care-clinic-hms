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
      prescriptions?: unknown[];
      invoices?: unknown[];
      expenses?: unknown[];
    }>('/bootstrap'),

  login: (identifier: string, password: string) =>
    fetch(`${API_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier, password }),
    })
      .then(async (res) => {
        const data = (await res.json()) as { ok?: boolean; user?: unknown; error?: string };
        return { ok: Boolean(res.ok && data.ok), user: data.user, error: data.error, networkError: false };
      })
      .catch(() => ({ ok: false, user: undefined, error: undefined, networkError: true })),

  requestOtp: (identifier: string) =>
    fetch(`${API_URL}/auth/request-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier }),
    })
      .then(async (res) => {
        const data = (await res.json()) as {
          ok?: boolean;
          smsSent?: boolean;
          otp?: string;
          maskedPhone?: string;
          error?: string;
        };
        return {
          ok: Boolean(res.ok && data.ok),
          smsSent: Boolean(data.smsSent),
          otp: data.otp,
          maskedPhone: data.maskedPhone,
          error: data.error,
          networkError: false,
        };
      })
      .catch(() => ({
        ok: false,
        smsSent: false,
        otp: undefined,
        maskedPhone: undefined,
        error: undefined,
        networkError: true,
      })),

  verifyOtp: (identifier: string, otp: string) =>
    fetch(`${API_URL}/auth/verify-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier, otp }),
    })
      .then(async (res) => {
        const data = (await res.json()) as { ok?: boolean; error?: string };
        return { ok: Boolean(res.ok && data.ok), error: data.error, networkError: false };
      })
      .catch(() => ({ ok: false, error: undefined, networkError: true })),

  registerUser: (user: unknown) =>
    fetch(`${API_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(user),
    })
      .then(async (res) => {
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          user?: unknown;
          error?: string;
        };
        return {
          ok: Boolean(res.ok && data.ok),
          user: data.user,
          error: data.error || (!res.ok ? `Registration failed (HTTP ${res.status})` : undefined),
          networkError: false,
        };
      })
      .catch(() => ({ ok: false, user: undefined, error: undefined, networkError: true })),

  resetPassword: (identifier: string, newPassword: string, otp?: string) =>
    fetch(`${API_URL}/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier, newPassword, otp }),
    })
      .then(async (res) => {
        const data = (await res.json()) as { ok?: boolean; error?: string };
        return { ok: Boolean(res.ok && data.ok), error: data.error, networkError: false };
      })
      .catch(() => ({ ok: false, error: undefined, networkError: true })),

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

  createPrescription: (rx: unknown) =>
    request('/prescriptions', { method: 'POST', body: JSON.stringify(rx) }),

  updatePrescription: (id: string, updates: unknown) =>
    request(`/prescriptions/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    }),

  createInvoice: (inv: unknown) =>
    request('/invoices', { method: 'POST', body: JSON.stringify(inv) }),

  updateInvoice: (id: string, updates: unknown) =>
    request(`/invoices/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    }),

  createExpense: (exp: unknown) =>
    request('/expenses', { method: 'POST', body: JSON.stringify(exp) }),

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
