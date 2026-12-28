import React, { useState } from 'react';
import {
  ArrowRight,
  BellRing,
  Bot,
  CalendarCheck2,
  CalendarPlus,
  Check,
  Copy,
  FileText,
  MessageSquareHeart,
  Star,
  Stethoscope,
  TrendingUp,
  UserPlus,
  Users,
} from 'lucide-react';
import { useHMS } from '../store/HMSContext';
import { NavSection } from '../types';
import { formatDateReadable, getUserUniqueId, isRecordForDoctor, isRecordForPatient, resolveDoctorIdForUser, todayIso } from '../utils';
import { SectionHeader, StatCard, StatusBadge } from '../shared/UI';
import { ClinicGallery } from '../shared/ClinicGallery';
import { PatientTokenPopup } from '../shared/PatientTokenPopup';
import { CLINIC_NAME, getRolePanelMeta } from '../shared/ClinicLogo';

interface DashboardViewProps {
  onNavigate: (section: NavSection) => void;
  onQuickBook: (doctorId?: string) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({ onNavigate, onQuickBook }) => {
  const { currentUser, doctors, appointments, leads, reports, feedback, automationLogs, automationRules } = useHMS();
  const [tokenPopupOpen, setTokenPopupOpen] = useState(false);
  const [copiedId, setCopiedId] = useState(false);

  const myUniqueId = getUserUniqueId(currentUser);
  const myIdLabel =
    currentUser?.role === 'patient'
      ? 'Patient ID'
      : currentUser?.role === 'doctor'
        ? 'Doctor ID'
        : currentUser?.role === 'staff'
          ? 'Staff ID'
          : 'Admin ID';

  const handleCopyUniqueId = async () => {
    try {
      await navigator.clipboard.writeText(myUniqueId);
      setCopiedId(true);
      window.setTimeout(() => setCopiedId(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const today = todayIso();
  const isPatient = currentUser?.role === 'patient';
  const isDoctor = currentUser?.role === 'doctor';
  const panelMeta = getRolePanelMeta(currentUser?.role);
  const myDoctorId = isDoctor ? resolveDoctorIdForUser(currentUser, doctors) : undefined;

  const visibleAppointments = isPatient
    ? appointments.filter((a) => isRecordForPatient(a, currentUser))
    : isDoctor
      ? appointments.filter((a) => isRecordForDoctor(a, myDoctorId, doctors))
      : appointments;

  const visibleReports = isPatient
    ? reports.filter((r) => isRecordForPatient(r, currentUser))
    : isDoctor
      ? reports.filter((r) => isRecordForDoctor(r, myDoctorId, doctors))
      : reports;

  const visibleFeedback = isDoctor
    ? feedback.filter((f) => f.doctorId === myDoctorId)
    : feedback;

  const todayCount = visibleAppointments.filter((a) => a.date === today && a.status !== 'Cancelled').length;
  const availableDoctors = doctors.filter((d) => d.status === 'Available').length;
  const avgRating = visibleFeedback.length
    ? (visibleFeedback.reduce((sum, f) => sum + f.rating, 0) / visibleFeedback.length).toFixed(1)
    : '5.0';
  const activeWorkflows = automationRules.filter((r) => r.enabled).length;
  const newLeadsCount = leads.filter((l) => l.stage === 'New Lead').length;

  return (
    <div>
      <SectionHeader
        badge={`${panelMeta.label.toUpperCase()} • ${CLINIC_NAME.toUpperCase()}`}
        title={`Welcome, ${currentUser?.name || 'User'}`}
        description={
          isPatient
            ? 'View your upcoming appointments, download online lab reports, and share visit feedback.'
            : isDoctor
              ? 'Manage your daily appointment queue, online diagnostic reports, and patient feedback.'
              : 'Monitor doctors, appointments, unified Instagram/Web leads, online reports, and 24/7 WhatsApp automations.'
        }
        actions={
          <>
            <button type="button" onClick={() => onQuickBook()} className="btn-primary">
              <CalendarPlus className="h-4 w-4" />
              Book Appointment
            </button>
            {currentUser?.role === 'admin' ? (
              <button type="button" onClick={() => onNavigate('workspace')} className="btn-secondary">
                <UserPlus className="h-4 w-4 text-rose-500" />
                Patient Intake Form
              </button>
            ) : isPatient || isDoctor ? (
              <button type="button" onClick={() => onNavigate('workspace')} className="btn-secondary">
                <CalendarCheck2 className="h-4 w-4" />
                {isPatient ? 'My Care & Helpline' : 'My Duty, Salary & OT'}
              </button>
            ) : (
              <button type="button" onClick={() => onNavigate('automation')} className="btn-secondary">
                <Bot className="h-4 w-4" />
                WhatsApp Hub
              </button>
            )}
          </>
        }
      />

      {/* Prominent Unique ID Strip right on Dashboard (always visible after register/login) */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand-200/80 bg-brand-50/70 px-4 py-3 dark:border-brand-700/70 dark:bg-brand-950/40">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
            Your {myIdLabel}:
          </span>
          <code className="rounded-lg bg-white px-2.5 py-1 font-mono text-sm font-extrabold tracking-wider text-brand-700 ring-1 ring-brand-200 dark:bg-slate-900 dark:text-brand-300 dark:ring-brand-700">
            {myUniqueId}
          </code>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            • Save this ID for login, appointments &amp; reports
          </span>
        </div>
        <button
          type="button"
          onClick={handleCopyUniqueId}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-brand-300 bg-white px-3 py-1.5 text-xs font-semibold text-brand-700 transition hover:bg-brand-50 dark:border-brand-600 dark:bg-slate-900 dark:text-brand-300 dark:hover:bg-slate-800"
        >
          {copiedId ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
          {copiedId ? 'Copied!' : 'Copy ID'}
        </button>
      </div>

      {/* KPI Grid */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label={isPatient ? 'My Total Appointments' : "Today's Appointments"}
          value={isPatient ? visibleAppointments.length : todayCount}
          subtext={`${visibleAppointments.filter((a) => a.calendarSynced).length} synced to Google Calendar`}
          icon={<CalendarCheck2 className="h-5 w-5" />}
          accent="sky"
          onClick={() => onNavigate('appointments')}
        />
        <StatCard
          label="Doctors Available Now"
          value={`${availableDoctors} / ${doctors.length}`}
          subtext="General Physician, Neuro & Physio"
          icon={<Stethoscope className="h-5 w-5" />}
          accent="teal"
          onClick={() => onNavigate('doctors')}
        />
        <StatCard
          label={isPatient ? 'My Online Reports' : isDoctor ? 'My Patient Reports' : 'Leads Captured (CRM)'}
          value={isPatient || isDoctor ? visibleReports.length : leads.length}
          subtext={
            isPatient || isDoctor
              ? `${visibleReports.filter((r) => r.status === 'Needs Attention').length} needing review`
              : `${newLeadsCount} new from Instagram & Web`
          }
          icon={isPatient ? <FileText className="h-5 w-5" /> : <Users className="h-5 w-5" />}
          accent="indigo"
          onClick={() => onNavigate(isPatient ? 'reports' : 'crm')}
        />
        <StatCard
          label="Clinic Rating"
          value={`${avgRating} ★`}
          subtext={`${feedback.length} reviews • ${activeWorkflows} workflows live`}
          icon={<Star className="h-5 w-5" />}
          accent="amber"
          onClick={() => onNavigate('feedback')}
        />
      </div>

      {/* Quick Section Navigator (makes every section unmistakably clear) */}
      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            title: 'Doctors Directory',
            desc: 'See fees, slots, rooms & live status',
            section: 'doctors' as NavSection,
            icon: <Stethoscope className="h-4 w-4 text-teal-600 dark:text-teal-400" />,
          },
          {
            title: 'Online Lab Reports',
            desc: isPatient ? 'View & download your lab reports' : 'View metrics, create & share reports',
            section: 'reports' as NavSection,
            icon: <FileText className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />,
          },
          {
            title: 'Feedback & Reviews',
            desc: 'Rate visits & send Google review links',
            section: 'feedback' as NavSection,
            icon: <MessageSquareHeart className="h-4 w-4 text-rose-600 dark:text-rose-400" />,
          },
          {
            title: 'Saved Profile Details',
            desc: 'Update phone, blood group & insurance',
            section: 'profile' as NavSection,
            icon: <UserPlus className="h-4 w-4 text-sky-600 dark:text-sky-400" />,
          },
        ].map((q) => (
          <button
            key={q.title}
            type="button"
            onClick={() => onNavigate(q.section)}
            className="card flex items-center gap-3 p-4 text-left hover:border-brand-300 hover:shadow-card dark:hover:border-brand-700"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800">
              {q.icon}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold text-slate-900 dark:text-white">{q.title}</p>
              <p className="truncate text-xs text-slate-500 dark:text-slate-400">{q.desc}</p>
            </div>
            <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
          </button>
        ))}
      </div>

      {/* Main Split Grid */}
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        {/* Appointments Queue */}
        <div className="card p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                {isPatient ? 'Your Appointments' : 'Upcoming Appointments Queue'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Real-time bookings from WhatsApp Bot, Website Form, Instagram & Walk-Ins
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('appointments')}
              className="text-xs font-semibold text-brand-600 hover:underline dark:text-brand-400"
            >
              View all →
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="pb-2.5 font-semibold">Patient</th>
                  <th className="pb-2.5 font-semibold">Doctor</th>
                  <th className="pb-2.5 font-semibold">Date & Slot</th>
                  <th className="pb-2.5 font-semibold">Source</th>
                  <th className="pb-2.5 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {visibleAppointments.slice(0, 5).map((apt) => (
                  <tr key={apt.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3 pr-3">
                      <p className="font-semibold text-slate-900 dark:text-white">{apt.patientName}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{apt.patientPhone}</p>
                    </td>
                    <td className="py-3 pr-3">
                      <p className="font-medium text-slate-800 dark:text-slate-200">{apt.doctorName}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{apt.specialty}</p>
                    </td>
                    <td className="py-3 pr-3">
                      <p className="font-medium text-slate-800 dark:text-slate-200">{apt.timeSlot}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{formatDateReadable(apt.date)}</p>
                    </td>
                    <td className="py-3 pr-3 whitespace-nowrap text-xs font-medium text-slate-600 dark:text-slate-300">
                      {apt.source}
                    </td>
                    <td className="py-3">
                      <StatusBadge status={apt.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right Sidebar Widget: Automation Pulse (Admin/Staff) OR Role Shortcuts (Patient/Doctor) */}
        {isPatient || isDoctor ? (
          <div className="card p-5">
            <h2 className="mb-3 text-base font-bold text-slate-900 dark:text-white">
              {isPatient ? 'Patient Quick Links' : 'Doctor Quick Actions'}
            </h2>
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => onNavigate('workspace')}
                className="flex w-full items-center justify-between rounded-xl border border-slate-200 p-3 text-left text-xs transition hover:border-brand-400 dark:border-slate-800"
              >
                <div>
                  <p className="font-bold text-slate-900 dark:text-white">
                    {isPatient ? 'My Care & Helpline' : 'My Duty, Salary & OT'}
                  </p>
                  <p className="text-slate-500 dark:text-slate-400">
                    {isPatient ? 'Doctors, visits & clinic timings' : 'Attendance, payroll & procedures'}
                  </p>
                </div>
                <ArrowRight className="h-4 w-4 text-brand-600" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate(isPatient ? 'history' : 'prescriptions')}
                className="flex w-full items-center justify-between rounded-xl border border-slate-200 p-3 text-left text-xs transition hover:border-brand-400 dark:border-slate-800"
              >
                <div>
                  <p className="font-bold text-slate-900 dark:text-white">
                    {isPatient ? 'My Health History' : 'Write Digital Prescription'}
                  </p>
                  <p className="text-slate-500 dark:text-slate-400">
                    {isPatient ? 'All visits, labs & shareable summary' : 'Rx slips & 7-day follow-ups'}
                  </p>
                </div>
                <ArrowRight className="h-4 w-4 text-brand-600" />
              </button>
              {isPatient && (
                <button
                  type="button"
                  onClick={() => setTokenPopupOpen(true)}
                  className="flex w-full items-center justify-between rounded-xl border border-brand-200 bg-brand-50/50 p-3 text-left text-xs transition hover:border-brand-400 dark:border-brand-800 dark:bg-brand-950/30"
                >
                  <div>
                    <p className="font-bold text-brand-700 dark:text-brand-300">Live Token Status (Popup)</p>
                    <p className="text-slate-500 dark:text-slate-400">See how many patients are ahead of you</p>
                  </div>
                  <ArrowRight className="h-4 w-4 text-brand-600" />
                </button>
              )}
              <button
                type="button"
                onClick={() => onNavigate('reports')}
                className="flex w-full items-center justify-between rounded-xl border border-slate-200 p-3 text-left text-xs transition hover:border-brand-400 dark:border-slate-800"
              >
                <div>
                  <p className="font-bold text-slate-900 dark:text-white">
                    {isPatient ? 'My Lab Reports' : 'Lab Reports Panel'}
                  </p>
                  <p className="text-slate-500 dark:text-slate-400">
                    {isPatient ? 'View & print blood reports' : 'Shared clinic pathology reports'}
                  </p>
                </div>
                <ArrowRight className="h-4 w-4 text-brand-600" />
              </button>
            </div>
          </div>
        ) : (
          <div className="card p-5">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BellRing className="h-4 w-4 text-brand-600 dark:text-brand-400" />
                <h2 className="text-base font-bold text-slate-900 dark:text-white">Automation Pulse</h2>
              </div>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
                {activeWorkflows} Live
              </span>
            </div>
            <div className="space-y-3">
              {automationLogs.slice(0, 5).map((log) => (
                <div
                  key={log.id}
                  className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-xs font-bold text-slate-900 dark:text-white">{log.workflow}</p>
                    <StatusBadge status={log.status} />
                  </div>
                  <p className="mt-1 text-xs leading-snug text-slate-600 dark:text-slate-300">{log.summary}</p>
                  <p className="mt-1.5 text-[11px] text-slate-400">
                    {log.channel} • {log.timestamp}
                  </p>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() => onNavigate('automation')}
              className="btn-secondary mt-4 w-full text-xs"
            >
              <TrendingUp className="h-3.5 w-3.5" />
              Open WhatsApp Bot & Reminders
            </button>
          </div>
        )}
      </div>

      {/* Interactive Clinic Facilities Gallery */}
      <ClinicGallery compact onBookClick={() => onQuickBook()} />

      {/* Patient Live Token Position Popup */}
      {isPatient && (
        <PatientTokenPopup
          open={tokenPopupOpen}
          onClose={() => setTokenPopupOpen(false)}
          onBookNow={() => onQuickBook()}
        />
      )}
    </div>
  );
};
