import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  Appointment,
  AppointmentStatus,
  AttendanceRecord,
  AutomationLog,
  AutomationRule,
  ClinicSettings,
  Doctor,
  DoctorStatus,
  ExpenseRecord,
  FeedbackEntry,
  Invoice,
  LeadRecord,
  LeadStage,
  MedicalReport,
  OTScheduleItem,
  OTStatus,
  Prescription,
  SalaryRecord,
  UserProfile,
  UserRole,
} from '../types';
import {
  INITIAL_APPOINTMENTS,
  INITIAL_ATTENDANCE,
  INITIAL_AUTOMATION_LOGS,
  INITIAL_AUTOMATION_RULES,
  INITIAL_CLINIC_SETTINGS,
  INITIAL_DOCTORS,
  INITIAL_FEEDBACK,
  INITIAL_LEADS,
  INITIAL_OT_SCHEDULE,
  INITIAL_REPORTS,
  INITIAL_SALARIES,
  INITIAL_USERS,
} from '../data/clinicData';
import { generateId, getUserUniqueId, normalizePhoneE164, todayIso } from '../utils';
import { hmsApi } from './api';

interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  variant: 'success' | 'info' | 'warning' | 'error';
}

interface PersistedState {
  users: UserProfile[];
  doctors: Doctor[];
  appointments: Appointment[];
  leads: LeadRecord[];
  reports: MedicalReport[];
  feedback: FeedbackEntry[];
  automationRules: AutomationRule[];
  automationLogs: AutomationLog[];
  attendance: AttendanceRecord[];
  otSchedule: OTScheduleItem[];
  salaries: SalaryRecord[];
  prescriptions: Prescription[];
  invoices: Invoice[];
  expenses: ExpenseRecord[];
  settings: ClinicSettings;
  darkMode: boolean;
}

const STORAGE_KEY = 'healthcare_clinic_hms_state_v3';
const SESSION_KEY = 'healthcare_clinic_current_user_v3';
const LEGACY_KEYS = [
  'carepulse_hms_state_v1',
  'carepulse_hms_current_user_v1',
  'healthcare_clinic_hms_state_v2',
  'healthcare_clinic_current_user_v2',
];

const defaultPersistedState = (): PersistedState => ({
  users: INITIAL_USERS,
  doctors: INITIAL_DOCTORS,
  appointments: INITIAL_APPOINTMENTS,
  leads: INITIAL_LEADS,
  reports: INITIAL_REPORTS,
  feedback: INITIAL_FEEDBACK,
  automationRules: INITIAL_AUTOMATION_RULES,
  automationLogs: INITIAL_AUTOMATION_LOGS,
  attendance: INITIAL_ATTENDANCE,
  otSchedule: INITIAL_OT_SCHEDULE,
  salaries: INITIAL_SALARIES,
  prescriptions: [],
  invoices: [],
  expenses: [],
  settings: INITIAL_CLINIC_SETTINGS,
  darkMode: true,
});

function loadState(): PersistedState {
  try {
    LEGACY_KEYS.forEach((k) => {
      localStorage.removeItem(k);
      sessionStorage.removeItem(k);
    });
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultPersistedState();
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    const defaults = defaultPersistedState();
    return {
      ...defaults,
      ...parsed,
      users: Array.isArray(parsed.users) && parsed.users.length ? parsed.users : defaults.users,
      attendance: Array.isArray(parsed.attendance) && parsed.attendance.length ? parsed.attendance : defaults.attendance,
      otSchedule: Array.isArray(parsed.otSchedule) && parsed.otSchedule.length ? parsed.otSchedule : defaults.otSchedule,
      salaries: Array.isArray(parsed.salaries) && parsed.salaries.length ? parsed.salaries : defaults.salaries,
      prescriptions: Array.isArray(parsed.prescriptions) ? parsed.prescriptions : [],
      invoices: Array.isArray(parsed.invoices) ? parsed.invoices : [],
      expenses: Array.isArray(parsed.expenses) ? parsed.expenses : [],
    };
  } catch {
    return defaultPersistedState();
  }
}

interface HMSContextValue {
  currentUser: UserProfile | null;
  users: UserProfile[];
  doctors: Doctor[];
  appointments: Appointment[];
  leads: LeadRecord[];
  reports: MedicalReport[];
  feedback: FeedbackEntry[];
  automationRules: AutomationRule[];
  automationLogs: AutomationLog[];
  attendance: AttendanceRecord[];
  otSchedule: OTScheduleItem[];
  salaries: SalaryRecord[];
  prescriptions: Prescription[];
  invoices: Invoice[];
  expenses: ExpenseRecord[];
  settings: ClinicSettings;
  darkMode: boolean;
  liveDbStatus: 'mongodb' | 'json' | 'offline';
  toasts: ToastMessage[];
  notify: (title: string, description?: string, variant?: ToastMessage['variant']) => void;
  dismissToast: (id: string) => void;
  toggleDarkMode: () => void;
  login: (email: string, password: string, remember?: boolean) => Promise<{ ok: boolean; error?: string }>;
  register: (data: Omit<UserProfile, 'id' | 'createdAt' | 'lastLoginAt' | 'avatarColor'>) => Promise<{
    ok: boolean;
    error?: string;
  }>;
  accountExists: (identifier: string) => boolean;
  resetPassword: (identifier: string, newPassword: string, otp?: string) => { ok: boolean; error?: string };
  logout: () => void;
  updateProfile: (updates: Partial<UserProfile>) => void;
  addDoctor: (doctor: Omit<Doctor, 'id' | 'rating' | 'reviewCount' | 'avatarInitials' | 'avatarGradient'>) => void;
  updateDoctor: (doctorId: string, updates: Partial<Doctor>) => void;
  updateDoctorStatus: (doctorId: string, status: DoctorStatus) => void;
  addAppointment: (
    apt: Omit<
      Appointment,
      | 'id'
      | 'calendarSynced'
      | 'calendarEventId'
      | 'sheetSynced'
      | 'reminder24hSent'
      | 'reminder2hSent'
      | 'followUpSent'
      | 'reviewRequested'
      | 'createdAt'
    >
  ) => Appointment | null;
  updateAppointmentStatus: (id: string, status: AppointmentStatus) => void;
  forwardAppointment: (aptId: string, targetDoctorId: string, forwardNote?: string) => void;
  triggerReminder: (id: string, kind: '24h' | '2h' | 'followup' | 'review') => void;
  addLead: (lead: Omit<LeadRecord, 'id' | 'sheetRowNumber' | 'createdAt'>) => LeadRecord;
  updateLeadStage: (id: string, stage: LeadStage) => void;
  addReport: (report: Omit<MedicalReport, 'id' | 'whatsappNotified'>) => void;
  notifyReportWhatsapp: (id: string) => void;
  addFeedback: (entry: Omit<FeedbackEntry, 'id' | 'createdAt'>) => void;
  toggleAutomationRule: (id: string) => void;
  addAutomationLog: (log: Omit<AutomationLog, 'id' | 'timestamp'>) => void;
  updateSettings: (updates: Partial<ClinicSettings>) => void;
  punchAttendance: (kind: 'in' | 'out') => void;
  addOTItem: (item: Omit<OTScheduleItem, 'id'>) => void;
  updateOTStatus: (id: string, status: OTStatus) => void;
  updateSalary: (userId: string, updates: Partial<SalaryRecord>) => void;
  markAppointmentPaid: (aptId: string) => void;
  addPrescription: (rx: Omit<Prescription, 'id'>) => Prescription;
  markFollowUpSent: (rxId: string) => void;
  addInvoice: (inv: Omit<Invoice, 'id'>) => Invoice;
  markInvoicePaid: (invId: string) => void;
  addExpense: (exp: Omit<ExpenseRecord, 'id'>) => void;
  registerPatientByAdmin: (data: {
    name: string;
    phone: string;
    email?: string;
    gender?: 'Male' | 'Female' | 'Other';
    bloodGroup?: string;
    address?: string;
    emergencyContact?: string;
    medicalNotes?: string;
  }) => UserProfile;
  resetDemoData: () => void;
}

