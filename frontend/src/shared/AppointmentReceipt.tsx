import React from 'react';
import { Calendar, Download, ExternalLink, MessageCircle, Printer } from 'lucide-react';
import { Appointment, ClinicSettings, Doctor } from '../types';
import {
  buildGoogleCalendarUrl,
  downloadAppointmentReceipt,
  downloadIcsFile,
  formatDateReadable,
  formatSourceLabel,
} from '../utils';
import { Modal } from './UI';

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
    `*${settings.clinicName} — Appointment Receipt*\n\n` +
      `Token / Serial No: ${tokenText}\n` +
      `Booking ID: ${appointment.id}\n` +
      `Patient: ${appointment.patientName}\n` +
      `Doctor: ${appointment.doctorName}\n` +
      `Date: ${formatDateReadable(appointment.date)}\n` +
      `Slot: ${appointment.timeSlot}\n` +
      `Room: ${roomText}\n` +
      `Fee: ${feeText}\n` +
      `Payment: ${paymentLine}\n\n` +
      `Note: कृपया पुराने इलाज का पर्चा व जाँच रिपोर्ट साथ लाएँ।\n` +
      `Ph: ${settings.phone}`
  );

  return (
    <Modal
      open={Boolean(appointment)}
      onClose={onClose}
      title="Appointment Receipt"
      subtitle="Official black & white printable token slip"
      maxWidth="max-w-xl"
    >
      <div className="space-y-4">
        {/* Crisp Official Black & White Receipt */}
        <div className="border-2 border-black bg-white p-5 text-black">
          {/* Letterhead */}
          <div className="border-b-2 border-black pb-3 text-center">
            <h3 className="text-xl font-extrabold uppercase tracking-wider text-black">
              {settings.clinicName}
            </h3>
            <p className="mt-0.5 text-[11px] italic text-neutral-700">
              &quot;A Complete Health Care&quot; • &quot;Your Health is our priority&quot;
            </p>
            <p className="mt-1 text-[10px] text-neutral-800">
              {settings.workingHours} | Ph: {settings.phone}
            </p>
          </div>

          {/* Slip Heading */}
          <div className="my-3 border border-black bg-neutral-100 py-1 text-center text-[11px] font-extrabold uppercase tracking-widest text-black">
            Appointment Receipt &amp; Queue Token Slip
          </div>

          {/* Token + Booking ID Row */}
          <div className="mb-3 grid grid-cols-2 gap-2.5">
            <div className="border border-black bg-black p-2.5 text-center text-white">
              <p className="text-[10px] font-bold uppercase tracking-wider opacity-85">
                Serial / Token No.
              </p>
              <p className="mt-0.5 text-2xl font-extrabold tracking-wide">{tokenText}</p>
            </div>
            <div className="border border-black bg-white p-2.5 text-center text-black">
              <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-600">
                Booking ID
              </p>
              <p className="mt-1.5 font-mono text-base font-extrabold">{appointment.id}</p>
            </div>
          </div>

          {/* Clean Bordered Details Table */}
          <table className="w-full border-collapse text-xs text-black">
            <tbody>
              {[
                ['Patient Name', appointment.patientName, true],
                ['Mobile Number', appointment.patientPhone, false],
                ['Doctor', `${appointment.doctorName} (${appointment.specialty})`, true],
                ['Chamber / Room', roomText, false],
                ['Date & Time', `${formatDateReadable(appointment.date)} • ${appointment.timeSlot}`, true],
                ['Reason / Notes', appointment.reason || 'General Consultation', false],
                ['Source', formatSourceLabel(appointment.source), false],
                ['Consultation Fee', feeText, true],
                ['Payment', paymentLine, false],
                ['Status', appointment.status, true],
              ].map(([label, value, bold]) => (
                <tr key={String(label)}>
                  <th className="w-[38%] border border-black bg-neutral-100 px-2.5 py-1.5 text-left text-[10px] font-bold uppercase tracking-wide text-black">
                    {label}
                  </th>
                  <td
                    className={`border border-black px-2.5 py-1.5 text-black ${
                      bold ? 'font-bold' : 'font-normal'
                    }`}
                  >
                    {value}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Hindi Note */}
          <div className="mt-3 border border-black bg-neutral-50 px-3 py-2 text-[11px] leading-snug text-black">
            <strong>महत्वपूर्ण सूचना (Note):</strong> कृपया बीमारी से जुड़े जाँच व पुराने इलाज का पर्चा / दवा यदि हो तो साथ में अवश्य लाएँ।
          </div>

          {/* Signature Footer */}
          <div className="mt-5 flex items-end justify-between border-t border-black pt-3 text-[10px] text-neutral-800">
            <span>Thank you for choosing {settings.clinicName}.</span>
            <span className="inline-block min-w-[130px] border-t border-black pt-1 text-center font-bold text-black">
              Authorized Receptionist
            </span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="no-print grid grid-cols-2 gap-2">
          <button type="button" onClick={() => window.print()} className="btn-primary py-2.5 text-xs">
            <Printer className="h-4 w-4" />
            Print / Save PDF
          </button>
          <button type="button" onClick={handleDownload} className="btn-secondary py-2.5 text-xs">
            <Download className="h-4 w-4" />
            Download Receipt
          </button>
          <a
            href={`https://wa.me/${whatsappTarget}?text=${whatsappMsg}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-900 shadow-sm transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:hover:bg-slate-700"
          >
            <MessageCircle className="h-4 w-4" />
            Share on WhatsApp
          </a>
          <a
            href={buildGoogleCalendarUrl(appointment, settings.address)}
            target="_blank"
            rel="noreferrer"
            className="btn-secondary py-2.5 text-xs"
          >
            <Calendar className="h-4 w-4" />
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
