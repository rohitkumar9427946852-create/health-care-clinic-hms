import React from 'react';
import { Activity, Clock, Facebook, Instagram, Mail, MapPin, MessageCircle, Phone, Youtube } from 'lucide-react';
import { useHMS } from '../store/HMSContext';
import { NavSection } from '../types';
import { getClinicMapUrl } from '../utils';

interface FooterProps {
  onNavigate?: (section: NavSection) => void;
  minimal?: boolean;
}

export const Footer: React.FC<FooterProps> = ({ onNavigate, minimal = false }) => {
  const { currentUser, settings } = useHMS();
  const role = currentUser?.role;
  const year = new Date().getFullYear();
  const mapUrl = getClinicMapUrl(settings.address, settings.mapUrl);
  const waDigits = (settings.whatsappNumber || '918269828203').replace(/\D/g, '');
  const waUrl = `https://wa.me/${waDigits.length === 10 ? `91${waDigits}` : waDigits}?text=${encodeURIComponent(
    `Hello ${settings.clinicName}, I would like to book an appointment.`
  )}`;

  const quickLinks: { id: NavSection; label: string }[] = !currentUser
    ? []
    : role === 'patient'
      ? [
          { id: 'dashboard', label: 'Dashboard' },
          { id: 'workspace', label: 'My Care & Doctors' },
          { id: 'appointments', label: 'My Visits & Receipts' },
          { id: 'reports', label: 'My Lab Reports' },
          { id: 'feedback', label: 'Feedback' },
          { id: 'profile', label: 'My Profile' },
        ]
      : role === 'doctor'
        ? [
            { id: 'dashboard', label: 'Dashboard' },
            { id: 'workspace', label: 'Duty, Salary & OT' },
            { id: 'appointments', label: 'My Patient Queue' },
            { id: 'reports', label: 'Patient Reports' },
            { id: 'feedback', label: 'My Reviews' },
            { id: 'profile', label: 'Doctor Profile' },
          ]
        : role === 'staff'
          ? [
              { id: 'dashboard', label: 'Dashboard' },
              { id: 'workspace', label: 'Attendance & Desk' },
              { id: 'appointments', label: 'Appointments' },
              { id: 'crm', label: 'Leads CRM' },
              { id: 'reports', label: 'Online Reports' },
              { id: 'automation', label: 'WhatsApp Bot' },
            ]
          : [
              { id: 'dashboard', label: 'Dashboard' },
              { id: 'workspace', label: 'Staff, Salary & OT' },
              { id: 'doctors', label: 'Doctors Directory' },
              { id: 'appointments', label: 'Appointments' },
              { id: 'crm', label: 'Leads CRM' },
              { id: 'profile', label: 'Clinic Settings' },
            ];

  return (
    <footer
      className={`no-print border-t border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900 ${
        minimal ? '' : 'mt-10 pb-20 lg:pb-0'
      }`}
    >
      <div className="mx-auto max-w-[1440px] px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {/* Column 1: Brand & Note */}
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white shadow-sm">
                <Activity className="h-5 w-5" />
              </div>
              <div>
                <p className="text-base font-extrabold leading-tight text-slate-900 dark:text-white">
                  {settings.clinicName}
                </p>
                <p className="text-[11px] font-medium text-brand-700 dark:text-brand-400">
                  &ldquo;A Complete Health Care&rdquo;
                </p>
              </div>
            </div>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Your Health is our priority. Safe, compassionate care with transparent appointments, online reports, and timely follow-ups.
            </p>
            <p className="rounded-xl border border-amber-200/80 bg-amber-50/70 px-3 py-2 text-[11px] leading-relaxed text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
              कृपया बीमारी से जुड़े जाँच व पुराने इलाज का पर्चा / दवा यदि हो तो साथ में अवश्य लाएँ।
            </p>
          </div>

          {/* Column 2: Quick Links */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
              {currentUser ? 'Quick Navigation' : 'Our Services'}
            </h3>
            {currentUser && onNavigate ? (
              <ul className="mt-3 space-y-2 text-xs">
                {quickLinks.map((link) => (
                  <li key={link.id}>
                    <button
                      type="button"
                      onClick={() => onNavigate(link.id)}
                      className="text-slate-600 transition hover:text-brand-600 dark:text-slate-400 dark:hover:text-brand-400"
                    >
                      {link.label}
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <ul className="mt-3 space-y-2 text-xs text-slate-600 dark:text-slate-400">
                <li>General Physician Consultation</li>
                <li>Neurotherapy &amp; Physiotherapy</li>
                <li>Online Appointment &amp; Token Slip</li>
                <li>Digital Lab Reports &amp; Follow-Ups</li>
                <li>WhatsApp Reminders &amp; Support</li>
              </ul>
            )}
          </div>

          {/* Column 3: Clinic Timings */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
              OPD Timings
            </h3>
            <div className="mt-3 space-y-2.5 text-xs text-slate-600 dark:text-slate-400">
              <div className="flex items-start gap-2">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-brand-600 dark:text-brand-400" />
                <div className="space-y-1">
                  <p>
                    <strong className="text-slate-800 dark:text-slate-200">Mon – Sat:</strong>
                  </p>
                  <p>Morning: 9:00 AM – 2:00 PM</p>
                  <p>Evening: 3:00 PM – 8:00 PM</p>
                  <p className="pt-1">
                    <strong className="text-slate-800 dark:text-slate-200">Sunday:</strong> 10:00 AM – 2:00 PM
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Column 4: Contact & Location */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
              Contact &amp; Location
            </h3>
            <div className="mt-3 space-y-2.5 text-xs text-slate-600 dark:text-slate-400">
              <a
                href="tel:+918269828203"
                className="flex items-center gap-2 transition hover:text-brand-600 dark:hover:text-brand-400"
              >
                <Phone className="h-4 w-4 shrink-0 text-brand-600 dark:text-brand-400" />
                <span>+91 82698 28203</span>
              </a>
              <a
                href="tel:+918871531901"
                className="flex items-center gap-2 transition hover:text-brand-600 dark:hover:text-brand-400"
              >
                <Phone className="h-4 w-4 shrink-0 text-brand-600 dark:text-brand-400" />
                <span>+91 88715 31901</span>
              </a>
              <a
                href={`mailto:${settings.email}`}
                className="flex items-center gap-2 transition hover:text-brand-600 dark:hover:text-brand-400"
              >
                <Mail className="h-4 w-4 shrink-0 text-brand-600 dark:text-brand-400" />
                <span className="truncate">{settings.email}</span>
              </a>
              <a
                href={mapUrl}
                target="_blank"
                rel="noreferrer"
                className="flex items-start gap-2 font-medium text-brand-700 transition hover:underline dark:text-brand-400"
              >
                <MapPin className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{settings.address} (Get Directions)</span>
              </a>
              <a
                href={waUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-1 inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-semibold text-white transition hover:bg-emerald-700"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                WhatsApp Helpline
              </a>

              {/* Social Media Links */}
              <div className="pt-2">
                <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Follow Us
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={settings.instagramUrl || 'https://www.instagram.com/'}
                    target="_blank"
                    rel="noreferrer"
                    aria-label="Instagram"
                    title="Instagram"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-pink-600 transition hover:border-pink-400 hover:bg-pink-50 dark:border-slate-700 dark:text-pink-400 dark:hover:bg-pink-950/40"
                  >
                    <Instagram className="h-4 w-4" />
                  </a>
                  <a
                    href={settings.facebookUrl || 'https://www.facebook.com/'}
                    target="_blank"
                    rel="noreferrer"
                    aria-label="Facebook"
                    title="Facebook"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-blue-600 transition hover:border-blue-400 hover:bg-blue-50 dark:border-slate-700 dark:text-blue-400 dark:hover:bg-blue-950/40"
                  >
                    <Facebook className="h-4 w-4" />
                  </a>
                  <a
                    href={settings.youtubeUrl || 'https://www.youtube.com/'}
                    target="_blank"
                    rel="noreferrer"
                    aria-label="YouTube"
                    title="YouTube"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-rose-600 transition hover:border-rose-400 hover:bg-rose-50 dark:border-slate-700 dark:text-rose-400 dark:hover:bg-rose-950/40"
                  >
                    <Youtube className="h-4 w-4" />
                  </a>
                  <a
                    href={waUrl}
                    target="_blank"
                    rel="noreferrer"
                    aria-label="WhatsApp"
                    title="WhatsApp"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-emerald-600 transition hover:border-emerald-400 hover:bg-emerald-50 dark:border-slate-700 dark:text-emerald-400 dark:hover:bg-emerald-950/40"
                  >
                    <MessageCircle className="h-4 w-4" />
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Copyright Bar */}
        <div className="mt-8 flex flex-col items-center justify-between gap-2 border-t border-slate-200 pt-5 text-[11px] text-slate-500 sm:flex-row dark:border-slate-800 dark:text-slate-400">
          <p>
            &copy; {year} <strong className="text-slate-700 dark:text-slate-300">{settings.clinicName}</strong>. All rights reserved.
          </p>
          <p>
            &ldquo;A Complete Health Care&rdquo; &bull; &ldquo;Your Health is our priority&rdquo;
          </p>
        </div>
      </div>
    </footer>
  );
};
