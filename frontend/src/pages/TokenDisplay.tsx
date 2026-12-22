import React, { useEffect, useState } from 'react';
import { Activity, Clock, Maximize2, Minimize2 } from 'lucide-react';
import { useHMS } from '../store/HMSContext';
import { todayIso } from '../utils';
import { SectionHeader, StatusBadge } from '../shared/UI';

export const TokenDisplayView: React.FC = () => {
  const { doctors, appointments, settings } = useHMS();
  const [clock, setClock] = useState(new Date());
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const timer = window.setInterval(() => setClock(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen?.().catch(() => {});
      setIsFullscreen(false);
    }
  };

  const today = todayIso();

  return (
    <div className="space-y-6">
      <SectionHeader
        badge="WAITING LOUNGE LIVE DISPLAY"
        title="Live Token & Queue Board"
        description="Display this screen on a clinic TV or tablet so patients can easily watch their token number and chamber."
        actions={
          <button type="button" onClick={toggleFullscreen} className="btn-primary">
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            {isFullscreen ? 'Exit Fullscreen' : 'TV Fullscreen Mode'}
          </button>
        }
      />

      {/* Live Digital Clinic Clock Bar */}
      <div className="flex flex-col items-center justify-between gap-3 rounded-2xl bg-gradient-to-r from-slate-900 via-brand-900 to-slate-900 px-6 py-4 text-white shadow-lg sm:flex-row">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-500 text-white">
            <Activity className="h-6 w-6" />
          </div>
          <div>
            <h2 className="text-xl font-extrabold tracking-tight">{settings.clinicName}</h2>
            <p className="text-xs text-brand-200">{settings.workingHours}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 font-mono text-2xl font-extrabold tracking-widest">
          <Clock className="h-5 w-5 text-brand-300" />
          {clock.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true })}
        </div>
      </div>

      {/* Doctor Queue Boards */}
      <div className="grid gap-5 lg:grid-cols-3">
        {doctors.map((doc) => {
          const docQueue = appointments
            .filter(
              (a) =>
                a.doctorId === doc.id &&
                a.date === today &&
                (a.status === 'Checked-In' || a.status === 'Confirmed')
            )
            .sort((a, b) => (a.serialNo || 0) - (b.serialNo || 0));

          const nowServing = docQueue.find((a) => a.status === 'Checked-In') || docQueue[0];
          const waiting = docQueue.filter((a) => a.id !== nowServing?.id);

          return (
            <div key={doc.id} className="card overflow-hidden border-2 border-slate-200 dark:border-slate-700">
              <div className="flex items-start justify-between gap-2 border-b border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/60">
                <div>
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-white">{doc.name}</h3>
                  <p className="text-xs font-medium text-brand-700 dark:text-brand-400">{doc.room}</p>
                </div>
                <StatusBadge status={doc.status} />
              </div>

              {/* Now Serving Big Number */}
              <div className="bg-brand-50/70 p-6 text-center dark:bg-brand-950/35">
                <p className="text-xs font-bold uppercase tracking-widest text-brand-700 dark:text-brand-300">
                  Now Serving
                </p>
                {nowServing ? (
                  <>
                    <p className="mt-1 font-mono text-6xl font-black tracking-tight text-brand-700 dark:text-brand-300">
                      #{String(nowServing.serialNo || 1).padStart(2, '0')}
                    </p>
                    <p className="mt-2 truncate text-base font-bold text-slate-900 dark:text-white">
                      {nowServing.patientName}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{nowServing.timeSlot}</p>
                  </>
                ) : (
                  <p className="py-6 text-lg font-bold text-slate-400">No Active Token</p>
                )}
              </div>

              {/* Waiting Next */}
              <div className="p-4">
                <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Up Next ({waiting.length} waiting)
                </p>
                {waiting.length ? (
                  <div className="space-y-2">
                    {waiting.slice(0, 5).map((w) => (
                      <div
                        key={w.id}
                        className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs dark:bg-slate-800/70"
                      >
                        <span className="font-mono font-extrabold text-slate-900 dark:text-white">
                          #{String(w.serialNo || 1).padStart(2, '0')}
                        </span>
                        <span className="truncate px-2 font-semibold text-slate-700 dark:text-slate-300">
                          {w.patientName}
                        </span>
                        <span className="shrink-0 text-slate-400">{w.timeSlot}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-400">Queue is currently empty.</p>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <p className="rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-center text-xs font-medium text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
        कृपया अपना टोकन नंबर आने पर चैंबर में जाएँ • पुराने इलाज का पर्चा व जाँच रिपोर्ट साथ में अवश्य रखें।
      </p>
    </div>
  );
};
