import React, { useMemo, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  FilePlus2,
  FileText,
  FlaskConical,
  MessageCircle,
  Plus,
  Printer,
  Search,
  Trash2,
} from 'lucide-react';
import { useHMS } from '../store/HMSContext';
import { MedicalReport, ReportMetric, ReportStatus } from '../types';
import {
  COMMON_SYMPTOMS_AND_DISEASES,
  evaluateLabFlag,
  LAB_PANEL_TEMPLATES,
} from '../data/labCatalog';
import {
  calcAgeFromDob,
  formatDateReadable,
  getUserUniqueId,
  maskPhone,
  resolveDoctorIdForUser,
  sanitizePhone10,
  todayIso,
} from '../utils';
import { Modal, SectionHeader, SensitiveText, StatusBadge } from '../shared/UI';

function groupMetrics(metrics: ReportMetric[]): { group: string; rows: ReportMetric[] }[] {
  const groups: { group: string; rows: ReportMetric[] }[] = [];
  for (const m of metrics || []) {
    const gName = m.group || 'INVESTIGATION';
    const existing = groups.find((g) => g.group === gName);
    if (existing) existing.rows.push(m);
    else groups.push({ group: gName, rows: [m] });
  }
  return groups;
}

export const ReportsView: React.FC = () => {
  const { currentUser, users, doctors, reports, settings, addReport, notifyReportWhatsapp } = useHMS();
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [doctorScope, setDoctorScope] = useState<'all' | 'mine'>('all');
  const [activeReport, setActiveReport] = useState<MedicalReport | null>(null);
  const [showUploadModal, setShowUploadModal] = useState(false);

  // Registered patient list for quick auto-fill by Patient ID
  const registeredPatients = useMemo(
    () => users.filter((u) => u.role === 'patient'),
    [users]
  );

  // Upload form state
  const [selectedPatientUserId, setSelectedPatientUserId] = useState('');
  const [patientIdInput, setPatientIdInput] = useState('');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<MedicalReport['category']>('Lab Blood Work');
  const [patientName, setPatientName] = useState('');
  const [patientEmail, setPatientEmail] = useState('');
  const [patientPhone, setPatientPhone] = useState('');
  const [patientAge, setPatientAge] = useState('');
  const [patientGender, setPatientGender] = useState<'Male' | 'Female' | 'Other'>('Male');
  const [patientBloodGroup, setPatientBloodGroup] = useState('');
  const [referredBy, setReferredBy] = useState('SELF');
  const [centre, setCentre] = useState('Main Branch');
  const [labInCharge, setLabInCharge] = useState('Lab In-Charge (Pathology)');
  const [doctorId, setDoctorId] = useState(doctors[0]?.id || 'doc-1');
  const [status, setStatus] = useState<ReportStatus>('Normal');
  const [summary, setSummary] = useState('');
  const [externalFileUrl, setExternalFileUrl] = useState('');
  const [formError, setFormError] = useState('');

  // Structured pathology test builder state
  const [selectedPanelIds, setSelectedPanelIds] = useState<string[]>(['cbc']);
  const [metricRows, setMetricRows] = useState<ReportMetric[]>(
    LAB_PANEL_TEMPLATES[0].metrics.map((m) => ({
      group: m.group,
      label: m.label,
      value: m.defaultValue,
      reference: m.reference,
      flag: 'Normal',
    }))
  );
  const [symptomSearch, setSymptomSearch] = useState('');
  const [selectedSymptoms, setSelectedSymptoms] = useState<string[]>([]);

  const isPatient = currentUser?.role === 'patient';
  const isDoctor = currentUser?.role === 'doctor';
  const isAdminOrStaff = currentUser?.role === 'admin' || currentUser?.role === 'staff';
  const myDocId = isDoctor ? resolveDoctorIdForUser(currentUser, doctors) : undefined;
  const canUpload = isAdminOrStaff || isDoctor;

  const myPatientUniqueId = isPatient ? getUserUniqueId(currentUser) : '';

  const handleSelectRegisteredPatient = (userId: string) => {
    setSelectedPatientUserId(userId);
    const p = registeredPatients.find((u) => u.id === userId);
    if (!p) return;
    setPatientIdInput(getUserUniqueId(p));
    setPatientName(p.name);
    setPatientEmail(p.email);
    setPatientPhone(sanitizePhone10(p.phone));
    const age = calcAgeFromDob(p.dateOfBirth);
    setPatientAge(age !== undefined ? String(age) : '');
    if (p.gender === 'Male' || p.gender === 'Female' || p.gender === 'Other') {
      setPatientGender(p.gender);
    }
    setPatientBloodGroup(p.bloodGroup || '');
  };

  const togglePanelTemplate = (panelId: string) => {
    const tpl = LAB_PANEL_TEMPLATES.find((p) => p.id === panelId);
    if (!tpl) return;
    if (selectedPanelIds.includes(panelId)) {
      setSelectedPanelIds((prev) => prev.filter((id) => id !== panelId));
      const labelsToRemove = new Set(tpl.metrics.map((m) => m.label));
      setMetricRows((prev) => prev.filter((r) => !labelsToRemove.has(r.label)));
    } else {
      setSelectedPanelIds((prev) => [...prev, panelId]);
      setCategory(tpl.category);
      setMetricRows((prev) => {
        const existing = new Set(prev.map((r) => r.label));
        const additions: ReportMetric[] = tpl.metrics
          .filter((m) => !existing.has(m.label))
          .map((m) => ({
            group: m.group,
            label: m.label,
            value: m.defaultValue,
            reference: m.reference,
            flag: evaluateLabFlag(m.defaultValue, m.reference, m.low, m.high),
          }));
        return [...prev, ...additions];
      });
    }
  };

  const handleMetricChange = (index: number, field: 'label' | 'value' | 'reference' | 'group', val: string) => {
    setMetricRows((prev) =>
      prev.map((row, idx) => {
        if (idx !== index) return row;
        const next = { ...row, [field]: val };
        next.flag = evaluateLabFlag(next.value, next.reference);
        return next;
      })
    );
  };

  const handleAddCustomMetric = () => {
    setMetricRows((prev) => [
      ...prev,
      { group: 'OTHER TESTS', label: '', value: '', reference: 'Normal', flag: 'Normal' },
    ]);
  };

  const handleRemoveMetric = (index: number) => {
    setMetricRows((prev) => prev.filter((_, idx) => idx !== index));
  };

  const toggleSymptom = (sym: string) => {
    setSelectedSymptoms((prev) =>
      prev.includes(sym) ? prev.filter((s) => s !== sym) : [...prev, sym]
    );
  };

  const filteredSymptoms = useMemo(() => {
    const q = symptomSearch.trim().toLowerCase();
    if (!q) return COMMON_SYMPTOMS_AND_DISEASES;
    return COMMON_SYMPTOMS_AND_DISEASES.filter((s) => s.toLowerCase().includes(q));
  }, [symptomSearch]);

  const visibleReports = useMemo(() => {
    const userPhone10 = (currentUser?.phone || '').replace(/\D/g, '').slice(-10);
    return reports.filter((r) => {
      if (isPatient) {
        const idMatch = Boolean(r.patientId) && r.patientId === myPatientUniqueId;
        const emailMatch = r.patientEmail?.toLowerCase() === currentUser.email.toLowerCase();
        const phoneMatch =
          Boolean(userPhone10) && (r.patientPhone || '').replace(/\D/g, '').endsWith(userPhone10);
        if (!idMatch && !emailMatch && !phoneMatch) return false;
      }
      // All doctors can see collected lab reports (with optional "My Patients Only" toggle)
      if (isDoctor && doctorScope === 'mine' && r.doctorId !== myDocId) return false;
      if (categoryFilter !== 'All' && r.category !== categoryFilter) return false;
      const q = search.trim().toLowerCase();
      if (
        q &&
        !r.title.toLowerCase().includes(q) &&
        !r.patientName.toLowerCase().includes(q) &&
        !(r.patientId || '').toLowerCase().includes(q) &&
        !r.doctorName.toLowerCase().includes(q) &&
        !r.id.toLowerCase().includes(q) &&
        !(r.symptoms || []).some((s) => s.toLowerCase().includes(q)) &&
        !(r.patientPhone || '').replace(/\D/g, '').includes(q.replace(/\D/g, '') || '__nomatch__')
      ) {
        return false;
      }
      return true;
    });
  }, [reports, isPatient, isDoctor, doctorScope, myDocId, myPatientUniqueId, currentUser, categoryFilter, search]);

  const handleOpenUpload = () => {
    setDoctorId(isDoctor && myDocId && myDocId !== '__unassigned__' ? myDocId : doctors[0]?.id || 'doc-1');
    setShowUploadModal(true);
  };

  const handleUpload = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const doc = doctors.find((d) => d.id === doctorId) || doctors[0];
    if (!patientName.trim() || !doc) return;
    if (patientPhone.length !== 10) {
      setFormError('Patient mobile number must be exactly 10 digits.');
      return;
    }
    if (patientAge && (Number(patientAge) < 0 || Number(patientAge) > 120)) {
      setFormError('Age must be between 0 and 120 years.');
      return;
    }

    const cleanMetrics = metricRows
      .filter((m) => m.label.trim() && m.value.trim())
      .map((m) => ({
        ...m,
        group: (m.group || 'INVESTIGATION').trim(),
        label: m.label.trim(),
        value: m.value.trim(),
        reference: m.reference.trim() || '—',
        flag: evaluateLabFlag(m.value, m.reference),
      }));

    const hasAbnormal = cleanMetrics.some((m) => m.flag !== 'Normal');
    const finalStatus: ReportStatus =
      status === 'Critical' ? 'Critical' : hasAbnormal && status === 'Normal' ? 'Needs Attention' : status;

    const matchedByPhone =
      patientPhone.length === 10
        ? registeredPatients.find((u) => sanitizePhone10(u.phone) === patientPhone)
        : undefined;
    const finalPatientId =
      patientIdInput.trim() ||
      (matchedByPhone ? getUserUniqueId(matchedByPhone) : `HCC-PT-${Math.floor(1000 + Math.random() * 9000)}`);

    const panelTitle =
      title.trim() ||
      selectedPanelIds
        .map((id) => LAB_PANEL_TEMPLATES.find((p) => p.id === id)?.shortLabel)
        .filter(Boolean)
        .join(' + ') ||
      'Pathology Lab Report';

    addReport({
      patientId: finalPatientId,
      patientName: patientName.trim(),
      patientEmail: patientEmail.trim() || matchedByPhone?.email || 'patient@healthcareclinic.in',
      patientPhone: `+91 ${patientPhone.slice(0, 5)} ${patientPhone.slice(5)}`,
      patientAge: patientAge ? Number(patientAge) : undefined,
      patientGender,
      patientBloodGroup: patientBloodGroup || undefined,
      referredBy: referredBy.trim() || 'SELF',
      centre: centre.trim() || 'Main Branch',
      labInCharge: labInCharge.trim() || 'Lab In-Charge (Pathology)',
      symptoms: selectedSymptoms,
      externalFileUrl: externalFileUrl.trim() || undefined,
      doctorId: doc.id,
      doctorName: doc.name,
      title: panelTitle,
      category,
      date: todayIso(),
      status: finalStatus,
      fileName: `${finalPatientId}_${panelTitle.replace(/[^a-zA-Z0-9]+/g, '_')}.pdf`,
      fileSize: `${Math.max(120, cleanMetrics.length * 45)} KB`,
      summary:
        summary.trim() ||
        (hasAbnormal
          ? 'One or more values are outside the normal reference range. Please consult the doctor with previous reports.'
          : 'All reported parameters are within standard reference ranges.'),
      metrics: cleanMetrics.length
        ? cleanMetrics
        : [{ group: 'REVIEW', label: 'Review Status', value: finalStatus, reference: 'Normal', flag: 'Normal' }],
    });

    setShowUploadModal(false);
    setSelectedPatientUserId('');
    setPatientIdInput('');
    setTitle('');
    setPatientName('');
    setPatientEmail('');
    setPatientPhone('');
    setPatientAge('');
    setPatientBloodGroup('');
    setSummary('');
    setExternalFileUrl('');
    setSelectedSymptoms([]);
  };

  const buildWhatsAppShareUrl = (r: MedicalReport) => {
    const digits = sanitizePhone10(r.patientPhone);
    const target = digits.length === 10 ? `91${digits}` : '918269828203';
    const abnormal = (r.metrics || []).filter((m) => m.flag !== 'Normal');
    const summaryLines = [
      `🧪 *${settings.clinicName} — Lab Report Ready*`,
      ``,
      `🆔 *Report ID:* ${r.id}`,
      r.patientId ? `👤 *Patient ID:* ${r.patientId}` : '',
      `👤 *Patient:* ${r.patientName}${r.patientAge ? ` (${r.patientAge}Y, ${r.patientGender || ''})` : ''}`,
      `📋 *Test:* ${r.title}`,
      `📅 *Date:* ${formatDateReadable(r.date)}`,
      `👨‍⚕️ *Doctor:* ${r.doctorName}`,
      `📌 *Status:* ${r.status}`,
      abnormal.length ? `⚠️ *Attention:* ${abnormal.map((m) => `${m.label}: ${m.value}`).join(', ')}` : '',
      r.externalFileUrl ? `🔗 *PDF Link:* ${r.externalFileUrl}` : '',
      ``,
      `Login with your mobile number to view & download the full printable report:`,
      `${window.location.origin}/#reports`,
    ]
      .filter((line) => line !== undefined && line !== null && line !== '')
      .join('\n');
    return `https://wa.me/${target}?text=${encodeURIComponent(summaryLines)}`;
  };

  const handleDownloadPathologyReport = (r: MedicalReport) => {
    const esc = (v: string | number | undefined) =>
      String(v ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

    const doctorObj = doctors.find((d) => d.id === r.doctorId);
    const grouped = groupMetrics(r.metrics || []);
    const tableBodyHtml = grouped
      .map((g) => {
        const header = `<tr class="grp-row"><td colspan="3"><strong>${esc(g.group)}</strong></td></tr>`;
        const rows = g.rows
          .map((m) => {
            const isAbn = m.flag !== 'Normal';
            return `<tr>
              <td class="indent">${esc(m.label)}</td>
              <td>${isAbn ? `<strong>${esc(m.value)} *</strong>` : esc(m.value)}</td>
              <td>${esc(m.reference)}</td>
            </tr>`;
          })
          .join('');
        return header + rows;
      })
      .join('');

    const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Lab Report — ${esc(r.id)} (${esc(r.patientName)})</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: 'Segoe UI', Arial, Helvetica, sans-serif; background: #e9eef2; color: #111; padding: 20px 10px; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .actions { max-width: 790px; margin: 0 auto 12px; display: flex; justify-content: flex-end; }
    .btn { background: #0f766e; color: #fff; border: none; padding: 9px 18px; border-radius: 6px; font-weight: 700; cursor: pointer; font-size: 13px; }
    .page { max-width: 790px; margin: 0 auto; background: #fff; border: 1.5px solid #222; padding: 0; overflow: hidden; }
    .letterhead { display: table; width: 100%; border-bottom: 3px double #0f766e; padding: 18px 24px 12px; background: #f8fbfb; }
    .lh-left { display: table-cell; width: 64%; vertical-align: middle; }
    .lh-right { display: table-cell; width: 36%; vertical-align: middle; text-align: right; font-size: 11px; line-height: 1.55; color: #222; }
    .brand-row { display: flex; align-items: center; gap: 12px; }
    .logo { width: 52px; height: 52px; border: 2px solid #0f766e; border-radius: 50%; display: flex; align-items: center; justify-content: center; background: #0f766e; color: #fff; font-weight: 900; font-size: 18px; flex-shrink: 0; }
    .clinic-name { font-size: 25px; font-weight: 900; letter-spacing: 0.6px; color: #0f766e; text-transform: uppercase; line-height: 1.1; }
    .tagline { font-size: 11px; font-weight: 700; color: #334155; margin-top: 2px; }
    .addr { font-size: 11px; color: #475569; margin-top: 3px; }
    .staff-bar { display: table; width: 100%; padding: 8px 24px; border-bottom: 1.5px solid #0f766e; font-size: 11.5px; }
    .staff-bar .l { display: table-cell; width: 55%; vertical-align: top; }
    .staff-bar .r { display: table-cell; width: 45%; text-align: right; vertical-align: top; }
    .staff-bar strong { color: #0f766e; font-size: 12.5px; }
    .content { padding: 16px 24px 20px; }
    .patient-box { display: table; width: 100%; border: 1px solid #333; padding: 10px 14px; font-size: 12px; line-height: 1.65; margin-bottom: 12px; }
    .patient-box .col { display: table-cell; width: 50%; vertical-align: top; }
    .patient-box .lbl { display: inline-block; width: 92px; font-weight: 700; color: #333; }
    table.report-tbl { width: 100%; border-collapse: collapse; margin-top: 6px; font-size: 12.5px; }
    table.report-tbl thead th { border-top: 1.5px solid #111; border-bottom: 1.5px solid #111; padding: 7px 8px; text-align: left; font-size: 12px; font-weight: 800; background: #f1f5f9; }
    table.report-tbl td { padding: 5px 8px; vertical-align: top; }
    table.report-tbl tr.grp-row td { padding-top: 11px; padding-bottom: 4px; font-size: 12px; text-transform: uppercase; letter-spacing: 0.4px; color: #0f766e; border-top: 1px solid #cbd5e1; }
    table.report-tbl tr.grp-row:first-child td { border-top: none; }
    table.report-tbl td.indent { padding-left: 20px; }
    .sym-line { margin-top: 14px; padding: 8px 10px; border: 1px solid #cbd5e1; background: #f8fafc; font-size: 11.5px; }
    .summary-box { margin-top: 10px; padding: 9px 12px; border-left: 3px solid #0f766e; background: #f8fafc; font-size: 12px; line-height: 1.5; }
    .sig-row { display: table; width: 100%; margin-top: 42px; font-size: 11.5px; }
    .sig-row .l { display: table-cell; width: 50%; vertical-align: bottom; }
    .sig-row .r { display: table-cell; width: 50%; text-align: right; vertical-align: bottom; }
    .sig-line { display: inline-block; border-top: 1px solid #111; padding-top: 4px; min-width: 170px; text-align: center; font-weight: 700; }
    .end-line { margin-top: 18px; font-family: 'Courier New', monospace; font-size: 11px; color: #475569; }
    .bottom-bar { border-top: 2px solid #0f766e; background: #0f766e; color: #fff; padding: 8px 24px; font-size: 10.5px; display: table; width: 100%; font-weight: 600; }
    .bottom-bar .l { display: table-cell; width: 40%; }
    .bottom-bar .r { display: table-cell; width: 60%; text-align: right; }
    @media print { body { background: #fff; padding: 0; } .actions { display: none !important; } .page { border: none; max-width: 100%; } }
  </style>
</head>
<body>
  <div class="actions">
    <button class="btn" onclick="window.print()">Print / Save as PDF</button>
  </div>
  <div class="page">
    <div class="letterhead">
      <div class="lh-left">
        <div class="brand-row">
          <div class="logo">HC</div>
          <div>
            <div class="clinic-name">${esc(settings.clinicName)}</div>
            <div class="tagline">&ldquo;A Complete Health Care&rdquo; &bull; Diagnostic &amp; Pathology Lab</div>
            <div class="addr">${esc(settings.address)}</div>
          </div>
        </div>
      </div>
      <div class="lh-right">
        <div><strong>Ph:</strong> ${esc(settings.phone)}</div>
        <div><strong>Email:</strong> ${esc(settings.email)}</div>
        <div><strong>Report ID:</strong> ${esc(r.id)}</div>
      </div>
    </div>

    <div class="staff-bar">
      <div class="l">
        <strong>${esc(r.doctorName)}</strong><br/>
        <span>${esc(doctorObj?.qualifications || 'Consulting Physician')}</span>
      </div>
      <div class="r">
        <strong>${esc(r.labInCharge || 'Lab In-Charge (Pathology)')}</strong><br/>
        <span>${esc(r.centre || 'Main Branch')} &bull; Verified Report</span>
      </div>
    </div>

    <div class="content">
      <div class="patient-box">
        <div class="col">
          <div><span class="lbl">Date</span>: ${esc(formatDateReadable(r.date))}</div>
          <div><span class="lbl">Patient ID</span>: <strong>${esc(r.patientId || 'N/A')}</strong></div>
          <div><span class="lbl">Name</span>: <strong>${esc(r.patientName)}</strong></div>
          <div><span class="lbl">Ref. By</span>: ${esc(r.referredBy || 'SELF')}</div>
        </div>
        <div class="col">
          <div><span class="lbl">Centre</span>: ${esc(r.centre || 'Main Branch')}</div>
          <div><span class="lbl">Age / Sex</span>: ${esc(r.patientAge ? `${r.patientAge} Yrs.` : '—')} / ${esc(r.patientGender || '—')}</div>
          <div><span class="lbl">Blood Group</span>: ${esc(r.patientBloodGroup || '—')}</div>
          <div><span class="lbl">Mobile</span>: ${esc(r.patientPhone)}</div>
        </div>
      </div>

      <table class="report-tbl">
        <thead>
          <tr>
            <th style="width:46%">Test</th>
            <th style="width:27%">Patient Value</th>
            <th style="width:27%">Ref. Range</th>
          </tr>
        </thead>
        <tbody>
          ${tableBodyHtml}
        </tbody>
      </table>

      ${
        r.symptoms?.length
          ? `<div class="sym-line"><strong>Symptoms / Clinical Indications:</strong> ${esc(r.symptoms.join(', '))}</div>`
          : ''
      }

      <div class="summary-box">
        <strong>Interpretation / Summary (${esc(r.status)}):</strong> ${esc(r.summary)}
        ${r.externalFileUrl ? `<br/><strong>Attached PDF Link:</strong> ${esc(r.externalFileUrl)}` : ''}
      </div>

      <div class="sig-row">
        <div class="l"><span class="sig-line">Checked by (${esc(r.doctorName)})</span></div>
        <div class="r"><span class="sig-line">Pathologist / Lab Technician</span></div>
      </div>

      <div class="end-line">Page 1 { End Of Report } &nbsp;&nbsp; (* Bold values indicate outside normal range / reactive)</div>
    </div>

    <div class="bottom-bar">
      <div class="l">NOT FOR MEDICO LEGAL PURPOSE</div>
      <div class="r">${esc(settings.workingHours)} &bull; Online Reporting</div>
    </div>
  </div>
</body>
</html>`;

    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Lab_Report_${r.id}_${r.patientName.replace(/\s+/g, '_')}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      <SectionHeader
        badge={
          isPatient
            ? `MY LAB REPORTS • ${myPatientUniqueId}`
            : isDoctor
              ? 'SHARED LAB REPORTS PANEL'
              : 'ADMIN LAB REPORTS & PATHOLOGY'
        }
        title={
          isPatient
            ? 'My Diagnostic & Blood Reports'
            : 'Lab Reports Collection & Online Reporting'
        }
        description={
          isPatient
            ? 'View, print & download your pathology blood reports linked to your Patient ID and mobile number.'
            : 'Collect CBC, Widal, Malaria, Dengue, Sugar, Lipid, LFT, KFT, Thyroid & more — automatically visible to all doctors and linked to the patient profile.'
        }
        actions={
          canUpload && (
            <button type="button" onClick={handleOpenUpload} className="btn-primary">
              <FilePlus2 className="h-4 w-4" />
              Create Lab Report
            </button>
          )
        }
      />

      {/* Search & Category + Doctor Scope */}
      <div className="card mb-6 grid gap-3 p-4 md:grid-cols-4">
        <div className="relative md:col-span-2">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            className="input pl-10"
            placeholder="Search Patient ID, Report ID, mobile, symptom or test..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select className="input" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
          <option value="All">All Categories</option>
          {['Lab Blood Work', 'Imaging & X-Ray', 'Dental Scan', 'Physio Assessment', 'Cardiology', 'Prescription'].map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        {isDoctor ? (
          <select
            className="input"
            value={doctorScope}
            onChange={(e) => setDoctorScope(e.target.value as 'all' | 'mine')}
          >
            <option value="all">All Clinic Lab Reports</option>
            <option value="mine">Only My Assigned Reports</option>
          </select>
        ) : (
          <div className="flex items-center justify-center rounded-xl bg-brand-50 px-3 py-2 text-xs font-bold text-brand-700 dark:bg-brand-900/30 dark:text-brand-300">
            <FlaskConical className="mr-1.5 h-4 w-4" />
            {visibleReports.length} Report{visibleReports.length === 1 ? '' : 's'}
          </div>
        )}
      </div>

      {/* Report Cards */}
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {visibleReports.map((report) => (
          <div
            key={report.id}
            className="card flex flex-col p-5 hover:border-brand-300 hover:shadow-card dark:hover:border-brand-700"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300">
                <FileText className="h-5 w-5" />
              </div>
              <StatusBadge status={report.status} />
            </div>

            <div className="mt-4 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-brand-700 dark:text-brand-400">
                  {report.category}
                </span>
                {report.patientId && (
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    {report.patientId}
                  </span>
                )}
              </div>
              <h3 className="mt-1 text-base font-bold text-slate-900 dark:text-white">{report.title}</h3>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {report.patientName}
                {report.patientAge ? ` (${report.patientAge}Y)` : ''} • {report.doctorName}
              </p>
              {report.symptoms?.length ? (
                <div className="mt-2 flex flex-wrap gap-1">
                  {report.symptoms.slice(0, 3).map((sym) => (
                    <span
                      key={sym}
                      className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-950/50 dark:text-amber-200"
                    >
                      {sym}
                    </span>
                  ))}
                  {report.symptoms.length > 3 && (
                    <span className="text-[10px] text-slate-400">+{report.symptoms.length - 3}</span>
                  )}
                </div>
              ) : null}
              <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {report.summary}
              </p>
            </div>

            <div className="mt-4 flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-[11px] text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
              <span>{formatDateReadable(report.date)}</span>
              <span>{report.metrics?.length || 0} parameters</span>
              <span
                className={
                  report.whatsappNotified
                    ? 'inline-flex items-center gap-1 font-semibold text-emerald-600 dark:text-emerald-400'
                    : 'text-amber-600'
                }
              >
                {report.whatsappNotified ? (
                  <>
                    <CheckCircle2 className="h-3 w-3" /> Synced
                  </>
                ) : (
                  'Pending alert'
                )}
              </span>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setActiveReport(report)}
                className="btn-primary flex-1 py-2 text-xs"
              >
                <Eye className="h-3.5 w-3.5" />
                View Report
              </button>
              <button
                type="button"
                onClick={() => handleDownloadPathologyReport(report)}
                className="btn-secondary py-2 text-xs"
                title="Download Printable Lab Report"
              >
                <Download className="h-3.5 w-3.5" />
              </button>
              {canUpload && (
                <a
                  href={buildWhatsAppShareUrl(report)}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => notifyReportWhatsapp(report.id)}
                  className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700"
                  title="Send report alert on WhatsApp"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  WhatsApp
                </a>
              )}
            </div>
          </div>
        ))}

        {!visibleReports.length && (
          <div className="card col-span-full space-y-1.5 p-12 text-center text-sm text-slate-400">
            <p className="font-semibold text-slate-600 dark:text-slate-300">No lab reports found.</p>
            <p className="text-xs">
              Patient ID, Report ID, mobile number ya test name se search karein.
            </p>
          </div>
        )}
      </div>

      {/* Pathology-Grade Report Detail Modal */}
      <Modal
        open={Boolean(activeReport)}
        onClose={() => setActiveReport(null)}
        title="Official Pathology Lab Report"
        subtitle={activeReport ? `${activeReport.id} • ${formatDateReadable(activeReport.date)}` : ''}
        maxWidth="max-w-3xl"
      >
        {activeReport && (
          <div className="space-y-4">
            {/* Branded Letterhead Preview */}
            <div className="overflow-hidden rounded-xl border-2 border-brand-600/70 bg-white text-slate-900 dark:border-brand-700 dark:bg-slate-950 dark:text-slate-100">
              <div className="flex flex-col gap-3 border-b-2 border-brand-600 bg-brand-50/70 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-brand-700 dark:bg-brand-950/30">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand-600 text-white">
                    <Activity className="h-6 w-6" />
                  </div>
                  <div>
                    <h3 className="text-lg font-extrabold uppercase tracking-wide text-brand-700 dark:text-brand-300">
                      {settings.clinicName}
                    </h3>
                    <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                      &ldquo;A Complete Health Care&rdquo; • Diagnostic &amp; Pathology Lab
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">{settings.address}</p>
                  </div>
                </div>
                <div className="text-[11px] leading-relaxed text-slate-600 sm:text-right dark:text-slate-300">
                  <p>Ph: {settings.phone}</p>
                  <p>{settings.email}</p>
                  <p className="font-mono font-bold text-slate-900 dark:text-white">{activeReport.id}</p>
                </div>
              </div>

              {/* Doctor / Lab In-Charge Strip */}
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-200 px-4 py-2.5 text-xs dark:border-slate-800">
                <div>
                  <p className="font-bold text-brand-700 dark:text-brand-400">{activeReport.doctorName}</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {doctors.find((d) => d.id === activeReport.doctorId)?.qualifications || 'Consulting Physician'}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-bold text-slate-800 dark:text-slate-200">
                    {activeReport.labInCharge || 'Lab In-Charge (Pathology)'}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {activeReport.centre || 'Main Branch'}
                  </p>
                </div>
              </div>

              {/* Patient Info Double-Border Box */}
              <div className="p-4">
                <div className="mb-4 grid gap-2 rounded-lg border border-slate-300 p-3 text-xs sm:grid-cols-2 dark:border-slate-700">
                  <div className="space-y-1">
                    <p><strong className="inline-block w-20">Date</strong>: {formatDateReadable(activeReport.date)}</p>
                    <p><strong className="inline-block w-20">Patient ID</strong>: <span className="font-mono font-bold">{activeReport.patientId || 'N/A'}</span></p>
                    <p><strong className="inline-block w-20">Name</strong>: <strong>{activeReport.patientName}</strong></p>
                    <p><strong className="inline-block w-20">Ref. By</strong>: {activeReport.referredBy || 'SELF'}</p>
                  </div>
                  <div className="space-y-1">
                    <p><strong className="inline-block w-24">Centre</strong>: {activeReport.centre || 'Main Branch'}</p>
                    <p><strong className="inline-block w-24">Age / Sex</strong>: {activeReport.patientAge ? `${activeReport.patientAge} Yrs.` : '—'} / {activeReport.patientGender || '—'}</p>
                    <p><strong className="inline-block w-24">Blood Group</strong>: {activeReport.patientBloodGroup || '—'}</p>
                    <p>
                      <strong className="inline-block w-24">Mobile</strong>:{' '}
                      <SensitiveText value={activeReport.patientPhone} maskedValue={maskPhone(activeReport.patientPhone)} />
                    </p>
                  </div>
                </div>

                {/* Grouped Pathology Table */}
                <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
                  <table className="w-full min-w-[460px] text-left text-xs">
                    <thead className="border-b border-slate-300 bg-slate-100 text-[11px] font-bold uppercase text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                      <tr>
                        <th className="px-3 py-2">Test</th>
                        <th className="px-3 py-2">Patient Value</th>
                        <th className="px-3 py-2">Ref. Range</th>
                        <th className="px-3 py-2">Flag</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                      {groupMetrics(activeReport.metrics || []).map((g) => (
                        <React.Fragment key={g.group}>
                          <tr className="bg-brand-50/50 dark:bg-brand-950/30">
                            <td
                              colSpan={4}
                              className="px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-wider text-brand-700 dark:text-brand-300"
                            >
                              {g.group}
                            </td>
                          </tr>
                          {g.rows.map((m, idx) => (
                            <tr key={`${g.group}-${idx}`}>
                              <td className="py-2 pl-6 pr-3 text-slate-700 dark:text-slate-300">{m.label}</td>
                              <td
                                className={`px-3 py-2 ${
                                  m.flag !== 'Normal'
                                    ? 'font-extrabold text-rose-600 dark:text-rose-400'
                                    : 'font-semibold text-slate-900 dark:text-white'
                                }`}
                              >
                                {m.value}
                              </td>
                              <td className="px-3 py-2 text-slate-500 dark:text-slate-400">{m.reference}</td>
                              <td className="px-3 py-2">
                                <span
                                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                    m.flag === 'Normal'
                                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'
                                      : 'bg-rose-50 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300'
                                  }`}
                                >
                                  {m.flag}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </React.Fragment>
                      ))}
                    </tbody>
                  </table>
                </div>

                {activeReport.symptoms?.length ? (
                  <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
                    <strong className="text-slate-600 dark:text-slate-300">Symptoms / Indications:</strong>
                    {activeReport.symptoms.map((s) => (
                      <span
                        key={s}
                        className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-950/50 dark:text-amber-200"
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                ) : null}

                <div className="mt-3 rounded-lg border-l-4 border-brand-600 bg-slate-50 p-3 text-xs leading-relaxed text-slate-700 dark:bg-slate-900 dark:text-slate-300">
                  <strong>Summary ({activeReport.status}):</strong> {activeReport.summary}
                  {activeReport.externalFileUrl && (
                    <a
                      href={activeReport.externalFileUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-2 inline-flex items-center gap-1 font-bold text-brand-700 hover:underline dark:text-brand-400"
                    >
                      Open Attached Original PDF <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>

                <div className="mt-6 flex flex-wrap items-end justify-between gap-4 border-t border-slate-200 pt-4 text-[11px] text-slate-500 dark:border-slate-800">
                  <div className="border-t border-slate-400 pt-1 font-semibold">
                    Checked by ({activeReport.doctorName})
                  </div>
                  <div className="border-t border-slate-400 pt-1 font-semibold">
                    Pathologist / Lab Technician
                  </div>
                </div>
                <p className="mt-3 font-mono text-[10px] text-slate-400">Page 1 {'{ End Of Report }'}</p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 bg-brand-700 px-4 py-2 text-[10px] font-semibold text-white">
                <span>NOT FOR MEDICO LEGAL PURPOSE</span>
                <span>{settings.workingHours} • Online Reporting</span>
              </div>
            </div>

            <div className="no-print flex flex-wrap justify-end gap-2">
              <a
                href={buildWhatsAppShareUrl(activeReport)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                <MessageCircle className="h-4 w-4" /> Send on WhatsApp
              </a>
              <button type="button" onClick={() => window.print()} className="btn-secondary text-xs">
                <Printer className="h-4 w-4" /> Print
              </button>
              <button
                type="button"
                onClick={() => handleDownloadPathologyReport(activeReport)}
                className="btn-primary text-xs"
              >
                <Download className="h-4 w-4" /> Download Official Report
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Structured Lab Report Builder Modal */}
      <Modal
        open={showUploadModal}
        onClose={() => setShowUploadModal(false)}
        title="Create Official Pathology Lab Report"
        subtitle="Pick a Patient ID & select standard test panels (CBC, Widal, Malaria, Dengue, Sugar, Lipid, LFT, KFT, Thyroid & more)"
        maxWidth="max-w-3xl"
      >
        <form onSubmit={handleUpload} className="space-y-5">
          {/* Quick Patient Lookup */}
          <div className="rounded-xl border border-brand-200 bg-brand-50/40 p-3.5 dark:border-brand-800 dark:bg-brand-950/25">
            <label className="label text-brand-800 dark:text-brand-300">
              Auto-Fill from Registered Patient (Matches Patient ID &amp; Profile)
            </label>
            <select
              className="input"
              value={selectedPatientUserId}
              onChange={(e) => handleSelectRegisteredPatient(e.target.value)}
            >
              <option value="">-- Select registered patient or enter manually below --</option>
              {registeredPatients.map((p) => (
                <option key={p.id} value={p.id}>
                  {getUserUniqueId(p)} — {p.name} ({sanitizePhone10(p.phone)})
                </option>
              ))}
            </select>
          </div>

          {/* Patient & Report Header Fields */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="label">Patient ID</label>
              <input
                className="input font-mono text-xs"
                value={patientIdInput}
                onChange={(e) => setPatientIdInput(e.target.value)}
                placeholder="Auto-generated if empty"
              />
            </div>
            <div>
              <label className="label">Patient Name *</label>
              <input
                className="input"
                value={patientName}
                onChange={(e) => setPatientName(e.target.value)}
                placeholder="Full name"
                required
              />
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
                onChange={(e) => {
                  setPatientPhone(sanitizePhone10(e.target.value));
                  setFormError('');
                }}
                placeholder="10-digit mobile"
                required
              />
            </div>
            <div>
              <label className="label">Age (Years)</label>
              <input
                type="number"
                min={0}
                max={120}
                className="input"
                value={patientAge}
                onChange={(e) => setPatientAge(e.target.value)}
                placeholder="e.g., 28"
              />
            </div>
            <div>
              <label className="label">Sex / Gender</label>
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
                  <option key={bg} value={bg}>{bg}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Reviewing Doctor</label>
              <select className="input" value={doctorId} onChange={(e) => setDoctorId(e.target.value)}>
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Ref. By</label>
              <input
                className="input"
                value={referredBy}
                onChange={(e) => setReferredBy(e.target.value)}
                placeholder="SELF or Dr. Name"
              />
            </div>
            <div>
              <label className="label">Centre / Lab In-Charge</label>
              <input
                className="input"
                value={labInCharge}
                onChange={(e) => setLabInCharge(e.target.value)}
                placeholder="Lab In-Charge (DMLT)"
              />
            </div>
            <div>
              <label className="label">Report Title</label>
              <input
                className="input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Auto from panels (e.g., CBC + WIDAL)"
              />
            </div>
            <div>
              <label className="label">Patient Email</label>
              <input
                type="email"
                className="input"
                value={patientEmail}
                onChange={(e) => setPatientEmail(e.target.value)}
                placeholder="Optional"
              />
            </div>
            <div>
              <label className="label">Overall Status</label>
              <select className="input" value={status} onChange={(e) => setStatus(e.target.value as ReportStatus)}>
                <option>Normal</option>
                <option>Needs Attention</option>
                <option>Pending Review</option>
                <option>Critical</option>
              </select>
            </div>
          </div>

          {/* Standard Pathology Test Panel Selector */}
          <div>
            <label className="label">Select Lab Test / Checkup Panels (1-click auto-adds Ref. Ranges)</label>
            <div className="flex flex-wrap gap-1.5">
              {LAB_PANEL_TEMPLATES.map((tpl) => {
                const active = selectedPanelIds.includes(tpl.id);
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => togglePanelTemplate(tpl.id)}
                    className={`rounded-full px-3 py-1.5 text-[11px] font-semibold transition ${
                      active
                        ? 'bg-brand-600 text-white shadow-sm'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {active ? '✓ ' : '+ '}
                    {tpl.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Dynamic Parameters Table */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <label className="label mb-0">Test Results &amp; Patient Values ({metricRows.length} rows)</label>
              <button
                type="button"
                onClick={handleAddCustomMetric}
                className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200"
              >
                <Plus className="h-3 w-3" /> Add Custom Test
              </button>
            </div>
            <div className="max-h-72 space-y-2 overflow-y-auto rounded-xl border border-slate-200 p-3 dark:border-slate-800">
              {metricRows.map((row, idx) => (
                <div key={idx} className="grid grid-cols-12 items-center gap-1.5 text-xs">
                  <input
                    className="input col-span-5 py-1.5 text-xs"
                    placeholder="Test name"
                    value={row.label}
                    onChange={(e) => handleMetricChange(idx, 'label', e.target.value)}
                  />
                  <input
                    className={`input col-span-3 py-1.5 text-xs font-semibold ${
                      row.flag !== 'Normal' ? 'border-rose-400 text-rose-600 dark:text-rose-400' : ''
                    }`}
                    placeholder="Value"
                    value={row.value}
                    onChange={(e) => handleMetricChange(idx, 'value', e.target.value)}
                  />
                  <input
                    className="input col-span-3 py-1.5 text-[11px]"
                    placeholder="Ref. Range"
                    value={row.reference}
                    onChange={(e) => handleMetricChange(idx, 'reference', e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => handleRemoveMetric(idx)}
                    className="col-span-1 flex justify-center rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                    title="Remove row"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Searchable Symptoms / Diseases / Checkup Tags */}
          <div>
            <label className="label">
              Symptoms / Diseases / Checkup Reasons ({selectedSymptoms.length} selected)
            </label>
            <input
              className="input mb-2 py-2 text-xs"
              placeholder="Search symptoms (e.g., Fever, Typhoid, Diabetes, Knee Pain, Thyroid)..."
              value={symptomSearch}
              onChange={(e) => setSymptomSearch(e.target.value)}
            />
            <div className="flex max-h-32 flex-wrap gap-1.5 overflow-y-auto rounded-xl border border-slate-200 p-2.5 dark:border-slate-800">
              {filteredSymptoms.map((sym) => {
                const picked = selectedSymptoms.includes(sym);
                return (
                  <button
                    key={sym}
                    type="button"
                    onClick={() => toggleSymptom(sym)}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                      picked
                        ? 'bg-amber-500 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {picked ? '✓ ' : ''}
                    {sym}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label">Doctor / Lab Summary</label>
              <textarea
                className="input min-h-[70px]"
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder="Key findings & follow-up advice..."
              />
            </div>
            <div className="space-y-3">
              <div>
                <label className="label">Original PDF / Google Drive Link (Optional)</label>
                <input
                  type="url"
                  className="input font-mono text-xs"
                  value={externalFileUrl}
                  onChange={(e) => setExternalFileUrl(e.target.value)}
                  placeholder="https://drive.google.com/..."
                />
              </div>
              <div>
                <label className="label">Centre Name</label>
                <input
                  className="input text-xs"
                  value={centre}
                  onChange={(e) => setCentre(e.target.value)}
                />
              </div>
            </div>
          </div>

          {formError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300">
              {formError}
            </div>
          )}

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowUploadModal(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              Publish Lab Report
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
