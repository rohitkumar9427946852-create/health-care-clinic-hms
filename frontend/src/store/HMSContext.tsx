import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  Appointment,
  AppointmentStatus,
  AutomationLog,
  AutomationRule,
  ClinicSettings,
  Doctor,
  DoctorStatus,
  FeedbackEntry,
  LeadRecord,
  LeadStage,
  MedicalReport,
  UserProfile,
  UserRole,
} from '../types';
import {
  INITIAL_APPOINTMENTS,
  INITIAL_AUTOMATION_LOGS,
  INITIAL_AUTOMATION_RULES,
  INITIAL_CLINIC_SETTINGS,
  INITIAL_DOCTORS,
  INITIAL_FEEDBACK,
  INITIAL_LEADS,
  INITIAL_REPORTS,
  INITIAL_USERS,
} from '../data/clinicData';
import { generateId, normalizePhoneE164, todayIso } from '../utils';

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
  settings: INITIAL_CLINIC_SETTINGS,
  darkMode: false,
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
    const hasCurrentAdmin =
      Array.isArray(parsed.users) &&
      parsed.users.some((u) => u.email?.toLowerCase() === 'admin@healthcareclinic.in');
    if (!hasCurrentAdmin) return defaultPersistedState();
    return { ...defaultPersistedState(), ...parsed };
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
  settings: ClinicSettings;
  darkMode: boolean;
  toasts: ToastMessage[];
  notify: (title: string, description?: string, variant?: ToastMessage['variant']) => void;
  dismissToast: (id: string) => void;
  toggleDarkMode: () => void;
  login: (email: string, password: string, remember?: boolean) => { ok: boolean; error?: string };
  register: (data: Omit<UserProfile, 'id' | 'createdAt' | 'lastLoginAt' | 'avatarColor'>) => {
    ok: boolean;
    error?: string;
  };
  accountExists: (identifier: string) => boolean;
  resetPassword: (identifier: string, newPassword: string) => { ok: boolean; error?: string };
  logout: () => void;
  updateProfile: (updates: Partial<UserProfile>) => void;
  addDoctor: (doctor: Omit<Doctor, 'id' | 'rating' | 'reviewCount' | 'avatarInitials' | 'avatarGradient'>) => void;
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
  ) => Appointment;
  updateAppointmentStatus: (id: string, status: AppointmentStatus) => void;
  triggerReminder: (id: string, kind: '24h' | '2h' | 'followup' | 'review') => void;
  addLead: (lead: Omit<LeadRecord, 'id' | 'sheetRowNumber' | 'createdAt'>) => LeadRecord;
  updateLeadStage: (id: string, stage: LeadStage) => void;
  addReport: (report: Omit<MedicalReport, 'id' | 'whatsappNotified'>) => void;
  notifyReportWhatsapp: (id: string) => void;
  addFeedback: (entry: Omit<FeedbackEntry, 'id' | 'createdAt'>) => void;
  toggleAutomationRule: (id: string) => void;
  addAutomationLog: (log: Omit<AutomationLog, 'id' | 'timestamp'>) => void;
  updateSettings: (updates: Partial<ClinicSettings>) => void;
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

  useEffect(() => {
    const hasCurrentAdmin = state.users.some(
      (u) => u.email?.toLowerCase() === 'admin@healthcareclinic.in'
    );
    if (!hasCurrentAdmin) {
      const fresh = defaultPersistedState();
      setState(fresh);
      setCurrentUser(null);
      localStorage.removeItem(SESSION_KEY);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
      return;
    }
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
    (identifier: string, password: string, remember = true) => {
      const cleaned = identifier.trim().toLowerCase();
      const digits = identifier.replace(/\D/g, '');
      const last10 = digits.length >= 10 ? digits.slice(-10) : '';

      const found = state.users.find((u) => {
        if (u.email.toLowerCase() === cleaned) return true;
        if (last10) {
          const userDigits = (u.phone || '').replace(/\D/g, '');
          if (userDigits.endsWith(last10)) return true;
        }
        return false;
      });
      if (!found) {
        return {
          ok: false,
          error: 'No account found with this mobile number or email. Please create an account.',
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
      notify(`Welcome, ${updatedUser.name}`, `Signed in as ${updatedUser.role.toUpperCase()}`, 'success');
      return { ok: true };
    },
    [state.users, notify]
  );

  const register = useCallback(
    (data: Omit<UserProfile, 'id' | 'createdAt' | 'lastLoginAt' | 'avatarColor'>) => {
      const cleanedEmail = data.email.trim().toLowerCase();
      if (state.users.some((u) => u.email.toLowerCase() === cleanedEmail)) {
        return { ok: false, error: 'An account with this email already exists. Please sign in.' };
      }
      const newUser: UserProfile = {
        ...data,
        email: cleanedEmail,
        phone: normalizePhoneE164(data.phone) || data.phone,
        id: generateId('usr'),
        avatarColor: ROLE_COLORS[data.role],
        createdAt: todayIso(),
        lastLoginAt: new Date().toISOString(),
      };
      setState((prev) => ({ ...prev, users: [newUser, ...prev.users] }));
      setCurrentUser(newUser);
      localStorage.setItem(SESSION_KEY, newUser.id);
      notify('Account created & saved', 'Your profile details are stored securely for future visits.', 'success');
      return { ok: true };
    },
    [state.users, notify]
  );

  const accountExists = useCallback(
    (identifier: string) => {
      const cleaned = identifier.trim().toLowerCase();
      const digits = identifier.replace(/\D/g, '');
      const last10 = digits.length >= 10 ? digits.slice(-10) : '';
      return state.users.some((u) => {
        if (u.email.toLowerCase() === cleaned) return true;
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
    (identifier: string, newPassword: string) => {
      const cleaned = identifier.trim().toLowerCase();
      const digits = identifier.replace(/\D/g, '');
      const last10 = digits.length >= 10 ? digits.slice(-10) : '';
      const found = state.users.find((u) => {
        if (u.email.toLowerCase() === cleaned) return true;
        if (last10) {
          const userDigits = (u.phone || '').replace(/\D/g, '');
          if (userDigits.endsWith(last10)) return true;
        }
        return false;
      });
      if (!found) {
        return {
          ok: false,
          error: 'No account found with this mobile number or email.',
        };
      }
      if (newPassword.length < 6) {
        return { ok: false, error: 'Password must be at least 6 characters.' };
      }
      setState((prev) => ({
        ...prev,
        users: prev.users.map((u) => (u.id === found.id ? { ...u, password: newPassword } : u)),
      }));
      notify('Password updated', 'Please sign in with your new password.', 'success');
      return { ok: true };
    },
    [state.users, notify]
  );

  const logout = useCallback(() => {
    setCurrentUser(null);
    localStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(SESSION_KEY);
    notify('Signed out', 'Your saved details remain ready for your next login.', 'info');
  }, [notify]);

  const updateProfile = useCallback(
    (updates: Partial<UserProfile>) => {
      if (!currentUser) return;
      const updated = { ...currentUser, ...updates };
      setCurrentUser(updated);
      setState((prev) => ({
        ...prev,
        users: prev.users.map((u) => (u.id === updated.id ? updated : u)),
      }));
      notify('Profile details saved', 'Updated info will auto-fill future bookings & reports.', 'success');
    },
    [currentUser, notify]
  );

  const addDoctor = useCallback(
    (doc: Omit<Doctor, 'id' | 'rating' | 'reviewCount' | 'avatarInitials' | 'avatarGradient'>) => {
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
      notify('Doctor profile added', `${newDoc.name} is now bookable in Appointments & WhatsApp Bot.`, 'success');
    },
    [state.doctors.length, notify]
  );

  const updateDoctorStatus = useCallback(
    (doctorId: string, status: DoctorStatus) => {
      setState((prev) => ({
        ...prev,
        doctors: prev.doctors.map((d) => (d.id === doctorId ? { ...d, status } : d)),
      }));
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
    ): Appointment => {
      const newApt: Appointment = {
        ...apt,
        patientPhone: normalizePhoneE164(apt.patientPhone) || apt.patientPhone,
        id: generateId('APT'),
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
      notify(
        'Appointment booked & synced',
        `${newApt.timeSlot} with ${newApt.doctorName} added to Google Calendar & Sheets.`,
        'success'
      );
      return newApt;
    },
    [notify]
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
      notify(
        `Appointment marked ${status}`,
        status === 'Completed' ? 'Post-visit follow-up & review workflow queued.' : undefined,
        'info'
      );
    },
    [notify]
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
      notify(`${labelMap[kind]} sent`, `Delivered via WhatsApp to ${target.patientName}.`, 'success');
    },
    [state.appointments, notify]
  );

  const addLead = useCallback(
    (lead: Omit<LeadRecord, 'id' | 'sheetRowNumber' | 'createdAt'>): LeadRecord => {
      const nextRow = Math.max(140, ...state.leads.map((l) => l.sheetRowNumber)) + 1;
      const newLead: LeadRecord = {
        ...lead,
        phone: normalizePhoneE164(lead.phone) || lead.phone,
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
      notify('Lead stage updated', `Moved to "${stage}".`, 'info');
    },
    [notify]
  );

  const addReport = useCallback(
    (report: Omit<MedicalReport, 'id' | 'whatsappNotified'>) => {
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
      notify('Patient notified on WhatsApp', `Link to "${report.title}" delivered.`, 'success');
    },
    [state.reports, notify]
  );

  const addFeedback = useCallback(
    (entry: Omit<FeedbackEntry, 'id' | 'createdAt'>) => {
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
      setState((prev) => ({ ...prev, settings: { ...prev.settings, ...updates } }));
      notify('Clinic settings updated', 'Changes saved to workspace.', 'success');
    },
    [notify]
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
        settings: state.settings,
        darkMode: state.darkMode,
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
        updateDoctorStatus,
        addAppointment,
        updateAppointmentStatus,
        triggerReminder,
        addLead,
        updateLeadStage,
        addReport,
        notifyReportWhatsapp,
        addFeedback,
        toggleAutomationRule,
        addAutomationLog,
        updateSettings,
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
