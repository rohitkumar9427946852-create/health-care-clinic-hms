import React from 'react';
import { Clock, MapPin, Stethoscope, Users } from 'lucide-react';
import { useHMS } from '../store/HMSContext';
import { isRecordForPatient, todayIso } from '../utils';
import { Modal, StatusBadge } from './UI';

export const PatientTokenPopup: React.FC<{
  open: boolean;
  onClose: () => void;
  onBookNow?: () => void;
}> = ({ open, onClose, onBookNow }) => {
  const { currentUser, doctors, appointments } = useHMS();
  if (!open || !currentUser) return null;

  const today = todayIso();
  const myTodayApts = appointments
    .filter(
      (a) =>
        isRecordForPatient(a, currentUser) &&
        a.date === today &&
        (a.status === 'Confirmed' || a.status === 'Checked-In')
    )
    .sort((a, b) => (a.serialNo || 0) - (b.serialNo || 0));

  const myApt = myTodayApts[0];
  const doctor = myApt ? doctors.find((d) => d.id === myApt.doctorId) : undefined;

  const docQueue = myApt
    ? appointments
        .filter(
          (a) =>
            a.doctorId === myApt.doctorId &&
            a.date === today &&
            (a.status === 'Checked-In' || a.status === 'Confirmed')
        )
        .sort((a, b) => (a.serialNo || 0) - (b.serialNo || 0))
    : [];

  const nowServing = docQueue.find((a) => a.status === 'Checked-In') || docQueue[0];
  const myIndex = myApt ? docQueue.findIndex((a) => a.id === myApt.id) : -1;
  const aheadCount = myIndex > 0 ? myIndex : 0;
  const isMyTurn = Boolean(myApt && nowServing?.id === myApt.id);
  const estWaitMins = aheadCount * 10;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Live Token Status"
      subtitle="Real-time queue position for your visit today"
      maxWidth="max-w-md"
    >
      {myApt ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-brand-50 p-4 text-center ring-1 ring-brand-200 dark:bg-brand-950/40 dark:ring-brand-800">
              <p className="text-[10px] font-bold uppercase tracking-wider text-brand-700 dark:text-brand-300">
                Your Token
              </p>
              <p className="mt-1 font-mono text-4xl font-black text-brand-700 dark:text-brand-300">
                #{String(myApt.serialNo || 1).padStart(2, '0')}
              </p>
            </div>
            <div className="rounded-2xl bg-slate-50 p-4 text-center ring-1 ring-slate-200 dark:bg-slate-800/70 dark:ring-slate-700">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Now Serving
              </p>
              <p className="mt-1 font-mono text-4xl font-black text-slate-900 dark:text-white">
                {nowServing ? `#${String(nowServing.serialNo || 1).padStart(2, '0')}` : '—'}
              </p>
            </div>
          </div>

          <div
            className={`rounded-xl px-4 py-3 text-center text-sm font-bold ${
              isMyTurn
                ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:ring-emerald-800'
                : 'bg-amber-50 text-amber-800 ring-1 ring-amber-200 dark:bg-amber-950/40 dark:text-amber-200 dark:ring-amber-800'
            }`}
          >
            {isMyTurn ? (
              "It's your turn now! Please proceed to the chamber."
            ) : (
              <>
                <Users className="mr-1.5 inline h-4 w-4" />
                {aheadCount} patient{aheadCount === 1 ? '' : 's'} ahead of you
              </>
            )}
          </div>

          <div className="space-y-2 rounded-xl border border-slate-200 p-3.5 text-xs dark:border-slate-800">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-200">
                <Stethoscope className="h-3.5 w-3.5 text-brand-600" />
                {myApt.doctorName}
              </span>
              <StatusBadge status={doctor?.status || myApt.status} />
            </div>
            <p className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
              <MapPin className="h-3.5 w-3.5 text-slate-400" />
              {doctor?.room || 'Health Care Clinic'} • Slot: {myApt.timeSlot}
            </p>
            {!isMyTurn && (
              <p className="flex items-center gap-1.5 font-medium text-slate-600 dark:text-slate-300">
                <Clock className="h-3.5 w-3.5 text-brand-600" />
                Estimated wait: ~{estWaitMins} minutes
              </p>
            )}
          </div>

          <div className="flex justify-end">
            <button type="button" onClick={onClose} className="btn-primary w-full py-2.5 text-xs">
              Got It
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4 py-4 text-center">
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
            You have no active token scheduled for today.
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Book an appointment to get your live token number and real-time queue countdown.
          </p>
          <div className="flex justify-center gap-2 pt-1">
            <button type="button" onClick={onClose} className="btn-secondary text-xs">
              Close
            </button>
            {onBookNow && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onBookNow();
                }}
                className="btn-primary text-xs"
              >
                Book Appointment
              </button>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
};
