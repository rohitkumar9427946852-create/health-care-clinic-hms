import React, { useMemo, useState } from 'react';
import {
  Calendar,
  CalendarPlus,
  CheckCircle2,
  Download,
  ExternalLink,
  Forward,
  MessageCircle,
  ReceiptText,
  Search,
  Send,
  Star,
} from 'lucide-react';
import { useHMS } from '../store/HMSContext';
import { Appointment, AppointmentStatus, LeadSource, VisitType } from '../types';
import { COMMON_SYMPTOMS_AND_DISEASES } from '../data/labCatalog';
import {
  buildGoogleCalendarUrl,
  calcAgeFromDob,
  downloadAppointmentReceipt,
  exportToCsv,
  formatDateReadable,
  formatSourceLabel,
  getAutoSlotsForDate,
  getDoctorUniqueId,
  getUserUniqueId,
  isRecordForDoctor,
  isRecordForPatient,
  isSlotInEvening,
  isSundayDate,
  isValidPhone10,
  maskPhone,
  resolveDoctorIdForUser,
  sanitizePhone10,
  todayIso,
} from '../utils';
import { Modal, SectionHeader, SensitiveText, StatusBadge } from '../shared/UI';
import { AppointmentReceiptModal } from '../shared/AppointmentReceipt';

interface AppointmentsViewProps {
  preselectDoctorId?: string | null;
  bookingModalOpen: boolean;
  setBookingModalOpen: (open: boolean) => void;
}

