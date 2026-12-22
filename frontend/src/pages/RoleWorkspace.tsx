import React, { useMemo, useState } from 'react';
import {
  Activity,
  BadgeIndianRupee,
  CalendarCheck2,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  EyeOff,
  FileText,
  Forward,
  LogIn,
  LogOut,
  MapPin,
  MessageSquareHeart,
  Phone,
  Plus,
  Scissors,
  Stethoscope,
  UserCheck,
  Users,
  Wallet,
} from 'lucide-react';
import { useHMS } from '../store/HMSContext';
import {
  Appointment,
  AppointmentStatus,
  DoctorStatus,
  NavSection,
  OTStatus,
  SalaryRecord,
} from '../types';
import { Modal, SectionHeader, SensitiveText, StatCard, StatusBadge } from '../shared/UI';
import {
  exportToCsv,
  formatDateReadable,
  getAutoSlotsForDate,
  getClinicMapUrl,
  getDoctorUniqueId,
  getUserUniqueId,
  isRecordForDoctor,
  isRecordForPatient,
  isSlotInEvening,
  isSundayDate,
  maskPhone,
  maskText,
  resolveDoctorIdForUser,
  sanitizePhone10,
  todayIso,
} from '../utils';
import { COMMON_SYMPTOMS_AND_DISEASES } from '../data/labCatalog';
import { AppointmentReceiptModal } from '../shared/AppointmentReceipt';
import { PatientTokenPopup } from '../shared/PatientTokenPopup';

interface RoleWorkspaceProps {
  onNavigate: (section: NavSection) => void;
  onQuickBook: (doctorId?: string) => void;
}

type AdminTab = 'intake' | 'overview' | 'attendance' | 'payroll' | 'ot';
type DoctorTab = 'patients' | 'attendance' | 'salary' | 'ot';

const OT_STATUSES: OTStatus[] = ['Scheduled', 'In Progress', 'Completed', 'Postponed'];
const APT_STATUSES: AppointmentStatus[] = ['Confirmed', 'Checked-In', 'Completed', 'Cancelled', 'No-Show'];

