import { Appointment } from './types';

export function formatDateReadable(isoDate: string): string {
  if (!isoDate) return '—';
  const d = new Date(isoDate + (isoDate.length === 10 ? 'T00:00:00' : ''));
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function getGreetingName(fullName?: string): string {
  if (!fullName) return 'User';
  const parts = fullName.trim().split(/\s+/);
  if (/^dr\.?$/i.test(parts[0]) && parts.length > 1) {
    return `${parts[0]} ${parts[1]}`;
  }
  return parts[0];
}

export function getInitials(fullName?: string): string {
  if (!fullName) return 'U';
  const cleaned = fullName.replace(/^Dr\.\s*/i, '').trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  return parts
    .map((p) => p[0]?.toUpperCase() || '')
    .join('')
    .slice(0, 2) || 'U';
}

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function generateId(prefix: string): string {
  return `${prefix}-${Math.floor(1000 + Math.random() * 9000)}`;
}

export function calcAgeFromDob(dob?: string): number | undefined {
  if (!dob) return undefined;
  const birth = new Date(dob);
  if (Number.isNaN(birth.getTime())) return undefined;
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age -= 1;
  return age >= 0 && age <= 120 ? age : undefined;
}

export function sanitizePhone10(raw: string): string {
  let digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    digits = digits.slice(2);
  } else if (digits.length === 11 && digits.startsWith('0')) {
    digits = digits.slice(1);
  }
  return digits.slice(0, 10);
}

export function isValidPhone10(raw: string): boolean {
  return sanitizePhone10(raw).length === 10;
}

export function maskPhone(phone?: string): string {
  const d = sanitizePhone10(phone || '');
  if (!d) return '••••••••••';
  return `+91 ••••• ••${d.slice(-3)}`;
}

export function maskText(value?: string, visibleEnd = 3): string {
  const s = String(value || '');
  if (!s) return '—';
  if (s.length <= visibleEnd) return '•'.repeat(Math.max(4, s.length));
  return `${'•'.repeat(Math.min(8, Math.max(4, s.length - visibleEnd)))}${s.slice(-visibleEnd)}`;
}

export function getDoctorUniqueId(doctorId?: string): string {
  if (!doctorId) return 'HCC-DOC-000';
  if (doctorId === 'doc-1') return 'HCC-DOC-001';
  if (doctorId === 'doc-2') return 'HCC-DOC-002';
  if (doctorId === 'doc-3') return 'HCC-DOC-003';
  const digits = doctorId.replace(/\D/g, '').slice(-3).padStart(3, '0');
  return `HCC-DOC-${digits}`;
}

export function getUserUniqueId(user?: { id?: string; role?: string; linkedDoctorId?: string; uniqueCode?: string } | null): string {
  if (!user) return 'HCC-USR-000';
  if (user.uniqueCode) return user.uniqueCode;
  if (user.linkedDoctorId) return getDoctorUniqueId(user.linkedDoctorId);
  if (user.id === 'usr-admin') return 'HCC-ADM-001';
  if (user.id === 'usr-doc') return 'HCC-DOC-002';
  if (user.id === 'usr-doc-santosh') return 'HCC-DOC-003';
  if (user.id === 'usr-staff') return 'HCC-STF-001';
  const prefix = user.role === 'doctor' ? 'DOC' : user.role === 'staff' ? 'STF' : user.role === 'admin' ? 'ADM' : 'PT';
  const suffix = (user.id || '001').replace(/[^a-zA-Z0-9]/g, '').slice(-4).toUpperCase();
  return `HCC-${prefix}-${suffix}`;
}