export const AppointmentsView: React.FC<AppointmentsViewProps> = ({
  preselectDoctorId,
  bookingModalOpen,
  setBookingModalOpen,
}) => {
  const {
    currentUser,
    users,
    doctors,
    appointments,
    settings,
    addAppointment,
    updateAppointmentStatus,
    forwardAppointment,
    triggerReminder,
  } = useHMS();

  const registeredPatients = useMemo(() => users.filter((u) => u.role === 'patient'), [users]);
  const [selectedPatientId, setSelectedPatientId] = useState('');
  const [suggestedDocId, setSuggestedDocId] = useState('');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [sourceFilter, setSourceFilter] = useState<string>('All');
  const [receiptAppointment, setReceiptAppointment] = useState<Appointment | null>(null);
  const [forwardingApt, setForwardingApt] = useState<Appointment | null>(null);
  const [forwardDoctorId, setForwardDoctorId] = useState('');
  const [forwardNote, setForwardNote] = useState('');

  const getSerialFor = (apt: Appointment): number => {
    if (apt.serialNo && apt.serialNo > 0) return apt.serialNo;
    const sameDay = appointments
      .filter((a) => a.doctorId === apt.doctorId && a.date === apt.date)
      .slice()
      .reverse();
    const idx = sameDay.findIndex((a) => a.id === apt.id);
    return idx >= 0 ? idx + 1 : 1;
  };

  // Booking form state
  const [doctorId, setDoctorId] = useState(preselectDoctorId || doctors[0]?.id || '');
  const [date, setDate] = useState(todayIso());
  const [timeSlot, setTimeSlot] = useState('');
  const [patientName, setPatientName] = useState(currentUser?.role === 'patient' ? currentUser.name : '');
  const [patientPhone, setPatientPhone] = useState(
    currentUser?.role === 'patient' ? sanitizePhone10(currentUser.phone) : ''
  );
  const [patientEmail, setPatientEmail] = useState(currentUser?.role === 'patient' ? currentUser.email : '');
  const [patientAge, setPatientAge] = useState(
    currentUser?.role === 'patient' && currentUser.dateOfBirth
      ? String(calcAgeFromDob(currentUser.dateOfBirth) ?? '')
      : ''
  );
  const [patientGender, setPatientGender] = useState<'Male' | 'Female' | 'Other'>(
    currentUser?.role === 'patient' &&
      (currentUser.gender === 'Male' || currentUser.gender === 'Female' || currentUser.gender === 'Other')
      ? currentUser.gender
      : 'Male'
  );
  const [patientBloodGroup, setPatientBloodGroup] = useState(
    currentUser?.role === 'patient' ? currentUser.bloodGroup || '' : ''
  );
  const [patientAddress, setPatientAddress] = useState(
    currentUser?.role === 'patient' ? currentUser.address || '' : ''
  );
  const [patientAllergies, setPatientAllergies] = useState(
    currentUser?.role === 'patient' ? currentUser.medicalNotes || '' : ''
  );
  const [emergencyContact, setEmergencyContact] = useState(
    currentUser?.role === 'patient' ? sanitizePhone10(currentUser.emergencyContact || '') : ''
  );
  const [visitType, setVisitType] = useState<VisitType>('New Visit');
  const [source, setSource] = useState<LeadSource>('WhatsApp Bot');
  const [reason, setReason] = useState('');
  const [paymentMode, setPaymentMode] = useState<'' | 'Cash (Pay at Clinic)' | 'Online Payment (UPI)'>('');
  const [paymentRef, setPaymentRef] = useState('');
  const [paymentError, setPaymentError] = useState('');

  React.useEffect(() => {
    if (preselectDoctorId) {
      setDoctorId(preselectDoctorId);
      const doc = doctors.find((d) => d.id === preselectDoctorId);
      if (doc) setTimeSlot(doc.timeSlots[0] || '10:00 AM');
    }
  }, [preselectDoctorId, doctors]);

  const selectedDoc = doctors.find((d) => d.id === doctorId) || doctors[0];
  const isPatient = currentUser?.role === 'patient';
  const isDoctor = currentUser?.role === 'doctor';
  const canManage = currentUser?.role === 'admin' || currentUser?.role === 'staff' || isDoctor;

  const handleSelectPatient = (uid: string) => {
    setSelectedPatientId(uid);
    const p = registeredPatients.find((u) => u.id === uid);
    if (!p) return;
    setPatientName(p.name);
    setPatientPhone(sanitizePhone10(p.phone));
    setPatientEmail(p.email);
    const age = calcAgeFromDob(p.dateOfBirth);
    setPatientAge(age !== undefined ? String(age) : '');
    if (p.gender === 'Male' || p.gender === 'Female' || p.gender === 'Other') {
      setPatientGender(p.gender);
    }
    setPatientBloodGroup(p.bloodGroup || '');
    setPatientAddress(p.address || '');
    setPatientAllergies(p.medicalNotes || '');
    setEmergencyContact(sanitizePhone10(p.emergencyContact || ''));
  };

  const suggestDoctorForProblem = (problemText: string) => {
    const q = problemText.toLowerCase();
    const isPhysioOrNeuro = /knee|back|joint|muscle|bone|arthritis|sciatica|neck|cervical|paralysis|लकवा|nerve|burning|spine|physio|neuro/.test(q);
    const targetDoc = isPhysioOrNeuro
      ? doctors.find((d) => d.id === 'doc-2' || /neuro|physio/i.test(d.specialty))
      : doctors.find((d) => d.id === 'doc-1' || /general/i.test(d.specialty));
    if (targetDoc) {
      setSuggestedDocId(targetDoc.id);
      setDoctorId(targetDoc.id);
      if (targetDoc.timeSlots[0]) setTimeSlot(targetDoc.timeSlots[0]);
    }
  };

  const openForwardModal = (apt: Appointment) => {
    const currDoc = doctors.find((d) => d.id === apt.doctorId);
    const others = doctors.filter((d) => d.id !== apt.doctorId);
    // Prioritize available & same-department backup doctors first
    const ranked = [...others].sort((a, b) => {
      const aAvail = a.status === 'Available' ? 1 : 0;
      const bAvail = b.status === 'Available' ? 1 : 0;
      if (aAvail !== bAvail) return bAvail - aAvail;
      const aSame = currDoc && a.department === currDoc.department ? 1 : 0;
      const bSame = currDoc && b.department === currDoc.department ? 1 : 0;
      return bSame - aSame;
    });
    setForwardingApt(apt);
    setForwardDoctorId(ranked[0]?.id || '');
    setForwardNote('');
  };

  const handleConfirmForward = (e: React.FormEvent) => {
    e.preventDefault();
    if (!forwardingApt || !forwardDoctorId) return;
    forwardAppointment(forwardingApt.id, forwardDoctorId, forwardNote);
    setForwardingApt(null);
    setForwardNote('');
  };

  const doctorLinkedId = isDoctor
    ? resolveDoctorIdForUser(currentUser, doctors)
    : undefined;

  const visibleAppointments = useMemo(() => {
    return appointments.filter((a) => {
      if (isPatient && !isRecordForPatient(a, currentUser)) return false;
      if (isDoctor && !isRecordForDoctor(a, doctorLinkedId, doctors)) return false;
      if (statusFilter !== 'All' && a.status !== statusFilter) return false;
      if (sourceFilter !== 'All' && a.source !== sourceFilter) return false;
      const q = search.trim().toLowerCase();
      if (
        q &&
        !a.patientName.toLowerCase().includes(q) &&
        !a.doctorName.toLowerCase().includes(q) &&
        !a.id.toLowerCase().includes(q) &&
        !a.reason.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [appointments, currentUser, isPatient, isDoctor, doctorLinkedId, doctors, statusFilter, sourceFilter, search]);

  const handleBook = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDoc || !patientName.trim()) return;
    if (!isValidPhone10(patientPhone)) {
      setPaymentError('Please enter an exact 10-digit WhatsApp mobile number.');
      return;
    }
    if (emergencyContact && emergencyContact.length !== 10) {
      setPaymentError('Emergency contact must be exactly 10 digits (or leave empty).');
      return;
    }
    if (!paymentMode) {
      setPaymentError('Please select either Cash or Online Payment to continue.');
      return;
    }
    setPaymentError('');
    const pickedPatient = registeredPatients.find((u) => u.id === selectedPatientId);
    const assignedPatientId =
      currentUser?.role === 'patient'
        ? getUserUniqueId(currentUser)
        : pickedPatient
          ? getUserUniqueId(pickedPatient)
          : `HCC-PT-${Math.floor(1000 + Math.random() * 9000)}`;

    const validSlotsForDay = getAutoSlotsForDate(date, selectedDoc.timeSlots);
    const chosenSlot = validSlotsForDay.includes(timeSlot)
      ? timeSlot
      : validSlotsForDay.find(
          (s) =>
            !appointments.some(
              (a) => a.doctorId === selectedDoc.id && a.date === date && a.timeSlot === s && a.status !== 'Cancelled'
            )
        ) || validSlotsForDay[0] || '09:00 AM';

    const created = addAppointment({
      patientName: patientName.trim(),
      patientPhone: patientPhone.trim(),
      patientEmail: patientEmail.trim() || 'patient@example.com',
      patientId: assignedPatientId,
      patientAge: patientAge ? Math.min(120, Math.max(0, Number(patientAge))) : undefined,
      patientGender,
      patientBloodGroup: patientBloodGroup || undefined,
      patientAddress: patientAddress.trim() || undefined,
      patientAllergies: patientAllergies.trim() || undefined,
      emergencyContact: emergencyContact.length === 10 ? `+91 ${emergencyContact.slice(0, 5)} ${emergencyContact.slice(5)}` : undefined,
      visitType,
      doctorId: selectedDoc.id,
      doctorName: selectedDoc.name,
      specialty: selectedDoc.specialty,
      date,
      timeSlot: chosenSlot,
      reason: reason.trim() || 'General consultation',
      status: 'Confirmed',
      source,
      paymentMode,
      paymentStatus:
        paymentMode === 'Online Payment (UPI)' ? 'Pending Verification' : 'Pay at Clinic',
      paymentRef: paymentMode === 'Online Payment (UPI)' ? paymentRef.trim() || undefined : undefined,
      consultationFee: selectedDoc.fee,
    });
    setBookingModalOpen(false);
    setSelectedPatientId('');
    setSuggestedDocId('');
    setReason('');
    setPaymentMode('');
    setPaymentRef('');
    if (created) setReceiptAppointment(created);
  };

  const handleExportSheetsCsv = () => {
    exportToCsv(
      'HealthCareClinic_Appointments.csv',
      [
        'Token No.',
        'Booking ID',
        'Date',
        'Time Slot',
        'Patient Name',
        'Age',
        'Gender',
        'Blood Group',
        'Mobile',
        'Area / City',
        'Visit Type',
        'Allergies / History',
        'Doctor',
        'Source',
        'Status',
        'Payment Mode',
        'Payment Status',
        'UTR / Ref',
        'Fee',
      ],
      visibleAppointments.map((a) => {
        const doc = doctors.find((d) => d.id === a.doctorId);
        return [
          `#${String(getSerialFor(a)).padStart(2, '0')}`,
          a.id,
          a.date,
          a.timeSlot,
          a.patientName,
          a.patientAge ?? '',
          a.patientGender ?? '',
          a.patientBloodGroup ?? '',
          a.patientPhone,
          a.patientAddress ?? '',
          a.visitType ?? 'New Visit',
          a.patientAllergies ?? '',
          a.doctorName,
          formatSourceLabel(a.source),
          a.status,
          a.paymentMode || 'Pay at Clinic',
          a.paymentStatus || 'Pay at Clinic',
          a.paymentRef || '',
          a.consultationFee ?? doc?.fee ?? '',
        ];
      })
    );
  };

  return (
    <div>
      <SectionHeader
        badge={
          isDoctor
            ? `DOCTOR QUEUE • ${getDoctorUniqueId(doctorLinkedId)}`
            : isPatient
              ? 'MY APPOINTMENTS'
              : 'APPOINTMENTS & CALENDAR'
        }
        title={
          isDoctor
            ? `${currentUser?.name} — My Patient Queue`
            : isPatient
              ? 'My Visits & Booking Receipts'
              : '24/7 Booking & Automated Reminders'
        }
        description={
          isDoctor
            ? 'Showing only patients assigned to your Doctor ID. Use Forward to transfer a patient to another specialist.'
            : isPatient
              ? 'View your confirmed appointments, token numbers, payment status, and printable receipts.'
              : 'Every booking syncs to Google Calendar (.ics & direct link), saves to Google Sheets CSV, and supports one-click WhatsApp reminders & review requests.'
        }
        actions={
          <>
            <button type="button" onClick={handleExportSheetsCsv} className="btn-secondary">
              <Download className="h-4 w-4" />
              Export for Google Sheets
            </button>
            <button
              type="button"
              onClick={() => {
                if (selectedDoc && !timeSlot) setTimeSlot(selectedDoc.timeSlots[0] || '10:00 AM');
                setBookingModalOpen(true);
              }}
              className="btn-primary"
            >
              <CalendarPlus className="h-4 w-4" />
              New Appointment
            </button>
          </>
        }
      />

      {/* Filter Bar */}
      <div className="card mb-6 grid gap-3 p-4 md:grid-cols-4">
        <div className="relative md:col-span-2">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            className="input pl-10"
            placeholder="Search patient, doctor, ID, or reason..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select className="input" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="All">All Statuses</option>
          {(['Confirmed', 'Checked-In', 'Completed', 'Cancelled', 'No-Show'] as AppointmentStatus[]).map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <select className="input" value={sourceFilter} onChange={(e) => setSourceFilter(e.target.value)}>
          <option value="All">All Booking Sources</option>
          {(['WhatsApp Bot', 'Website Form', 'Instagram DM', 'Walk-In', 'Phone'] as LeadSource[]).map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {/* Mobile Card List (No Sideways Scroll) */}
      <div className="space-y-3 md:hidden">
        {visibleAppointments.map((apt: Appointment) => (
          <div key={apt.id} className="card space-y-3 p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-slate-900 dark:text-white">{apt.patientName}</p>
                {(apt.patientAge || apt.patientGender || apt.patientBloodGroup || apt.visitType) && (
                  <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                    {[
                      apt.patientAge ? `${apt.patientAge}Y` : '',
                      apt.patientGender || '',
                      apt.patientBloodGroup || '',
                    ]
                      .filter(Boolean)
                      .join(' • ')}
                    {apt.visitType && (
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                          apt.visitType === 'Emergency'
                            ? 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300'
                            : 'bg-sky-50 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300'
                        }`}
                      >
                        {apt.visitType}
                      </span>
                    )}
                  </p>
                )}
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-bold text-brand-700 dark:text-brand-400">
                    Token #{String(getSerialFor(apt)).padStart(2, '0')}
                  </span>{' '}
                  • {apt.id} • <SensitiveText value={apt.patientPhone} maskedValue={maskPhone(apt.patientPhone)} />
                </p>
                {apt.forwardedFromDoctorName && (
                  <p className="mt-0.5 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                    Forwarded from {apt.forwardedFromDoctorName}
                  </p>
                )}
              </div>
              <StatusBadge status={apt.status} />
            </div>

            <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3 text-xs dark:bg-slate-800/50">
              <div>
                <p className="text-[10px] font-semibold uppercase text-slate-400">Doctor</p>
                <p className="font-semibold text-slate-800 dark:text-slate-200">{apt.doctorName}</p>
                <p className="text-[11px] text-brand-700 dark:text-brand-400">{apt.specialty}</p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase text-slate-400">Slot</p>
                <p className="font-semibold text-slate-800 dark:text-slate-200">{apt.timeSlot}</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">{formatDateReadable(apt.date)}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {canManage && (
                <select
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  value={apt.status}
                  onChange={(e) => updateAppointmentStatus(apt.id, e.target.value as AppointmentStatus)}
                >
                  <option value="Confirmed">Confirmed</option>
                  <option value="Checked-In">Checked-In</option>
                  <option value="Completed">Completed</option>
                  <option value="Cancelled">Cancelled</option>
                  <option value="No-Show">No-Show</option>
                </select>
              )}
              <button
                type="button"
                onClick={() => setReceiptAppointment(apt)}
                className="inline-flex items-center gap-1 rounded-lg bg-brand-50 px-2.5 py-1.5 text-[11px] font-semibold text-brand-700 dark:bg-brand-900/30 dark:text-brand-300"
              >
                <ReceiptText className="h-3 w-3" />
                Receipt
              </button>
              <a
                href={buildGoogleCalendarUrl(apt, settings.address)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <Calendar className="h-3 w-3 text-sky-600" />
                Calendar
              </a>
              <button
                type="button"
                onClick={() => {
                  const doc = doctors.find((d) => d.id === apt.doctorId);
                  downloadAppointmentReceipt(
                    apt,
                    getSerialFor(apt),
                    settings.clinicName,
                    settings.workingHours,
                    settings.phone,
                    doc?.room,
                    doc ? `${settings.currency}${doc.fee}` : 'Pay at clinic'
                  );
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <Download className="h-3 w-3" />
                Download Receipt
              </button>
              {canManage && (
                <>
                  <button
                    type="button"
                    onClick={() => openForwardModal(apt)}
                    className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-1.5 text-[11px] font-semibold text-amber-700 dark:bg-amber-900/30 dark:text-amber-300"
                  >
                    <Forward className="h-3 w-3" />
                    Forward
                  </button>
                  <button
                    type="button"
                    onClick={() => triggerReminder(apt.id, apt.reminder24hSent ? '2h' : '24h')}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300"
                  >
                    <MessageCircle className="h-3 w-3" />
                    {apt.reminder2hSent ? '2h Sent' : apt.reminder24hSent ? 'Send 2h' : 'Remind'}
                  </button>
                </>
              )}
            </div>
          </div>
        ))}
        {!visibleAppointments.length && (
          <div className="card p-8 text-center text-sm text-slate-400">
            No appointments match your current filter.
          </div>
        )}
      </div>

      {/* Desktop Appointments Table */}
      <div className="card hidden overflow-hidden md:block">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-sm">
            <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 dark:bg-slate-800/70 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3 font-semibold">Patient</th>
                <th className="px-3 py-3 font-semibold">Doctor</th>
                <th className="px-3 py-3 font-semibold">Slot</th>
                <th className="px-3 py-3 font-semibold">Source & Sync</th>
                <th className="px-3 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {visibleAppointments.map((apt: Appointment) => (
                <tr key={apt.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-3.5">
                    <p className="font-bold text-slate-900 dark:text-white">{apt.patientName}</p>
                    {(apt.patientAge || apt.patientGender || apt.patientBloodGroup || apt.visitType) && (
                      <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                        {[
                          apt.patientAge ? `${apt.patientAge}Y` : '',
                          apt.patientGender || '',
                          apt.patientBloodGroup || '',
                        ]
                          .filter(Boolean)
                          .join(' • ')}
                        {apt.visitType && (
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                              apt.visitType === 'Emergency'
                                ? 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300'
                                : 'bg-sky-50 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300'
                            }`}
                          >
                            {apt.visitType}
                          </span>
                        )}
                      </p>
                    )}
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-bold text-brand-700 dark:text-brand-400">
                        Token #{String(getSerialFor(apt)).padStart(2, '0')}
                      </span>{' '}
                      • {apt.id} • <SensitiveText value={apt.patientPhone} maskedValue={maskPhone(apt.patientPhone)} />
                    </p>
                    {apt.forwardedFromDoctorName && (
                      <p className="mt-0.5 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                        Forwarded from {apt.forwardedFromDoctorName}
                      </p>
                    )}
                    <p className="mt-0.5 max-w-[190px] truncate text-xs text-slate-400">{apt.reason}</p>
                  </td>
                  <td className="px-3 py-3.5">
                    <p className="whitespace-nowrap font-semibold text-slate-800 dark:text-slate-200">{apt.doctorName}</p>
                    <p className="text-[11px] font-mono text-slate-400">{getDoctorUniqueId(apt.doctorId)}</p>
                    <p className="text-xs text-brand-700 dark:text-brand-400">{apt.specialty}</p>
                  </td>
                  <td className="px-3 py-3.5 whitespace-nowrap">
                    <p className="font-semibold text-slate-800 dark:text-slate-200">{apt.timeSlot}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{formatDateReadable(apt.date)}</p>
                  </td>
                  <td className="px-3 py-3.5 whitespace-nowrap">
                    <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      {apt.source}
                    </span>
                    <div className="mt-1 flex items-center gap-2 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                      <span className="inline-flex items-center gap-0.5">
                        <CheckCircle2 className="h-3 w-3" /> Cal
                      </span>
                      <span className="inline-flex items-center gap-0.5">
                        <CheckCircle2 className="h-3 w-3" /> Sheet
                      </span>
                    </div>
                  </td>
                  <td className="px-3 py-3.5">
                    {canManage ? (
                      <select
                        className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                        value={apt.status}
                        onChange={(e) => updateAppointmentStatus(apt.id, e.target.value as AppointmentStatus)}
                      >
                        <option value="Confirmed">Confirmed</option>
                        <option value="Checked-In">Checked-In</option>
                        <option value="Completed">Completed</option>
                        <option value="Cancelled">Cancelled</option>
                        <option value="No-Show">No-Show</option>
                      </select>
                    ) : (
                      <StatusBadge status={apt.status} />
                    )}
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setReceiptAppointment(apt)}
                        className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg bg-brand-50 px-2 py-1 text-[11px] font-semibold text-brand-700 hover:bg-brand-100 dark:bg-brand-900/30 dark:text-brand-300"
                        title="View / Print Appointment Receipt"
                      >
                        <ReceiptText className="h-3 w-3" />
                        Receipt
                      </button>
                      <a
                        href={buildGoogleCalendarUrl(apt, settings.address)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        title="Add to Google Calendar"
                      >
                        <Calendar className="h-3 w-3 text-sky-600" />
                        Calendar
                        <ExternalLink className="h-2.5 w-2.5" />
                      </a>
                      <button
                        type="button"
                        onClick={() => {
                          const doc = doctors.find((d) => d.id === apt.doctorId);
                          downloadAppointmentReceipt(
                            apt,
                            getSerialFor(apt),
                            settings.clinicName,
                            settings.workingHours,
                            settings.phone,
                            doc?.room,
                            doc ? `${settings.currency}${doc.fee}` : 'Pay at clinic'
                          );
                        }}
                        className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        title="Download Appointment Receipt"
                      >
                        <Download className="h-3 w-3" />
                        Download Receipt
                      </button>
                      {canManage && (
                        <>
                          <button
                            type="button"
                            onClick={() => openForwardModal(apt)}
                            className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg bg-indigo-50 px-2 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-900/30 dark:text-indigo-300"
                            title="Forward patient to another doctor"
                          >
                            <Forward className="h-3 w-3" />
                            Forward
                          </button>
                          <button
                            type="button"
                            onClick={() => triggerReminder(apt.id, apt.reminder24hSent ? '2h' : '24h')}
                            className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-900/30 dark:text-emerald-300"
                            title="Send WhatsApp Reminder"
                          >
                            <MessageCircle className="h-3 w-3" />
                            {apt.reminder2hSent ? '2h Sent' : apt.reminder24hSent ? 'Send 2h' : 'Send 24h'}
                          </button>
                          <button
                            type="button"
                            onClick={() => triggerReminder(apt.id, apt.followUpSent ? 'review' : 'followup')}
                            className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg bg-amber-50 px-2 py-1 text-[11px] font-semibold text-amber-700 hover:bg-amber-100 dark:bg-amber-900/30 dark:text-amber-300"
                            title="Send Follow-Up / Google Review Request"
                          >
                            {apt.followUpSent ? <Star className="h-3 w-3" /> : <Send className="h-3 w-3" />}
                            {apt.reviewRequested ? 'Reviewed' : apt.followUpSent ? 'Review Link' : 'Follow-Up'}
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {!visibleAppointments.length && (
                <tr>
                  <td colSpan={6} className="px-5 py-12 text-center text-sm text-slate-400">
                    No appointments match your current filter. Click &quot;New Appointment&quot; to book a slot.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Book Appointment Modal */}
      <Modal
        open={bookingModalOpen}
        onClose={() => setBookingModalOpen(false)}
        title="Book Appointment Slot"
        subtitle="Automatically creates a Google Calendar event & appends a row to Google Sheets"
      >
        <form onSubmit={handleBook} className="space-y-4">
          {!isPatient && (
            <div className="rounded-xl border border-brand-200 bg-brand-50/40 p-3 dark:border-brand-800 dark:bg-brand-950/25">
              <label className="label text-brand-800 dark:text-brand-300">
                Patient Account / Unique ID (Leave blank for new walk-in Patient ID)
              </label>
              <select
                className="input text-xs"
                value={selectedPatientId}
                onChange={(e) => handleSelectPatient(e.target.value)}
              >
                <option value="">+ New Walk-In Patient (Auto Unique Patient ID)</option>
                {registeredPatients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {getUserUniqueId(p)} — {p.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="label">Problem / Symptom (Auto-suggests best doctor)</label>
            <div className="flex flex-wrap gap-1.5">
              {COMMON_SYMPTOMS_AND_DISEASES.slice(0, 14).map((sym) => (
                <button
                  key={sym}
                  type="button"
                  onClick={() => {
                    setReason((prev) => (prev ? (prev.includes(sym) ? prev : `${prev}, ${sym}`) : sym));
                    suggestDoctorForProblem(sym);
                  }}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                    reason.includes(sym)
                      ? 'bg-brand-600 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {sym}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="label">
              Select Doctor {suggestedDocId && selectedDoc?.id === suggestedDocId ? '(Recommended for symptom)' : ''}
            </label>
            <select
              className="input"
              value={doctorId}
              onChange={(e) => {
                setDoctorId(e.target.value);
                const d = doctors.find((item) => item.id === e.target.value);
                if (d) setTimeSlot(d.timeSlots[0] || '');
              }}
            >
              {doctors.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} ({getDoctorUniqueId(d.id)}) — {d.specialty} [{d.status}] • {settings.currency}
                  {d.fee}
                </option>
              ))}
            </select>
            {selectedDoc && (selectedDoc.status === 'Off Duty' || selectedDoc.status === 'On Break') && (
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                <span>
                  <strong>{selectedDoc.name}</strong> is currently <strong>{selectedDoc.status}</strong>. Route to an available backup doctor?
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {doctors
                    .filter((d) => d.id !== selectedDoc.id && d.status === 'Available')
                    .map((alt) => (
                      <button
                        key={alt.id}
                        type="button"
                        onClick={() => {
                          setDoctorId(alt.id);
                          setTimeSlot(alt.timeSlots[0] || '');
                        }}
                        className="rounded-lg bg-amber-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-amber-700"
                      >
                        Assign {alt.name}
                      </button>
                    ))}
                </div>
              </div>
            )}
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2">
            <div>
              <label className="label">Preferred Date</label>
              <input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} required />
            </div>
            <div>
              <label className="label">Booking Channel</label>
              <select className="input" value={source} onChange={(e) => setSource(e.target.value as LeadSource)}>
                <option value="WhatsApp Bot">WhatsApp Bot</option>
                <option value="Website Form">Website Form</option>
                <option value="Instagram DM">Instagram DM</option>
                <option value="Walk-In">Walk-In</option>
                <option value="Phone">Phone</option>
              </select>
            </div>
          </div>

          {selectedDoc && (() => {
            const autoSlots = getAutoSlotsForDate(date, selectedDoc.timeSlots);
            const bookedSet = new Set(
              appointments
                .filter(
                  (a) =>
                    a.doctorId === selectedDoc.id &&
                    a.date === date &&
                    a.status !== 'Cancelled'
                )
                .map((a) => a.timeSlot)
            );
            const morningSlots = autoSlots.filter((s) => !isSlotInEvening(s));
            const eveningSlots = autoSlots.filter((s) => isSlotInEvening(s));
            const sunday = isSundayDate(date);
            const activeSlot = autoSlots.includes(timeSlot)
              ? timeSlot
              : autoSlots.find((s) => !bookedSet.has(s)) || autoSlots[0] || '';
            const renderSlotBtn = (slot: string) => {
              const isBooked = bookedSet.has(slot);
              const isSelected = activeSlot === slot && !isBooked;
              return (
                <button
                  key={slot}
                  type="button"
                  disabled={isBooked}
                  onClick={() => setTimeSlot(slot)}
                  className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                    isBooked
                      ? 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400 line-through dark:border-slate-800 dark:bg-slate-900 dark:text-slate-600'
                      : isSelected
                        ? 'border-brand-600 bg-brand-600 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                  }`}
                >
                  {slot}
                </button>
              );
            };
            return (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="label mb-0">
                    Auto Time Slots {sunday ? '(Sunday: 10 AM – 2 PM)' : '(Morning 9–2 • Evening 3–8)'}
                  </label>
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {autoSlots.length - bookedSet.size} open
                  </span>
                </div>
                {morningSlots.length > 0 && (
                  <div>
                    <p className="mb-1.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                      Morning Shift
                    </p>
                    <div className="flex flex-wrap gap-2">{morningSlots.map(renderSlotBtn)}</div>
                  </div>
                )}
                {eveningSlots.length > 0 && (
                  <div>
                    <p className="mb-1.5 text-[11px] font-semibold text-sky-700 dark:text-sky-300">
                      Evening Shift
                    </p>
                    <div className="flex flex-wrap gap-2">{eveningSlots.map(renderSlotBtn)}</div>
                  </div>
                )}
              </div>
            );
          })()}

          <div className="grid gap-3.5 sm:grid-cols-2">
            <div>
              <label className="label">Patient Name *</label>
              <input className="input" value={patientName} onChange={(e) => setPatientName(e.target.value)} placeholder="Full name" required />
            </div>
            <div>
              <label className="label">WhatsApp Number * ({patientPhone.length}/10)</label>
              <input
                type="tel"
                inputMode="numeric"
                minLength={10}
                maxLength={10}
                pattern="[0-9]{10}"
                className="input tracking-wider"
                value={patientPhone}
                onChange={(e) => setPatientPhone(sanitizePhone10(e.target.value))}
                placeholder="10-digit number"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <label className="label">Age (Years) *</label>
              <input
                type="number"
                min={0}
                max={120}
                className="input"
                value={patientAge}
                onChange={(e) => setPatientAge(e.target.value)}
                placeholder="e.g., 32"
                required
              />
            </div>
            <div>
              <label className="label">Gender *</label>
              <select
                className="input"
                value={patientGender}
                onChange={(e) => setPatientGender(e.target.value as 'Male' | 'Female' | 'Other')}
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div>
              <label className="label">Blood Group</label>
              <select
                className="input"
                value={patientBloodGroup}
                onChange={(e) => setPatientBloodGroup(e.target.value)}
              >
                <option value="">Unknown</option>
                {['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'].map((bg) => (
                  <option key={bg} value={bg}>
                    {bg}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Visit Type *</label>
              <select
                className="input"
                value={visitType}
                onChange={(e) => setVisitType(e.target.value as VisitType)}
              >
                <option value="New Visit">New Visit</option>
                <option value="Follow-Up">Follow-Up</option>
                <option value="Emergency">Emergency</option>
              </select>
            </div>
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2">
            <div>
              <label className="label">Village / City / Area</label>
              <input
                className="input"
                value={patientAddress}
                onChange={(e) => setPatientAddress(e.target.value)}
                placeholder="Area or city name"
              />
            </div>
            <div>
              <label className="label">Emergency / Attendant Phone ({emergencyContact.length}/10)</label>
              <input
                type="tel"
                inputMode="numeric"
                minLength={10}
                maxLength={10}
                pattern="[0-9]{10}"
                className="input tracking-wider"
                value={emergencyContact}
                onChange={(e) => setEmergencyContact(sanitizePhone10(e.target.value))}
                placeholder="Optional 10-digit"
              />
            </div>
          </div>

          <div>
            <label className="label">Known Allergies / Existing Conditions (BP, Sugar, Thyroid)</label>
            <input
              className="input"
              value={patientAllergies}
              onChange={(e) => setPatientAllergies(e.target.value)}
              placeholder="Optional — helps doctor prescribe safely"
            />
          </div>
          <div>
            <label className="label">Email (for portal reports & calendar invite)</label>
            <input type="email" className="input" value={patientEmail} onChange={(e) => setPatientEmail(e.target.value)} placeholder="patient@example.com" />
          </div>
          <div>
            <label className="label">Reason for Visit / Symptoms</label>
            <textarea className="input min-h-[75px]" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Brief note for the doctor..." />
          </div>

          {/* Required Payment Method Choice */}
          <div className="rounded-xl border-2 border-brand-200 bg-brand-50/40 p-4 dark:border-brand-800 dark:bg-slate-800/60">
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <label className="label mb-0 text-slate-900 dark:text-white">
                Payment Method * (Select any one)
              </label>
              <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-extrabold text-brand-700 ring-1 ring-brand-200 dark:bg-slate-900 dark:text-brand-300 dark:ring-brand-800">
                Fee: {settings.currency}
                {selectedDoc?.fee ?? 500}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => {
                  setPaymentMode('Cash (Pay at Clinic)');
                  setPaymentError('');
                }}
                className={`flex items-center justify-between rounded-xl border-2 px-3.5 py-3 text-left text-xs font-bold transition ${
                  paymentMode === 'Cash (Pay at Clinic)'
                    ? 'border-brand-600 bg-brand-600 text-white shadow-sm'
                    : 'border-slate-200 bg-white text-slate-800 hover:border-brand-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100'
                }`}
              >
                <span>
                  <span className="block">Cash Payment</span>
                  <span className={`block text-[10px] font-medium ${paymentMode === 'Cash (Pay at Clinic)' ? 'text-brand-100' : 'text-slate-400'}`}>
                    Pay at clinic desk
                  </span>
                </span>
                <span className="text-sm">{paymentMode === 'Cash (Pay at Clinic)' ? '●' : '○'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setPaymentMode('Online Payment (UPI)');
                  setPaymentError('');
                }}
                className={`flex items-center justify-between rounded-xl border-2 px-3.5 py-3 text-left text-xs font-bold transition ${
                  paymentMode === 'Online Payment (UPI)'
                    ? 'border-emerald-600 bg-emerald-600 text-white shadow-sm'
                    : 'border-slate-200 bg-white text-slate-800 hover:border-emerald-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100'
                }`}
              >
                <span>
                  <span className="block">Online Payment</span>
                  <span className={`block text-[10px] font-medium ${paymentMode === 'Online Payment (UPI)' ? 'text-emerald-100' : 'text-slate-400'}`}>
                    UPI / GPay / PhonePe / Paytm
                  </span>
                </span>
                <span className="text-sm">{paymentMode === 'Online Payment (UPI)' ? '●' : '○'}</span>
              </button>
            </div>

            {paymentError && (
              <p className="mt-2 rounded-lg bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
                {paymentError}
              </p>
            )}

            {paymentMode === 'Online Payment (UPI)' && (
              <div className="mt-3 space-y-2.5">
                {settings.upiId ? (
                  <a
                    href={`upi://pay?pa=${encodeURIComponent(settings.upiId)}&pn=${encodeURIComponent(settings.clinicName)}&am=${selectedDoc?.fee ?? 500}&cu=INR&tn=${encodeURIComponent('Appointment Fee')}`}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700"
                  >
                    Pay {settings.currency}
                    {selectedDoc?.fee ?? 500} Now via UPI App
                  </a>
                ) : (
                  <p className="rounded-lg bg-amber-50 px-3 py-2 text-[11px] font-medium text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                    Clinic UPI ID abhi add nahi hui hai — Admin <strong>Profile &amp; Settings → Clinic UPI ID</strong> mein daal sakte hain.
                  </p>
                )}
                <div>
                  <label className="label">UTR / Transaction ID (Optional)</label>
                  <input
                    className="input"
                    placeholder="Enter UPI reference number after payment"
                    value={paymentRef}
                    onChange={(e) => setPaymentRef(e.target.value)}
                  />
                </div>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setBookingModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              Confirm & Get Receipt
            </button>
          </div>
        </form>
      </Modal>

      {/* Forward Appointment to Another Doctor Modal */}
      <Modal
        open={Boolean(forwardingApt)}
        onClose={() => setForwardingApt(null)}
        title="Forward Patient to Another Doctor"
        subtitle={
          forwardingApt
            ? `${forwardingApt.patientName} • Currently with ${forwardingApt.doctorName}`
            : ''
        }
      >
        <form onSubmit={handleConfirmForward} className="space-y-4">
          <div>
            <label className="label">Select Target Doctor *</label>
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
            <label className="label">Reason / Referral Note (Optional)</label>
            <textarea
              className="input min-h-[80px]"
              placeholder="e.g., Referred for neurotherapy / specialist evaluation..."
              value={forwardNote}
              onChange={(e) => setForwardNote(e.target.value)}
            />
          </div>
          <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
            Patient ko naye doctor ke ID me transfer kar diya jayega aur naya Token Number automatically assign hoga.
          </p>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setForwardingApt(null)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              <Forward className="h-4 w-4" />
              Confirm Forward
            </button>
          </div>
        </form>
      </Modal>

      {/* Auto-Opened / Anytime Printable Appointment Receipt Modal */}
      <AppointmentReceiptModal
        appointment={receiptAppointment}
        doctor={doctors.find((d) => d.id === receiptAppointment?.doctorId)}
        serialNo={receiptAppointment ? getSerialFor(receiptAppointment) : 1}
        settings={settings}
        onClose={() => setReceiptAppointment(null)}
      />
    </div>
  );
};
