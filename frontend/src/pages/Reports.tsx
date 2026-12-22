import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Eye,
  FilePlus2,
  FileText,
  MessageCircle,
  Printer,
  Search,
} from 'lucide-react';
import { useHMS } from '../store/HMSContext';
import { MedicalReport, ReportStatus } from '../types';
import { formatDateReadable, maskPhone, resolveDoctorIdForUser, sanitizePhone10, todayIso } from '../utils';
import { Modal, SectionHeader, SensitiveText, StatusBadge } from '../shared/UI';

export const ReportsView: React.FC = () => {
  const { currentUser, doctors, reports, addReport, notifyReportWhatsapp } = useHMS();
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [activeReport, setActiveReport] = useState<MedicalReport | null>(null);
  const [showUploadModal, setShowUploadModal] = useState(false);

  // Upload form
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<MedicalReport['category']>('Lab Blood Work');
  const [patientName, setPatientName] = useState('');
  const [patientEmail, setPatientEmail] = useState('');
  const [patientPhone, setPatientPhone] = useState('');
  const [patientAge, setPatientAge] = useState('');
  const [patientGender, setPatientGender] = useState<'Male' | 'Female' | 'Other'>('Male');
  const [patientBloodGroup, setPatientBloodGroup] = useState('');
  const [doctorId, setDoctorId] = useState(doctors[0]?.id || '');
  const [status, setStatus] = useState<ReportStatus>('Normal');
  const [summary, setSummary] = useState('');
  const [fileName, setFileName] = useState('');

  const isPatient = currentUser?.role === 'patient';
  const isDoctor = currentUser?.role === 'doctor';
  const myDocId = isDoctor ? resolveDoctorIdForUser(currentUser, doctors) : undefined;
  const canUpload = currentUser?.role === 'admin' || isDoctor || currentUser?.role === 'staff';

  const visibleReports = useMemo(() => {
    const userPhone10 = (currentUser?.phone || '').replace(/\D/g, '').slice(-10);
    return reports.filter((r) => {
      if (isPatient) {
        const emailMatch =
          r.patientEmail?.toLowerCase() === currentUser.email.toLowerCase();
        const phoneMatch =
          Boolean(userPhone10) &&
          (r.patientPhone || '').replace(/\D/g, '').endsWith(userPhone10);
        if (!emailMatch && !phoneMatch) return false;
      }
      if (isDoctor && r.doctorId !== myDocId) return false;
      if (categoryFilter !== 'All' && r.category !== categoryFilter) return false;
      const q = search.trim().toLowerCase();
      if (
        q &&
        !r.title.toLowerCase().includes(q) &&
        !r.patientName.toLowerCase().includes(q) &&
        !r.doctorName.toLowerCase().includes(q) &&
        !r.id.toLowerCase().includes(q) &&
        !r.patientPhone.replace(/\D/g, '').includes(q.replace(/\D/g, '') || '__nomatch__')
      ) {
        return false;
      }
      return true;
    });
  }, [reports, isPatient, isDoctor, myDocId, currentUser, categoryFilter, search]);

  const handleUpload = (e: React.FormEvent) => {
    e.preventDefault();
    const doc = doctors.find((d) => d.id === doctorId) || doctors[0];
    if (!title.trim() || !patientName.trim() || !doc) return;
    addReport({
      patientName: patientName.trim(),
      patientEmail: patientEmail.trim() || 'patient@healthcareclinic.in',
      patientPhone: patientPhone.length === 10 ? `+91 ${patientPhone.slice(0, 5)} ${patientPhone.slice(5)}` : '+91 82698 28203',
      patientAge: patientAge ? Number(patientAge) : undefined,
      patientGender,
      patientBloodGroup: patientBloodGroup || undefined,
      doctorId: doc.id,
      doctorName: doc.name,
      title: title.trim(),
      category,
      date: todayIso(),
      status,
      fileName: fileName.trim() || `${patientName.trim().replace(/\s+/g, '_')}_${category.replace(/\s+/g, '_')}.pdf`,
      fileSize: '1.1 MB',
      summary: summary.trim() || 'Uploaded via Health Care Clinic portal. Please bring old prescriptions & reports for follow-up.',
      metrics: [
        { label: 'Review Status', value: status, reference: 'Normal', flag: status === 'Normal' ? 'Normal' : 'High' },
      ],
    });
    setShowUploadModal(false);
    setTitle('');
    setPatientName('');
    setPatientEmail('');
    setPatientPhone('');
    setSummary('');
    setFileName('');
  };

  const handleDownloadSummary = (r: MedicalReport) => {
    const esc = (v: string) =>
      String(v ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    const metricRows = r.metrics
      .map(
        (m) => `<tr>
          <td><strong>${esc(m.label)}</strong></td>
          <td><strong>${esc(m.value)}</strong></td>
          <td>${esc(m.reference)}</td>
          <td>${esc(m.flag)}</td>
        </tr>`
      )
      .join('');

    const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Medical Report — ${esc(r.id)}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: 'Segoe UI', Arial, sans-serif; background: #f5f5f5; color: #000; padding: 24px 12px; }
    .actions { max-width: 720px; margin: 0 auto 12px; display: flex; justify-content: flex-end; }
    .btn { background: #000; color: #fff; border: 1px solid #000; padding: 8px 16px; font-size: 13px; font-weight: 600; border-radius: 6px; cursor: pointer; }
    .sheet { max-width: 720px; margin: 0 auto; background: #fff; border: 2px solid #000; padding: 28px 30px; }
    .header { text-align: center; border-bottom: 2px solid #000; padding-bottom: 12px; margin-bottom: 16px; }
    .header h1 { font-size: 23px; font-weight: 800; letter-spacing: 1px; text-transform: uppercase; }
    .header p { font-size: 11px; margin-top: 3px; color: #222; }
    .title-bar { text-align: center; border: 1px solid #000; background: #efefef; padding: 6px; font-size: 12px; font-weight: 800; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 16px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 16px; font-size: 12.5px; }
    th, td { border: 1px solid #000; padding: 7px 10px; text-align: left; vertical-align: top; }
    th { background: #f2f2f2; font-size: 11px; text-transform: uppercase; font-weight: 700; }
    .summary { border: 1px solid #000; background: #fafafa; padding: 12px; font-size: 13px; line-height: 1.55; margin-bottom: 20px; }
    .footer { display: table; width: 100%; border-top: 1px solid #000; padding-top: 14px; font-size: 11px; }
    .fl { display: table-cell; width: 60%; vertical-align: bottom; }
    .fr { display: table-cell; width: 40%; text-align: right; vertical-align: bottom; }
    .sig { display: inline-block; border-top: 1px solid #000; padding-top: 4px; min-width: 170px; text-align: center; font-weight: 700; }
    @media print { body { background: #fff; padding: 0; } .actions { display: none !important; } }
  </style>
</head>
<body>
  <div class="actions"><button class="btn" onclick="window.print()">Print / Save as PDF</button></div>
  <div class="sheet">
    <div class="header">
      <h1>Health Care Clinic</h1>
      <p>"A Complete Health Care" &bull; "Your Health is our priority"</p>
      <p>Morning: 9 AM – 2 PM | Evening: 3 PM – 8 PM | Sun: 10 AM – 2 PM &nbsp;|&nbsp; Ph: 8269828203, 8871531901</p>
    </div>
    <div class="title-bar">Online Medical / Diagnostic Report</div>
    <table>
      <tr>
        <th style="width:22%">Report ID</th><td style="width:28%"><strong>${esc(r.id)}</strong></td>
        <th style="width:22%">Date</th><td style="width:28%">${esc(formatDateReadable(r.date))}</td>
      </tr>
      <tr>
        <th>Patient Name</th><td><strong>${esc(r.patientName)}</strong></td>
        <th>Mobile</th><td>${esc(r.patientPhone)}</td>
      </tr>
      ${
        r.patientAge || r.patientGender || r.patientBloodGroup
          ? `<tr><th>Age / Gender</th><td>${esc([r.patientAge ? `${r.patientAge} Years` : '', r.patientGender || ''].filter(Boolean).join(' / ') || '—')}</td><th>Blood Group</th><td>${esc(r.patientBloodGroup || '—')}</td></tr>`
          : ''
      }
      <tr>
        <th>Report Title</th><td><strong>${esc(r.title)}</strong></td>
        <th>Category</th><td>${esc(r.category)}</td>
      </tr>
      <tr>
        <th>Reviewing Doctor</th><td><strong>${esc(r.doctorName)}</strong></td>
        <th>Status</th><td><strong>${esc(r.status)}</strong></td>
      </tr>
    </table>
    <table>
      <thead><tr><th>Parameter</th><th>Result</th><th>Reference Range</th><th>Flag</th></tr></thead>
      <tbody>${metricRows}</tbody>
    </table>
    <div class="summary">
      <strong>Doctor's Clinical Summary:</strong><br/>${esc(r.summary)}
    </div>
    <div class="footer">
      <div class="fl">Note: कृपया बीमारी से जुड़े जाँच व पुराने इलाज का पर्चा / दवा साथ में अवश्य लाएँ।</div>
      <div class="fr"><span class="sig">${esc(r.doctorName)}</span></div>
    </div>
  </div>
</body>
</html>`;

    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Medical_Report_${r.id}_${r.title.replace(/\W+/g, '_')}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      <SectionHeader
        badge="ONLINE REPORTS"
        title="Lab Results, Scans & Digital Prescriptions"
        description="Patients securely view and download their online reports anytime; doctors can publish new results and notify patients on WhatsApp."
        actions={
          canUpload && (
            <button type="button" onClick={() => setShowUploadModal(true)} className="btn-primary">
              <FilePlus2 className="h-4 w-4" />
              Publish New Report
            </button>
          )
        }
      />

      {/* Search & Category */}
      <div className="card mb-6 grid gap-3 p-4 md:grid-cols-3">
        <div className="relative md:col-span-2">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            className="input pl-10"
            placeholder="Search by report ID, mobile, patient or title..."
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
      </div>

      {/* Report Cards */}
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {visibleReports.map((report) => (
          <div key={report.id} className="card flex flex-col p-5 hover:border-brand-300 hover:shadow-card dark:hover:border-brand-700">
            <div className="flex items-start justify-between gap-2">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-900/30 dark:text-indigo-300">
                <FileText className="h-5 w-5" />
              </div>
              <StatusBadge status={report.status} />
            </div>

            <div className="mt-4 flex-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-brand-700 dark:text-brand-400">
                {report.category}
              </span>
              <h3 className="mt-1 text-base font-bold text-slate-900 dark:text-white">{report.title}</h3>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {report.patientName} • {report.doctorName}
              </p>
              <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {report.summary}
              </p>
            </div>

            <div className="mt-4 flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-[11px] text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
              <span>{formatDateReadable(report.date)}</span>
              <span>{report.fileSize}</span>
              <span className={report.whatsappNotified ? 'inline-flex items-center gap-1 font-semibold text-emerald-600 dark:text-emerald-400' : 'text-amber-600'}>
                {report.whatsappNotified ? (
                  <>
                    <CheckCircle2 className="h-3 w-3" /> Notified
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
                onClick={() => handleDownloadSummary(report)}
                className="btn-secondary py-2 text-xs"
                title="Download report summary"
              >
                <Download className="h-3.5 w-3.5" />
              </button>
              {canUpload && !report.whatsappNotified && (
                <button
                  type="button"
                  onClick={() => notifyReportWhatsapp(report.id)}
                  className="inline-flex items-center gap-1 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-900/30 dark:text-emerald-300"
                  title="Send WhatsApp report ready alert"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  Alert
                </button>
              )}
            </div>
          </div>
        ))}
        {!visibleReports.length && (
          <div className="card col-span-full space-y-1.5 p-12 text-center text-sm text-slate-400">
            <p className="font-semibold text-slate-600 dark:text-slate-300">No online reports found.</p>
            <p className="text-xs">
              Report nahi mil rahi? Apne registered Mobile Number ya Report ID se search karein, ya clinic reception se sampark karein.
            </p>
          </div>
        )}
      </div>

      {/* Report Detail Modal */}
      <Modal
        open={Boolean(activeReport)}
        onClose={() => setActiveReport(null)}
        title={activeReport?.title || ''}
        subtitle={`${activeReport?.id} • ${activeReport?.category} • ${activeReport ? formatDateReadable(activeReport.date) : ''}`}
        maxWidth="max-w-2xl"
      >
        {activeReport && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 p-4 dark:bg-slate-800/60">
              <div className="text-xs">
                <p className="font-bold text-slate-900 dark:text-white">
                  Patient: {activeReport.patientName}
                  {(activeReport.patientAge || activeReport.patientGender || activeReport.patientBloodGroup) && (
                    <span className="ml-2 font-medium text-slate-500 dark:text-slate-400">
                      (
                      {[
                        activeReport.patientAge ? `${activeReport.patientAge}Y` : '',
                        activeReport.patientGender || '',
                        activeReport.patientBloodGroup || '',
                      ]
                        .filter(Boolean)
                        .join(' • ')}
                      )
                    </span>
                  )}
                </p>
                <p className="text-slate-500 dark:text-slate-400">
                  <SensitiveText value={activeReport.patientPhone} maskedValue={maskPhone(activeReport.patientPhone)} /> • {activeReport.patientEmail}
                </p>
                <p className="mt-1 text-slate-600 dark:text-slate-300">Reviewed by {activeReport.doctorName}</p>
              </div>
              <StatusBadge status={activeReport.status} />
            </div>

            <div>
              <p className="label">Lab & Diagnostic Metrics</p>
              <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-[11px] uppercase text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                    <tr>
                      <th className="px-4 py-2.5 font-semibold">Parameter</th>
                      <th className="px-4 py-2.5 font-semibold">Result</th>
                      <th className="px-4 py-2.5 font-semibold">Reference</th>
                      <th className="px-4 py-2.5 font-semibold">Flag</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {activeReport.metrics.map((m) => (
                      <tr key={m.label}>
                        <td className="px-4 py-2.5 font-semibold text-slate-800 dark:text-slate-200">{m.label}</td>
                        <td className="px-4 py-2.5 font-bold text-slate-900 dark:text-white">{m.value}</td>
                        <td className="px-4 py-2.5 text-slate-500 dark:text-slate-400">{m.reference}</td>
                        <td className="px-4 py-2.5">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                              m.flag === 'Normal'
                                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'
                                : 'bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300'
                            }`}
                          >
                            {m.flag}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div>
              <p className="label">Doctor&apos;s Clinical Summary</p>
              <p className="rounded-xl border border-slate-200 bg-white p-4 text-sm leading-relaxed text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
                {activeReport.summary}
              </p>
            </div>

            <div className="flex flex-wrap justify-end gap-2">
              <button type="button" onClick={() => window.print()} className="btn-secondary">
                <Printer className="h-4 w-4" />
                Print
              </button>
              <button type="button" onClick={() => handleDownloadSummary(activeReport)} className="btn-primary">
                <Download className="h-4 w-4" />
                Download Summary
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Publish New Report Modal */}
      <Modal
        open={showUploadModal}
        onClose={() => setShowUploadModal(false)}
        title="Publish Online Report"
        subtitle="Automatically alerts the patient via WhatsApp template report_ready_alert_v1"
      >
        <form onSubmit={handleUpload} className="space-y-4">
          <div className="grid gap-3.5 sm:grid-cols-2">
            <div>
              <label className="label">Report Title *</label>
              <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g., Vitamin B12 & HbA1c Panel" required />
            </div>
            <div>
              <label className="label">Category</label>
              <select className="input" value={category} onChange={(e) => setCategory(e.target.value as MedicalReport['category'])}>
                <option>Lab Blood Work</option>
                <option>Imaging & X-Ray</option>
                <option>Dental Scan</option>
                <option>Physio Assessment</option>
                <option>Cardiology</option>
                <option>Prescription</option>
              </select>
            </div>
            <div>
              <label className="label">Patient Name *</label>
              <input className="input" value={patientName} onChange={(e) => setPatientName(e.target.value)} placeholder="Patient Name" required />
            </div>
            <div>
              <label className="label">Patient Email</label>
              <input type="email" className="input" value={patientEmail} onChange={(e) => setPatientEmail(e.target.value)} placeholder="patient@healthcareclinic.in" />
            </div>
            <div>
              <label className="label">Patient WhatsApp Phone ({patientPhone.length}/10)</label>
              <input
                type="tel"
                inputMode="numeric"
                maxLength={10}
                pattern="[0-9]{10}"
                className="input tracking-wider"
                value={patientPhone}
                onChange={(e) => setPatientPhone(sanitizePhone10(e.target.value))}
                placeholder="10-digit number"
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
                placeholder="e.g., 35"
              />
            </div>
            <div>
              <label className="label">Gender</label>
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
              <label className="label">Overall Status</label>
              <select className="input" value={status} onChange={(e) => setStatus(e.target.value as ReportStatus)}>
                <option>Normal</option>
                <option>Needs Attention</option>
                <option>Pending Review</option>
                <option>Critical</option>
              </select>
            </div>
            <div>
              <label className="label">Reviewing Doctor</label>
              <select className="input" value={doctorId} onChange={(e) => setDoctorId(e.target.value)}>
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Attach File Name</label>
              <input className="input" value={fileName} onChange={(e) => setFileName(e.target.value)} placeholder="optional_report.pdf" />
            </div>
          </div>
          <div>
            <label className="label">Clinical Findings / Summary</label>
            <textarea className="input min-h-[85px]" value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="Key observations & recommended follow-up..." />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowUploadModal(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              Publish & Notify Patient
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