export function resolveDoctorIdForUser(
  user?: { id?: string; name?: string; email?: string; role?: string; linkedDoctorId?: string } | null,
  doctors: { id: string; name: string; email?: string }[] = []
): string | undefined {
  if (!user) return undefined;
  if (user.linkedDoctorId) return user.linkedDoctorId;
  if (user.id === 'usr-admin') return 'doc-1';
  if (user.id === 'usr-doc') return 'doc-2';
  if (user.id === 'usr-doc-santosh') return 'doc-3';

  const userEmail = (user.email || '').trim().toLowerCase();
  const userName = (user.name || '').trim().toLowerCase().replace(/^dr\.?\s*/i, '');
  const matched = doctors.find((d) => {
    const docEmail = (d.email || '').trim().toLowerCase();
    const docName = (d.name || '').trim().toLowerCase().replace(/^dr\.?\s*/i, '');
    if (userEmail && docEmail && userEmail === docEmail) return true;
    if (userEmail.includes('santosh') && docName.includes('santosh')) return true;
    if (userName && docName && (docName === userName || docName.includes(userName) || userName.includes(docName))) {
      return true;
    }
    return false;
  });
  if (matched) return matched.id;
  // Never leak other doctors' data if a doctor account isn't linked yet
  return user.role === 'doctor' ? '__unassigned__' : undefined;
}

export function isRecordForDoctor(
  record: { doctorId?: string; doctorName?: string },
  doctorId?: string,
  doctors: { id: string; name: string }[] = []
): boolean {
  if (!doctorId || doctorId === '__unassigned__') return false;
  if (record.doctorId === doctorId) return true;
  if (!record.doctorId && record.doctorName) {
    const docObj = doctors.find((d) => d.id === doctorId);
    if (docObj && record.doctorName.trim().toLowerCase() === docObj.name.trim().toLowerCase()) {
      return true;
    }
  }
  return false;
}

export function isRecordForPatient(
  record: { patientId?: string; patientEmail?: string },
  user?: { id?: string; email?: string; role?: string; linkedDoctorId?: string; uniqueCode?: string } | null
): boolean {
  if (!user) return false;
  const userUniqueId = getUserUniqueId(user);
  // Primary: strict Unique Patient ID isolation (never mix two people using the same phone!)
  if (record.patientId) {
    return record.patientId === user.id || record.patientId === userUniqueId;
  }
  // Fallback ONLY for older records that have no patientId stored
  const recEmail = (record.patientEmail || '').trim().toLowerCase();
  const userEmail = (user.email || '').trim().toLowerCase();
  return Boolean(recEmail && userEmail && recEmail === userEmail);
}

export function normalizePhoneE164(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`;
  if (digits.startsWith('91') && digits.length === 12) {
    return `+91 ${digits.slice(2, 7)} ${digits.slice(7)}`;
  }
  return `+${digits}`;
}

export function getClinicMapUrl(address?: string, mapUrl?: string): string {
  const custom = (mapUrl || '').trim();
  if (custom && /^https?:\/\//i.test(custom)) return custom;
  const query = encodeURIComponent(address || 'Health Care Clinic Jabalpur MP');
  return `https://www.google.com/maps/search/?api=1&query=${query}`;
}