const HMSContext = createContext<HMSContextValue | null>(null);

const ROLE_COLORS: Record<UserRole, string> = {
  admin: 'bg-teal-600',
  doctor: 'bg-emerald-600',
  patient: 'bg-sky-600',
  staff: 'bg-violet-600',
};

const DOC_GRADIENTS = [
  'from-teal-500 to-emerald-600',
  'from-sky-500 to-blue-600',
  'from-indigo-500 to-violet-600',
  'from-rose-500 to-red-600',
  'from-amber-500 to-orange-500',
  'from-cyan-500 to-teal-600',
];

export const HMSProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<PersistedState>(loadState);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(() => {
    try {
      const savedId = localStorage.getItem(SESSION_KEY) || sessionStorage.getItem(SESSION_KEY);
      if (!savedId) return null;
      const loaded = loadState();
      return loaded.users.find((u) => u.id === savedId) || null;
    } catch {
      return null;
    }
  });
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [liveDbStatus, setLiveDbStatus] = useState<'mongodb' | 'json' | 'offline'>('offline');

  const dedupeById = <T extends { id: string }>(items: T[]): T[] => {
    const seen = new Set<string>();
    return items.filter((item) => {
      if (!item?.id || seen.has(item.id)) return false;
      seen.add(item.id);
      return true;
    });
  };

  // Pull latest state from backend API (MongoDB Atlas) & keep synced in real time via SSE
  const syncFromBackend = useCallback(async () => {
    const data = await hmsApi.bootstrap();
    if (!data) {
      setLiveDbStatus('offline');
      return;
    }
    setLiveDbStatus(data.database);
    setState((prev) => ({
      ...prev,
      doctors:
        Array.isArray(data.doctors) && data.doctors.length
          ? dedupeById(
              (data.doctors as Doctor[]).map((d) => ({
                ...prev.doctors.find((p) => p.id === d.id),
                ...d,
              }))
            )
          : prev.doctors,
      appointments:
        Array.isArray(data.appointments) && data.appointments.length
          ? dedupeById(data.appointments as Appointment[])
          : prev.appointments,
      leads:
        Array.isArray(data.leads) && data.leads.length
          ? dedupeById(data.leads as LeadRecord[])
          : prev.leads,
      reports:
        Array.isArray(data.reports) && data.reports.length
          ? dedupeById(data.reports as MedicalReport[])
          : prev.reports,
      feedback:
        Array.isArray(data.feedback) && data.feedback.length
          ? dedupeById(data.feedback as FeedbackEntry[])
          : prev.feedback,
      users:
        Array.isArray(data.users) && data.users.length
          ? dedupeById(
              (data.users as UserProfile[]).map((u) => ({
                ...prev.users.find((p) => p.id === u.id),
                ...u,
              }))
            )
          : prev.users,
      settings: data.settings
        ? {
            ...prev.settings,
            ...(data.settings as Partial<ClinicSettings>),
            clinicName: 'Health Care Clinic',
          }
        : { ...prev.settings, clinicName: 'Health Care Clinic' },
      attendance:
        Array.isArray(data.attendance) && data.attendance.length
          ? dedupeById(data.attendance as AttendanceRecord[])
          : prev.attendance,
      otSchedule:
        Array.isArray(data.otSchedule) && data.otSchedule.length
          ? dedupeById(data.otSchedule as OTScheduleItem[])
          : prev.otSchedule,
      salaries:
        Array.isArray(data.salaries) && data.salaries.length
          ? prev.salaries.map((local) => {
              const remote = (data.salaries as SalaryRecord[]).find((r) => r.userId === local.userId);
              return remote ? { ...local, ...remote } : local;
            })
          : prev.salaries,
      prescriptions: Array.isArray(data.prescriptions)
        ? dedupeById(data.prescriptions as Prescription[])
        : prev.prescriptions,
      invoices: Array.isArray(data.invoices)
        ? dedupeById(data.invoices as Invoice[])
        : prev.invoices,
      expenses: Array.isArray(data.expenses)
        ? dedupeById(data.expenses as ExpenseRecord[])
        : prev.expenses,
    }));
  }, []);

  useEffect(() => {
    void syncFromBackend();
    const unsub = hmsApi.subscribeLive(
      () => {
        void syncFromBackend();
      },
      (connected, mode) => {
        if (!connected) setLiveDbStatus('offline');
        else if (mode === 'mongodb' || mode === 'json') setLiveDbStatus(mode);
      }
    );
    return unsub;
  }, [syncFromBackend]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  useEffect(() => {
    const root = document.documentElement;
    if (state.darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [state.darkMode]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (title: string, description?: string, variant: ToastMessage['variant'] = 'success') => {
      const id = generateId('toast');
      setToasts((prev) => [...prev.slice(-3), { id, title, description, variant }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    []
  );

  const toggleDarkMode = useCallback(() => {
    setState((prev) => ({ ...prev, darkMode: !prev.darkMode }));
  }, []);

  const login = useCallback(
    async (identifier: string, password: string, remember = true) => {
      // 1) Try secure server-side scrypt authentication first
      const apiRes = await hmsApi.login(identifier, password);
      if (!apiRes.networkError) {
        if (!apiRes.ok || !apiRes.user) {
          return { ok: false, error: apiRes.error || 'Invalid credentials. Please try again.' };
        }
        const authed = apiRes.user as UserProfile;
        const updatedUser: UserProfile = {
          ...authed,
          password: '',
          lastLoginAt: new Date().toISOString(),
        };
        setState((prev) => ({
          ...prev,
          users: prev.users.some((u) => u.id === updatedUser.id)
            ? prev.users.map((u) => (u.id === updatedUser.id ? { ...u, ...updatedUser } : u))
            : [updatedUser, ...prev.users],
        }));
        setCurrentUser(updatedUser);
        if (remember) {
          localStorage.setItem(SESSION_KEY, updatedUser.id);
          sessionStorage.removeItem(SESSION_KEY);
        } else {
          sessionStorage.setItem(SESSION_KEY, updatedUser.id);
          localStorage.removeItem(SESSION_KEY);
        }
        return { ok: true };
      }

      // 2) Offline fallback if backend is unreachable
      const cleaned = identifier.trim().toLowerCase();
      const cleanedUpper = identifier.trim().toUpperCase();
      const digits = identifier.replace(/\D/g, '');
      const last10 = digits.length >= 10 && !cleaned.startsWith('hcc-') ? digits.slice(-10) : '';

      let found = state.users.find(
        (u) =>
          (u.email || '').toLowerCase() === cleaned ||
          getUserUniqueId(u).toUpperCase() === cleanedUpper ||
          u.id.toUpperCase() === cleanedUpper
      );

      if (!found && last10) {
        const phoneMatches = state.users.filter((u) => {
          const userDigits = (u.phone || '').replace(/\D/g, '');
          return userDigits.endsWith(last10);
        });
        if (phoneMatches.length > 1) {
          return {
            ok: false,
            error:
              'Multiple accounts share this mobile number. Please sign in using your Email or Unique ID (e.g., HCC-PT-xxxx / HCC-DOC-001) to keep each profile private.',
          };
        }
        found = phoneMatches[0];
      }

      if (!found) {
        return {
          ok: false,
          error: 'No account found with this Unique ID, email, or mobile number.',
        };
      }
      if (found.password !== password) {
        return { ok: false, error: 'Incorrect password. Please try again.' };
      }
      const updatedUser: UserProfile = { ...found, lastLoginAt: new Date().toISOString() };
      setState((prev) => ({
        ...prev,
        users: prev.users.map((u) => (u.id === found.id ? updatedUser : u)),
      }));
      setCurrentUser(updatedUser);
      if (remember) {
        localStorage.setItem(SESSION_KEY, updatedUser.id);
        sessionStorage.removeItem(SESSION_KEY);
      } else {
        sessionStorage.setItem(SESSION_KEY, updatedUser.id);
        localStorage.removeItem(SESSION_KEY);
      }
      return { ok: true };
    },
    [state.users]
  );

  const register = useCallback(
    async (data: Omit<UserProfile, 'id' | 'createdAt' | 'lastLoginAt' | 'avatarColor'>) => {
      const cleanedEmail = data.email.trim().toLowerCase();
      const safeRole: UserRole =
        data.role === 'doctor' || data.role === 'staff' ? data.role : 'patient';
      const newUser: UserProfile = {
        ...data,
        name: data.name.trim(),
        role: safeRole,
        email: cleanedEmail,
        phone: normalizePhoneE164(data.phone) || data.phone,
        id: `usr-${Date.now().toString(36)}-${Math.floor(100 + Math.random() * 900)}`,
        uniqueCode: `HCC-${
          safeRole === 'doctor' ? 'DOC' : safeRole === 'staff' ? 'STF' : 'PT'
        }-${Math.floor(1000 + Math.random() * 9000)}`,
        avatarColor: ROLE_COLORS[safeRole],
        createdAt: todayIso(),
        lastLoginAt: new Date().toISOString(),
      };

      // Always verify & persist to MongoDB first — never fake a successful signup!
      const apiRes = await hmsApi.registerUser(newUser);
      if (!apiRes.networkError) {
        if (!apiRes.ok || !apiRes.user) {
          return {
            ok: false,
            error: apiRes.error || 'Could not create account in database. Please try again.',
          };
        }
        const savedUser: UserProfile = { ...(apiRes.user as UserProfile), password: '' };
        setState((prev) => ({
          ...prev,
          users: [savedUser, ...prev.users.filter((u) => u.id !== savedUser.id)],
        }));
        localStorage.setItem(SESSION_KEY, savedUser.id);
        sessionStorage.removeItem(SESSION_KEY);
        setCurrentUser(savedUser);
        return { ok: true };
      }

      // Offline fallback ONLY if server is completely unreachable
      if (cleanedEmail && state.users.some((u) => (u.email || '').toLowerCase() === cleanedEmail)) {
        return {
          ok: false,
          error: 'An account with this email already exists. Please Sign In or use Forgot Password.',
        };
      }
      setState((prev) => ({ ...prev, users: [newUser, ...prev.users] }));
      localStorage.setItem(SESSION_KEY, newUser.id);
      sessionStorage.removeItem(SESSION_KEY);
      setCurrentUser({ ...newUser, password: '' });
      return { ok: true };
    },
    [state.users]
  );

  const accountExists = useCallback(
    (identifier: string) => {
      const cleaned = identifier.trim().toLowerCase();
      const digits = identifier.replace(/\D/g, '');
      const last10 = digits.length >= 10 ? digits.slice(-10) : '';
      return state.users.some((u) => {
        if ((u.email || '').toLowerCase() === cleaned) return true;
        if (getUserUniqueId(u).toLowerCase() === cleaned) return true;
        if (last10) {
          const userDigits = (u.phone || '').replace(/\D/g, '');
          if (userDigits.endsWith(last10)) return true;
        }
        return false;
      });
    },
    [state.users]
  );

  const resetPassword = useCallback(
    (identifier: string, newPassword: string, otp?: string) => {
      const cleaned = identifier.trim().toLowerCase();
      const digits = identifier.replace(/\D/g, '');
      const last10 = digits.length >= 10 ? digits.slice(-10) : '';
      const found = state.users.find((u) => {
        if ((u.email || '').toLowerCase() === cleaned) return true;
        if (getUserUniqueId(u).toLowerCase() === cleaned) return true;
        if (last10) {
          const userDigits = (u.phone || '').replace(/\D/g, '');
          if (userDigits.endsWith(last10)) return true;
        }
        return false;
      });
      if (!found) {
        return {
          ok: false,
          error: 'No account found with this mobile number, email, or Unique ID.',
        };
      }
      if (newPassword.length < 6) {
        return { ok: false, error: 'Password must be at least 6 characters.' };
      }
      setState((prev) => ({
        ...prev,
        users: prev.users.map((u) => (u.id === found.id ? { ...u, password: newPassword } : u)),
      }));
      void hmsApi.resetPassword(identifier, newPassword, otp);
      notify('Password updated', 'Please sign in with your new password.', 'success');
      return { ok: true };
    },
    [state.users, notify]
  );

  const logout = useCallback(() => {
    setCurrentUser(null);
    localStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(SESSION_KEY);
    window.history.replaceState({ section: 'dashboard' }, '', '#dashboard');
  }, []);

  const updateProfile = useCallback(
    (updates: Partial<UserProfile>) => {
      if (!currentUser) return;
      const updated = { ...currentUser, ...updates };
      setCurrentUser(updated);
      setState((prev) => ({
        ...prev,
        users: prev.users.map((u) => (u.id === updated.id ? updated : u)),
      }));
      void hmsApi.updateUser(updated.id, updates);
      notify('Profile details saved', 'Updated info will auto-fill future bookings & reports.', 'success');
    },
    [currentUser, notify]
  );

  const addDoctor = useCallback(
    (doc: Omit<Doctor, 'id' | 'rating' | 'reviewCount' | 'avatarInitials' | 'avatarGradient'>) => {
      const dup = state.doctors.some(
        (d) =>
          d.name.trim().toLowerCase() === doc.name.trim().toLowerCase() &&
          d.specialty.trim().toLowerCase() === doc.specialty.trim().toLowerCase()
      );
      if (dup) {
        notify('Doctor already exists', `${doc.name} is already listed in Doctors Directory.`, 'warning');
        return;
      }
      const parts = doc.name.replace(/^Dr\.\s*/i, '').trim().split(/\s+/);
      const initials = parts.map((p) => p[0]?.toUpperCase() || '').join('').slice(0, 2) || 'DR';
      const newDoc: Doctor = {
        ...doc,
        id: generateId('doc'),
        rating: 5.0,
        reviewCount: 0,
        avatarInitials: initials,
        avatarGradient: DOC_GRADIENTS[state.doctors.length % DOC_GRADIENTS.length],
      };
      setState((prev) => ({ ...prev, doctors: [...prev.doctors, newDoc] }));
      void hmsApi.createDoctor(newDoc);
      notify('Doctor profile added', `${newDoc.name} is now bookable in Appointments & WhatsApp Bot.`, 'success');
    },
    [state.doctors.length, notify]
  );

  const updateDoctor = useCallback(
    (doctorId: string, updates: Partial<Doctor>) => {
      setState((prev) => ({
        ...prev,
        doctors: prev.doctors.map((d) => {
          if (d.id !== doctorId) return d;
          const nextName = updates.name || d.name;
          const parts = nextName.replace(/^Dr\.\s*/i, '').trim().split(/\s+/);
          const initials = parts.map((p) => p[0]?.toUpperCase() || '').join('').slice(0, 2) || d.avatarInitials;
          return { ...d, ...updates, avatarInitials: initials };
        }),
      }));
      void hmsApi.updateDoctor(doctorId, updates);
      notify('Doctor details saved', 'Updated info is synced live across all devices.', 'success');
    },
    [notify]
  );

  const updateDoctorStatus = useCallback(
    (doctorId: string, status: DoctorStatus) => {
      setState((prev) => ({
        ...prev,
        doctors: prev.doctors.map((d) => (d.id === doctorId ? { ...d, status } : d)),
      }));
      void hmsApi.updateDoctor(doctorId, { status });
      notify('Availability updated', `Doctor status set to ${status}.`, 'info');
    },
    [notify]
  );

  const addAppointment = useCallback(
    (
      apt: Omit<
        Appointment,
        | 'id'
        | 'calendarSynced'
        | 'calendarEventId'
        | 'sheetSynced'
        | 'reminder24hSent'
        | 'reminder2hSent'
        | 'followUpSent'
        | 'reviewRequested'
        | 'createdAt'
      >
    ): Appointment | null => {
      const sameDayDocs = state.appointments.filter(
        (a) => a.doctorId === apt.doctorId && a.date === apt.date && a.status !== 'Cancelled'
      );
      const slotTaken = sameDayDocs.some((a) => a.timeSlot === apt.timeSlot);
      if (slotTaken) {
        notify(
          'Slot already booked',
          `${apt.doctorName} (${apt.timeSlot}) is already reserved on ${apt.date}. Please choose another slot.`,
          'warning'
        );
        return null;
      }
      const maxSerial = sameDayDocs.reduce((m, a, i) => Math.max(m, a.serialNo || i + 1), 0);
      const nextSerial = maxSerial + 1;

      const newApt: Appointment = {
        ...apt,
        patientPhone: normalizePhoneE164(apt.patientPhone) || apt.patientPhone,
        id: generateId('APT'),
        serialNo: nextSerial,
        calendarSynced: true,
        calendarEventId: `gcal_${Math.floor(10000 + Math.random() * 89999)}`,
        sheetSynced: true,
        reminder24hSent: false,
        reminder2hSent: false,
        followUpSent: false,
        reviewRequested: false,
        createdAt: todayIso(),
      };
      const logEntry: AutomationLog = {
        id: generateId('log'),
        timestamp: 'Just now',
        workflow: apt.source === 'WhatsApp Bot' ? 'WhatsApp 24/7 Booking' : 'Appointment Sync',
        channel: 'Google Calendar',
        recipient: `${newApt.patientName} (${newApt.patientPhone})`,
        summary: `Event "${newApt.doctorName} — ${newApt.timeSlot}" synced & logged to Google Sheets.`,
        status: 'Synced',
      };
      setState((prev) => ({
        ...prev,
        appointments: [newApt, ...prev.appointments],
        automationLogs: [logEntry, ...prev.automationLogs],
        automationRules: prev.automationRules.map((r) =>
          r.id === 'rule-1' ? { ...r, runsCount: r.runsCount + 1, lastRunAt: 'Just now' } : r
        ),
      }));
      void hmsApi.createAppointment(newApt);
      notify(
        `Appointment booked — Token #${String(nextSerial).padStart(2, '0')}`,
        `${newApt.id} • ${newApt.timeSlot} with ${newApt.doctorName}`,
        'success'
      );
      return newApt;
    },
    [state.appointments, notify]
  );

  const updateAppointmentStatus = useCallback(
    (id: string, status: AppointmentStatus) => {
      setState((prev) => {
        const target = prev.appointments.find((a) => a.id === id);
        const updatedAppointments = prev.appointments.map((a) => (a.id === id ? { ...a, status } : a));
        const extraLogs: AutomationLog[] =
          target && status === 'Completed'
            ? [
                {
                  id: generateId('log'),
                  timestamp: 'Just now',
                  workflow: 'Post-Visit Follow-Up',
                  channel: 'WhatsApp',
                  recipient: `${target.patientName} (${target.patientPhone})`,
                  summary: 'Scheduled post-visit check-in & Google Review link (+2h Wait node).',
                  status: 'Scheduled',
                },
              ]
            : [];
        return {
          ...prev,
          appointments: updatedAppointments,
          automationLogs: [...extraLogs, ...prev.automationLogs],
        };
      });
      void hmsApi.updateAppointment(id, { status });
      notify(
        `Appointment marked ${status}`,
        status === 'Completed' ? 'Post-visit follow-up & review workflow queued.' : undefined,
        'info'
      );
    },
    [notify]
  );

  const forwardAppointment = useCallback(
    (aptId: string, targetDoctorId: string, forwardNote?: string) => {
      const targetDoc = state.doctors.find((d) => d.id === targetDoctorId);
      const apt = state.appointments.find((a) => a.id === aptId);
      if (!targetDoc || !apt) return;
      if (apt.doctorId === targetDoctorId) {
        notify('Already assigned', `Patient is already assigned to ${targetDoc.name}.`, 'info');
        return;
      }
      const sameDayTarget = state.appointments.filter(
        (a) => a.doctorId === targetDoc.id && a.date === apt.date && a.status !== 'Cancelled'
      );
      const nextSerial = sameDayTarget.reduce((m, a, i) => Math.max(m, a.serialNo || i + 1), 0) + 1;
      const cleanNote = forwardNote?.trim();
      const combinedNote = [
        apt.notes || '',
        `Forwarded from ${apt.doctorName} → ${targetDoc.name}${cleanNote ? `: ${cleanNote}` : ''}`,
      ]
        .filter(Boolean)
        .join(' | ');

      const updates: Partial<Appointment> = {
        doctorId: targetDoc.id,
        doctorName: targetDoc.name,
        specialty: targetDoc.specialty,
        serialNo: nextSerial,
        consultationFee: targetDoc.fee,
        forwardedFromDoctorId: apt.doctorId,
        forwardedFromDoctorName: apt.doctorName,
        forwardedNote: cleanNote || undefined,
        notes: combinedNote,
      };

      setState((prev) => ({
        ...prev,
        appointments: prev.appointments.map((a) => (a.id === aptId ? { ...a, ...updates } : a)),
        automationLogs: [
          {
            id: generateId('log'),
            timestamp: 'Just now',
            workflow: 'Doctor Referral / Forward',
            channel: 'WhatsApp',
            recipient: `${apt.patientName} (${apt.patientPhone})`,
            summary: `Transferred from ${apt.doctorName} to ${targetDoc.name} (New Token #${String(nextSerial).padStart(2, '0')}).`,
            status: 'Synced',
          },
          ...prev.automationLogs,
        ],
      }));
      void hmsApi.updateAppointment(aptId, updates);
      notify(
        `Forwarded to ${targetDoc.name}`,
        `${apt.patientName} moved • New Token #${String(nextSerial).padStart(2, '0')}`,
        'success'
      );
    },
    [state.appointments, state.doctors, notify]
  );

  const triggerReminder = useCallback(
    (id: string, kind: '24h' | '2h' | 'followup' | 'review') => {
      const target = state.appointments.find((a) => a.id === id);
      if (!target) return;
      const labelMap = {
        '24h': '24h Reminder',
        '2h': '2h Reminder',
        followup: 'Post-Visit Follow-Up',
        review: 'Google Review Request',
      };
      setState((prev) => ({
        ...prev,
        appointments: prev.appointments.map((a) =>
          a.id === id
            ? {
                ...a,
                reminder24hSent: kind === '24h' ? true : a.reminder24hSent,
                reminder2hSent: kind === '2h' ? true : a.reminder2hSent,
                followUpSent: kind === 'followup' ? true : a.followUpSent,
                reviewRequested: kind === 'review' ? true : a.reviewRequested,
              }
            : a
        ),
        automationLogs: [
          {
            id: generateId('log'),
            timestamp: 'Just now',
            workflow: labelMap[kind],
            channel: 'WhatsApp',
            recipient: `${target.patientName} (${target.patientPhone})`,
            summary: `WhatsApp template "${labelMap[kind]}" triggered manually.`,
            status: 'Delivered',
          },
          ...prev.automationLogs,
        ],
        automationRules: prev.automationRules.map((r) =>
          (kind === '24h' || kind === '2h') && r.id === 'rule-2'
            ? { ...r, runsCount: r.runsCount + 1, lastRunAt: 'Just now' }
            : (kind === 'followup' || kind === 'review') && r.id === 'rule-3'
              ? { ...r, runsCount: r.runsCount + 1, lastRunAt: 'Just now' }
              : r
        ),
      }));
      void hmsApi.updateAppointment(id, {
        reminder24hSent: kind === '24h' ? true : target.reminder24hSent,
        reminder2hSent: kind === '2h' ? true : target.reminder2hSent,
        followUpSent: kind === 'followup' ? true : target.followUpSent,
        reviewRequested: kind === 'review' ? true : target.reviewRequested,
      });
      notify(`${labelMap[kind]} sent`, `Delivered via WhatsApp to ${target.patientName}.`, 'success');
    },
    [state.appointments, notify]
  );

  const addLead = useCallback(
    (lead: Omit<LeadRecord, 'id' | 'sheetRowNumber' | 'createdAt'>): LeadRecord => {
      const normPhone = normalizePhoneE164(lead.phone) || lead.phone;
      const digits = normPhone.replace(/\D/g, '');
      const l10 = digits.length >= 10 ? digits.slice(-10) : '';
      const existing = l10
        ? state.leads.find((l) => (l.phone || '').replace(/\D/g, '').endsWith(l10))
        : undefined;

      if (existing) {
        const updatedLead: LeadRecord = {
          ...existing,
          name: lead.name || existing.name,
          source: lead.source,
          interest: lead.interest || existing.interest,
          notes: lead.notes || existing.notes,
          lastContactedAt: todayIso(),
        };
        setState((prev) => ({
          ...prev,
          leads: prev.leads.map((l) => (l.id === existing.id ? updatedLead : l)),
        }));
        void hmsApi.updateLead(existing.id, {
          name: updatedLead.name,
          source: updatedLead.source,
          interest: updatedLead.interest,
          notes: updatedLead.notes,
          lastContactedAt: updatedLead.lastContactedAt,
        });
        notify('Duplicate prevented', `Updated existing lead for ${updatedLead.name}.`, 'info');
        return updatedLead;
      }

      const nextRow = Math.max(140, ...state.leads.map((l) => l.sheetRowNumber)) + 1;
      const newLead: LeadRecord = {
        ...lead,
        phone: normPhone,
        id: generateId('LD'),
        sheetRowNumber: nextRow,
        createdAt: todayIso(),
      };
      setState((prev) => ({
        ...prev,
        leads: [newLead, ...prev.leads],
        automationLogs: [
          {
            id: generateId('log'),
            timestamp: 'Just now',
            workflow: `${lead.source} Lead Capture`,
            channel: lead.source === 'Instagram DM' ? 'Instagram' : 'Website Form',
            recipient: `${newLead.name} (${newLead.phone})`,
            summary: `Captured lead → Row #${nextRow} appended to Google Sheet + welcome reply sent.`,
            status: 'Synced',
          },
          ...prev.automationLogs,
        ],
        automationRules: prev.automationRules.map((r) =>
          r.id === 'rule-4' ? { ...r, runsCount: r.runsCount + 1, lastRunAt: 'Just now' } : r
        ),
      }));
      void hmsApi.createLead(newLead);
      notify('Lead captured & synced', `Row #${nextRow} added to unified Google Sheets CRM.`, 'success');
      return newLead;
    },
    [state.leads, notify]
  );

  const updateLeadStage = useCallback(
    (id: string, stage: LeadStage) => {
      setState((prev) => ({
        ...prev,
        leads: prev.leads.map((l) => (l.id === id ? { ...l, stage, lastContactedAt: todayIso() } : l)),
      }));
      void hmsApi.updateLead(id, { stage, lastContactedAt: todayIso() });
      notify('Lead stage updated', `Moved to "${stage}".`, 'info');
    },
    [notify]
  );

  const addReport = useCallback(
    (report: Omit<MedicalReport, 'id' | 'whatsappNotified'>) => {
      const dup = state.reports.some(
        (r) =>
          r.title.trim().toLowerCase() === report.title.trim().toLowerCase() &&
          r.patientPhone.replace(/\D/g, '').slice(-10) ===
            report.patientPhone.replace(/\D/g, '').slice(-10) &&
          r.date === report.date
      );
      if (dup) {
        notify('Duplicate report prevented', `"${report.title}" already exists for this patient today.`, 'warning');
        return;
      }
      const newReport: MedicalReport = {
        ...report,
        id: generateId('RPT'),
        whatsappNotified: true,
      };
      setState((prev) => ({
        ...prev,
        reports: [newReport, ...prev.reports],
        automationLogs: [
          {
            id: generateId('log'),
            timestamp: 'Just now',
            workflow: 'Online Report Alert',
            channel: 'WhatsApp',
            recipient: `${newReport.patientName} (${newReport.patientPhone})`,
            summary: `Published "${newReport.title}" & sent portal login link.`,
            status: 'Delivered',
          },
          ...prev.automationLogs,
        ],
      }));
      void hmsApi.createReport(newReport);
      notify('Online report published', `${newReport.title} is now visible to the patient.`, 'success');
    },
    [notify]
  );

  const notifyReportWhatsapp = useCallback(
    (id: string) => {
      const report = state.reports.find((r) => r.id === id);
      if (!report) return;
      setState((prev) => ({
        ...prev,
        reports: prev.reports.map((r) => (r.id === id ? { ...r, whatsappNotified: true } : r)),
        automationLogs: [
          {
            id: generateId('log'),
            timestamp: 'Just now',
            workflow: 'Online Report Alert',
            channel: 'WhatsApp',
            recipient: `${report.patientName} (${report.patientPhone})`,
            summary: `Template "report_ready_alert_v1" sent for ${report.title}.`,
            status: 'Delivered',
          },
          ...prev.automationLogs,
        ],
      }));
      void hmsApi.updateReport(id, { whatsappNotified: true });
      notify('Patient notified on WhatsApp', `Link to "${report.title}" delivered.`, 'success');
    },
    [state.reports, notify]
  );

  const addFeedback = useCallback(
    (entry: Omit<FeedbackEntry, 'id' | 'createdAt'>) => {
      const dup = state.feedback.some(
        (f) =>
          f.patientEmail.toLowerCase() === entry.patientEmail.toLowerCase() &&
          f.doctorId === entry.doctorId &&
          f.comment.trim().toLowerCase() === entry.comment.trim().toLowerCase()
      );
      if (dup) {
        notify('Already submitted', 'Your feedback has already been recorded.', 'info');
        return;
      }
      const newEntry: FeedbackEntry = {
        ...entry,
        id: generateId('FB'),
        createdAt: todayIso(),
      };
      setState((prev) => {
        const nextFeedback = [newEntry, ...prev.feedback];
        const docFeedback = nextFeedback.filter((f) => f.doctorId === entry.doctorId);
        const avg = docFeedback.reduce((s, f) => s + f.rating, 0) / docFeedback.length;
        return {
          ...prev,
          feedback: nextFeedback,
          doctors: prev.doctors.map((d) =>
            d.id === entry.doctorId
              ? { ...d, rating: Number(avg.toFixed(1)), reviewCount: d.reviewCount + 1 }
              : d
          ),
        };
      });
      void hmsApi.createFeedback(newEntry);
      notify('Thank you for your feedback!', 'Your rating helps us improve care & transparency.', 'success');
    },
    [notify]
  );

  const toggleAutomationRule = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        automationRules: prev.automationRules.map((r) =>
          r.id === id ? { ...r, enabled: !r.enabled } : r
        ),
      }));
    },
    []
  );

  const addAutomationLog = useCallback((log: Omit<AutomationLog, 'id' | 'timestamp'>) => {
    setState((prev) => ({
      ...prev,
      automationLogs: [
        { ...log, id: generateId('log'), timestamp: 'Just now' },
        ...prev.automationLogs,
      ],
    }));
  }, []);

  const updateSettings = useCallback(
    (updates: Partial<ClinicSettings>) => {
      const lockedUpdates = { ...updates, clinicName: 'Health Care Clinic' };
      setState((prev) => ({ ...prev, settings: { ...prev.settings, ...lockedUpdates } }));
      void hmsApi.updateSettings(lockedUpdates);
      notify('Clinic settings updated', 'Changes saved to workspace.', 'success');
    },
    [notify]
  );

  const punchAttendance = useCallback(
    (kind: 'in' | 'out') => {
      if (!currentUser || currentUser.role === 'patient') return;
      const today = todayIso();
      const nowTime = new Date().toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      });
      const existing = (state.attendance || []).find(
        (a) => a.userId === currentUser.id && a.date === today
      );
      if (existing) {
        const nextEntry: AttendanceRecord = {
          ...existing,
          checkIn: kind === 'in' ? existing.checkIn || nowTime : existing.checkIn,
          checkOut: kind === 'out' ? nowTime : existing.checkOut,
          status: 'Present',
          hoursWorked:
            kind === 'out'
              ? Math.max(1, Number(((existing.hoursWorked || 6) + 1.5).toFixed(1)))
              : existing.hoursWorked || 1,
        };
        setState((prev) => ({
          ...prev,
          attendance: (prev.attendance || []).map((a) => (a.id === existing.id ? nextEntry : a)),
        }));
        void hmsApi.upsertAttendance(nextEntry);
      } else {
        const entry: AttendanceRecord = {
          id: generateId('ATT'),
          userId: currentUser.id,
          userName: currentUser.name,
          role: currentUser.role === 'staff' ? 'staff' : 'doctor',
          date: today,
          shift: 'Morning 9 AM–2 PM | Evening 3 PM–8 PM',
          checkIn: kind === 'in' ? nowTime : undefined,
          checkOut: kind === 'out' ? nowTime : undefined,
          hoursWorked: kind === 'in' ? 0.1 : 0,
          status: 'Present',
          notes: 'Punched via portal',
        };
        setState((prev) => ({ ...prev, attendance: [entry, ...(prev.attendance || [])] }));
        void hmsApi.upsertAttendance(entry);
      }
      notify(
        kind === 'in' ? 'Checked In!' : 'Checked Out!',
        `Attendance auto-saved for ${currentUser.name} at ${nowTime}.`,
        'success'
      );
    },
    [currentUser, state.attendance, notify]
  );

  const addOTItem = useCallback(
    (item: Omit<OTScheduleItem, 'id'>) => {
      const entry: OTScheduleItem = { ...item, id: generateId('OT') };
      setState((prev) => ({ ...prev, otSchedule: [entry, ...(prev.otSchedule || [])] }));
      void hmsApi.createOT(entry);
      notify('OT / Procedure saved', `${entry.procedure} assigned to ${entry.doctorName}.`, 'success');
    },
    [notify]
  );

  const updateOTStatus = useCallback(
    (id: string, status: OTStatus) => {
      setState((prev) => ({
        ...prev,
        otSchedule: (prev.otSchedule || []).map((o) => (o.id === id ? { ...o, status } : o)),
      }));
      void hmsApi.updateOT(id, { status });
      notify('OT status updated', `Marked as ${status} & saved.`, 'info');
    },
    [notify]
  );

  const updateSalary = useCallback(
    (userId: string, updates: Partial<SalaryRecord>) => {
      const current = (state.salaries || []).find((s) => s.userId === userId);
      const merged = current ? { ...current, ...updates } : { userId, ...updates };
      setState((prev) => ({
        ...prev,
        salaries: (prev.salaries || []).map((s) => (s.userId === userId ? { ...s, ...updates } : s)),
      }));
      void hmsApi.updateSalary(userId, merged);
      notify('Payroll saved', 'Salary record auto-saved permanently.', 'success');
    },
    [state.salaries, notify]
  );

  const markAppointmentPaid = useCallback(
    (aptId: string) => {
      setState((prev) => ({
        ...prev,
        appointments: prev.appointments.map((a) =>
          a.id === aptId ? { ...a, paymentStatus: 'Paid' } : a
        ),
      }));
      void hmsApi.updateAppointment(aptId, { paymentStatus: 'Paid' });
      notify('Payment verified', `${aptId} marked as Paid.`, 'success');
    },
    [notify]
  );

  const addPrescription = useCallback(
    (rx: Omit<Prescription, 'id'>): Prescription => {
      const created: Prescription = { ...rx, id: generateId('RX') };
      setState((prev) => ({ ...prev, prescriptions: [created, ...(prev.prescriptions || [])] }));
      void hmsApi.createPrescription(created);
      notify('Prescription saved', `${created.id} created for ${created.patientName}.`, 'success');
      return created;
    },
    [notify]
  );

  const markFollowUpSent = useCallback(
    (rxId: string) => {
      setState((prev) => ({
        ...prev,
        prescriptions: (prev.prescriptions || []).map((r) =>
          r.id === rxId ? { ...r, followUpReminderSent: true } : r
        ),
      }));
      void hmsApi.updatePrescription(rxId, { followUpReminderSent: true });
    },
    []
  );

  const addInvoice = useCallback(
    (inv: Omit<Invoice, 'id'>): Invoice => {
      const created: Invoice = { ...inv, id: generateId('INV') };
      setState((prev) => ({ ...prev, invoices: [created, ...(prev.invoices || [])] }));
      void hmsApi.createInvoice(created);
      notify('Invoice generated', `${created.id} • ₹${created.totalAmount} saved.`, 'success');
      return created;
    },
    [notify]
  );

  const markInvoicePaid = useCallback(
    (invId: string) => {
      setState((prev) => ({
        ...prev,
        invoices: (prev.invoices || []).map((i) =>
          i.id === invId ? { ...i, paymentStatus: 'Paid' } : i
        ),
      }));
      void hmsApi.updateInvoice(invId, { paymentStatus: 'Paid' });
      notify('Invoice marked Paid', `${invId} verified.`, 'success');
    },
    [notify]
  );

  const addExpense = useCallback(
    (exp: Omit<ExpenseRecord, 'id'>) => {
      const created: ExpenseRecord = { ...exp, id: generateId('EXP') };
      setState((prev) => ({ ...prev, expenses: [created, ...(prev.expenses || [])] }));
      void hmsApi.createExpense(created);
      notify('Expense logged', `${created.title} (₹${created.amount}) saved.`, 'info');
    },
    [notify]
  );

  const registerPatientByAdmin = useCallback(
    (data: {
      name: string;
      phone: string;
      email?: string;
      gender?: 'Male' | 'Female' | 'Other';
      bloodGroup?: string;
      address?: string;
      emergencyContact?: string;
      medicalNotes?: string;
    }): UserProfile => {
      const cleanPhone = normalizePhoneE164(data.phone) || data.phone;
      const digits10 = data.phone.replace(/\D/g, '').slice(-10);
      const uniqueCode = `HCC-PT-${Math.floor(1000 + Math.random() * 9000)}`;
      const fallbackEmail = `${uniqueCode.toLowerCase()}@patient.healthcareclinic.in`;
      const email = (data.email || '').trim().toLowerCase() || fallbackEmail;

      const existing = state.users.find(
        (u) =>
          u.role === 'patient' &&
          ((u.email || '').toLowerCase() === email ||
            (data.email && (u.email || '').toLowerCase() === data.email.trim().toLowerCase()))
      );
      if (existing) return existing;

      const tempPwd = `HC${digits10.slice(-4) || '1234'}${Math.floor(10 + Math.random() * 89)}`;
      const newUser: UserProfile = {
        id: generateId('usr'),
        uniqueCode,
        name: data.name.trim(),
        email,
        phone: cleanPhone,
        password: tempPwd,
        role: 'patient',
        avatarColor: ROLE_COLORS.patient,
        gender: data.gender,
        bloodGroup: data.bloodGroup || undefined,
        address: data.address || undefined,
        emergencyContact: data.emergencyContact || undefined,
        medicalNotes: data.medicalNotes || undefined,
        createdAt: todayIso(),
        lastLoginAt: new Date().toISOString(),
      };
      setState((prev) => ({ ...prev, users: [newUser, ...prev.users] }));
      void hmsApi.registerUser(newUser);
      return newUser;
    },
    [state.users]
  );

  const resetDemoData = useCallback(() => {
    const fresh = defaultPersistedState();
    setState(fresh);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    if (currentUser) {
      const match = fresh.users.find((u) => u.email === currentUser.email) || fresh.users[0];
      setCurrentUser(match);
    }
    notify('Demo data restored', 'All sample records have been reset.', 'info');
  }, [currentUser, notify]);

  return (
    <HMSContext.Provider
      value={{
        currentUser,
        users: state.users,
        doctors: state.doctors,
        appointments: state.appointments,
        leads: state.leads,
        reports: state.reports,
        feedback: state.feedback,
        automationRules: state.automationRules,
        automationLogs: state.automationLogs,
        attendance: state.attendance || INITIAL_ATTENDANCE,
        otSchedule: state.otSchedule || INITIAL_OT_SCHEDULE,
        salaries: state.salaries || INITIAL_SALARIES,
        prescriptions: state.prescriptions || [],
        invoices: state.invoices || [],
        expenses: state.expenses || [],
        settings: state.settings,
        darkMode: state.darkMode,
        liveDbStatus,
        toasts,
        notify,
        dismissToast,
        toggleDarkMode,
        login,
        register,
        accountExists,
        resetPassword,
        logout,
        updateProfile,
        addDoctor,
        updateDoctor,
        updateDoctorStatus,
        addAppointment,
        updateAppointmentStatus,
        forwardAppointment,
        triggerReminder,
        addLead,
        updateLeadStage,
        addReport,
        notifyReportWhatsapp,
        addFeedback,
        toggleAutomationRule,
        addAutomationLog,
        updateSettings,
        punchAttendance,
        addOTItem,
        updateOTStatus,
        updateSalary,
        markAppointmentPaid,
        addPrescription,
        markFollowUpSent,
        addInvoice,
        markInvoicePaid,
        addExpense,
        registerPatientByAdmin,
        resetDemoData,
      }}
    >
      {children}
    </HMSContext.Provider>
  );
};

export function useHMS(): HMSContextValue {
  const ctx = useContext(HMSContext);
  if (!ctx) throw new Error('useHMS must be used inside HMSProvider');
  return ctx;
}
