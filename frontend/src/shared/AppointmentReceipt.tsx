import React from 'react';
import {
  Activity,
  Calendar,
  CheckCircle2,
  Download,
  ExternalLink,
  MapPin,
  MessageCircle,
  Printer,
} from 'lucide-react';
import { Appointment, ClinicSettings, Doctor } from '../types';
import {
  buildGoogleCalendarUrl,
  downloadAppointmentReceipt,
  downloadIcsFile,
  formatDateReadable,
  formatSourceLabel,
  getClinicMapUrl,
} from '../utils';
import { Modal, StatusBadge } from './UI';

interface AppointmentReceiptProps {
  appointment: Appointment | null;
  doctor?: Doctor;
  serialNo: number;
  settings: ClinicSettings;
  onClose: () => void;
}

export const AppointmentReceiptModal: React.FC<AppointmentReceiptProps> = ({
  appointment,
  doctor,
  serialNo,
  settings,
  onClose,
}) => {
  if (!appointment) return null;

  const tokenText = `#${String(serialNo).padStart(2, '0')}`;
  const feeText = doctor
    ? `${settings.currency}${appointment.consultationFee ?? doctor.fee}`
    : 'Pay at clinic';
  const roomText = doctor?.room || 'Health Care Clinic';
  const paymentLine = `${appointment.paymentMode || 'Pay at Clinic'} (${
    appointment.paymentStatus || 'Pay at Clinic'
  })${appointment.paymentRef ? ` • Ref: ${appointment.paymentRef}` : ''}`;

  const handleDownload = () => {
    downloadAppointmentReceipt(
      appointment,
      serialNo,
      settings.clinicName,
      settings.workingHours,
      settings.phone,
      roomText,
      feeText
    );
  };

  const whatsappDigits = appointment.patientPhone.replace(/\D/g, '');
  const whatsappTarget = whatsappDigits.length === 10 ? `91${whatsappDigits}` : whatsappDigits;
  const whatsappMsg = encodeURIComponent(
    `✅ *${settings.clinicName} — Appointment Receipt*\n\n` +
      `🎫 *Token / Serial No:* ${tokenText}\n` +
      `🆔 *Booking ID:* ${appointment.id}\n` +
      `👤 *Patient:* ${appointment.patientName}${
        appointment.patientAge || appointment.patientGender
          ? ` (${[appointment.patientAge ? `${appointment.patientAge}Y` : '', appointment.patientGender || ''].filter(Boolean).join(', ')})`
          : ''
      }\n` +
      `${appointment.visitType ? `🏷️ *Visit:* ${appointment.visitType}\n` : ''}` +
      `${appointment.patientBloodGroup ? `🩸 *Blood Group:* ${appointment.patientBloodGroup}\n` : ''}` +
      `👨‍⚕️ *Doctor:* ${appointment.doctorName}\n` +
      `📅 *Date:* ${formatDateReadable(appointment.date)}\n` +
      `⏰ *Slot:* ${appointment.timeSlot}\n` +
      `📍 *Room:* ${roomText}\n` +
      `💰 *Fee:* ${feeText}\n` +
      `💳 *Payment:* ${paymentLine}\n\n` +
      `Note: कृपया पुराने इलाज का पर्चा व जाँच रिपोर्ट साथ लाएँ।\n` +
      `📞 ${settings.phone}`
  );

  return (
    <Modal
      open={Boolean(appointment)}
      onClose={onClose}
      title="Appointment Receipt & Token Slip"
      subtitle="Booking confirmed • Save or print this receipt for your visit"
      maxWidth="max-w-lg"
    >
      <div className="space-y-4">
        {/* Clean Modern Branded In-App Receipt Card (previous design) */}
        <div className="rounded-2xl border-2 border-dashed border-brand-200 bg-white p-5 dark:border-brand-800 dark:bg-slate-900">
          {/* Clinic Brand Header */}
          <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white">
                <Activity className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-extrabold leading-tight text-slate-900 dark:text-white">
                  {settings.clinicName}
                </h3>
                <p className="text-[11px] font-medium text-brand-700 dark:text-brand-400">
                  &quot;A Complete Health Care&quot;
                </p>
              </div>
            </div>
            <StatusBadge status={appointment.status} />
          </div>

          {/* Highlighted Token / Serial No + Booking ID */}
          <div className="my-4 grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-brand-50 p-3.5 text-center ring-1 ring-brand-200 dark:bg-brand-950/40 dark:ring-brand-800">
              <p className="text-[10px] font-bold uppercase tracking-wider text-brand-700 dark:text-brand-300">
                Serial / Token No.
              </p>
              <p className="mt-0.5 text-3xl font-extrabold tracking-tight text-brand-700 dark:text-brand-300">
                {tokenText}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3.5 text-center ring-1 ring-slate-200 dark:bg-slate-800/60 dark:ring-slate-700">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Booking ID
              </p>
              <p className="mt-2 font-mono text-base font-extrabold text-slate-900 dark:text-white">
                {appointment.id}
              </p>
            </div>
          </div>

          {/* Details Grid */}
          <div className="grid grid-cols-2 gap-x-4 gap-y-3 text-xs">
            <div>
              <p className="text-[10px] font-semibold uppercase text-slate-400">Patient Name</p>
              <p className="mt-0.5 font-bold text-slate-900 dark:text-white">{appointment.patientName}</p>
              {(appointment.patientAge || appointment.patientGender || appointment.patientBloodGroup) && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {[
                    appointment.patientAge ? `${appointment.patientAge}Y` : '',
                    appointment.patientGender || '',
                    appointment.patientBloodGroup ? `Blood: ${appointment.patientBloodGroup}` : '',
                  ]
                    .filter(Boolean)
                    .join(' • ')}
                </p>
              )}
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase text-slate-400">Mobile &amp; Visit Type</p>
              <p className="mt-0.5 font-semibold text-slate-800 dark:text-slate-200">{appointment.patientPhone}</p>
              {appointment.visitType && (
                <span
                  className={`mt-0.5 inline-block rounded px-1.5 py-0.5 text-[10px] font-bold ${
                    appointment.visitType === 'Emergency'
                      ? 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300'
                      : 'bg-sky-50 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300'
                  }`}
                >
                  {appointment.visitType}
                </span>
              )}
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase text-slate-400">Doctor</p>
              <p className="mt-0.5 font-bold text-slate-900 dark:text-white">{appointment.doctorName}</p>
              <p className="text-[11px] text-brand-700 dark:text-brand-400">{appointment.specialty}</p>
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase text-slate-400">Date &amp; Slot</p>
              <p className="mt-0.5 font-bold text-slate-900 dark:text-white">{appointment.timeSlot}</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">{formatDateReadable(appointment.date)}</p>
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase text-slate-400">Chamber / Room</p>
              <p className="mt-0.5 font-medium text-slate-700 dark:text-slate-300">{roomText}</p>
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase text-slate-400">Consultation Fee</p>
              <p className="mt-0.5 font-bold text-slate-900 dark:text-white">{feeText}</p>
            </div>
          </div>

          {appointment.reason && (
            <div className="mt-3 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-600 dark:bg-slate-800/50 dark:text-slate-300">
              <strong className="text-slate-700 dark:text-slate-200">Reason:</strong> {appointment.reason}
              {appointment.patientAddress && (
                <p className="mt-1">
                  <strong className="text-slate-700 dark:text-slate-200">Area/City:</strong> {appointment.patientAddress}
                </p>
              )}
              {appointment.emergencyContact && (
                <p className="mt-1">
                  <strong className="text-slate-700 dark:text-slate-200">Emergency Contact:</strong> {appointment.emergencyContact}
                </p>
              )}
            </div>
          )}
          {appointment.patientAllergies && (
            <div className="mt-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
              <strong>Allergies / Conditions:</strong> {appointment.patientAllergies}
            </div>
          )}

          {/* Payment & Sync Confirmation + Clinic Note */}
          <div className="mt-4 space-y-2 border-t border-slate-200 pt-3 dark:border-slate-800">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Payment: {paymentLine} • Source: {formatSourceLabel(appointment.source)}
            </p>
            <p className="rounded-lg bg-amber-50 px-3 py-2 text-[11px] font-medium text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
              <strong>Note:</strong> कृपया बीमारी से जुड़े जाँच व पुराने इलाज का पर्चा / दवा यदि हो तो साथ में अवश्य लाएँ।
            </p>
            <p className="text-[11px] text-slate-400">
              {settings.workingHours} • {settings.phone}
            </p>
            <a
              href={getClinicMapUrl(settings.address, settings.mapUrl)}
              target="_blank"
              rel="noreferrer"
              className="no-print inline-flex items-center gap-1 text-[11px] font-semibold text-brand-700 hover:underline dark:text-brand-400"
            >
              <MapPin className="h-3 w-3" />
              {settings.address} • Get Directions
            </a>
          </div>
        </div>

        {/* Receipt Action Buttons */}
        <div className="no-print grid grid-cols-2 gap-2">
          <button type="button" onClick={() => window.print()} className="btn-primary py-2.5 text-xs">
            <Printer className="h-4 w-4" />
            Print Receipt
          </button>
          <button type="button" onClick={handleDownload} className="btn-secondary py-2.5 text-xs">
            <Download className="h-4 w-4" />
            Download Slip
          </button>
          <a
            href={`https://wa.me/${whatsappTarget}?text=${whatsappMsg}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-700"
          >
            <MessageCircle className="h-4 w-4" />
            Send on WhatsApp
          </a>
          <a
            href={buildGoogleCalendarUrl(appointment, settings.address)}
            target="_blank"
            rel="noreferrer"
            className="btn-secondary py-2.5 text-xs"
          >
            <Calendar className="h-4 w-4 text-sky-600" />
            Calendar
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>

        <button
          type="button"
          onClick={() => downloadIcsFile(appointment, settings.address)}
          className="no-print btn-ghost w-full text-xs"
        >
          Save Reminder to Phone Calendar
        </button>
      </div>
    </Modal>
  );
};