export function buildGoogleCalendarUrl(apt: Appointment, clinicAddress: string): string {
  const [time, meridiem] = apt.timeSlot.split(' ');
  const [hStr, mStr] = (time || '09:00').split(':');
  let hours = parseInt(hStr || '9', 10);
  const mins = parseInt(mStr || '0', 10);
  if (meridiem === 'PM' && hours < 12) hours += 12;
  if (meridiem === 'AM' && hours === 12) hours = 0;

  const base = apt.date.replace(/-/g, '');
  const pad = (n: number) => String(n).padStart(2, '0');
  const endHours = hours + (mins + 30 >= 60 ? 1 : 0);
  const endMins = (mins + 30) % 60;

  const startStr = `${base}T${pad(hours)}${pad(mins)}00`;
  const endStr = `${base}T${pad(endHours)}${pad(endMins)}00`;

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: `${apt.doctorName} — ${apt.patientName} (${apt.specialty})`,
    dates: `${startStr}/${endStr}`,
    details: `Reason: ${apt.reason}\nPatient Phone: ${apt.patientPhone}\nBooked via: ${apt.source}\nID: ${apt.id}`,
    location: clinicAddress,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function downloadIcsFile(apt: Appointment, clinicAddress: string): void {
  const [time, meridiem] = apt.timeSlot.split(' ');
  const [hStr, mStr] = (time || '09:00').split(':');
  let hours = parseInt(hStr || '9', 10);
  const mins = parseInt(mStr || '0', 10);
  if (meridiem === 'PM' && hours < 12) hours += 12;
  if (meridiem === 'AM' && hours === 12) hours = 0;
  const base = apt.date.replace(/-/g, '');
  const pad = (n: number) => String(n).padStart(2, '0');
  const endHours = hours + (mins + 30 >= 60 ? 1 : 0);
  const endMins = (mins + 30) % 60;

  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Health Care Clinic//Appointment//EN',
    'BEGIN:VEVENT',
    `UID:${apt.id}@healthcareclinic.in`,
    `DTSTART:${base}T${pad(hours)}${pad(mins)}00`,
    `DTEND:${base}T${pad(endHours)}${pad(endMins)}00`,
    `SUMMARY:${apt.doctorName} — ${apt.patientName}`,
    `DESCRIPTION:Reason: ${apt.reason} | Phone: ${apt.patientPhone} | Source: ${apt.source}`,
    `LOCATION:${clinicAddress}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${apt.id}_${apt.patientName.replace(/\s+/g, '_')}.ics`;
  a.click();
  URL.revokeObjectURL(url);
}

export function formatSourceLabel(source?: string): string {
  if (!source) return 'Direct';
  if (source === 'WhatsApp Bot') return 'WhatsApp';
  if (source === 'Website Form') return 'Website';
  if (source === 'Instagram DM') return 'Instagram';
  return source;
}

export function downloadAppointmentReceipt(
  apt: Appointment,
  serialNo: number,
  clinicName: string,
  clinicHours: string,
  clinicPhone: string,
  doctorRoom = 'Health Care Clinic',
  feeText = 'Pay at clinic'
): void {
  const tokenText = `#${String(serialNo).padStart(2, '0')}`;
  const esc = (v: string) =>
    String(v ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const paymentLine = `${apt.paymentMode || 'Pay at Clinic'} (${apt.paymentStatus || 'Pay at Clinic'})${
    apt.paymentRef ? ` • Ref: ${apt.paymentRef}` : ''
  }`;
  const generatedOn = new Date().toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Appointment Receipt — ${esc(apt.id)} (${esc(tokenText)})</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: 'Segoe UI', Arial, Helvetica, sans-serif;
      background: #f5f5f5;
      color: #000000;
      padding: 24px 12px;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .actions {
      max-width: 680px;
      margin: 0 auto 14px;
      display: flex;
      justify-content: flex-end;
      gap: 10px;
    }
    .btn {
      background: #000000;
      color: #ffffff;
      border: 1px solid #000000;
      padding: 9px 18px;
      font-size: 13px;
      font-weight: 600;
      border-radius: 6px;
      cursor: pointer;
    }
    .receipt {
      max-width: 680px;
      margin: 0 auto;
      background: #ffffff;
      border: 2px solid #000000;
      padding: 28px 30px;
    }
    .header {
      text-align: center;
      border-bottom: 2px solid #000000;
      padding-bottom: 14px;
      margin-bottom: 18px;
    }
    .header h1 {
      font-size: 24px;
      font-weight: 800;
      letter-spacing: 1px;
      text-transform: uppercase;
    }
    .header .tagline {
      font-size: 12px;
      font-style: italic;
      margin-top: 3px;
      color: #222222;
    }
    .header .meta {
      font-size: 11px;
      margin-top: 6px;
      color: #333333;
    }
    .slip-title {
      text-align: center;
      font-size: 12px;
      font-weight: 800;
      letter-spacing: 1.5px;
      text-transform: uppercase;
      border: 1px solid #000000;
      background: #efefef;
      padding: 6px 10px;
      margin-bottom: 18px;
    }
    .token-row {
      display: table;
      width: 100%;
      border-collapse: separate;
      border-spacing: 10px 0;
      margin: 0 -10px 18px;
    }
    .token-box {
      display: table-cell;
      width: 50%;
      border: 1.5px solid #000000;
      text-align: center;
      padding: 12px 10px;
      vertical-align: middle;
    }
    .token-box.filled { background: #000000; color: #ffffff; }
    .token-box .lbl {
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 1px;
      text-transform: uppercase;
      opacity: 0.85;
    }
    .token-box .val {
      font-size: 28px;
      font-weight: 800;
      margin-top: 2px;
      letter-spacing: 1px;
    }
    .token-box .val.id {
      font-size: 19px;
      font-family: 'Courier New', monospace;
      margin-top: 6px;
    }
    table.details {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 16px;
      font-size: 13px;
    }
    table.details th,
    table.details td {
      border: 1px solid #000000;
      padding: 8px 10px;
      text-align: left;
      vertical-align: top;
    }
    table.details th {
      width: 34%;
      background: #f2f2f2;
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.4px;
      font-weight: 700;
    }
    .note {
      border: 1px solid #000000;
      background: #f7f7f7;
      padding: 10px 12px;
      font-size: 12px;
      line-height: 1.5;
      margin-bottom: 22px;
    }
    .footer {
      display: table;
      width: 100%;
      border-top: 1px solid #000000;
      padding-top: 14px;
      font-size: 11px;
      color: #222222;
    }
    .footer-left { display: table-cell; vertical-align: bottom; width: 60%; }
    .footer-right { display: table-cell; vertical-align: bottom; text-align: right; width: 40%; }
    .sig-line {
      display: inline-block;
      border-top: 1px solid #000000;
      padding-top: 4px;
      min-width: 160px;
      font-weight: 700;
      font-size: 11px;
      text-align: center;
    }
    @media print {
      body { background: #ffffff; padding: 0; }
      .actions { display: none !important; }
      .receipt { border: 2px solid #000000; max-width: 100%; }
    }
  </style>
</head>
<body>
  <div class="actions">
    <button class="btn" onclick="window.print()">Print / Save as PDF</button>
  </div>

  <div class="receipt">
    <div class="header">
      <h1>${esc(clinicName)}</h1>
      <div class="tagline">"A Complete Health Care" &bull; "Your Health is our priority"</div>
      <div class="meta">${esc(clinicHours)} &nbsp;|&nbsp; Ph: ${esc(clinicPhone)}</div>
    </div>

    <div class="slip-title">Appointment Receipt &amp; Queue Token Slip</div>

    <div class="token-row">
      <div class="token-box filled">
        <div class="lbl">Serial / Token No.</div>
        <div class="val">${esc(tokenText)}</div>
      </div>
      <div class="token-box">
        <div class="lbl">Booking ID</div>
        <div class="val id">${esc(apt.id)}</div>
      </div>
    </div>

    <table class="details">
      <tr><th>Patient Name</th><td><strong>${esc(apt.patientName)}</strong></td></tr>
      ${
        apt.patientAge || apt.patientGender || apt.patientBloodGroup
          ? `<tr><th>Age / Gender / Blood Group</th><td>${esc(
              [
                apt.patientAge ? `${apt.patientAge} Years` : '',
                apt.patientGender || '',
                apt.patientBloodGroup ? `Blood: ${apt.patientBloodGroup}` : '',
              ]
                .filter(Boolean)
                .join('  |  ')
            )}</td></tr>`
          : ''
      }
      <tr><th>Mobile Number</th><td>${esc(apt.patientPhone)}</td></tr>
      ${apt.emergencyContact ? `<tr><th>Emergency / Attendant Contact</th><td>${esc(apt.emergencyContact)}</td></tr>` : ''}
      ${apt.patientAddress ? `<tr><th>Village / City / Area</th><td>${esc(apt.patientAddress)}</td></tr>` : ''}
      <tr><th>Visit Type</th><td><strong>${esc(apt.visitType || 'New Visit')}</strong></td></tr>
      <tr><th>Consulting Doctor</th><td><strong>${esc(apt.doctorName)}</strong> (${esc(apt.specialty)})</td></tr>
      <tr><th>Chamber / Room</th><td>${esc(doctorRoom)}</td></tr>
      <tr><th>Appointment Date</th><td>${esc(formatDateReadable(apt.date))}</td></tr>
      <tr><th>Time Slot</th><td><strong>${esc(apt.timeSlot)}</strong></td></tr>
      <tr><th>Reason / Symptoms</th><td>${esc(apt.reason || 'General Consultation')}</td></tr>
      ${apt.patientAllergies ? `<tr><th>Known Allergies / History</th><td><strong>${esc(apt.patientAllergies)}</strong></td></tr>` : ''}
      <tr><th>Booked Via (Source)</th><td>${esc(formatSourceLabel(apt.source))}</td></tr>
      <tr><th>Consultation Fee</th><td><strong>${esc(feeText)}</strong></td></tr>
      <tr><th>Payment Details</th><td>${esc(paymentLine)}</td></tr>
      <tr><th>Booking Status</th><td><strong>${esc(apt.status)}</strong></td></tr>
    </table>

    <div class="note">
      <strong>महत्वपूर्ण सूचना (Note):</strong> कृपया बीमारी से जुड़े जाँच व पुराने इलाज का पर्चा / दवा यदि हो तो साथ में अवश्य लाएँ।
    </div>

    <div class="footer">
      <div class="footer-left">
        <div>Generated on: ${esc(generatedOn)}</div>
        <div>Thank you for choosing ${esc(clinicName)}.</div>
      </div>
      <div class="footer-right">
        <div class="sig-line">Authorized Receptionist</div>
      </div>
    </div>
  </div>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Appointment_Receipt_${apt.id}_Token_${String(serialNo).padStart(2, '0')}.html`;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportToCsv(filename: string, headers: string[], rows: (string | number | boolean | undefined)[][]): void {
  const escape = (val: string | number | boolean | undefined) => {
    const s = String(val ?? '');
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };
  const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function interpolateTemplate(body: string, vars: Record<string, string>): string {
  return body.replace(/\{\{(\w+)\}\}/g, (_, key) => vars[key] || `{{${key}}}`);
}

// Official Health Care Clinic slot schedule:
// Mon–Sat: Morning 9:00 AM – 2:00 PM | Evening 3:00 PM – 8:00 PM (2:00–3:00 PM lunch break)
// Sunday:  10:00 AM – 2:00 PM only
export const CLINIC_ALL_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export const CLINIC_MORNING_SLOTS = [
  '09:00 AM',
  '09:30 AM',
  '10:00 AM',
  '10:30 AM',
  '11:00 AM',
  '11:30 AM',
  '12:00 PM',
  '12:30 PM',
  '01:00 PM',
  '01:30 PM',
];

export const CLINIC_EVENING_SLOTS = [
  '03:00 PM',
  '03:30 PM',
  '04:00 PM',
  '04:30 PM',
  '05:00 PM',
  '05:30 PM',
  '06:00 PM',
  '06:30 PM',
  '07:00 PM',
  '07:30 PM',
];

export const CLINIC_WEEKDAY_SLOTS = [...CLINIC_MORNING_SLOTS, ...CLINIC_EVENING_SLOTS];

export const CLINIC_SUNDAY_SLOTS = [
  '10:00 AM',
  '10:30 AM',
  '11:00 AM',
  '11:30 AM',
  '12:00 PM',
  '12:30 PM',
  '01:00 PM',
  '01:30 PM',
];

export function isSundayDate(isoDate?: string): boolean {
  if (!isoDate) return false;
  const d = new Date(isoDate + (isoDate.length === 10 ? 'T00:00:00' : ''));
  return !Number.isNaN(d.getTime()) && d.getDay() === 0;
}

export function isSlotInEvening(slot: string): boolean {
  const m = String(slot || '').trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!m) return false;
  let hr = Number(m[1]);
  const ampm = m[3].toUpperCase();
  if (ampm === 'PM' && hr !== 12) hr += 12;
  if (ampm === 'AM' && hr === 12) hr = 0;
  return hr >= 14;
}

export function getAutoSlotsForDate(isoDate?: string, customDoctorSlots?: string[]): string[] {
  if (isSundayDate(isoDate)) {
    return CLINIC_SUNDAY_SLOTS;
  }
  const cleanCustom = (customDoctorSlots || []).filter(Boolean);
  // If doctor already has custom slots configured, honor them; otherwise auto-use full official clinic slots
  if (cleanCustom.length >= 6) return cleanCustom;
  return CLINIC_WEEKDAY_SLOTS;
}
