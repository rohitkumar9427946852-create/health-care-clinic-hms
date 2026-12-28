import React, { useMemo, useState } from 'react';
import {
  CalendarCheck2,
  Check,
  Copy,
  Download,
  FileText,
  FlaskConical,
  History,
  MessageCircle,
  Pill,
  Printer,
  Receipt,
  Search,
  UserCheck,
} from 'lucide-react';
import { useHMS } from '../store/HMSContext';
import { Appointment, Invoice, MedicalReport, Prescription } from '../types';
import {
  calcAgeFromDob,
  formatDateReadable,
  getUserUniqueId,
  isRecordForPatient,
  maskPhone,
} from '../utils';
import { SectionHeader, StatusBadge } from '../shared/UI';
import { CLINIC_NAME, CLINIC_TAGLINE, ClinicLogo } from '../shared/ClinicLogo';

type HistoryFilter = 'all' | 'visit' | 'rx' | 'report' | 'bill';

interface PatientOption {
  key: string;
  patientId: string;
  name: string;
  phone: string;
  email: string;
  age?: number;
  gender?: string;
  bloodGroup?: string;
  address?: string;
  allergies?: string;
  emergencyContact?: string;
}

type TimelineItem =
  | { kind: 'visit'; date: string; id: string; data: Appointment }
  | { kind: 'rx'; date: string; id: string; data: Prescription }
  | { kind: 'report'; date: string; id: string; data: MedicalReport }
  | { kind: 'bill'; date: string; id: string; data: Invoice };