function formatINR(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

function downloadPayslip(
  record: SalaryRecord,
  clinicName: string,
  clinicHours: string,
  clinicPhone: string,
  consultationEarnings: number,
  completedVisits: number,
  monthLabel: string
) {
  const gross = record.baseSalary + consultationEarnings + record.bonus;
  const net = Math.max(0, gross - record.deductions);
  const esc = (v: string | number) =>
    String(v ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Salary Slip — ${esc(record.name)} (${esc(monthLabel)})</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: 'Segoe UI', Arial, sans-serif; background: #f5f5f5; color: #000; padding: 24px 12px; }
    .actions { max-width: 680px; margin: 0 auto 12px; text-align: right; }
    .btn { background: #000; color: #fff; border: 1px solid #000; padding: 8px 16px; border-radius: 6px; cursor: pointer; font-weight: 600; }
    .sheet { max-width: 680px; margin: 0 auto; background: #fff; border: 2px solid #000; padding: 28px; }
    .hdr { text-align: center; border-bottom: 2px solid #000; padding-bottom: 12px; margin-bottom: 16px; }
    .hdr h1 { font-size: 22px; text-transform: uppercase; letter-spacing: 0.8px; }
    .hdr p { font-size: 11px; margin-top: 4px; color: #333; }
    .title { text-align: center; font-weight: 800; font-size: 12px; letter-spacing: 1.4px; text-transform: uppercase; border: 1px solid #000; background: #efefef; padding: 6px; margin-bottom: 16px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 16px; font-size: 13px; }
    th, td { border: 1px solid #000; padding: 8px 10px; text-align: left; }
    th { background: #f2f2f2; font-size: 11px; text-transform: uppercase; }
    .num { text-align: right; font-variant-numeric: tabular-nums; }
    .total { background: #efefef; font-weight: 800; }
    .foot { display: table; width: 100%; border-top: 1px solid #000; padding-top: 14px; font-size: 11px; margin-top: 20px; }
    .foot div { display: table-cell; width: 50%; vertical-align: bottom; }
    .foot .r { text-align: right; }
    .sig { display: inline-block; border-top: 1px solid #000; padding-top: 4px; min-width: 150px; text-align: center; font-weight: 700; }
    @media print { body { background: #fff; padding: 0; } .actions { display: none; } }
  </style>
</head>
<body>
  <div class="actions"><button class="btn" onclick="window.print()">Print / Save as PDF</button></div>
  <div class="sheet">
    <div class="hdr">
      <h1>${esc(clinicName)}</h1>
      <p>${esc(clinicHours)} | Ph: ${esc(clinicPhone)}</p>
    </div>
    <div class="title">Monthly Salary &amp; Payout Slip &mdash; ${esc(monthLabel)}</div>
    <table>
      <tr><th>Employee / Doctor</th><td><strong>${esc(record.name)}</strong></td><th>Role</th><td style="text-transform:capitalize">${esc(record.role)}</td></tr>
      <tr><th>Designation</th><td>${esc(record.title)}</td><th>Status</th><td><strong>${esc(record.paymentStatus)}</strong></td></tr>
      ${record.role === 'doctor' ? `<tr><th>Completed Consultations</th><td>${completedVisits}</td><th>Share Rate</th><td>${record.consultationSharePct}%</td></tr>` : ''}
    </table>
    <table>
      <thead><tr><th>Earnings / Deductions</th><th class="num">Amount (INR)</th></tr></thead>
      <tbody>
        <tr><td>Basic Monthly Salary</td><td class="num">${formatINR(record.baseSalary)}</td></tr>
        ${record.role === 'doctor' ? `<tr><td>Consultation Revenue Share (${record.consultationSharePct}% of ${completedVisits} completed visits)</td><td class="num">${formatINR(consultationEarnings)}</td></tr>` : ''}
        <tr><td>Performance / Shift Bonus</td><td class="num">${formatINR(record.bonus)}</td></tr>
        <tr><td>Deductions (Leave / Advance)</td><td class="num">&minus; ${formatINR(record.deductions)}</td></tr>
        <tr class="total"><td>Net Payable Amount</td><td class="num">${formatINR(net)}</td></tr>
      </tbody>
    </table>
    <div class="foot">
      <div>Generated on: ${esc(new Date().toLocaleDateString('en-IN'))}${record.lastPaidDate ? `<br/>Last Paid: ${esc(formatDateReadable(record.lastPaidDate))}` : ''}</div>
      <div class="r"><span class="sig">Authorized Signatory</span></div>
    </div>
  </div>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Payslip_${record.name.replace(/[^a-zA-Z0-9]+/g, '_')}_${monthLabel.replace(/\s+/g, '_')}.html`;
  a.click();
  URL.revokeObjectURL(url);
}

export const RoleWorkspace: React.FC<RoleWorkspaceProps> = ({ onNavigate, onQuickBook }) => {
  const {
    currentUser,
    doctors,
    appointments,
    reports,
    attendance,
    otSchedule,
    salaries,
    settings,
    punchAttendance,
    addOTItem,
    updateOTStatus,
    updateSalary,
    addAppointment,
    registerPatientByAdmin,
    updateAppointmentStatus,
    forwardAppointment,
    updateDoctorStatus,
    markAppointmentPaid,
  } = useHMS();

  const [adminTab, setAdminTab] = useState<AdminTab>('intake');
  const [tokenPopupOpen, setTokenPopupOpen] = useState(false);
  const [intakeReceipt, setIntakeReceipt] = useState<Appointment | null>(null);
  const [intakeError, setIntakeError] = useState('');
  const [intakeForm, setIntakeForm] = useState({
    intakeType: 'Emergency' as 'Emergency' | 'Referred' | 'Outside Walk-In',
    referredBy: '',
    patientName: '',
    patientPhone: '',
    patientEmail: '',
    patientAge: '',
    patientGender: 'Male' as 'Male' | 'Female' | 'Other',
    patientBloodGroup: '',
    patientAddress: '',
    emergencyContact: '',
    patientAllergies: '',
    problem: '',
    doctorId: doctors[0]?.id || 'doc-1',
    timeSlot: getAutoSlotsForDate(todayIso(), doctors[0]?.timeSlots)[0] || '09:00 AM',
    paymentMode: 'Cash (Pay at Clinic)' as 'Cash (Pay at Clinic)' | 'Online Payment (UPI)',
    paymentRef: '',
  });
  const [doctorTab, setDoctorTab] = useState<DoctorTab>('patients');
  const [attFilter, setAttFilter] = useState<'all' | 'doctor' | 'staff'>('all');
  const [otFilterDoc, setOtFilterDoc] = useState<string>('all');
  const [showAllDoctorOT, setShowAllDoctorOT] = useState(false);
  const [showSalaryNumbers, setShowSalaryNumbers] = useState(false);
  const [forwardingApt, setForwardingApt] = useState<Appointment | null>(null);
  const [forwardDoctorId, setForwardDoctorId] = useState('');
  const [forwardNote, setForwardNote] = useState('');

  // Add OT Modal state
  const [otModalOpen, setOtModalOpen] = useState(false);
  const [otForm, setOtForm] = useState({
    patientName: '',
    patientPhone: '',
    doctorId: currentUser?.linkedDoctorId || doctors[0]?.id || 'doc-1',
    procedure: '',
    room: 'Procedure Room A • Chamber 1',
    date: todayIso(),
    time: '04:00 PM',
    duration: '30 mins',
    notes: '',
  });

  // Inline salary edit modal state
  const [editingSalary, setEditingSalary] = useState<SalaryRecord | null>(null);
  const [salaryDraft, setSalaryDraft] = useState({ baseSalary: 0, consultationSharePct: 0, bonus: 0, deductions: 0 });

  const today = todayIso();
  const monthLabel = new Date().toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });

  const doctorMap = useMemo(() => {
    const map = new Map<string, (typeof doctors)[number]>();
    doctors.forEach((d) => map.set(d.id, d));
    return map;
  }, [doctors]);

  // Helper to compute doctor consultation earnings from completed appointments
  const getDoctorConsultationStats = (docId?: string) => {
    if (!docId) return { completedVisits: 0, shareEarnings: 0 };
    const docFee = doctorMap.get(docId)?.fee || 500;
    const completed = appointments.filter((a) => a.doctorId === docId && a.status === 'Completed');
    const revenue = completed.reduce((sum, a) => sum + (a.consultationFee || docFee), 0);
    return { completedVisits: completed.length, revenue };
  };

  const todayPunch = currentUser
    ? attendance.find((a) => a.userId === currentUser.id && a.date === today)
    : undefined;

  const myAttendance = useMemo(() => {
    if (!currentUser) return [];
    return attendance
      .filter((a) => a.userId === currentUser.id)
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [attendance, currentUser]);

  const myAttendanceSummary = useMemo(() => {
    const present = myAttendance.filter((a) => a.status === 'Present' || a.status === 'On Call').length;
    const halfOrLate = myAttendance.filter((a) => a.status === 'Half Day' || a.status === 'Late').length;
    const leave = myAttendance.filter((a) => a.status === 'Leave').length;
    const hours = myAttendance.reduce((sum, a) => sum + (a.hoursWorked || 0), 0);
    return { present, halfOrLate, leave, hours: Number(hours.toFixed(1)) };
  }, [myAttendance]);

  const paymentSummary = useMemo(() => {
    const active = appointments.filter((a) => a.status !== 'Cancelled');
    const getFee = (a: Appointment) => a.consultationFee || doctorMap.get(a.doctorId)?.fee || 500;
    const paid = active.filter((a) => a.paymentStatus === 'Paid').reduce((s, a) => s + getFee(a), 0);
    const pendingUpi = active
      .filter((a) => a.paymentStatus === 'Pending Verification')
      .reduce((s, a) => s + getFee(a), 0);
    const cashDue = active
      .filter((a) => a.paymentStatus !== 'Paid' && a.paymentStatus !== 'Pending Verification')
      .reduce((s, a) => s + getFee(a), 0);
    return { paid, pendingUpi, cashDue, totalExpected: paid + pendingUpi + cashDue };
  }, [appointments, doctorMap]);

  if (!currentUser) return null;

  const openOtModal = (defaultDocId?: string) => {
    const docId = defaultDocId || currentUser.linkedDoctorId || doctors[0]?.id || 'doc-1';
    const doc = doctorMap.get(docId);
    setOtForm({
      patientName: '',
      patientPhone: '',
      doctorId: docId,
      procedure: '',
      room: doc?.room || 'Procedure Room A',
      date: todayIso(),
      time: '04:00 PM',
      duration: '30 mins',
      notes: '',
    });
    setOtModalOpen(true);
  };

  const handleSaveOT = (e: React.FormEvent) => {
    e.preventDefault();
    if (!otForm.patientName.trim() || !otForm.procedure.trim()) return;
    if (otForm.patientPhone && otForm.patientPhone.length !== 10) return;
    const doc = doctorMap.get(otForm.doctorId);
    addOTItem({
      patientName: otForm.patientName.trim(),
      patientPhone: otForm.patientPhone.trim() || settings.phone.split(',')[0].trim(),
      doctorId: otForm.doctorId,
      doctorName: doc?.name || 'Consulting Doctor',
      procedure: otForm.procedure.trim(),
      room: otForm.room.trim() || 'Health Care Clinic',
      date: otForm.date,
      time: otForm.time,
      duration: otForm.duration,
      status: 'Scheduled',
      notes: otForm.notes.trim() || undefined,
    });
    setOtModalOpen(false);
  };

  const openSalaryEdit = (s: SalaryRecord) => {
    setEditingSalary(s);
    setSalaryDraft({
      baseSalary: s.baseSalary,
      consultationSharePct: s.consultationSharePct,
      bonus: s.bonus,
      deductions: s.deductions,
    });
  };

  const handleSaveSalary = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSalary) return;
    updateSalary(editingSalary.userId, {
      baseSalary: Number(salaryDraft.baseSalary) || 0,
      consultationSharePct: Math.min(100, Math.max(0, Number(salaryDraft.consultationSharePct) || 0)),
      bonus: Number(salaryDraft.bonus) || 0,
      deductions: Number(salaryDraft.deductions) || 0,
    });
    setEditingSalary(null);
  };

  const getLinkedDoctorIdForUser = (userId: string): string | undefined => {
    if (userId === 'usr-admin') return 'doc-1';
    if (userId === 'usr-doc') return 'doc-2';
    if (userId === 'usr-doc-santosh') return 'doc-3';
    if (currentUser.id === userId) return currentUser.linkedDoctorId;
    return undefined;
  };

  const openForwardModal = (apt: Appointment) => {
    const altDoc = doctors.find((d) => d.id !== apt.doctorId);
    setForwardingApt(apt);
    setForwardDoctorId(altDoc?.id || '');
    setForwardNote('');
  };

  const handleConfirmForward = (e: React.FormEvent) => {
    e.preventDefault();
    if (!forwardingApt || !forwardDoctorId) return;
    forwardAppointment(forwardingApt.id, forwardDoctorId, forwardNote);
    setForwardingApt(null);
    setForwardNote('');
  };

  const displayMoney = (amt: number) => (showSalaryNumbers ? formatINR(amt) : '₹••,•••');

  const ForwardModal = () => (
    <Modal
      open={Boolean(forwardingApt)}
      onClose={() => setForwardingApt(null)}
      title="Forward Patient to Another Doctor"
      subtitle={
        forwardingApt ? `${forwardingApt.patientName} • From ${forwardingApt.doctorName}` : ''
      }
    >
      <form onSubmit={handleConfirmForward} className="space-y-4">
        <div>
          <label className="label">Transfer To Doctor *</label>
          <select
            className="input"
            value={forwardDoctorId}
            onChange={(e) => setForwardDoctorId(e.target.value)}
            required
          >
            {doctors
              .filter((d) => d.id !== forwardingApt?.doctorId)
              .map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} ({getDoctorUniqueId(d.id)}) — {d.specialty}
                </option>
              ))}
          </select>
        </div>
        <div>
          <label className="label">Referral Note (Optional)</label>
          <textarea
            rows={2}
            className="input"
            placeholder="e.g., Needs neurotherapy / general physician review..."
            value={forwardNote}
            onChange={(e) => setForwardNote(e.target.value)}
          />
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={() => setForwardingApt(null)} className="btn-secondary">
            Cancel
          </button>
          <button type="submit" className="btn-primary">
            <Forward className="h-4 w-4" /> Forward Patient
          </button>
        </div>
      </form>
    </Modal>
  );

  const PunchBar = () => (
    <div className="card mb-6 flex flex-col gap-4 border-2 border-brand-300 bg-gradient-to-r from-brand-50/80 to-white p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5 dark:border-brand-400 dark:from-brand-900/50 dark:to-slate-900">
      <div className="flex items-start gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white ring-1 ring-brand-300/60 dark:ring-brand-400/50">
          <Clock className="h-5 w-5" />
        </div>
        <div>
          <p className="text-sm font-bold text-slate-900 dark:text-white">
            Today&apos;s Duty Attendance • {formatDateReadable(today)}
          </p>
          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">{settings.workingHours}</p>
          <p className="mt-1 text-xs font-medium text-brand-700 dark:text-brand-300">
            {todayPunch ? (
              <>
                In: <strong>{todayPunch.checkIn || '—'}</strong> • Out:{' '}
                <strong>{todayPunch.checkOut || 'Active'}</strong> • Status: {todayPunch.status}
              </>
            ) : (
              'You have not punched in yet today.'
            )}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={() => punchAttendance('in')}
          className="btn-primary border border-brand-500 px-4 py-2 text-xs sm:text-sm dark:border-brand-300/80"
        >
          <LogIn className="h-4 w-4" />
          {todayPunch?.checkIn ? 'Checked In' : 'Check In'}
        </button>
        <button
          type="button"
          onClick={() => punchAttendance('out')}
          className="btn-secondary border-2 border-slate-300 px-4 py-2 text-xs sm:text-sm dark:border-slate-400 dark:bg-slate-800 dark:text-white dark:hover:border-slate-200 dark:hover:bg-slate-700"
        >
          <LogOut className="h-4 w-4" />
          {todayPunch?.checkOut ? 'Update Check Out' : 'Check Out'}
        </button>
      </div>
    </div>
  );

  const renderAttendanceTable = (rows: typeof attendance, showPerson = false) => (
    <>
      <div className="hidden overflow-x-auto sm:block">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:border-slate-800 dark:text-slate-400">
            <tr>
              <th className="px-4 py-3">Date</th>
              {showPerson && <th className="px-4 py-3">Name &amp; Role</th>}
              <th className="px-4 py-3">Shift Timing</th>
              <th className="px-4 py-3">Check-In</th>
              <th className="px-4 py-3">Check-Out</th>
              <th className="px-4 py-3">Hours</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {rows.map((r) => (
              <tr key={r.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">
                  {formatDateReadable(r.date)}
                </td>
                {showPerson && (
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-900 dark:text-white">{r.userName}</p>
                    <p className="text-[11px] capitalize text-slate-500 dark:text-slate-400">
                      <span className="font-mono font-semibold text-brand-700 dark:text-brand-400">
                        {getUserUniqueId({ id: r.userId, role: r.role })}
                      </span>{' '}
                      • {r.role}
                    </p>
                  </td>
                )}
                <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">{r.shift}</td>
                <td className="px-4 py-3 text-xs font-medium text-slate-800 dark:text-slate-200">
                  {r.checkIn || '—'}
                </td>
                <td className="px-4 py-3 text-xs font-medium text-slate-800 dark:text-slate-200">
                  {r.checkOut || '—'}
                </td>
                <td className="px-4 py-3 text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {r.hoursWorked ? `${r.hoursWorked} hrs` : '—'}
                </td>
                <td className="px-4 py-3">
                  <StatusBadge status={r.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="space-y-3 p-4 sm:hidden">
        {rows.map((r) => (
          <div
            key={r.id}
            className="rounded-xl border border-slate-200 p-3.5 dark:border-slate-800 dark:bg-slate-900/60"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-sm font-bold text-slate-900 dark:text-white">
                  {showPerson ? r.userName : formatDateReadable(r.date)}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {showPerson ? `${formatDateReadable(r.date)} • ${r.role}` : r.shift}
                </p>
              </div>
              <StatusBadge status={r.status} />
            </div>
            <div className="mt-2.5 grid grid-cols-3 gap-2 rounded-lg bg-slate-50 p-2 text-center text-[11px] dark:bg-slate-800/70">
              <div>
                <p className="text-slate-400">In</p>
                <p className="font-semibold text-slate-800 dark:text-slate-200">{r.checkIn || '—'}</p>
              </div>
              <div>
                <p className="text-slate-400">Out</p>
                <p className="font-semibold text-slate-800 dark:text-slate-200">{r.checkOut || '—'}</p>
              </div>
              <div>
                <p className="text-slate-400">Hours</p>
                <p className="font-semibold text-slate-800 dark:text-slate-200">
                  {r.hoursWorked ? `${r.hoursWorked}h` : '—'}
                </p>
              </div>
            </div>
            {r.notes && <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">{r.notes}</p>}
          </div>
        ))}
      </div>
    </>
  );

  // =========================================================================
  // 1. PATIENT WORKSPACE ("My Care")
  // =========================================================================
  if (currentUser.role === 'patient') {
    const myAppointments = appointments.filter((a) => isRecordForPatient(a, currentUser));
    const upcoming = myAppointments.filter((a) => a.status === 'Confirmed' || a.status === 'Checked-In');
    const nextVisit = upcoming[0];
    const myReports = reports.filter((r) => isRecordForPatient(r, currentUser));
    const visitedDoctorIds = new Set(myAppointments.map((a) => a.doctorId));

    return (
      <div className="space-y-6">
        <SectionHeader
          badge="Patient Care Portal"
          title="My Care & Doctor Panel"
          description="View your upcoming appointments, token numbers, consulting doctors, online lab reports, and clinic helpline in one place."
          actions={
            <button type="button" onClick={() => onQuickBook()} className="btn-primary">
              <Plus className="h-4 w-4" /> Book Appointment
            </button>
          }
        />

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="Next Visit Token"
            value={nextVisit ? `#${String(nextVisit.serialNo || 1).padStart(2, '0')}` : 'None'}
            subtext={nextVisit ? 'Tap to check live queue position' : 'Book a slot anytime'}
            icon={<CalendarCheck2 className="h-5 w-5" />}
            accent="teal"
            onClick={() => setTokenPopupOpen(true)}
          />
          <StatCard
            label="My Total Visits"
            value={myAppointments.length}
            subtext={`${upcoming.length} upcoming`}
            icon={<UserCheck className="h-5 w-5" />}
            accent="sky"
            onClick={() => onNavigate('appointments')}
          />
          <StatCard
            label="Online Reports"
            value={myReports.length}
            subtext="Ready to view & download"
            icon={<FileText className="h-5 w-5" />}
            accent="indigo"
            onClick={() => onNavigate('reports')}
          />
          <StatCard
            label="Clinic Doctors"
            value={doctors.length}
            subtext="All specialists available"
            icon={<Stethoscope className="h-5 w-5" />}
            accent="emerald"
            onClick={() => onNavigate('doctors')}
          />
        </div>

        {/* Clinic Timings & Poster Hindi Reminder */}
        <div className="card border-amber-200/80 bg-amber-50/70 p-4 sm:p-5 dark:border-amber-800/50 dark:bg-amber-950/25">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                {settings.clinicName} — Clinic Timings &amp; Important Note
              </p>
              <p className="mt-1 text-xs font-medium text-slate-700 dark:text-slate-300">
                {settings.workingHours}
              </p>
              <p className="mt-1.5 text-xs text-amber-900 dark:text-amber-200">
                कृपया बीमारी से जुड़े जाँच व पुराने इलाज का पर्चा / दवा यदि हो तो साथ में अवश्य लाएँ।
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <a href="tel:+918269828203" className="btn-secondary px-3 py-2 text-xs">
                <Phone className="h-3.5 w-3.5" /> +91 82698 28203
              </a>
              <a href="tel:+918871531901" className="btn-secondary px-3 py-2 text-xs">
                <Phone className="h-3.5 w-3.5" /> +91 88715 31901
              </a>
              <a
                href={getClinicMapUrl(settings.address, settings.mapUrl)}
                target="_blank"
                rel="noreferrer"
                className="btn-primary px-3 py-2 text-xs"
              >
                <MapPin className="h-3.5 w-3.5" /> Clinic Location / Map
              </a>
            </div>
          </div>
        </div>

        {/* Doctor Panel */}
        <div className="card p-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">Consulting Doctor Panel</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Choose a doctor directly to book a confirmed slot with Token Number &amp; Receipt.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('doctors')}
              className="text-xs font-semibold text-brand-600 hover:underline dark:text-brand-400"
            >
              View full directory
            </button>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {doctors.map((doc) => (
              <div
                key={doc.id}
                className="flex flex-col rounded-xl border border-slate-200 p-4 dark:border-slate-800 dark:bg-slate-900/50"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-sm font-bold text-white ${doc.avatarGradient}`}
                    >
                      {doc.avatarInitials}
                    </div>
                    <div>
                      <p className="text-sm font-bold text-slate-900 dark:text-white">{doc.name}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{doc.specialty}</p>
                    </div>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  <StatusBadge status={doc.status} />
                  {visitedDoctorIds.has(doc.id) && (
                    <span className="badge bg-sky-50 text-sky-700 ring-1 ring-sky-200 dark:bg-sky-900/30 dark:text-sky-300 dark:ring-sky-800">
                      Visited Before
                    </span>
                  )}
                </div>
                <p className="mt-2.5 text-xs text-slate-600 dark:text-slate-400">{doc.qualifications}</p>
                <p className="mt-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">
                  {doc.room} • Fee: ₹{doc.fee}
                </p>
                <button
                  type="button"
                  onClick={() => onQuickBook(doc.id)}
                  className="btn-primary mt-4 w-full justify-center py-2 text-xs"
                >
                  <CalendarCheck2 className="h-3.5 w-3.5" />
                  {visitedDoctorIds.has(doc.id) ? 'Book Follow-Up' : 'Book Appointment'}
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* My Appointments + Quick Links */}
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="card p-5 lg:col-span-2">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">My Appointments</h2>
              <button
                type="button"
                onClick={() => onNavigate('appointments')}
                className="text-xs font-semibold text-brand-600 hover:underline dark:text-brand-400"
              >
                Receipts &amp; details →
              </button>
            </div>
            {myAppointments.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center dark:border-slate-700">
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                  No appointments linked to {currentUser.phone || currentUser.email} yet.
                </p>
                <button
                  type="button"
                  onClick={() => onQuickBook()}
                  className="btn-primary mt-3 text-xs"
                >
                  Book Your First Visit
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {myAppointments.slice(0, 6).map((apt) => (
                  <div
                    key={apt.id}
                    className="flex flex-col gap-2 rounded-xl border border-slate-200 p-3.5 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md bg-brand-600 px-2 py-0.5 text-[11px] font-bold text-white">
                          Token #{String(apt.serialNo || 1).padStart(2, '0')}
                        </span>
                        <span className="font-mono text-xs font-semibold text-slate-500 dark:text-slate-400">
                          {apt.id}
                        </span>
                        <StatusBadge status={apt.status} />
                      </div>
                      <p className="mt-1 text-sm font-bold text-slate-900 dark:text-white">
                        {apt.doctorName} — {apt.specialty}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {formatDateReadable(apt.date)} • {apt.timeSlot} • {apt.paymentStatus || 'Pay at Clinic'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate('appointments')}
                      className="btn-secondary shrink-0 px-3 py-1.5 text-xs"
                    >
                      Open Receipt
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="card p-5">
            <h2 className="mb-3 text-base font-bold text-slate-900 dark:text-white">Quick Patient Services</h2>
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => onNavigate('reports')}
                className="flex w-full items-center gap-3 rounded-xl border border-slate-200 p-3 text-left transition hover:border-brand-400 dark:border-slate-800 dark:hover:border-brand-700"
              >
                <FileText className="h-5 w-5 text-indigo-500" />
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">Online Lab Reports</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{myReports.length} reports linked</p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('feedback')}
                className="flex w-full items-center gap-3 rounded-xl border border-slate-200 p-3 text-left transition hover:border-brand-400 dark:border-slate-800 dark:hover:border-brand-700"
              >
                <MessageSquareHeart className="h-5 w-5 text-rose-500" />
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">Share Feedback</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Rate your doctor &amp; visit</p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => setTokenPopupOpen(true)}
                className="flex w-full items-center gap-3 rounded-xl border border-brand-200 bg-brand-50/50 p-3 text-left transition hover:border-brand-400 dark:border-brand-800 dark:bg-brand-950/30"
              >
                <Clock className="h-5 w-5 text-brand-600 dark:text-brand-400" />
                <div>
                  <p className="text-sm font-semibold text-brand-700 dark:text-brand-300">Live Token Status</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Check how many patients are ahead</p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('profile')}
                className="flex w-full items-center gap-3 rounded-xl border border-slate-200 p-3 text-left transition hover:border-brand-400 dark:border-slate-800 dark:hover:border-brand-700"
              >
                <Users className="h-5 w-5 text-brand-500" />
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">Saved Medical Profile</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Blood group, contact &amp; password</p>
                </div>
              </button>
            </div>
          </div>
        </div>
        <PatientTokenPopup
          open={tokenPopupOpen}
          onClose={() => setTokenPopupOpen(false)}
          onBookNow={() => onQuickBook()}
        />
      </div>
    );
  }

  // =========================================================================
  // 2. STAFF WORKSPACE ("Attendance & Desk")
  // =========================================================================
  if (currentUser.role === 'staff') {
    const queue = appointments
      .filter((a) => a.status !== 'Cancelled')
      .sort((a, b) => b.date.localeCompare(a.date));

    const handleExportStaffAttendance = () => {
      exportToCsv(
        `Staff_Attendance_${currentUser.name.replace(/\s+/g, '_')}.csv`,
        ['Date', 'Name', 'Shift', 'Check-In', 'Check-Out', 'Hours', 'Status', 'Notes'],
        myAttendance.map((r) => [
          r.date,
          r.userName,
          r.shift,
          r.checkIn || '',
          r.checkOut || '',
          r.hoursWorked || 0,
          r.status,
          r.notes || '',
        ])
      );
    };

    return (
      <div className="space-y-6">
        <SectionHeader
          badge="Hospital OPD Staff Desk"
          title="Attendance, Timing & Regular OPD Queue"
          description="Regular hospital treatments are managed from Staff Login. External, Emergency & Referred cases entered by Admin automatically appear here with full details."
          actions={
            <>
              <button type="button" onClick={handleExportStaffAttendance} className="btn-secondary text-xs">
                <Download className="h-4 w-4" /> Export Attendance CSV
              </button>
              <button type="button" onClick={() => onQuickBook()} className="btn-primary text-xs">
                <Plus className="h-4 w-4" /> Register Walk-In
              </button>
            </>
          }
        />

        <PunchBar />

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="Present Days"
            value={myAttendanceSummary.present}
            subtext={monthLabel}
            icon={<CheckCircle2 className="h-5 w-5" />}
            accent="emerald"
          />
          <StatCard
            label="Half Day / Late"
            value={myAttendanceSummary.halfOrLate}
            subtext={`${myAttendanceSummary.leave} leave day(s)`}
            icon={<Clock className="h-5 w-5" />}
            accent="amber"
          />
          <StatCard
            label="Total Duty Hours"
            value={`${myAttendanceSummary.hours}h`}
            subtext="Logged this period"
            icon={<Activity className="h-5 w-5" />}
            accent="teal"
          />
          <StatCard
            label="Pending Verification"
            value={formatINR(paymentSummary.pendingUpi)}
            subtext={`Paid: ${formatINR(paymentSummary.paid)}`}
            icon={<Wallet className="h-5 w-5" />}
            accent="indigo"
          />
        </div>

        {/* Assigned Patients & Desk Queue */}
        <div className="card overflow-hidden">
          <div className="flex flex-col gap-2 border-b border-slate-200 p-5 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Assigned Patients &amp; Front Desk Queue
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Check patients in, verify Cash / UPI payments, and guide them to their doctor&apos;s chamber.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('crm')}
              className="btn-secondary shrink-0 px-3 py-1.5 text-xs"
            >
              Open Leads CRM →
            </button>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {queue.slice(0, 8).map((apt) => (
              <div
                key={apt.id}
                className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-brand-600 px-1.5 py-0.5 text-[11px] font-bold text-white">
                      #{String(apt.serialNo || 1).padStart(2, '0')}
                    </span>
                    <span className="text-sm font-bold text-slate-900 dark:text-white">{apt.patientName}</span>
                    {(apt.patientAge || apt.patientGender || apt.patientBloodGroup) && (
                      <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        ({[apt.patientAge ? `${apt.patientAge}Y` : '', apt.patientGender || '', apt.patientBloodGroup || ''].filter(Boolean).join(', ')})
                      </span>
                    )}
                    {apt.visitType === 'Emergency' && (
                      <span className="rounded bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                        EMERGENCY
                      </span>
                    )}
                    <StatusBadge status={apt.status} />
                    <StatusBadge status={apt.paymentStatus || 'Pay at Clinic'} />
                  </div>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {apt.doctorName} • {formatDateReadable(apt.date)} • {apt.timeSlot} •{' '}
                    <SensitiveText value={apt.patientPhone} maskedValue={maskPhone(apt.patientPhone)} /> •{' '}
                    {apt.paymentMode || 'Cash (Pay at Clinic)'}
                    {apt.paymentRef ? (
                      <>
                        {' '}
                        • UTR: <SensitiveText value={apt.paymentRef} maskedValue={maskText(apt.paymentRef, 4)} />
                      </>
                    ) : null}
                  </p>
                  {apt.forwardedFromDoctorName && (
                    <p className="mt-0.5 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                      Forwarded from {apt.forwardedFromDoctorName}
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => openForwardModal(apt)}
                    className="btn-secondary px-3 py-1.5 text-xs"
                  >
                    <Forward className="h-3.5 w-3.5" /> Forward
                  </button>
                  {apt.status === 'Confirmed' && (
                    <button
                      type="button"
                      onClick={() => updateAppointmentStatus(apt.id, 'Checked-In')}
                      className="btn-secondary px-3 py-1.5 text-xs"
                    >
                      Check-In Patient
                    </button>
                  )}
                  {apt.paymentStatus !== 'Paid' && (
                    <button
                      type="button"
                      onClick={() => markAppointmentPaid(apt.id)}
                      className="btn-primary px-3 py-1.5 text-xs"
                    >
                      Mark Paid
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Today's Procedure / OT Guidance + Monthly Attendance */}
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="card overflow-hidden lg:col-span-2">
            <div className="border-b border-slate-200 p-5 dark:border-slate-800">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Monthly Attendance Complete Detail ({monthLabel})
              </h2>
            </div>
            {renderAttendanceTable(myAttendance, false)}
          </div>
          <div className="card p-5">
            <h2 className="mb-3 flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
              <Scissors className="h-4 w-4 text-brand-500" /> OT / Therapy Desk Board
            </h2>
            <div className="space-y-2.5">
              {otSchedule.map((o) => (
                <div
                  key={o.id}
                  className="rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-bold text-slate-900 dark:text-white">{o.procedure}</p>
                    <StatusBadge status={o.status} />
                  </div>
                  <p className="mt-1 text-slate-600 dark:text-slate-400">
                    <SensitiveText value={o.patientPhone} maskedValue={maskPhone(o.patientPhone)} /> • {o.doctorName}
                  </p>
                  <p className="mt-0.5 text-slate-500 dark:text-slate-400">
                    {formatDateReadable(o.date)} • {o.time} • {o.room}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
        <ForwardModal />
      </div>
    );
  }

  // =========================================================================
  // 3. DOCTOR WORKSPACE ("My Duty & OT")
  // =========================================================================
  if (currentUser.role === 'doctor') {
    const myDocId = resolveDoctorIdForUser(currentUser, doctors) || '__unassigned__';
    const myDoc = doctorMap.get(myDocId);
    const myPatients = appointments
      .filter((a) => isRecordForDoctor(a, myDocId, doctors))
      .sort((a, b) => b.date.localeCompare(a.date));
    const myOT = showAllDoctorOT ? otSchedule : otSchedule.filter((o) => o.doctorId === myDocId);
    const mySalary = salaries.find((s) => s.userId === currentUser.id) || salaries[1];
    const docStats = getDoctorConsultationStats(myDocId);
    const shareEarnings = Math.round(((docStats.revenue || 0) * (mySalary?.consultationSharePct || 0)) / 100);
    const netSalary = mySalary
      ? Math.max(0, mySalary.baseSalary + shareEarnings + mySalary.bonus - mySalary.deductions)
      : 0;

    return (
      <div className="space-y-6">
        <SectionHeader
          badge={`Doctor ID: ${getUserUniqueId(currentUser)}`}
          title={`${currentUser.name} — Duty, Salary & OT`}
          description="Manage your assigned patients, daily attendance, OT & therapy schedule, and monthly salary payout."
          actions={
            <div className="flex flex-wrap items-center gap-2">
              {myDoc && (
                <select
                  value={myDoc.status}
                  onChange={(e) => updateDoctorStatus(myDoc.id, e.target.value as DoctorStatus)}
                  className="input w-auto py-2 text-xs font-semibold"
                  aria-label="Update doctor availability"
                >
                  {(['Available', 'In Consultation', 'On Break', 'Off Duty'] as DoctorStatus[]).map((st) => (
                    <option key={st} value={st}>
                      Status: {st}
                    </option>
                  ))}
                </select>
              )}
              <button type="button" onClick={() => openOtModal(myDocId)} className="btn-primary text-xs">
                <Plus className="h-4 w-4" /> Schedule OT / Procedure
              </button>
            </div>
          }
        />

        <PunchBar />

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="Assigned Patients"
            value={myPatients.length}
            subtext={`${docStats.completedVisits} completed`}
            icon={<Users className="h-5 w-5" />}
            accent="teal"
            onClick={() => setDoctorTab('patients')}
          />
          <StatCard
            label="Present Days"
            value={myAttendanceSummary.present}
            subtext={`${myAttendanceSummary.hours}h logged`}
            icon={<CheckCircle2 className="h-5 w-5" />}
            accent="emerald"
            onClick={() => setDoctorTab('attendance')}
          />
          <StatCard
            label="Est. Monthly Payout"
            value={displayMoney(netSalary)}
            subtext={mySalary?.paymentStatus || 'Pending'}
            icon={<BadgeIndianRupee className="h-5 w-5" />}
            accent="indigo"
            onClick={() => setDoctorTab('salary')}
          />
          <StatCard
            label="My OT / Procedures"
            value={otSchedule.filter((o) => o.doctorId === myDocId).length}
            subtext="Scheduled & active cases"
            icon={<Scissors className="h-5 w-5" />}
            accent="amber"
            onClick={() => setDoctorTab('ot')}
          />
        </div>

        {/* Doctor Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
          {(
            [
              { id: 'patients', label: 'Assigned Patients' },
              { id: 'ot', label: 'OT & Procedures' },
              { id: 'salary', label: 'Monthly Salary & Payslip' },
              { id: 'attendance', label: 'My Attendance' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setDoctorTab(t.id)}
              className={`rounded-lg px-4 py-2 text-xs font-semibold transition sm:text-sm ${
                doctorTab === t.id
                  ? 'bg-brand-600 text-white'
                  : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {doctorTab === 'patients' && (
          <div className="card overflow-hidden">
            <div className="border-b border-slate-200 p-5 dark:border-slate-800">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Patients Assigned to {currentUser.name}
              </h2>
            </div>
            {myPatients.length === 0 ? (
              <p className="p-6 text-center text-sm text-slate-500">No patients assigned yet.</p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {myPatients.map((apt) => (
                  <div
                    key={apt.id}
                    className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded bg-brand-600 px-1.5 py-0.5 text-[11px] font-bold text-white">
                          Token #{String(apt.serialNo || 1).padStart(2, '0')}
                        </span>
                        <span className="text-sm font-bold text-slate-900 dark:text-white">
                          {apt.patientName}
                        </span>
                        {(apt.patientAge || apt.patientGender || apt.patientBloodGroup) && (
                          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                            ({[apt.patientAge ? `${apt.patientAge}Y` : '', apt.patientGender || '', apt.patientBloodGroup || ''].filter(Boolean).join(', ')})
                          </span>
                        )}
                        {apt.visitType && (
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                              apt.visitType === 'Emergency'
                                ? 'bg-rose-600 text-white'
                                : 'bg-sky-50 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300'
                            }`}
                          >
                            {apt.visitType}
                          </span>
                        )}
                        <StatusBadge status={apt.status} />
                      </div>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        {formatDateReadable(apt.date)} • {apt.timeSlot} •{' '}
                        <SensitiveText value={apt.patientPhone} maskedValue={maskPhone(apt.patientPhone)} /> • {apt.reason}
                      </p>
                      {apt.patientAllergies && (
                        <p className="mt-1 inline-block rounded bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
                          Allergy / History: {apt.patientAllergies}
                        </p>
                      )}
                      {apt.forwardedFromDoctorName && (
                        <p className="mt-0.5 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                          Forwarded from {apt.forwardedFromDoctorName}
                          {apt.forwardedNote ? ` — ${apt.forwardedNote}` : ''}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openForwardModal(apt)}
                        className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-900/30 dark:text-indigo-300"
                      >
                        <Forward className="h-3.5 w-3.5" /> Forward
                      </button>
                      <select
                        value={apt.status}
                        onChange={(e) => updateAppointmentStatus(apt.id, e.target.value as AppointmentStatus)}
                        className="input w-auto py-1.5 text-xs"
                      >
                        {APT_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => onNavigate('reports')}
                        className="btn-secondary px-3 py-1.5 text-xs"
                      >
                        Reports
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {doctorTab === 'attendance' && (
          <div className="card overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 p-5 dark:border-slate-800">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Monthly Attendance Log ({monthLabel})
              </h2>
              <button
                type="button"
                onClick={() =>
                  exportToCsv(
                    `Doctor_Attendance_${currentUser.name.replace(/\s+/g, '_')}.csv`,
                    ['Date', 'Shift', 'Check-In', 'Check-Out', 'Hours', 'Status'],
                    myAttendance.map((r) => [
                      r.date,
                      r.shift,
                      r.checkIn || '',
                      r.checkOut || '',
                      r.hoursWorked || 0,
                      r.status,
                    ])
                  )
                }
                className="btn-secondary px-3 py-1.5 text-xs"
              >
                <Download className="h-3.5 w-3.5" /> CSV
              </button>
            </div>
            {renderAttendanceTable(myAttendance, false)}
          </div>
        )}

        {doctorTab === 'salary' && mySalary && (
          <div className="card p-5 sm:p-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  Monthly Salary &amp; Consultation Share ({monthLabel})
                </h2>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {mySalary.title} • Automatic share calculated from completed appointments.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowSalaryNumbers((v) => !v)}
                  className="btn-secondary px-3 py-2 text-xs"
                >
                  {showSalaryNumbers ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  {showSalaryNumbers ? 'Hide Salary' : 'Show Salary'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadPayslip(
                      mySalary,
                      settings.clinicName,
                      settings.workingHours,
                      settings.phone,
                      shareEarnings,
                      docStats.completedVisits,
                      monthLabel
                    )
                  }
                  className="btn-primary px-4 py-2 text-xs"
                >
                  <Download className="h-4 w-4" /> Download B&amp;W Payslip
                </button>
              </div>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                <p className="text-xs text-slate-500">Base Salary</p>
                <p className="mt-1 text-xl font-bold text-slate-900 dark:text-white">
                  {displayMoney(mySalary.baseSalary)}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                <p className="text-xs text-slate-500">
                  Consultation Share ({mySalary.consultationSharePct}%)
                </p>
                <p className="mt-1 text-xl font-bold text-emerald-600 dark:text-emerald-400">
                  + {displayMoney(shareEarnings)}
                </p>
                <p className="text-[11px] text-slate-400">{docStats.completedVisits} completed visits</p>
              </div>
              <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                <p className="text-xs text-slate-500">Bonus / Deductions</p>
                <p className="mt-1 text-xl font-bold text-slate-900 dark:text-white">
                  +{displayMoney(mySalary.bonus)} / -{displayMoney(mySalary.deductions)}
                </p>
              </div>
              <div className="rounded-xl border border-brand-300 bg-brand-50/70 p-4 dark:border-brand-700 dark:bg-brand-950/40">
                <p className="text-xs font-semibold text-brand-700 dark:text-brand-300">Net Payable</p>
                <p className="mt-1 text-2xl font-bold text-brand-700 dark:text-brand-300">
                  {displayMoney(netSalary)}
                </p>
                <div className="mt-1">
                  <StatusBadge status={mySalary.paymentStatus} />
                </div>
              </div>
            </div>
          </div>
        )}

        {doctorTab === 'ot' && (
          <div className="card overflow-hidden">
            <div className="flex flex-col gap-3 border-b border-slate-200 p-5 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  OT / Procedure / Therapy Schedule
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Track who is scheduled for OT, neurotherapy, or minor procedures.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setShowAllDoctorOT((v) => !v)}
                  className="btn-secondary px-3 py-1.5 text-xs"
                >
                  {showAllDoctorOT ? 'Show Only Mine' : 'Show All Clinic Cases'}
                </button>
                <button
                  type="button"
                  onClick={() => openOtModal(myDocId)}
                  className="btn-primary px-3 py-1.5 text-xs"
                >
                  <Plus className="h-3.5 w-3.5" /> Add OT Case
                </button>
              </div>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {myOT.map((o) => (
                <div
                  key={o.id}
                  className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[11px] font-semibold text-slate-500">{o.id}</span>
                      <span className="text-sm font-bold text-slate-900 dark:text-white">{o.procedure}</span>
                      <StatusBadge status={o.status} />
                    </div>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                      Patient: <strong>{o.patientName}</strong> (
                      <SensitiveText value={o.patientPhone} maskedValue={maskPhone(o.patientPhone)} />) • Doctor: {o.doctorName}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {formatDateReadable(o.date)} • {o.time} ({o.duration}) • {o.room}
                    </p>
                    {o.notes && <p className="mt-1 text-xs text-brand-700 dark:text-brand-300">{o.notes}</p>}
                  </div>
                  <select
                    value={o.status}
                    onChange={(e) => updateOTStatus(o.id, e.target.value as OTStatus)}
                    className="input w-auto py-1.5 text-xs"
                  >
                    {OT_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Schedule OT Modal */}
        <Modal open={otModalOpen} onClose={() => setOtModalOpen(false)} title="Schedule OT / Procedure / Therapy">
          <form onSubmit={handleSaveOT} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label">Patient Name *</label>
                <input
                  required
                  value={otForm.patientName}
                  onChange={(e) => setOtForm((f) => ({ ...f, patientName: e.target.value }))}
                  className="input"
                  placeholder="Enter patient name"
                />
              </div>
              <div>
                <label className="label">Patient Phone ({otForm.patientPhone.length}/10)</label>
                <input
                  type="tel"
                  inputMode="numeric"
                  minLength={10}
                  maxLength={10}
                  pattern="[0-9]{10}"
                  value={otForm.patientPhone}
                  onChange={(e) => setOtForm((f) => ({ ...f, patientPhone: sanitizePhone10(e.target.value) }))}
                  className="input tracking-wider"
                  placeholder="10-digit number"
                />
              </div>
            </div>
            <div>
              <label className="label">Procedure / Therapy / OT Name *</label>
              <input
                required
                value={otForm.procedure}
                onChange={(e) => setOtForm((f) => ({ ...f, procedure: e.target.value }))}
                className="input"
                placeholder="e.g., Neurotherapy Session, Minor Procedure"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="label">Date</label>
                <input
                  type="date"
                  value={otForm.date}
                  onChange={(e) => setOtForm((f) => ({ ...f, date: e.target.value }))}
                  className="input"
                />
              </div>
              <div>
                <label className="label">Time</label>
                <input
                  value={otForm.time}
                  onChange={(e) => setOtForm((f) => ({ ...f, time: e.target.value }))}
                  className="input"
                  placeholder="04:00 PM"
                />
              </div>
              <div>
                <label className="label">Duration</label>
                <input
                  value={otForm.duration}
                  onChange={(e) => setOtForm((f) => ({ ...f, duration: e.target.value }))}
                  className="input"
                  placeholder="30 mins"
                />
              </div>
            </div>
            <div>
              <label className="label">OT / Room / Bay</label>
              <input
                value={otForm.room}
                onChange={(e) => setOtForm((f) => ({ ...f, room: e.target.value }))}
                className="input"
              />
            </div>
            <div>
              <label className="label">Pre-op / Care Notes</label>
              <textarea
                rows={2}
                value={otForm.notes}
                onChange={(e) => setOtForm((f) => ({ ...f, notes: e.target.value }))}
                className="input"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setOtModalOpen(false)} className="btn-secondary">
                Cancel
              </button>
              <button type="submit" className="btn-primary">
                Save Schedule
              </button>
            </div>
          </form>
        </Modal>
        <ForwardModal />
      </div>
    );
  }

  // =========================================================================
  // 4. ADMIN WORKSPACE ("Staff, Salary & OT")
  // =========================================================================
  const filteredAttendance =
    attFilter === 'all' ? attendance : attendance.filter((a) => a.role === attFilter);
  const sortedAllAttendance = [...filteredAttendance].sort((a, b) => b.date.localeCompare(a.date));

  const filteredOT =
    otFilterDoc === 'all' ? otSchedule : otSchedule.filter((o) => o.doctorId === otFilterDoc);

  const pendingPayments = appointments.filter(
    (a) => a.status !== 'Cancelled' && a.paymentStatus !== 'Paid'
  );

  const totalMonthlyPayroll = salaries.reduce((sum, s) => {
    const docId = getLinkedDoctorIdForUser(s.userId);
    const stats = getDoctorConsultationStats(docId);
    const share = Math.round(((stats.revenue || 0) * (s.consultationSharePct || 0)) / 100);
    return sum + Math.max(0, s.baseSalary + share + s.bonus - s.deductions);
  }, 0);

  const handleAdminIntakeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIntakeError('');
    if (!intakeForm.patientName.trim()) {
      setIntakeError('Please enter patient full name.');
      return;
    }
    if (intakeForm.patientPhone.length !== 10) {
      setIntakeError('Patient mobile number must be exactly 10 digits.');
      return;
    }
    if (intakeForm.emergencyContact && intakeForm.emergencyContact.length !== 10) {
      setIntakeError('Emergency / attendant phone must be exactly 10 digits.');
      return;
    }
    const doc = doctorMap.get(intakeForm.doctorId) || doctors[0];
    if (!doc) return;

    // 1) Permanently create/find Patient Account so they can reset password anytime via Forgot Password (Auto-OTP)
    const patientAccount = registerPatientByAdmin({
      name: intakeForm.patientName.trim(),
      phone: intakeForm.patientPhone,
      email: intakeForm.patientEmail.trim() || undefined,
      gender: intakeForm.patientGender,
      bloodGroup: intakeForm.patientBloodGroup || undefined,
      address: intakeForm.patientAddress.trim() || undefined,
      emergencyContact:
        intakeForm.emergencyContact.length === 10
          ? `+91 ${intakeForm.emergencyContact.slice(0, 5)} ${intakeForm.emergencyContact.slice(5)}`
          : undefined,
      medicalNotes: intakeForm.patientAllergies.trim() || undefined,
    });

    const pId = getUserUniqueId(patientAccount);
    const reasonText = [
      `[${intakeForm.intakeType}${intakeForm.referredBy.trim() ? ` — Ref: ${intakeForm.referredBy.trim()}` : ''}]`,
      intakeForm.problem.trim() || 'Immediate assessment',
    ].join(' ');

    // 2) Create assigned appointment visible immediately to Staff, Doctors, Admin & Live Token TV
    const created = addAppointment({
      patientId: pId,
      patientName: intakeForm.patientName.trim(),
      patientPhone: `+91 ${intakeForm.patientPhone.slice(0, 5)} ${intakeForm.patientPhone.slice(5)}`,
      patientEmail: patientAccount.email,
      patientAge: intakeForm.patientAge ? Math.min(120, Math.max(0, Number(intakeForm.patientAge))) : undefined,
      patientGender: intakeForm.patientGender,
      patientBloodGroup: intakeForm.patientBloodGroup || undefined,
      patientAddress: intakeForm.patientAddress.trim() || undefined,
      patientAllergies: intakeForm.patientAllergies.trim() || undefined,
      emergencyContact:
        intakeForm.emergencyContact.length === 10
          ? `+91 ${intakeForm.emergencyContact.slice(0, 5)} ${intakeForm.emergencyContact.slice(5)}`
          : undefined,
      visitType: intakeForm.intakeType === 'Emergency' ? 'Emergency' : 'New Visit',
      doctorId: doc.id,
      doctorName: doc.name,
      specialty: doc.specialty,
      date: todayIso(),
      timeSlot: (() => {
        const dStr = todayIso();
        const slots = getAutoSlotsForDate(dStr, doc.timeSlots);
        const taken = new Set(
          appointments
            .filter((a) => a.doctorId === doc.id && a.date === dStr && a.status !== 'Cancelled')
            .map((a) => a.timeSlot)
        );
        if (intakeForm.timeSlot && slots.includes(intakeForm.timeSlot) && !taken.has(intakeForm.timeSlot)) {
          return intakeForm.timeSlot;
        }
        return slots.find((s) => !taken.has(s)) || slots[0] || '09:00 AM';
      })(),
      reason: reasonText,
      status: intakeForm.intakeType === 'Emergency' ? 'Checked-In' : 'Confirmed',
      source: 'Walk-In',
      paymentMode: intakeForm.paymentMode,
      paymentStatus:
        intakeForm.paymentMode === 'Online Payment (UPI)' ? 'Pending Verification' : 'Pay at Clinic',
      paymentRef: intakeForm.paymentRef.trim() || undefined,
      consultationFee: doc.fee,
      notes: `Admin Intake (${intakeForm.intakeType}) • Patient ID: ${pId}${
        intakeForm.referredBy.trim() ? ` • Referred by: ${intakeForm.referredBy.trim()}` : ''
      }`,
    });

    if (created) {
      setIntakeReceipt(created);
      setIntakeForm((f) => ({
        ...f,
        referredBy: '',
        patientName: '',
        patientPhone: '',
        patientEmail: '',
        patientAge: '',
        patientBloodGroup: '',
        patientAddress: '',
        emergencyContact: '',
        patientAllergies: '',
        problem: '',
        paymentRef: '',
      }));
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        badge={`Admin ID: ${getUserUniqueId(currentUser)}`}
        title="Staff, Attendance, Salary, OT & Intake"
        description="Log external, emergency & referred patient formalities here (auto-creates permanent Patient ID + visible to all staff & doctors), plus manage payroll, attendance & OT."
        actions={
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setAdminTab('intake')} className="btn-secondary text-xs">
              + Emergency / Referral Intake
            </button>
            <button type="button" onClick={() => openOtModal()} className="btn-primary text-xs">
              <Plus className="h-4 w-4" /> Schedule OT / Procedure
            </button>
          </div>
        }
      />

      <PunchBar />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Verified Revenue"
          value={formatINR(paymentSummary.paid)}
          subtext={`Cash/Clinic due: ${formatINR(paymentSummary.cashDue)}`}
          icon={<Wallet className="h-5 w-5" />}
          accent="emerald"
          onClick={() => setAdminTab('overview')}
        />
        <StatCard
          label="Pending UPI Verify"
          value={formatINR(paymentSummary.pendingUpi)}
          subtext={`${pendingPayments.length} unpaid visit(s)`}
          icon={<CheckCircle2 className="h-5 w-5" />}
          accent="amber"
          onClick={() => setAdminTab('overview')}
        />
        <StatCard
          label="Monthly Payroll"
          value={displayMoney(totalMonthlyPayroll)}
          subtext={`${salaries.length} doctors & staff`}
          icon={<BadgeIndianRupee className="h-5 w-5" />}
          accent="indigo"
          onClick={() => setAdminTab('payroll')}
        />
        <StatCard
          label="OT & Procedures"
          value={otSchedule.length}
          subtext={`${otSchedule.filter((o) => o.status !== 'Completed').length} active/upcoming`}
          icon={<Scissors className="h-5 w-5" />}
          accent="teal"
          onClick={() => setAdminTab('ot')}
        />
      </div>

      {/* Admin Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
        {(
          [
            { id: 'intake', label: 'Emergency / Referral Intake' },
            { id: 'overview', label: 'Payments & Overview' },
            { id: 'attendance', label: 'Attendance Log' },
            { id: 'payroll', label: 'Salary & Payroll' },
            { id: 'ot', label: 'OT / Procedure Schedule' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setAdminTab(t.id)}
            className={`rounded-lg px-4 py-2 text-xs font-semibold transition sm:text-sm ${
              adminTab === t.id
                ? t.id === 'intake'
                  ? 'bg-rose-600 text-white'
                  : 'bg-brand-600 text-white'
                : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {adminTab === 'intake' && (
        <div className="card p-5 sm:p-6">
          <div className="mb-4 border-b border-slate-200 pb-4 dark:border-slate-800">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              External, Emergency &amp; Referred Patient Intake Formality
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Regular hospital OPD bookings are handled from Staff Login. Use this Admin form for Emergency, Referred, or Outside cases — it permanently registers the patient&apos;s mobile &amp; Unique Patient ID (so they can set/reset password anytime via Forgot Password OTP) and shows full details to Staff &amp; the assigned Doctor.
            </p>
          </div>
          <form onSubmit={handleAdminIntakeSubmit} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="label">Case Type *</label>
                <div className="grid grid-cols-3 gap-1">
                  {(['Emergency', 'Referred', 'Outside Walk-In'] as const).map((ct) => (
                    <button
                      key={ct}
                      type="button"
                      onClick={() => setIntakeForm((f) => ({ ...f, intakeType: ct }))}
                      className={`rounded-lg px-2 py-2 text-[11px] font-bold transition ${
                        intakeForm.intakeType === ct
                          ? ct === 'Emergency'
                            ? 'bg-rose-600 text-white'
                            : 'bg-brand-600 text-white'
                          : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {ct === 'Outside Walk-In' ? 'Outside' : ct}
                    </button>
                  ))}
                </div>
              </div>
              <div className="sm:col-span-2">
                <label className="label">Referred By / Source Hospital (Optional)</label>
                <input
                  className="input"
                  value={intakeForm.referredBy}
                  onChange={(e) => setIntakeForm((f) => ({ ...f, referredBy: e.target.value }))}
                  placeholder="e.g., Referring clinic/doctor name or brought by family"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="label">Patient Full Name *</label>
                <input
                  required
                  className="input"
                  value={intakeForm.patientName}
                  onChange={(e) => setIntakeForm((f) => ({ ...f, patientName: e.target.value }))}
                  placeholder="Full name"
                />
              </div>
              <div>
                <label className="label">Mobile ({intakeForm.patientPhone.length}/10) *</label>
                <input
                  required
                  type="tel"
                  inputMode="numeric"
                  minLength={10}
                  maxLength={10}
                  pattern="[0-9]{10}"
                  className="input tracking-wider"
                  value={intakeForm.patientPhone}
                  onChange={(e) => setIntakeForm((f) => ({ ...f, patientPhone: sanitizePhone10(e.target.value) }))}
                  placeholder="10-digit mobile"
                />
              </div>
              <div>
                <label className="label">Age (Years)</label>
                <input
                  type="number"
                  min={0}
                  max={120}
                  className="input"
                  value={intakeForm.patientAge}
                  onChange={(e) => setIntakeForm((f) => ({ ...f, patientAge: e.target.value }))}
                  placeholder="e.g., 45"
                />
              </div>
              <div>
                <label className="label">Gender &amp; Blood Group</label>
                <div className="grid grid-cols-2 gap-1.5">
                  <select
                    className="input px-2 text-xs"
                    value={intakeForm.patientGender}
                    onChange={(e) =>
                      setIntakeForm((f) => ({ ...f, patientGender: e.target.value as 'Male' | 'Female' | 'Other' }))
                    }
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                  <select
                    className="input px-2 text-xs"
                    value={intakeForm.patientBloodGroup}
                    onChange={(e) => setIntakeForm((f) => ({ ...f, patientBloodGroup: e.target.value }))}
                  >
                    <option value="">Blood</option>
                    {['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'].map((bg) => (
                      <option key={bg} value={bg}>{bg}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label className="label">Email (Optional — auto-created if blank)</label>
                <input
                  type="email"
                  className="input"
                  value={intakeForm.patientEmail}
                  onChange={(e) => setIntakeForm((f) => ({ ...f, patientEmail: e.target.value }))}
                  placeholder="Optional email"
                />
              </div>
              <div>
                <label className="label">Village / City / Area</label>
                <input
                  className="input"
                  value={intakeForm.patientAddress}
                  onChange={(e) => setIntakeForm((f) => ({ ...f, patientAddress: e.target.value }))}
                  placeholder="City / area"
                />
              </div>
              <div>
                <label className="label">Attendant / Emergency ({intakeForm.emergencyContact.length}/10)</label>
                <input
                  type="tel"
                  inputMode="numeric"
                  minLength={10}
                  maxLength={10}
                  pattern="[0-9]{10}"
                  className="input tracking-wider"
                  value={intakeForm.emergencyContact}
                  onChange={(e) => setIntakeForm((f) => ({ ...f, emergencyContact: sanitizePhone10(e.target.value) }))}
                  placeholder="10-digit optional"
                />
              </div>
            </div>

            <div>
              <label className="label">Problem / Symptom Chips</label>
              <div className="mb-2 flex flex-wrap gap-1.5">
                {COMMON_SYMPTOMS_AND_DISEASES.slice(0, 12).map((sym) => (
                  <button
                    key={sym}
                    type="button"
                    onClick={() =>
                      setIntakeForm((f) => ({
                        ...f,
                        problem: f.problem ? (f.problem.includes(sym) ? f.problem : `${f.problem}, ${sym}`) : sym,
                      }))
                    }
                    className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${
                      intakeForm.problem.includes(sym)
                        ? 'bg-brand-600 text-white'
                        : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {sym}
                  </button>
                ))}
              </div>
              <input
                className="input"
                value={intakeForm.problem}
                onChange={(e) => setIntakeForm((f) => ({ ...f, problem: e.target.value }))}
                placeholder="Describe patient complaint / emergency condition..."
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="label">Assign Doctor *</label>
                <select
                  className="input"
                  value={intakeForm.doctorId}
                  onChange={(e) => {
                    const nextDoc = doctorMap.get(e.target.value);
                    setIntakeForm((f) => ({
                      ...f,
                      doctorId: e.target.value,
                      timeSlot: getAutoSlotsForDate(todayIso(), nextDoc?.timeSlots)[0] || f.timeSlot,
                    }));
                  }}
                >
                  {doctors.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} [{d.status}]
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">Allergies / Conditions</label>
                <input
                  className="input"
                  value={intakeForm.patientAllergies}
                  onChange={(e) => setIntakeForm((f) => ({ ...f, patientAllergies: e.target.value }))}
                  placeholder="BP, Sugar, Drug allergy..."
                />
              </div>
              <div>
                <label className="label">Payment Mode</label>
                <select
                  className="input"
                  value={intakeForm.paymentMode}
                  onChange={(e) =>
                    setIntakeForm((f) => ({
                      ...f,
                      paymentMode: e.target.value as 'Cash (Pay at Clinic)' | 'Online Payment (UPI)',
                    }))
                  }
                >
                  <option value="Cash (Pay at Clinic)">Cash Payment</option>
                  <option value="Online Payment (UPI)">Online Payment (UPI)</option>
                </select>
              </div>
              <div>
                <label className="label">
                  Slot {isSundayDate(todayIso()) ? '(Sun 10–2)' : '(Auto)'}
                </label>
                {(() => {
                  const intakeDoc = doctorMap.get(intakeForm.doctorId) || doctors[0];
                  const intakeDate = todayIso();
                  const allSlots = getAutoSlotsForDate(intakeDate, intakeDoc?.timeSlots);
                  const booked = new Set(
                    appointments
                      .filter(
                        (a) =>
                          a.doctorId === intakeDoc?.id &&
                          a.date === intakeDate &&
                          a.status !== 'Cancelled'
                      )
                      .map((a) => a.timeSlot)
                  );
                  const morning = allSlots.filter((s) => !isSlotInEvening(s));
                  const evening = allSlots.filter((s) => isSlotInEvening(s));
                  const currentVal = allSlots.includes(intakeForm.timeSlot) && !booked.has(intakeForm.timeSlot)
                    ? intakeForm.timeSlot
                    : allSlots.find((s) => !booked.has(s)) || allSlots[0] || '09:00 AM';
                  return (
                    <select
                      className="input"
                      value={currentVal}
                      onChange={(e) => setIntakeForm((f) => ({ ...f, timeSlot: e.target.value }))}
                    >
                      {morning.length > 0 && (
                        <optgroup label={isSundayDate(intakeDate) ? 'Sunday (10 AM – 2 PM)' : 'Morning Shift (9 AM – 2 PM)'}>
                          {morning.map((s) => (
                            <option key={s} value={s} disabled={booked.has(s)}>
                              {s} {booked.has(s) ? '(Booked)' : ''}
                            </option>
                          ))}
                        </optgroup>
                      )}
                      {evening.length > 0 && (
                        <optgroup label="Evening Shift (3 PM – 8 PM)">
                          {evening.map((s) => (
                            <option key={s} value={s} disabled={booked.has(s)}>
                              {s} {booked.has(s) ? '(Booked)' : ''}
                            </option>
                          ))}
                        </optgroup>
                      )}
                    </select>
                  );
                })()}
              </div>
            </div>

            {intakeError && (
              <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
                {intakeError}
              </p>
            )}

            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <button type="submit" className="btn-primary px-6 py-2.5 text-sm">
                <Plus className="h-4 w-4" /> Register, Assign &amp; Generate Receipt
              </button>
            </div>
          </form>

          <AppointmentReceiptModal
            appointment={intakeReceipt}
            doctor={doctors.find((d) => d.id === intakeReceipt?.doctorId)}
            serialNo={intakeReceipt?.serialNo || 1}
            settings={settings}
            onClose={() => setIntakeReceipt(null)}
          />
        </div>
      )}

      {adminTab === 'overview' && (
        <div className="card overflow-hidden">
          <div className="flex flex-col gap-2 border-b border-slate-200 p-5 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Pending Payment Verification (Cash &amp; Online UPI)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Verify UPI UTR references or cash payments collected at reception with one click.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('appointments')}
              className="btn-secondary shrink-0 px-3 py-1.5 text-xs"
            >
              All Appointments →
            </button>
          </div>
          {pendingPayments.length === 0 ? (
            <p className="p-6 text-center text-sm text-emerald-600 dark:text-emerald-400">
              All active appointments are verified and paid.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {pendingPayments.map((apt) => (
                <div
                  key={apt.id}
                  className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-slate-700 dark:text-slate-300">
                        {apt.id}
                      </span>
                      <span className="text-sm font-bold text-slate-900 dark:text-white">
                        {apt.patientName}
                      </span>
                      <StatusBadge status={apt.paymentStatus || 'Pay at Clinic'} />
                    </div>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {apt.doctorName} • {formatDateReadable(apt.date)} • {apt.paymentMode || 'Cash (Pay at Clinic)'}
                      {apt.paymentRef ? (
                        <>
                          {' '}
                          • UTR: <SensitiveText value={apt.paymentRef} maskedValue={maskText(apt.paymentRef, 4)} />
                        </>
                      ) : null}{' '}
                      • Fee: {formatINR(apt.consultationFee || doctorMap.get(apt.doctorId)?.fee || 500)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => markAppointmentPaid(apt.id)}
                    className="btn-primary shrink-0 px-4 py-1.5 text-xs"
                  >
                    Mark Paid
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {adminTab === 'attendance' && (
        <div className="card overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-slate-200 p-5 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Complete Staff &amp; Doctor Attendance ({monthLabel})
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {(['all', 'doctor', 'staff'] as const).map((role) => (
                <button
                  key={role}
                  type="button"
                  onClick={() => setAttFilter(role)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize ${
                    attFilter === role
                      ? 'bg-brand-600 text-white'
                      : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {role === 'all' ? 'All' : `${role}s`}
                </button>
              ))}
              <button
                type="button"
                onClick={() =>
                  exportToCsv(
                    'Clinic_Attendance_Log.csv',
                    ['Date', 'Name', 'Role', 'Shift', 'Check-In', 'Check-Out', 'Hours', 'Status'],
                    sortedAllAttendance.map((r) => [
                      r.date,
                      r.userName,
                      r.role,
                      r.shift,
                      r.checkIn || '',
                      r.checkOut || '',
                      r.hoursWorked || 0,
                      r.status,
                    ])
                  )
                }
                className="btn-secondary px-3 py-1.5 text-xs"
              >
                <Download className="h-3.5 w-3.5" /> Export CSV
              </button>
            </div>
          </div>
          {renderAttendanceTable(sortedAllAttendance, true)}
        </div>
      )}

      {adminTab === 'payroll' && (
        <div className="card overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-slate-200 p-5 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Monthly Salary &amp; Payroll ({monthLabel})
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Edit base salary, bonus, deductions, mark Paid/Pending, and download B&amp;W payslips.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowSalaryNumbers((v) => !v)}
                className="btn-secondary px-3 py-1.5 text-xs"
              >
                {showSalaryNumbers ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                {showSalaryNumbers ? 'Hide Amounts' : 'Show Amounts'}
              </button>
              <button
                type="button"
                onClick={() =>
                  exportToCsv(
                    `Clinic_Payroll_${monthLabel.replace(/\s+/g, '_')}.csv`,
                    ['ID', 'Name', 'Role', 'Base Salary', 'Share %', 'Bonus', 'Deductions', 'Net Payable', 'Status'],
                    salaries.map((s) => {
                      const stats = getDoctorConsultationStats(getLinkedDoctorIdForUser(s.userId));
                      const share = Math.round(((stats.revenue || 0) * (s.consultationSharePct || 0)) / 100);
                      return [
                        getUserUniqueId({ id: s.userId, role: s.role }),
                        s.name,
                        s.role,
                        s.baseSalary,
                        s.consultationSharePct,
                        s.bonus,
                        s.deductions,
                        Math.max(0, s.baseSalary + share + s.bonus - s.deductions),
                        s.paymentStatus,
                      ];
                    })
                  )
                }
                className="btn-secondary px-3 py-1.5 text-xs"
              >
                <Download className="h-3.5 w-3.5" /> Export Payroll CSV
              </button>
            </div>
          </div>
          <div className="grid gap-4 p-5 md:grid-cols-2">
            {salaries.map((s) => {
              const docId = getLinkedDoctorIdForUser(s.userId);
              const stats = getDoctorConsultationStats(docId);
              const share = Math.round(((stats.revenue || 0) * (s.consultationSharePct || 0)) / 100);
              const net = Math.max(0, s.baseSalary + share + s.bonus - s.deductions);
              return (
                <div
                  key={s.userId}
                  className="flex flex-col rounded-xl border border-slate-200 p-4 dark:border-slate-800 dark:bg-slate-900/50"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-bold text-slate-900 dark:text-white">{s.name}</p>
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                          {getUserUniqueId({ id: s.userId, role: s.role })}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{s.title}</p>
                    </div>
                    <StatusBadge status={s.paymentStatus} />
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2 rounded-lg bg-slate-50 p-3 text-xs dark:bg-slate-800/70">
                    <div>
                      <p className="text-slate-400">Base Salary</p>
                      <p className="font-semibold text-slate-900 dark:text-white">{displayMoney(s.baseSalary)}</p>
                    </div>
                    <div>
                      <p className="text-slate-400">
                        {s.role === 'doctor' ? `Share (${s.consultationSharePct}%)` : 'Consult Share'}
                      </p>
                      <p className="font-semibold text-emerald-600 dark:text-emerald-400">
                        {s.role === 'doctor' ? `+${displayMoney(share)}` : '—'}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-400">Bonus / Deduction</p>
                      <p className="font-semibold text-slate-800 dark:text-slate-200">
                        +{displayMoney(s.bonus)} / -{displayMoney(s.deductions)}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-400">Net Payable</p>
                      <p className="text-sm font-bold text-brand-700 dark:text-brand-300">{displayMoney(net)}</p>
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => openSalaryEdit(s)}
                      className="btn-secondary px-3 py-1.5 text-xs"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateSalary(s.userId, {
                          paymentStatus: s.paymentStatus === 'Paid' ? 'Pending' : 'Paid',
                          lastPaidDate: s.paymentStatus === 'Paid' ? s.lastPaidDate : todayIso(),
                        })
                      }
                      className="btn-primary px-3 py-1.5 text-xs"
                    >
                      Mark {s.paymentStatus === 'Paid' ? 'Pending' : 'Paid'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        downloadPayslip(
                          s,
                          settings.clinicName,
                          settings.workingHours,
                          settings.phone,
                          share,
                          stats.completedVisits,
                          monthLabel
                        )
                      }
                      className="btn-secondary px-3 py-1.5 text-xs"
                    >
                      <Download className="h-3.5 w-3.5" /> Payslip
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {adminTab === 'ot' && (
        <div className="card overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-slate-200 p-5 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                OT, Procedure &amp; Therapy Schedule
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Assign doctors, rooms/bays, and track procedure completion across the clinic.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <select
                value={otFilterDoc}
                onChange={(e) => setOtFilterDoc(e.target.value)}
                className="input w-auto py-1.5 text-xs"
              >
                <option value="all">All Doctors</option>
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
              <button type="button" onClick={() => openOtModal()} className="btn-primary px-3 py-1.5 text-xs">
                <Plus className="h-3.5 w-3.5" /> Add Case
              </button>
            </div>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {filteredOT.map((o) => (
              <div
                key={o.id}
                className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[11px] font-semibold text-slate-500">{o.id}</span>
                    <span className="text-sm font-bold text-slate-900 dark:text-white">{o.procedure}</span>
                    <StatusBadge status={o.status} />
                  </div>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                    Patient: <strong>{o.patientName}</strong> (
                    <SensitiveText value={o.patientPhone} maskedValue={maskPhone(o.patientPhone)} />) • Doctor: {o.doctorName}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {formatDateReadable(o.date)} • {o.time} ({o.duration}) • {o.room}
                  </p>
                </div>
                <select
                  value={o.status}
                  onChange={(e) => updateOTStatus(o.id, e.target.value as OTStatus)}
                  className="input w-auto py-1.5 text-xs"
                >
                  {OT_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        </div>
      )}

      <p className="text-center text-[11px] text-slate-400 dark:text-slate-500">
        All attendance, OT &amp; payroll updates save automatically across all devices.
      </p>

      {/* Schedule OT Modal */}
      <Modal open={otModalOpen} onClose={() => setOtModalOpen(false)} title="Schedule OT / Procedure / Therapy">
        <form onSubmit={handleSaveOT} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label">Patient Name *</label>
              <input
                required
                value={otForm.patientName}
                onChange={(e) => setOtForm((f) => ({ ...f, patientName: e.target.value }))}
                className="input"
                placeholder="Enter patient name"
              />
            </div>
            <div>
              <label className="label">Patient Phone ({otForm.patientPhone.length}/10)</label>
              <input
                type="tel"
                inputMode="numeric"
                minLength={10}
                maxLength={10}
                pattern="[0-9]{10}"
                value={otForm.patientPhone}
                onChange={(e) => setOtForm((f) => ({ ...f, patientPhone: sanitizePhone10(e.target.value) }))}
                className="input tracking-wider"
                placeholder="10-digit number"
              />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label">Assigned Doctor</label>
              <select
                value={otForm.doctorId}
                onChange={(e) => setOtForm((f) => ({ ...f, doctorId: e.target.value }))}
                className="input"
              >
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">OT / Room / Bay</label>
              <input
                value={otForm.room}
                onChange={(e) => setOtForm((f) => ({ ...f, room: e.target.value }))}
                className="input"
              />
            </div>
          </div>
          <div>
            <label className="label">Procedure / Therapy / OT Name *</label>
            <input
              required
              value={otForm.procedure}
              onChange={(e) => setOtForm((f) => ({ ...f, procedure: e.target.value }))}
              className="input"
              placeholder="e.g., Neurotherapy Session, Minor Procedure"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="label">Date</label>
              <input
                type="date"
                value={otForm.date}
                onChange={(e) => setOtForm((f) => ({ ...f, date: e.target.value }))}
                className="input"
              />
            </div>
            <div>
              <label className="label">Time</label>
              <input
                value={otForm.time}
                onChange={(e) => setOtForm((f) => ({ ...f, time: e.target.value }))}
                className="input"
              />
            </div>
            <div>
              <label className="label">Duration</label>
              <input
                value={otForm.duration}
                onChange={(e) => setOtForm((f) => ({ ...f, duration: e.target.value }))}
                className="input"
              />
            </div>
          </div>
          <div>
            <label className="label">Notes</label>
            <textarea
              rows={2}
              value={otForm.notes}
              onChange={(e) => setOtForm((f) => ({ ...f, notes: e.target.value }))}
              className="input"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setOtModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              Save Schedule
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit Salary Modal */}
      <Modal
        open={Boolean(editingSalary)}
        onClose={() => setEditingSalary(null)}
        title={`Edit Salary — ${editingSalary?.name || ''}`}
      >
        <form onSubmit={handleSaveSalary} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label">Base Salary (₹)</label>
              <input
                type="number"
                min={0}
                value={salaryDraft.baseSalary}
                onChange={(e) => setSalaryDraft((d) => ({ ...d, baseSalary: Number(e.target.value) }))}
                className="input"
              />
            </div>
            <div>
              <label className="label">Consultation Share (%)</label>
              <input
                type="number"
                min={0}
                max={100}
                value={salaryDraft.consultationSharePct}
                onChange={(e) =>
                  setSalaryDraft((d) => ({ ...d, consultationSharePct: Number(e.target.value) }))
                }
                className="input"
              />
            </div>
            <div>
              <label className="label">Bonus (₹)</label>
              <input
                type="number"
                min={0}
                value={salaryDraft.bonus}
                onChange={(e) => setSalaryDraft((d) => ({ ...d, bonus: Number(e.target.value) }))}
                className="input"
              />
            </div>
            <div>
              <label className="label">Deductions (₹)</label>
              <input
                type="number"
                min={0}
                value={salaryDraft.deductions}
                onChange={(e) => setSalaryDraft((d) => ({ ...d, deductions: Number(e.target.value) }))}
                className="input"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setEditingSalary(null)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              Save Payroll
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
