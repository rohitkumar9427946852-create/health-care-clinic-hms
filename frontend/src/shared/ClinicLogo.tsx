import React from 'react';
import { UserRole } from '../types';

/** Official fixed hospital/clinic identity used across every panel */
export const CLINIC_NAME = 'Health Care Clinic';
export const CLINIC_TAGLINE = 'A Complete Health Care';

export interface RolePanelMeta {
  label: string;
  shortLabel: string;
  pillClass: string;
  dotClass: string;
}

export function getRolePanelMeta(role?: UserRole | null): RolePanelMeta {
  switch (role) {
    case 'admin':
      return {
        label: 'Admin Panel',
        shortLabel: 'Admin',
        pillClass:
          'bg-rose-500/15 text-rose-700 ring-1 ring-rose-500/30 dark:bg-rose-500/20 dark:text-rose-200 dark:ring-rose-400/40',
        dotClass: 'bg-rose-500',
      };
    case 'doctor':
      return {
        label: 'Doctor Panel',
        shortLabel: 'Doctor',
        pillClass:
          'bg-emerald-500/15 text-emerald-700 ring-1 ring-emerald-500/30 dark:bg-emerald-500/20 dark:text-emerald-200 dark:ring-emerald-400/40',
        dotClass: 'bg-emerald-500',
      };
    case 'staff':
      return {
        label: 'Staff Panel',
        shortLabel: 'Staff',
        pillClass:
          'bg-violet-500/15 text-violet-700 ring-1 ring-violet-500/30 dark:bg-violet-500/20 dark:text-violet-200 dark:ring-violet-400/40',
        dotClass: 'bg-violet-500',
      };
    default:
      return {
        label: 'Patient Portal',
        shortLabel: 'Patient',
        pillClass:
          'bg-sky-500/15 text-sky-700 ring-1 ring-sky-500/30 dark:bg-sky-500/20 dark:text-sky-200 dark:ring-sky-400/40',
        dotClass: 'bg-sky-500',
      };
  }
}

interface ClinicLogoProps {
  size?: number;
  className?: string;
}

/**
 * Custom Health Care Clinic emblem:
 * Teal-to-emerald gradient shield-squircle with medical cross & subtle heartbeat pulse.
 */
export const ClinicLogo: React.FC<ClinicLogoProps> = ({ size = 36, className = '' }) => {
  const gradId = React.useId();
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 select-none ${className}`}
      role="img"
      aria-label="Health Care Clinic Logo"
    >
      <defs>
        <linearGradient id={gradId} x1="6" y1="4" x2="58" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0f766e" />
          <stop offset="55%" stopColor="#0d9488" />
          <stop offset="100%" stopColor="#10b981" />
        </linearGradient>
      </defs>
      {/* Rounded emblem frame */}
      <rect x="2" y="2" width="60" height="60" rx="16" fill={`url(#${gradId})`} />
      <rect x="5" y="5" width="54" height="54" rx="13" stroke="white" strokeOpacity="0.24" strokeWidth="1.5" />
      {/* Medical shield outline */}
      <path
        d="M32 11L49 17.5V31.5C49 42.3 41.9 50.1 32 53.5C22.1 50.1 15 42.3 15 31.5V17.5L32 11Z"
        fill="white"
        fillOpacity="0.16"
        stroke="white"
        strokeOpacity="0.55"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      {/* Crisp white medical cross */}
      <rect x="27.5" y="19" width="9" height="26" rx="2.5" fill="white" />
      <rect x="19" y="27.5" width="26" height="9" rx="2.5" fill="white" />
      {/* Subtle ECG heartbeat pulse running through center */}
      <path
        d="M19.5 32H25.5L28 27L31.5 37.5L35 28.5L37.2 32H44.5"
        stroke="#0f766e"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};
