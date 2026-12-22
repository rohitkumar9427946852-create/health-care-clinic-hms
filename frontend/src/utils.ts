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

export function normalizePhoneE164(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`;
  if (digits.startsWith('91') && digits.length === 12) {
    return `+91 ${digits.slice(2, 7)} ${digits.slice(7)}`;
  }
  return `+${digits}`;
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
  const content = [
    `==========================================`,
    `        ${clinicName.toUpperCase()}`,
    `     "A Complete Health Care"`,
    `     "Your Health is our priority"`,
    `==========================================`,
    `       APPOINTMENT RECEIPT / TOKEN`,
    `------------------------------------------`,
    `Booking ID        : ${apt.id}`,
    `Token / Serial No.: ${tokenText}`,
    `Status            : ${apt.status}`,
    `------------------------------------------`,
    `Patient Name      : ${apt.patientName}`,
    `Mobile Number     : ${apt.patientPhone}`,
    `Email             : ${apt.patientEmail || '—'}`,
    `Reason            : ${apt.reason || 'General Consultation'}`,
    `------------------------------------------`,
    `Doctor            : ${apt.doctorName}`,
    `Specialty         : ${apt.specialty}`,
    `Chamber / Room    : ${doctorRoom}`,
    `Date              : ${formatDateReadable(apt.date)}`,
    `Time Slot         : ${apt.timeSlot}`,
    `Consultation Fee  : ${feeText}`,
    `Payment           : ${apt.paymentMode || 'Pay at Clinic'} (${apt.paymentStatus || 'Pay at Clinic'})${apt.paymentRef ? ` | Ref: ${apt.paymentRef}` : ''}`,
    `Booked Via        : ${formatSourceLabel(apt.source)}`,
    `------------------------------------------`,
    `Timings: ${clinicHours}`,
    `Phone  : ${clinicPhone}`,
    ``,
    `Note: कृपया बीमारी से जुड़े जाँच व पुराने इलाज`,
    `का पर्चा / दवा यदि हो तो साथ में अवश्य लाएँ।`,
    `==========================================`,
  ].join('\n');

  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Appointment_Receipt_${apt.id}_Token_${String(serialNo).padStart(2, '0')}.txt`;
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
