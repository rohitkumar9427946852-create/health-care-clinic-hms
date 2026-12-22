import React, { useMemo, useState } from 'react';
import {
  Activity,
  Bell,
  Download,
  Eye,
  MessageCircle,
  Pill,
  Plus,
  Printer,
  Search,
  Trash2,
} from 'lucide-react';
import { useHMS } from '../store/HMSContext';
import { Prescription, PrescriptionMedicine } from '../types';
import { COMMON_SYMPTOMS_AND_DISEASES } from '../data/labCatalog';
import {
  calcAgeFromDob,
  formatDateReadable,
  getUserUniqueId,
  isRecordForDoctor,
  isRecordForPatient,
  maskPhone,
  resolveDoctorIdForUser,
  sanitizePhone10,
  todayIso,
} from '../utils';
import { Modal, SectionHeader, SensitiveText } from '../shared/UI';

const EMPTY_MED: PrescriptionMedicine = {
  name: '',
  dosage: 'Tab / 500mg',
  timing: '1-0-1',
  food: 'After Food',
  duration: '5 Days',
};

export const PrescriptionsView: React.FC = () => {
  const { currentUser, users, doctors, prescriptions, settings, addPrescription, markFollowUpSent } = useHMS();
  const [tab, setTab] = useState<'all' | 'followups'>('all');
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [activeRx, setActiveRx] = useState<Prescription | null>(null);

  const isPatient = currentUser?.role === 'patient';
  const isDoctor = currentUser?.role === 'doctor';
  const canCreate = !isPatient;
  const myDocId = isDoctor ? resolveDoctorIdForUser(currentUser, doctors) : undefined;
  const registeredPatients = useMemo(() => users.filter((u) => u.role === 'patient'), [users]);

  // Form state
  const [selectedPatientId, setSelectedPatientId] = useState('');
  const [patientIdInput, setPatientIdInput] = useState('');
  const [patientName, setPatientName] = useState('');
  const [patientPhone, setPatientPhone] = useState('');
  const [patientEmail, setPatientEmail] = useState('');
  const [patientAge, setPatientAge] = useState('');
  const [patientGender, setPatientGender] = useState<'Male' | 'Female' | 'Other'>('Male');
  const [patientBloodGroup, setPatientBloodGroup] = useState('');
  const [patientAllergies, setPatientAllergies] = useState('');
  const [doctorId, setDoctorId] = useState(myDocId && myDocId !== '__unassigned__' ? myDocId : doctors[0]?.id || 'doc-1');
  const [vitals, setVitals] = useState('');
  const [selectedComplaints, setSelectedComplaints] = useState<string[]>([]);
  const [diagnosis, setDiagnosis] = useState('');
  const [medicines, setMedicines] = useState<PrescriptionMedicine[]>([{ ...EMPTY_MED }]);
  const [advice, setAdvice] = useState('');
  const [nextFollowUpDate, setNextFollowUpDate] = useState('');
  const [formError, setFormError] = useState('');

  const handleSelectPatient = (uid: string) => {
    setSelectedPatientId(uid);
    const p = registeredPatients.find((u) => u.id === uid);
    if (!p) return;
    setPatientIdInput(getUserUniqueId(p));
    setPatientName(p.name);
    setPatientPhone(sanitizePhone10(p.phone));
    setPatientEmail(p.email);
    const age = calcAgeFromDob(p.dateOfBirth);
    setPatientAge(age !== undefined ? String(age) : '');
    if (p.gender === 'Male' || p.gender === 'Female' || p.gender === 'Other') {
      setPatientGender(p.gender);
    }
    setPatientBloodGroup(p.bloodGroup || '');
    setPatientAllergies(p.medicalNotes || '');
  };

  const visibleRx = useMemo(() => {
    const q = search.trim().toLowerCase();
    return prescriptions.filter((r) => {
      if (isPatient && !isRecordForPatient(r, currentUser)) return false;
      if (isDoctor && !isRecordForDoctor(r, myDocId, doctors)) return false;
      if (
        q &&
        !r.patientName.toLowerCase().includes(q) &&
        !(r.patientId || '').toLowerCase().includes(q) &&
        !(r.diagnosis || '').toLowerCase().includes(q) &&
        !r.id.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [prescriptions, currentUser, isPatient, isDoctor, myDocId, doctors, search]);

  const followUpsDue = useMemo(() => {
    const limit = new Date();
    limit.setDate(limit.getDate() + 7);
    const limitIso = limit.toISOString().slice(0, 10);
    return visibleRx
      .filter((r) => Boolean(r.nextFollowUpDate) && r.nextFollowUpDate! <= limitIso)
      .sort((a, b) => (a.nextFollowUpDate || '').localeCompare(b.nextFollowUpDate || ''));
  }, [visibleRx]);

  const handleSaveRx = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!patientName.trim()) return;
    if (patientPhone.length !== 10) {
      setFormError('Patient mobile number must be exactly 10 digits.');
      return;
    }
    const cleanMeds = medicines.filter((m) => m.name.trim());
    if (!cleanMeds.length) {
      setFormError('Please add at least one medicine to the prescription.');
      return;
    }
    const doc = doctors.find((d) => d.id === doctorId) || doctors[0];
    const created = addPrescription({
      patientId: patientIdInput.trim() || `HCC-PT-${Math.floor(1000 + Math.random() * 9000)}`,
      patientName: patientName.trim(),
      patientPhone: `+91 ${patientPhone.slice(0, 5)} ${patientPhone.slice(5)}`,
      patientEmail: patientEmail.trim() || undefined,
      patientAge: patientAge ? Math.min(120, Math.max(0, Number(patientAge))) : undefined,
      patientGender,
      patientBloodGroup: patientBloodGroup || undefined,
      patientAllergies: patientAllergies.trim() || undefined,
      doctorId: doc.id,
      doctorName: doc.name,
      date: todayIso(),
      chiefComplaints: selectedComplaints,
      diagnosis: diagnosis.trim() || undefined,
      vitals: vitals.trim() || undefined,
      medicines: cleanMeds,
      advice: advice.trim() || undefined,
      nextFollowUpDate: nextFollowUpDate || undefined,
    });
    setShowModal(false);
    setActiveRx(created);
    setSelectedPatientId('');
    setPatientIdInput('');
    setPatientName('');
    setPatientPhone('');
    setPatientEmail('');
    setPatientAge('');
    setPatientBloodGroup('');
    setPatientAllergies('');
    setVitals('');
    setSelectedComplaints([]);
    setDiagnosis('');
    setMedicines([{ ...EMPTY_MED }]);
    setAdvice('');
    setNextFollowUpDate('');
  };

  const buildWhatsAppRxUrl = (rx: Prescription, isReminder = false) => {
    const digits = sanitizePhone10(rx.patientPhone);
    const target = digits.length === 10 ? `91${digits}` : '918269828203';
    const msg = isReminder
      ? `Namaste ${rx.patientName},\n\nThis is a follow-up reminder from *${settings.clinicName}*.\nYour follow-up visit with *${rx.doctorName}* is due on *${formatDateReadable(rx.nextFollowUpDate || '')}*.\n\nTimings: ${settings.workingHours}\nPlease bring your previous prescription & reports.\n📞 ${settings.phone}`
      : `🏥 *${settings.clinicName} — Digital Prescription (${rx.id})*\n\n` +
        `👤 *Patient:* ${rx.patientName}${rx.patientAge ? ` (${rx.patientAge}Y/${rx.patientGender || ''})` : ''}\n` +
        `👨‍⚕️ *Doctor:* ${rx.doctorName}\n` +
        `📅 *Date:* ${formatDateReadable(rx.date)}\n` +
        `${rx.diagnosis ? `🩺 *Diagnosis:* ${rx.diagnosis}\n` : ''}\n` +
        `*Rx Medicines:*\n` +
        rx.medicines
          .map((m, i) => `${i + 1}. ${m.name} (${m.dosage}) — ${m.timing}, ${m.food} [${m.duration}]`)
          .join('\n') +
        (rx.advice ? `\n\n*Advice:* ${rx.advice}` : '') +
        (rx.nextFollowUpDate ? `\n\n*Next Follow-Up:* ${formatDateReadable(rx.nextFollowUpDate)}` : '') +
        `\n\n📞 ${settings.phone}`;
    return `https://wa.me/${target}?text=${encodeURIComponent(msg)}`;
  };

  const downloadRxSlip = (rx: Prescription) => {
    const esc = (v: string | number | undefined) =>
      String(v ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
    const doc = doctors.find((d) => d.id === rx.doctorId);
    const medRows = rx.medicines
      .map(
        (m, idx) =>
          `<tr><td>${idx + 1}</td><td><strong>${esc(m.name)}</strong><br/><span style="font-size:11px;color:#444">${esc(m.dosage)}</span></td><td>${esc(m.timing)}</td><td>${esc(m.food)}</td><td>${esc(m.duration)}</td></tr>`
      )
      .join('');

    const html = `<!doctype html><html lang="en"><head><meta charset="UTF-8"/><title>Prescription ${esc(rx.id)}</title>
<style>
*{box-sizing:border-box;margin:0;padding:0}body{font-family:'Segoe UI',Arial,sans-serif;background:#f4f4f4;color:#000;padding:20px 10px}
.actions{max-width:740px;margin:0 auto 12px;text-align:right}.btn{background:#000;color:#fff;border:none;padding:8px 16px;border-radius:6px;cursor:pointer;font-weight:700}
.sheet{max-width:740px;margin:0 auto;background:#fff;border:2px solid #000;padding:24px 28px}
.hdr{border-bottom:2px solid #000;padding-bottom:12px;margin-bottom:14px;display:table;width:100%}
.hl{display:table-cell;width:60%;vertical-align:top}.hr{display:table-cell;width:40%;text-align:right;font-size:11px;vertical-align:top}
h1{font-size:22px;text-transform:uppercase;letter-spacing:0.6px}.sub{font-size:11px;margin-top:2px;color:#222}
.pbox{border:1px solid #000;padding:9px 12px;font-size:12px;margin-bottom:14px;display:table;width:100%}.pcol{display:table-cell;width:50%;vertical-align:top}
.rx-sym{font-size:26px;font-weight:900;font-family:Georgia,serif;margin:10px 0 6px}
table{width:100%;border-collapse:collapse;font-size:12.5px;margin-bottom:14px}th,td{border:1px solid #000;padding:7px 9px;text-align:left}th{background:#efefef;font-size:11px;text-transform:uppercase}
.note{border:1px solid #000;background:#f8f8f8;padding:9px 12px;font-size:12px;margin-bottom:12px}
.foot{display:table;width:100%;border-top:1px solid #000;padding-top:14px;margin-top:24px;font-size:11px}.fl{display:table-cell;width:60%}.fr{display:table-cell;width:40%;text-align:right}
.sig{display:inline-block;border-top:1px solid #000;padding-top:4px;min-width:170px;text-align:center;font-weight:700}
@media print{body{background:#fff;padding:0}.actions{display:none}}
</style></head><body>
<div class="actions"><button class="btn" onclick="window.print()">Print / Save as PDF</button></div>
<div class="sheet">
  <div class="hdr">
    <div class="hl"><h1>${esc(settings.clinicName)}</h1><div class="sub">${esc(settings.tagline)}</div><div class="sub"><strong>${esc(rx.doctorName)}</strong> &bull; ${esc(doc?.qualifications || '')}</div></div>
    <div class="hr"><div><strong>Rx ID:</strong> ${esc(rx.id)}</div><div><strong>Date:</strong> ${esc(formatDateReadable(rx.date))}</div><div>Ph: ${esc(settings.phone)}</div></div>
  </div>
  <div class="pbox">
    <div class="pcol"><div><strong>Patient ID:</strong> ${esc(rx.patientId || 'N/A')}</div><div><strong>Name:</strong> ${esc(rx.patientName)}</div><div><strong>Age / Sex:</strong> ${esc(rx.patientAge ? `${rx.patientAge} Yrs.` : '—')} / ${esc(rx.patientGender || '—')}</div></div>
    <div class="pcol"><div><strong>Mobile:</strong> ${esc(rx.patientPhone)}</div><div><strong>Blood Group:</strong> ${esc(rx.patientBloodGroup || '—')}</div>${rx.vitals ? `<div><strong>Vitals:</strong> ${esc(rx.vitals)}</div>` : ''}</div>
  </div>
  ${rx.chiefComplaints?.length ? `<div class="note"><strong>Chief Complaints:</strong> ${esc(rx.chiefComplaints.join(', '))}</div>` : ''}
  ${rx.diagnosis ? `<div class="note"><strong>Diagnosis:</strong> ${esc(rx.diagnosis)}</div>` : ''}
  ${rx.patientAllergies ? `<div class="note"><strong>Allergies / History:</strong> ${esc(rx.patientAllergies)}</div>` : ''}
  <div class="rx-sym">&#8478;</div>
  <table><thead><tr><th>#</th><th>Medicine &amp; Strength</th><th>Timing</th><th>Food</th><th>Duration</th></tr></thead><tbody>${medRows}</tbody></table>
  ${rx.advice ? `<div class="note"><strong>Advice / Investigations:</strong> ${esc(rx.advice)}</div>` : ''}
  ${rx.nextFollowUpDate ? `<div class="note"><strong>Next Follow-Up Date:</strong> ${esc(formatDateReadable(rx.nextFollowUpDate))}</div>` : ''}
  <div class="foot">
    <div class="fl">कृपया बीमारी से जुड़े जाँच व पुराने इलाज का पर्चा / दवा साथ में अवश्य लाएँ।<br/>${esc(settings.workingHours)}</div>
    <div class="fr"><span class="sig">${esc(rx.doctorName)}</span></div>
  </div>
</div></body></html>`;
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Prescription_${rx.id}_${rx.patientName.replace(/\s+/g, '_')}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        badge={isPatient ? 'MY PRESCRIPTIONS' : 'DIGITAL OPD PRESCRIPTIONS & FOLLOW-UPS'}
        title={isPatient ? 'My Digital Prescriptions (Rx)' : 'Digital Rx Builder & Follow-Up Reminders'}
        description={
          isPatient
            ? 'View, print & download your medicines, dosage timings, and upcoming follow-up dates.'
            : 'Write clean digital prescriptions in seconds, print crisp B&W OPD slips, send on WhatsApp, and track patients due for follow-up.'
        }
        actions={
          canCreate && (
            <button type="button" onClick={() => setShowModal(true)} className="btn-primary">
              <Plus className="h-4 w-4" /> New Prescription (Rx)
            </button>
          )
        }
      />

      {/* Tabs + Search */}
      <div className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setTab('all')}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold ${
              tab === 'all' ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            All Prescriptions ({visibleRx.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('followups')}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold ${
              tab === 'followups' ? 'bg-amber-600 text-white' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            <Bell className="mr-1 inline h-3.5 w-3.5" />
            Follow-Ups Due ({followUpsDue.length})
          </button>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            className="input pl-9 text-xs"
            placeholder="Search Patient ID, name or diagnosis..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {/* Prescriptions / Follow-Ups List */}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {(tab === 'all' ? visibleRx : followUpsDue).map((rx) => (
          <div key={rx.id} className="card flex flex-col p-5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300">
                <Pill className="h-5 w-5" />
              </div>
              <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                {rx.id}
              </span>
            </div>
            <div className="mt-3 flex-1">
              <p className="text-sm font-bold text-slate-900 dark:text-white">{rx.patientName}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {rx.patientId ? `${rx.patientId} • ` : ''}
                {rx.doctorName} • {formatDateReadable(rx.date)}
              </p>
              {rx.diagnosis && (
                <p className="mt-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:bg-slate-800/70 dark:text-slate-200">
                  Dx: {rx.diagnosis}
                </p>
              )}
              <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
                {rx.medicines.length} medicine(s) prescribed
              </p>
              {rx.nextFollowUpDate && (
                <p className="mt-1.5 inline-block rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
                  Follow-Up: {formatDateReadable(rx.nextFollowUpDate)}
                </p>
              )}
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" onClick={() => setActiveRx(rx)} className="btn-primary flex-1 py-2 text-xs">
                <Eye className="h-3.5 w-3.5" /> View Rx
              </button>
              <button
                type="button"
                onClick={() => downloadRxSlip(rx)}
                className="btn-secondary py-2 text-xs"
                title="Download Printable Rx"
              >
                <Download className="h-3.5 w-3.5" />
              </button>
              {canCreate && (
                <a
                  href={buildWhatsAppRxUrl(rx, tab === 'followups')}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => tab === 'followups' && markFollowUpSent(rx.id)}
                  className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  {tab === 'followups' ? 'Remind' : 'WhatsApp'}
                </a>
              )}
            </div>
          </div>
        ))}
        {!(tab === 'all' ? visibleRx : followUpsDue).length && (
          <div className="card col-span-full p-10 text-center text-sm text-slate-400">
            {tab === 'followups'
              ? 'No follow-ups due in the next 7 days.'
              : isPatient
                ? 'No prescriptions have been linked to your Patient ID yet.'
                : 'No prescriptions yet. Click "New Prescription (Rx)" to create the first OPD slip.'}
          </div>
        )}
      </div>

      {/* Rx Detail Preview Modal */}
      <Modal open={Boolean(activeRx)} onClose={() => setActiveRx(null)} title="Digital Prescription (Rx)" maxWidth="max-w-2xl">
        {activeRx && (
          <div className="space-y-4">
            <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
              <div className="flex items-start justify-between gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-600 text-white">
                    <Activity className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="font-extrabold text-slate-900 dark:text-white">{settings.clinicName}</p>
                    <p className="text-xs text-brand-700 dark:text-brand-400">{activeRx.doctorName}</p>
                  </div>
                </div>
                <div className="text-right text-xs text-slate-500">
                  <p className="font-mono font-bold text-slate-800 dark:text-white">{activeRx.id}</p>
                  <p>{formatDateReadable(activeRx.date)}</p>
                </div>
              </div>
              <div className="mt-3 grid gap-1 text-xs sm:grid-cols-2">
                <p><strong>Patient:</strong> {activeRx.patientName} ({activeRx.patientId})</p>
                <p><strong>Mobile:</strong> <SensitiveText value={activeRx.patientPhone} maskedValue={maskPhone(activeRx.patientPhone)} /></p>
                <p><strong>Age / Sex:</strong> {activeRx.patientAge ? `${activeRx.patientAge}Y` : '—'} / {activeRx.patientGender || '—'}</p>
                {activeRx.vitals && <p><strong>Vitals:</strong> {activeRx.vitals}</p>}
              </div>
              {activeRx.diagnosis && <p className="mt-2 text-xs"><strong>Diagnosis:</strong> {activeRx.diagnosis}</p>}
              {activeRx.patientAllergies && (
                <p className="mt-2 rounded bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
                  Allergies: {activeRx.patientAllergies}
                </p>
              )}
              <div className="mt-3 overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 uppercase text-slate-500 dark:bg-slate-800">
                    <tr>
                      <th className="px-3 py-2">Medicine</th>
                      <th className="px-3 py-2">Timing</th>
                      <th className="px-3 py-2">Food</th>
                      <th className="px-3 py-2">Duration</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {activeRx.medicines.map((m, i) => (
                      <tr key={i}>
                        <td className="px-3 py-2 font-semibold">{m.name} <span className="font-normal text-slate-400">({m.dosage})</span></td>
                        <td className="px-3 py-2">{m.timing}</td>
                        <td className="px-3 py-2">{m.food}</td>
                        <td className="px-3 py-2">{m.duration}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {activeRx.advice && <p className="mt-3 text-xs text-slate-600 dark:text-slate-300"><strong>Advice:</strong> {activeRx.advice}</p>}
              {activeRx.nextFollowUpDate && (
                <p className="mt-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
                  Next Follow-Up: {formatDateReadable(activeRx.nextFollowUpDate)}
                </p>
              )}
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <a href={buildWhatsAppRxUrl(activeRx)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700">
                <MessageCircle className="h-4 w-4" /> Send on WhatsApp
              </a>
              <button type="button" onClick={() => window.print()} className="btn-secondary text-xs">
                <Printer className="h-4 w-4" /> Print
              </button>
              <button type="button" onClick={() => downloadRxSlip(activeRx)} className="btn-primary text-xs">
                <Download className="h-4 w-4" /> Download B&amp;W Rx
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* New Prescription Builder Modal */}
      <Modal open={showModal} onClose={() => setShowModal(false)} title="Write Digital Prescription (Rx)" maxWidth="max-w-3xl">
        <form onSubmit={handleSaveRx} className="space-y-4">
          <div className="rounded-xl border border-brand-200 bg-brand-50/40 p-3 dark:border-brand-800 dark:bg-brand-950/25">
            <label className="label">Auto-Fill from Patient ID</label>
            <select className="input text-xs" value={selectedPatientId} onChange={(e) => handleSelectPatient(e.target.value)}>
              <option value="">-- Select registered patient or enter below --</option>
              {registeredPatients.map((p) => (
                <option key={p.id} value={p.id}>{getUserUniqueId(p)} — {p.name}</option>
              ))}
            </select>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="label">Patient Name *</label>
              <input className="input" value={patientName} onChange={(e) => setPatientName(e.target.value)} required />
            </div>
            <div>
              <label className="label">Mobile ({patientPhone.length}/10) *</label>
              <input
                type="tel"
                inputMode="numeric"
                minLength={10}
                maxLength={10}
                pattern="[0-9]{10}"
                className="input tracking-wider"
                value={patientPhone}
                onChange={(e) => setPatientPhone(sanitizePhone10(e.target.value))}
                required
              />
            </div>
            <div>
              <label className="label">Doctor</label>
              <select className="input" value={doctorId} onChange={(e) => setDoctorId(e.target.value)}>
                {doctors.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Age (Years)</label>
              <input type="number" min={0} max={120} className="input" value={patientAge} onChange={(e) => setPatientAge(e.target.value)} />
            </div>
            <div>
              <label className="label">Gender</label>
              <select className="input" value={patientGender} onChange={(e) => setPatientGender(e.target.value as 'Male' | 'Female' | 'Other')}>
                <option value="Male">Male</option><option value="Female">Female</option><option value="Other">Other</option>
              </select>
            </div>
            <div>
              <label className="label">Vitals (BP / Pulse / Temp)</label>
              <input className="input" placeholder="120/80, 76 bpm, 98.4F" value={vitals} onChange={(e) => setVitals(e.target.value)} />
            </div>
          </div>

          <div>
            <label className="label">Chief Complaints / Symptoms</label>
            <div className="flex max-h-24 flex-wrap gap-1.5 overflow-y-auto rounded-xl border border-slate-200 p-2 dark:border-slate-800">
              {COMMON_SYMPTOMS_AND_DISEASES.slice(0, 20).map((s) => {
                const picked = selectedComplaints.includes(s);
                return (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSelectedComplaints((prev) => picked ? prev.filter((x) => x !== s) : [...prev, s])}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${picked ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'}`}
                  >
                    {s}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label">Diagnosis</label>
              <input className="input" placeholder="e.g., Viral Fever / Knee Osteoarthritis" value={diagnosis} onChange={(e) => setDiagnosis(e.target.value)} />
            </div>
            <div>
              <label className="label">Known Allergies</label>
              <input className="input" placeholder="Optional" value={patientAllergies} onChange={(e) => setPatientAllergies(e.target.value)} />
            </div>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <label className="label mb-0">Medicines (Rx)</label>
              <button type="button" onClick={() => setMedicines((prev) => [...prev, { ...EMPTY_MED }])} className="btn-secondary px-2.5 py-1 text-[11px]">
                <Plus className="h-3 w-3" /> Add Medicine
              </button>
            </div>
            <div className="space-y-2">
              {medicines.map((m, idx) => (
                <div key={idx} className="grid grid-cols-12 items-center gap-1.5">
                  <input className="input col-span-3 py-1.5 text-xs" placeholder="Medicine name" value={m.name} onChange={(e) => setMedicines((prev) => prev.map((x, i) => i === idx ? { ...x, name: e.target.value } : x))} />
                  <input className="input col-span-2 py-1.5 text-xs" placeholder="Dose" value={m.dosage} onChange={(e) => setMedicines((prev) => prev.map((x, i) => i === idx ? { ...x, dosage: e.target.value } : x))} />
                  <select className="input col-span-2 py-1.5 text-xs" value={m.timing} onChange={(e) => setMedicines((prev) => prev.map((x, i) => i === idx ? { ...x, timing: e.target.value } : x))}>
                    <option>1-0-1</option><option>1-1-1</option><option>1-0-0</option><option>0-0-1</option><option>0-1-0</option><option>SOS</option>
                  </select>
                  <select className="input col-span-2 py-1.5 text-xs" value={m.food} onChange={(e) => setMedicines((prev) => prev.map((x, i) => i === idx ? { ...x, food: e.target.value } : x))}>
                    <option>After Food</option><option>Before Food</option><option>Empty Stomach</option>
                  </select>
                  <input className="input col-span-2 py-1.5 text-xs" placeholder="5 Days" value={m.duration} onChange={(e) => setMedicines((prev) => prev.map((x, i) => i === idx ? { ...x, duration: e.target.value } : x))} />
                  <button type="button" onClick={() => setMedicines((prev) => prev.filter((_, i) => i !== idx))} className="col-span-1 flex justify-center text-slate-400 hover:text-rose-600">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label">Advice / Lab Tests Recommended</label>
              <textarea className="input min-h-[60px]" value={advice} onChange={(e) => setAdvice(e.target.value)} placeholder="Rest, drink warm water, CBC test..." />
            </div>
            <div>
              <label className="label">Next Follow-Up Date</label>
              <input type="date" className="input" value={nextFollowUpDate} onChange={(e) => setNextFollowUpDate(e.target.value)} />
            </div>
          </div>

          {formError && <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">{formError}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowModal(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Save &amp; Preview Rx</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