export const PatientHistoryView: React.FC = () => {
  const { currentUser, users, appointments, prescriptions, reports, invoices, settings } = useHMS();
  const isPatient = currentUser?.role === 'patient';
  const [search, setSearch] = useState('');
  const [selectedKey, setSelectedKey] = useState<string>('');
  const [filter, setFilter] = useState<HistoryFilter>('all');
  const [copiedId, setCopiedId] = useState(false);

  // Build deduplicated patient list from registered users + visits + Rx + reports + invoices
  const patientOptions = useMemo<PatientOption[]>(() => {
    const map = new Map<string, PatientOption>();

    const upsert = (entry: PatientOption) => {
      const k = (entry.patientId || entry.email || entry.name).trim().toUpperCase();
      if (!k) return;
      const existing = map.get(k);
      if (!existing) {
        map.set(k, { ...entry, key: k });
      } else {
        map.set(k, {
          ...existing,
          phone: existing.phone || entry.phone,
          email: existing.email || entry.email,
          age: existing.age ?? entry.age,
          gender: existing.gender || entry.gender,
          bloodGroup: existing.bloodGroup || entry.bloodGroup,
          address: existing.address || entry.address,
          allergies: existing.allergies || entry.allergies,
          emergencyContact: existing.emergencyContact || entry.emergencyContact,
        });
      }
    };

    users
      .filter((u) => u.role === 'patient')
      .forEach((u) => {
        upsert({
          key: u.id,
          patientId: getUserUniqueId(u),
          name: u.name,
          phone: u.phone || '',
          email: u.email || '',
          age: calcAgeFromDob(u.dateOfBirth),
          gender: u.gender,
          bloodGroup: u.bloodGroup,
          address: u.address,
          allergies: u.medicalNotes,
          emergencyContact: u.emergencyContact,
        });
      });

    appointments.forEach((a) => {
      upsert({
        key: a.patientId || a.patientName,
        patientId: a.patientId || '',
        name: a.patientName,
        phone: a.patientPhone || '',
        email: a.patientEmail || '',
        age: a.patientAge,
        gender: a.patientGender,
        bloodGroup: a.patientBloodGroup,
        address: a.patientAddress,
        allergies: a.patientAllergies,
        emergencyContact: a.emergencyContact,
      });
    });

    prescriptions.forEach((rx) => {
      upsert({
        key: rx.patientId || rx.patientName,
        patientId: rx.patientId || '',
        name: rx.patientName,
        phone: rx.patientPhone || '',
        email: '',
        age: rx.patientAge,
        gender: rx.patientGender,
      });
    });

    reports.forEach((r) => {
      upsert({
        key: r.patientId || r.patientName,
        patientId: r.patientId || '',
        name: r.patientName,
        phone: r.patientPhone || '',
        email: r.patientEmail || '',
        age: r.patientAge,
        gender: r.patientGender,
      });
    });

    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [users, appointments, prescriptions, reports]);

  const filteredPatients = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return patientOptions;
    return patientOptions.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.patientId.toLowerCase().includes(q) ||
        p.phone.toLowerCase().includes(q) ||
        p.email.toLowerCase().includes(q)
    );
  }, [patientOptions, search]);

  // Active patient: strictly locked to logged-in patient if role === 'patient'
  const activePatient = useMemo<PatientOption | null>(() => {
    if (isPatient && currentUser) {
      return {
        key: currentUser.id,
        patientId: getUserUniqueId(currentUser),
        name: currentUser.name,
        phone: currentUser.phone || '',
        email: currentUser.email || '',
        age: calcAgeFromDob(currentUser.dateOfBirth),
        gender: currentUser.gender,
        bloodGroup: currentUser.bloodGroup,
        address: currentUser.address,
        allergies: currentUser.medicalNotes,
        emergencyContact: currentUser.emergencyContact,
      };
    }
    if (selectedKey) {
      const hit = patientOptions.find((p) => p.key === selectedKey);
      if (hit) return hit;
    }
    return filteredPatients[0] || patientOptions[0] || null;
  }, [isPatient, currentUser, selectedKey, patientOptions, filteredPatients]);

  const matchesActive = (rec: {
    patientId?: string;
    patientEmail?: string;
    patientName?: string;
  }) => {
    if (!activePatient) return false;
    if (isPatient) return isRecordForPatient(rec, currentUser);
    if (activePatient.patientId && rec.patientId) {
      return (
        rec.patientId === activePatient.patientId ||
        rec.patientId === activePatient.key
      );
    }
    if (activePatient.email && rec.patientEmail) {
      return rec.patientEmail.trim().toLowerCase() === activePatient.email.trim().toLowerCase();
    }
    return (
      Boolean(rec.patientName) &&
      rec.patientName!.trim().toLowerCase() === activePatient.name.trim().toLowerCase()
    );
  };

  const myVisits = useMemo(
    () => (activePatient ? appointments.filter(matchesActive) : []),
    [appointments, activePatient, isPatient, currentUser]
  );
  const myRx = useMemo(
    () => (activePatient ? prescriptions.filter(matchesActive) : []),
    [prescriptions, activePatient, isPatient, currentUser]
  );
  const myReports = useMemo(
    () => (activePatient ? reports.filter(matchesActive) : []),
    [reports, activePatient, isPatient, currentUser]
  );
  const myBills = useMemo(
    () =>
      activePatient
        ? invoices.filter((inv) =>
            matchesActive({
              patientId: inv.patientId,
              patientName: inv.patientName,
            })
          )
        : [],
    [invoices, activePatient, isPatient, currentUser]
  );

  const timeline = useMemo<TimelineItem[]>(() => {
    const items: TimelineItem[] = [
      ...myVisits.map((v) => ({ kind: 'visit' as const, date: v.date, id: v.id, data: v })),
      ...myRx.map((r) => ({ kind: 'rx' as const, date: r.date, id: r.id, data: r })),
      ...myReports.map((rep) => ({ kind: 'report' as const, date: rep.date, id: rep.id, data: rep })),
      ...myBills.map((b) => ({ kind: 'bill' as const, date: b.date, id: b.id, data: b })),
    ];
    return items
      .filter((i) => filter === 'all' || i.kind === filter)
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }, [myVisits, myRx, myReports, myBills, filter]);

  const latestDate = timeline[0]?.date || myVisits[0]?.date || '';

  const handleCopyId = async () => {
    if (!activePatient?.patientId) return;
    try {
      await navigator.clipboard.writeText(activePatient.patientId);
      setCopiedId(true);
      window.setTimeout(() => setCopiedId(false), 1800);
    } catch {
      // ignore
    }
  };

  const buildShareText = () => {
    if (!activePatient) return '';
    const lines = [
      `*${CLINIC_NAME} — Patient Medical History*`,
      `Patient: ${activePatient.name}`,
      `Patient ID: ${activePatient.patientId || '—'}`,
      activePatient.age || activePatient.gender
        ? `Age / Gender: ${activePatient.age ? `${activePatient.age} yrs` : '—'} / ${activePatient.gender || '—'}`
        : '',
      activePatient.bloodGroup ? `Blood Group: ${activePatient.bloodGroup}` : '',
      activePatient.allergies ? `Allergies / Notes: ${activePatient.allergies}` : '',
      `Total Visits: ${myVisits.length} | Rx: ${myRx.length} | Lab Reports: ${myReports.length}`,
      '',
    ];
    if (myVisits.length > 0) {
      lines.push('*Recent Visits:*');
      myVisits.slice(0, 3).forEach((v) => {
        lines.push(`• ${formatDateReadable(v.date)} — ${v.doctorName} (${v.reason || v.status})`);
      });
      lines.push('');
    }
    if (myRx.length > 0) {
      lines.push('*Recent Prescriptions (Rx):*');
      myRx.slice(0, 2).forEach((rx) => {
        const meds = rx.medicines.map((m) => `${m.name} (${m.dosage})`).join(', ');
        lines.push(`• ${formatDateReadable(rx.date)} — ${rx.diagnosis || 'Consultation'}: ${meds}`);
      });
      lines.push('');
    }
    if (myReports.length > 0) {
      lines.push('*Recent Lab Reports:*');
      myReports.slice(0, 3).forEach((rep) => {
        const flagged = (rep.metrics || []).filter((m) => m.flag && m.flag !== 'Normal');
        const note = flagged.length
          ? `Alerts: ${flagged.map((f) => `${f.label} ${f.value} (${f.flag})`).join(', ')}`
          : 'All values normal';
        lines.push(`• ${formatDateReadable(rep.date)} — ${rep.title} (${note})`);
      });
    }
    return lines.filter(Boolean).join('\n');
  };

  const handleShareWhatsapp = () => {
    const text = buildShareText();
    if (!text) return;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noreferrer');
  };

  const handleDownloadPrintable = () => {
    if (!activePatient) return;
    const escapeHtml = (s: unknown) =>
      String(s ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');

    const rowsHtml = timeline
      .map((item) => {
        if (item.kind === 'visit') {
          const v = item.data;
          return `<tr>
            <td>${escapeHtml(formatDateReadable(v.date))}<br><small>${escapeHtml(v.timeSlot)}</small></td>
            <td><strong>OPD Visit</strong><br><small>Token #${String(v.serialNo || 1).padStart(2, '0')}</small></td>
            <td><strong>${escapeHtml(v.doctorName)}</strong><br>${escapeHtml(v.reason || 'Consultation')}</td>
            <td>${escapeHtml(v.status)}<br><small>${escapeHtml(v.paymentStatus || '')}</small></td>
          </tr>`;
        }
        if (item.kind === 'rx') {
          const rx = item.data;
          const meds = rx.medicines
            .map((m) => `${escapeHtml(m.name)} — ${escapeHtml(m.dosage)} (${escapeHtml(m.duration)})`)
            .join('<br>');
          return `<tr>
            <td>${escapeHtml(formatDateReadable(rx.date))}</td>
            <td><strong>Prescription (Rx)</strong><br><small>${escapeHtml(rx.id)}</small></td>
            <td><strong>${escapeHtml(rx.doctorName)}</strong> — ${escapeHtml(rx.diagnosis || '')}<br>${meds}</td>
            <td>${rx.nextFollowUpDate ? `Follow-up:<br>${escapeHtml(formatDateReadable(rx.nextFollowUpDate))}` : '—'}</td>
          </tr>`;
        }
        if (item.kind === 'report') {
          const rep = item.data;
          const params = (rep.metrics || [])
            .map(
              (m) =>
                `${escapeHtml(m.label)}: <strong>${escapeHtml(m.value)}</strong>${
                  m.reference ? ` <small>(${escapeHtml(m.reference)})</small>` : ''
                }${m.flag && m.flag !== 'Normal' ? ` [${escapeHtml(m.flag)}]` : ''}`
            )
            .join('<br>');
          return `<tr>
            <td>${escapeHtml(formatDateReadable(rep.date))}</td>
            <td><strong>Lab Report</strong><br><small>${escapeHtml(rep.category)}</small></td>
            <td><strong>${escapeHtml(rep.title)}</strong> (${escapeHtml(rep.doctorName)})<br>${params || escapeHtml(rep.summary || '')}</td>
            <td>${escapeHtml(rep.status)}</td>
          </tr>`;
        }
        const b = item.data;
        return `<tr>
          <td>${escapeHtml(formatDateReadable(b.date))}</td>
          <td><strong>Bill / Invoice</strong><br><small>${escapeHtml(b.id)}</small></td>
          <td>${escapeHtml((b.items || []).map((it) => it.label).join(', '))}</td>
          <td>${escapeHtml(settings.currency)}${escapeHtml(b.totalAmount)} (${escapeHtml(b.paymentStatus)})</td>
        </tr>`;
      })
      .join('');

    const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Medical History - ${escapeHtml(activePatient.name)} (${escapeHtml(activePatient.patientId)})</title>
  <style>
    body { font-family: Arial, sans-serif; color: #000; background: #fff; margin: 24px; }
    .head { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #000; padding-bottom: 12px; margin-bottom: 16px; }
    h1 { margin: 0; font-size: 20px; text-transform: uppercase; letter-spacing: 0.5px; }
    .meta { font-size: 12px; color: #222; margin-top: 4px; }
    .box { border: 1px solid #000; padding: 10px 14px; margin-bottom: 16px; font-size: 12px; display: grid; grid-template-columns: 1fr 1fr; gap: 6px 16px; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th, td { border: 1px solid #000; padding: 8px; vertical-align: top; text-align: left; }
    th { background: #f2f2f2; text-transform: uppercase; font-size: 11px; }
    .foot { margin-top: 20px; font-size: 11px; border-top: 1px dashed #000; padding-top: 8px; display: flex; justify-content: space-between; }
    @media print { .noprint { display: none; } }
  </style>
</head>
<body>
  <div class="head">
    <div>
      <h1>${escapeHtml(CLINIC_NAME)}</h1>
      <div class="meta">${escapeHtml(CLINIC_TAGLINE)} • ${escapeHtml(settings.workingHours)}</div>
      <div class="meta">${escapeHtml(settings.address)} • ${escapeHtml(settings.phone)}</div>
    </div>
    <div style="text-align:right;font-size:12px;">
      <strong>COMPLETE MEDICAL HISTORY</strong><br>
      Printed: ${escapeHtml(new Date().toLocaleDateString('en-IN'))}
    </div>
  </div>
  <div class="box">
    <div><strong>Patient Name:</strong> ${escapeHtml(activePatient.name)}</div>
    <div><strong>Patient ID:</strong> ${escapeHtml(activePatient.patientId || '—')}</div>
    <div><strong>Age / Gender:</strong> ${escapeHtml(activePatient.age ? `${activePatient.age} yrs` : '—')} / ${escapeHtml(activePatient.gender || '—')}</div>
    <div><strong>Blood Group:</strong> ${escapeHtml(activePatient.bloodGroup || '—')}</div>
    <div><strong>Phone:</strong> ${escapeHtml(activePatient.phone || '—')}</div>
    <div><strong>Emergency Contact:</strong> ${escapeHtml(activePatient.emergencyContact || '—')}</div>
    <div style="grid-column:1 / -1;"><strong>Allergies / Known Conditions:</strong> ${escapeHtml(activePatient.allergies || 'None recorded')}</div>
  </div>
  <table>
    <thead>
      <tr>
        <th style="width:14%">Date</th>
        <th style="width:16%">Type</th>
        <th style="width:52%">Details (Doctor / Diagnosis / Medicines / Lab Values)</th>
        <th style="width:18%">Status</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml || '<tr><td colspan="4" style="text-align:center;">No records found yet.</td></tr>'}
    </tbody>
  </table>
  <div class="foot">
    <span>For consultation / second opinion reference. Carry original prescriptions if available.</span>
    <span>${escapeHtml(CLINIC_NAME)}</span>
  </div>
  <p class="noprint" style="margin-top:16px;"><button onclick="window.print()" style="padding:8px 16px;font-weight:bold;cursor:pointer;">Print / Save as PDF</button></p>
</body>
</html>`;

    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Medical_History_${activePatient.patientId || 'Patient'}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const printNow = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        badge={isPatient ? 'MY HEALTH HISTORY' : 'PATIENT MEDICAL TIMELINE'}
        title={isPatient ? 'My Complete Health History' : 'Patient History & Records Timeline'}
        description={
          isPatient
            ? 'Your complete timeline of visits, prescriptions (Rx), lab reports & bills — easily download, print, or share with any doctor or family member.'
            : 'Search any patient by Unique ID (HCC-PT-xxxx), name, or phone to review & share their complete medical history.'
        }
        actions={
          activePatient ? (
            <>
              <button type="button" onClick={handleDownloadPrintable} className="btn-primary text-xs sm:text-sm">
                <Download className="h-4 w-4" />
                Download History (PDF/Print)
              </button>
              <button
                type="button"
                onClick={handleShareWhatsapp}
                className="inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-emerald-500/50 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100 sm:text-sm dark:border-emerald-600/60 dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:bg-emerald-900/50"
              >
                <MessageCircle className="h-4 w-4" />
                Share on WhatsApp
              </button>
              <button type="button" onClick={printNow} className="btn-secondary no-print hidden text-xs sm:inline-flex">
                <Printer className="h-4 w-4" />
                Print
              </button>
            </>
          ) : undefined
        }
      />

      {/* Staff / Doctor / Admin Patient Selector */}
      {!isPatient && (
        <div className="card no-print grid gap-3 p-4 sm:grid-cols-3">
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              className="input pl-10"
              placeholder="Search patient by ID (HCC-PT-xxxx), name, or mobile..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select
            className="input"
            value={activePatient?.key || ''}
            onChange={(e) => setSelectedKey(e.target.value)}
          >
            {filteredPatients.length === 0 && <option value="">No matching patients</option>}
            {filteredPatients.map((p) => (
              <option key={p.key} value={p.key}>
                {p.name} {p.patientId ? `(${p.patientId})` : ''}
              </option>
            ))}
          </select>
        </div>
      )}

      {!activePatient ? (
        <div className="card p-10 text-center">
          <History className="mx-auto h-10 w-10 text-slate-300 dark:text-slate-700" />
          <p className="mt-3 text-sm font-semibold text-slate-700 dark:text-slate-300">
            No patient history available yet
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Once a patient registers or visits the clinic, their complete history will appear here automatically.
          </p>
        </div>
      ) : (
        <>
          {/* Official Patient Profile & Summary Card (Printable / Shareable) */}
          <div className="card overflow-hidden">
            <div className="flex flex-col gap-4 border-b border-slate-200 bg-gradient-to-r from-brand-50/80 to-white p-5 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:from-brand-950/50 dark:to-slate-900">
              <div className="flex items-start gap-3">
                <ClinicLogo size={44} className="shadow-sm" />
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                      {activePatient.name}
                    </h2>
                    {activePatient.patientId && (
                      <button
                        type="button"
                        onClick={handleCopyId}
                        className="inline-flex items-center gap-1 rounded-lg bg-white px-2 py-0.5 font-mono text-xs font-bold text-brand-700 ring-1 ring-brand-200 hover:bg-brand-50 dark:bg-slate-900 dark:text-brand-300 dark:ring-brand-700"
                        title="Click to copy Patient ID"
                      >
                        {activePatient.patientId}
                        {copiedId ? (
                          <Check className="h-3 w-3 text-emerald-500" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                      </button>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                    {CLINIC_NAME} • Age: <strong>{activePatient.age ? `${activePatient.age} yrs` : '—'}</strong> • Gender:{' '}
                    <strong>{activePatient.gender || '—'}</strong> • Blood Group:{' '}
                    <strong>{activePatient.bloodGroup || '—'}</strong>
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    Phone: {isPatient ? activePatient.phone || '—' : maskPhone(activePatient.phone)}
                    {activePatient.address ? ` • ${activePatient.address}` : ''}
                  </p>
                </div>
              </div>
              {activePatient.allergies && (
                <div className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                  <strong className="block text-[10px] uppercase tracking-wide">Allergies / Notes</strong>
                  {activePatient.allergies}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 divide-x divide-y divide-slate-100 sm:grid-cols-4 sm:divide-y-0 dark:divide-slate-800">
              <div className="p-4 text-center">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  OPD Visits
                </p>
                <p className="mt-1 text-2xl font-extrabold text-slate-900 dark:text-white">{myVisits.length}</p>
              </div>
              <div className="p-4 text-center">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Prescriptions (Rx)
                </p>
                <p className="mt-1 text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">{myRx.length}</p>
              </div>
              <div className="p-4 text-center">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Lab Reports
                </p>
                <p className="mt-1 text-2xl font-extrabold text-sky-600 dark:text-sky-400">{myReports.length}</p>
              </div>
              <div className="p-4 text-center">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Last Record
                </p>
                <p className="mt-1 text-sm font-bold text-slate-900 dark:text-white">
                  {latestDate ? formatDateReadable(latestDate) : '—'}
                </p>
              </div>
            </div>
          </div>

          {/* Filter Pills */}
          <div className="no-print flex flex-wrap gap-2">
            {(
              [
                { id: 'all', label: `All (${myVisits.length + myRx.length + myReports.length + myBills.length})` },
                { id: 'visit', label: `Visits (${myVisits.length})` },
                { id: 'rx', label: `Prescriptions (${myRx.length})` },
                { id: 'report', label: `Lab Reports (${myReports.length})` },
                { id: 'bill', label: `Bills (${myBills.length})` },
              ] as { id: HistoryFilter; label: string }[]
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                  filter === f.id
                    ? 'bg-brand-600 text-white shadow-sm'
                    : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {/* Chronological Unified Timeline */}
          {timeline.length === 0 ? (
            <div className="card p-10 text-center">
              <UserCheck className="mx-auto h-9 w-9 text-slate-300 dark:text-slate-700" />
              <p className="mt-3 text-sm font-semibold text-slate-700 dark:text-slate-300">
                No {filter === 'all' ? 'medical records' : filter} recorded yet for {activePatient.name}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                All appointments, prescriptions, lab reports, and bills will automatically build a shareable timeline here.
              </p>
            </div>
          ) : (
            <div className="relative space-y-4 pl-6 before:absolute before:bottom-3 before:left-2.5 before:top-3 before:w-[2px] before:bg-slate-200 dark:before:bg-slate-800">
              {timeline.map((item) => {
                if (item.kind === 'visit') {
                  const v = item.data;
                  return (
                    <div key={`v-${item.id}`} className="relative">
                      <span className="absolute -left-[22px] top-5 flex h-4 w-4 items-center justify-center rounded-full bg-brand-600 ring-4 ring-slate-50 dark:ring-slate-950" />
                      <div className="card p-4 sm:p-5">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <CalendarCheck2 className="h-4 w-4 text-brand-600 dark:text-brand-400" />
                            <span className="text-xs font-bold uppercase tracking-wide text-brand-700 dark:text-brand-300">
                              OPD Visit • Token #{String(v.serialNo || 1).padStart(2, '0')}
                            </span>
                            <span className="text-xs text-slate-400">
                              • {formatDateReadable(v.date)} ({v.timeSlot})
                            </span>
                          </div>
                          <StatusBadge status={v.status} />
                        </div>
                        <p className="mt-2 text-sm font-bold text-slate-900 dark:text-white">
                          {v.doctorName} <span className="text-xs font-normal text-slate-500">({v.specialty})</span>
                        </p>
                        <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                          <strong>Reason:</strong> {v.reason || 'General Consultation'} •{' '}
                          <strong>Payment:</strong> {v.paymentStatus || 'Pay at Clinic'}
                        </p>
                        {v.notes && (
                          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">{v.notes}</p>
                        )}
                      </div>
                    </div>
                  );
                }

                if (item.kind === 'rx') {
                  const rx = item.data;
                  return (
                    <div key={`rx-${item.id}`} className="relative">
                      <span className="absolute -left-[22px] top-5 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-600 ring-4 ring-slate-50 dark:ring-slate-950" />
                      <div className="card p-4 sm:p-5">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <Pill className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                            <span className="text-xs font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
                              Prescription (Rx) • {rx.id}
                            </span>
                            <span className="text-xs text-slate-400">• {formatDateReadable(rx.date)}</span>
                          </div>
                          {rx.nextFollowUpDate && (
                            <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
                              Follow-up: {formatDateReadable(rx.nextFollowUpDate)}
                            </span>
                          )}
                        </div>
                        <p className="mt-2 text-sm font-bold text-slate-900 dark:text-white">
                          {rx.doctorName}{' '}
                          {rx.diagnosis && (
                            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                              — {rx.diagnosis}
                            </span>
                          )}
                        </p>
                        <ul className="mt-2.5 space-y-1.5 rounded-xl bg-slate-50 p-3 text-xs dark:bg-slate-800/60">
                          {rx.medicines.map((m, idx) => (
                            <li key={idx} className="flex flex-wrap justify-between gap-2">
                              <span className="font-semibold text-slate-800 dark:text-slate-100">{m.name}</span>
                              <span className="text-slate-500 dark:text-slate-300">
                                {m.dosage} • {m.duration}
                              </span>
                            </li>
                          ))}
                        </ul>
                        {rx.advice && (
                          <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
                            <strong>Advice:</strong> {rx.advice}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                }

                if (item.kind === 'report') {
                  const rep = item.data;
                  const alerts = (rep.metrics || []).filter((m) => m.flag && m.flag !== 'Normal');
                  return (
                    <div key={`rep-${item.id}`} className="relative">
                      <span className="absolute -left-[22px] top-5 flex h-4 w-4 items-center justify-center rounded-full bg-sky-600 ring-4 ring-slate-50 dark:ring-slate-950" />
                      <div className="card p-4 sm:p-5">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <FlaskConical className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                            <span className="text-xs font-bold uppercase tracking-wide text-sky-700 dark:text-sky-300">
                              Lab Report • {rep.category}
                            </span>
                            <span className="text-xs text-slate-400">• {formatDateReadable(rep.date)}</span>
                          </div>
                          <StatusBadge status={rep.status} />
                        </div>
                        <p className="mt-2 text-sm font-bold text-slate-900 dark:text-white">
                          {rep.title}{' '}
                          <span className="text-xs font-normal text-slate-500">({rep.doctorName})</span>
                        </p>
                        {alerts.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {alerts.map((a) => (
                              <span
                                key={a.label}
                                className="rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold text-rose-700 ring-1 ring-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:ring-rose-800"
                              >
                                {a.label}: {a.value} ({a.flag})
                              </span>
                            ))}
                          </div>
                        )}
                        {rep.metrics && rep.metrics.length > 0 && (
                          <div className="mt-2.5 overflow-x-auto rounded-xl border border-slate-100 dark:border-slate-800">
                            <table className="w-full min-w-[380px] text-left text-xs">
                              <thead className="bg-slate-50 text-[10px] uppercase text-slate-500 dark:bg-slate-800/70 dark:text-slate-400">
                                <tr>
                                  <th className="px-3 py-2">Test</th>
                                  <th className="px-3 py-2">Value</th>
                                  <th className="px-3 py-2">Ref. Range</th>
                                  <th className="px-3 py-2">Flag</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                {rep.metrics.map((m) => (
                                  <tr key={m.label}>
                                    <td className="px-3 py-1.5 font-medium text-slate-800 dark:text-slate-200">
                                      {m.label}
                                    </td>
                                    <td className="px-3 py-1.5 font-bold text-slate-900 dark:text-white">
                                      {m.value}
                                    </td>
                                    <td className="px-3 py-1.5 text-slate-500 dark:text-slate-400">
                                      {m.reference || '—'}
                                    </td>
                                    <td className="px-3 py-1.5">
                                      <span
                                        className={`font-bold ${
                                          m.flag === 'High' || m.flag === 'Low'
                                            ? 'text-rose-600 dark:text-rose-400'
                                            : 'text-emerald-600 dark:text-emerald-400'
                                        }`}
                                      >
                                        {m.flag || 'Normal'}
                                      </span>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                        {rep.summary && (
                          <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
                            <FileText className="mr-1 inline h-3.5 w-3.5" />
                            {rep.summary}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                }

                const b = item.data;
                return (
                  <div key={`b-${item.id}`} className="relative">
                    <span className="absolute -left-[22px] top-5 flex h-4 w-4 items-center justify-center rounded-full bg-amber-500 ring-4 ring-slate-50 dark:ring-slate-950" />
                    <div className="card p-4 sm:p-5">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Receipt className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                          <span className="text-xs font-bold uppercase tracking-wide text-amber-700 dark:text-amber-300">
                            Bill / Invoice • {b.id}
                          </span>
                          <span className="text-xs text-slate-400">• {formatDateReadable(b.date)}</span>
                        </div>
                        <StatusBadge status={b.paymentStatus} />
                      </div>
                      <p className="mt-2 text-sm font-bold text-slate-900 dark:text-white">
                        {settings.currency}
                        {b.totalAmount}{' '}
                        <span className="text-xs font-normal text-slate-500">({b.paymentMode})</span>
                      </p>
                      <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                        {(b.items || []).map((it) => it.label).join(', ')}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
};
