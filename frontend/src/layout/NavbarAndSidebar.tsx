import React, { useState } from 'react';
import {
  Bot,
  CalendarCheck2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  FileText,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareHeart,
  Moon,
  Pill,
  Receipt,
  Stethoscope,
  Sun,
  Tv,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { useHMS } from '../store/HMSContext';
import { NavSection } from '../types';
import { getGreetingName, getInitials, getUserUniqueId } from '../utils';
import { AutoTab } from '../pages/Automation';
import { Footer } from './Footer';
import { CLINIC_NAME, CLINIC_TAGLINE, ClinicLogo, getRolePanelMeta } from '../shared/ClinicLogo';

interface AppShellProps {
  activeSection: NavSection;
  onSelect: (section: NavSection) => void;
  onQuickBook: (doctorId?: string) => void;
  onOpenAutomationTab: (tab: AutoTab) => void;
  children: React.ReactNode;
}

interface NavGroup {
  group: string;
  items: {
    id: NavSection;
    label: string;
    shortLabel: string;
    icon: React.ReactNode;
    roles?: ('admin' | 'doctor' | 'patient' | 'staff')[];
  }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    group: 'Overview',
    items: [
      { id: 'dashboard', label: 'Dashboard', shortLabel: 'Dashboard', icon: <LayoutDashboard className="h-[18px] w-[18px]" /> },
      { id: 'workspace', label: 'My Workspace', shortLabel: 'Workspace', icon: <ClipboardList className="h-[18px] w-[18px]" /> },
      { id: 'doctors', label: 'Doctors Directory', shortLabel: 'Doctors', icon: <Stethoscope className="h-[18px] w-[18px]" /> },
      { id: 'appointments', label: 'Appointments', shortLabel: 'Appointments', icon: <CalendarCheck2 className="h-[18px] w-[18px]" /> },
      {
        id: 'tokens',
        label: 'Live Token',
        shortLabel: 'Live Token',
        icon: <Tv className="h-[18px] w-[18px]" />,
        roles: ['patient'],
      },
    ],
  },
  {
    group: 'Clinical & CRM',
    items: [
      {
        id: 'prescriptions',
        label: 'Prescriptions (Rx)',
        shortLabel: 'Rx',
        icon: <Pill className="h-[18px] w-[18px]" />,
        roles: ['doctor', 'staff', 'patient'],
      },
      {
        id: 'crm',
        label: 'Patients & Leads',
        shortLabel: 'Leads',
        icon: <Users className="h-[18px] w-[18px]" />,
        roles: ['admin', 'staff'],
      },
      { id: 'reports', label: 'Lab Reports', shortLabel: 'Lab Reports', icon: <FileText className="h-[18px] w-[18px]" /> },
      { id: 'history', label: 'Patient History', shortLabel: 'History', icon: <History className="h-[18px] w-[18px]" /> },
      {
        id: 'billing',
        label: 'Billing & Expenses',
        shortLabel: 'Billing',
        icon: <Receipt className="h-[18px] w-[18px]" />,
        roles: ['admin', 'staff'],
      },
      {
        id: 'feedback',
        label: 'Feedback & Reviews',
        shortLabel: 'Feedback',
        icon: <MessageSquareHeart className="h-[18px] w-[18px]" />,
        roles: ['admin', 'doctor', 'patient'],
      },
    ],
  },
  {
    group: 'System',
    items: [
      {
        id: 'automation',
        label: 'WhatsApp Hub',
        shortLabel: 'WhatsApp',
        icon: <Bot className="h-[18px] w-[18px]" />,
        roles: ['admin', 'staff'],
      },
      { id: 'profile', label: 'Profile & Settings', shortLabel: 'Settings', icon: <UserCog className="h-[18px] w-[18px]" /> },
    ],
  },
];

export const AppShell: React.FC<AppShellProps> = ({
  activeSection,
  onSelect,
  onQuickBook,
  onOpenAutomationTab,
  children,
}) => {
  const { currentUser, doctors, settings, darkMode, toggleDarkMode, logout } = useHMS();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [hoveredNav, setHoveredNav] = useState<NavSection | null>(null);

  const roleWorkspaceLabel =
    currentUser?.role === 'patient'
      ? { label: 'My Care & Doctors', shortLabel: 'My Care', mobileLabel: 'My Care' }
      : currentUser?.role === 'doctor'
        ? { label: 'My Duty, Salary & OT', shortLabel: 'Duty & OT', mobileLabel: 'Duty & OT' }
        : currentUser?.role === 'staff'
          ? { label: 'Attendance & Desk', shortLabel: 'Attendance', mobileLabel: 'Duty' }
          : { label: 'Intake, Staff & OT', shortLabel: 'Intake & Staff', mobileLabel: 'Intake' };

  const role = currentUser?.role || 'patient';
  const panelMeta = getRolePanelMeta(role);

  const getRoleLabel = (id: NavSection, fallback: { label: string; shortLabel: string }) => {
    if (id === 'workspace') {
      if (role === 'patient') return { label: 'My Care & Doctors', shortLabel: 'My Care' };
      if (role === 'doctor') return { label: 'My Duty, Salary & OT', shortLabel: 'Duty & OT' };
      if (role === 'staff') return { label: 'Attendance & Desk', shortLabel: 'Attendance' };
      return { label: 'Intake, Staff & OT', shortLabel: 'Intake & Staff' };
    }
    if (id === 'appointments') {
      if (role === 'patient') return { label: 'My Appointments', shortLabel: 'My Visits' };
      if (role === 'doctor') return { label: 'My Patient Queue', shortLabel: 'My Patients' };
      return fallback;
    }
    if (id === 'reports') {
      if (role === 'patient') return { label: 'My Lab Reports', shortLabel: 'My Reports' };
      return { label: 'Lab Reports', shortLabel: 'Lab Reports' };
    }
    if (id === 'history') {
      if (role === 'patient') return { label: 'My Health History', shortLabel: 'My History' };
      return { label: 'Patient History', shortLabel: 'History' };
    }
    if (id === 'prescriptions') {
      if (role === 'patient') return { label: 'My Prescriptions', shortLabel: 'My Rx' };
      return { label: 'Prescriptions (Rx)', shortLabel: 'Rx' };
    }
    if (id === 'tokens') {
      return { label: 'My Live Token', shortLabel: 'Live Token' };
    }
    if (id === 'billing') {
      return { label: 'Billing & Expenses', shortLabel: 'Billing' };
    }
    if (id === 'feedback') {
      if (role === 'doctor') return { label: 'My Patient Reviews', shortLabel: 'My Reviews' };
      return fallback;
    }
    if (id === 'profile') {
      if (role === 'patient') return { label: 'My Profile & Medical Info', shortLabel: 'My Profile' };
      if (role === 'doctor') return { label: 'Doctor Profile & Password', shortLabel: 'Profile' };
      return fallback;
    }
    return fallback;
  };

  const getGroupLabel = (group: string) => {
    if (group === 'Overview') {
      if (role === 'patient') return 'Patient Portal';
      if (role === 'doctor') return 'Doctor Console';
      if (role === 'staff') return 'Front Desk';
      return 'Clinic Overview';
    }
    if (group === 'Clinical & CRM') {
      if (role === 'patient') return 'Records & Feedback';
      if (role === 'doctor') return 'Clinical Records';
      if (role === 'staff') return 'Desk & Leads';
      return 'Clinical & CRM';
    }
    return role === 'admin' ? 'Owner Controls' : 'Account';
  };

  const visibleGroups = NAV_GROUPS.map((g) => ({
    ...g,
    group: getGroupLabel(g.group),
    items: g.items
      .filter((item) => !item.roles || (currentUser && item.roles.includes(currentUser.role)))
      .map((item) => {
        const custom = getRoleLabel(item.id, { label: item.label, shortLabel: item.shortLabel });
        return { ...item, label: custom.label, shortLabel: custom.shortLabel };
      }),
  })).filter((g) => g.items.length > 0);

  const allItems = visibleGroups.flatMap((g) => g.items);
  const currentItem = allItems.find((i) => i.id === activeSection);

  const getDropdownItems = (id: NavSection): { label: string; sub?: string; onClick: () => void }[] => {
    switch (id) {
      case 'workspace':
        if (currentUser?.role === 'patient') {
          return [
            { label: 'My Appointments', sub: 'Token & receipt status', onClick: () => onSelect('workspace') },
            { label: 'Doctors Panel', sub: 'View & book doctors', onClick: () => onSelect('doctors') },
            { label: 'Online Reports', sub: 'View & download', onClick: () => onSelect('reports') },
          ];
        }
        if (currentUser?.role === 'doctor') {
          return [
            { label: 'Assigned Patients', sub: 'Queue & statuses', onClick: () => onSelect('workspace') },
            { label: 'OT & Procedures', sub: 'Scheduled cases', onClick: () => onSelect('workspace') },
            { label: 'Salary & Attendance', sub: 'Payslip & check-in', onClick: () => onSelect('workspace') },
          ];
        }
        if (currentUser?.role === 'staff') {
          return [
            { label: 'Check-In & Timings', sub: 'Daily attendance log', onClick: () => onSelect('workspace') },
            { label: 'Assigned Patients', sub: 'Front desk queue', onClick: () => onSelect('workspace') },
          ];
        }
        return [
          { label: 'Payment Verification', sub: 'Cash & Online UPI', onClick: () => onSelect('workspace') },
          { label: 'Staff Attendance', sub: 'Doctors & front desk', onClick: () => onSelect('workspace') },
          { label: 'Salary & Payroll', sub: 'Edit & payslips', onClick: () => onSelect('workspace') },
          { label: 'OT / Procedure Board', sub: 'Schedule & rooms', onClick: () => onSelect('workspace') },
        ];
      case 'dashboard': {
        const items: { label: string; sub?: string; onClick: () => void }[] = [
          { label: 'Overview & KPIs', sub: role === 'doctor' ? 'My personal snapshot' : 'Live clinic snapshot', onClick: () => onSelect('dashboard') },
          { label: 'New Appointment', sub: 'Pick doctor & time slot', onClick: () => onQuickBook() },
        ];
        if (role === 'admin' || role === 'staff') {
          items.push({ label: 'WhatsApp Bot', sub: '24/7 booking simulator', onClick: () => onOpenAutomationTab('simulator') });
        } else {
          items.push({ label: role === 'patient' ? 'My Care & Helpline' : 'My Duty, Salary & OT', sub: 'Role workspace', onClick: () => onSelect('workspace') });
        }
        return items;
      }
      case 'doctors':
        return [
          ...doctors.map((d) => ({
            label: d.name,
            sub: `${d.specialty} • Book`,
            onClick: () => onQuickBook(d.id),
          })),
          { label: 'View All Doctors', sub: 'Degrees, fees & slots', onClick: () => onSelect('doctors') },
        ];
      case 'appointments':
        return [
          { label: 'All Appointments', sub: 'Queue & calendar sync', onClick: () => onSelect('appointments') },
          { label: 'Book New Slot', sub: 'Syncs with Google Calendar', onClick: () => onQuickBook() },
          { label: 'Reminder Templates', sub: '24h, 2h & follow-up', onClick: () => onOpenAutomationTab('templates') },
        ];
      case 'prescriptions':
        return [
          { label: 'Digital Rx List', sub: 'View & print B&W Rx', onClick: () => onSelect('prescriptions') },
          { label: 'Follow-Ups Due', sub: '7-day recall reminders', onClick: () => onSelect('prescriptions') },
        ];
      case 'tokens':
        return [{ label: 'Waiting Lounge Board', sub: 'TV Fullscreen mode', onClick: () => onSelect('tokens') }];
      case 'billing':
        return [
          { label: 'OPD / Lab Invoices', sub: 'Create & print bills', onClick: () => onSelect('billing') },
          { label: 'Daily Expenses', sub: 'Net profit ledger', onClick: () => onSelect('billing') },
        ];
      case 'crm':
        return [
          { label: 'All Leads (Sheet View)', sub: 'Instagram, Web & WhatsApp', onClick: () => onSelect('crm') },
          { label: 'WhatsApp Templates', sub: 'Quick reply messages', onClick: () => onOpenAutomationTab('templates') },
        ];
      case 'reports':
        return [
          { label: 'All Online Reports', sub: 'Lab results & Rx', onClick: () => onSelect('reports') },
          { label: 'Report Alert Template', sub: 'WhatsApp notification', onClick: () => onOpenAutomationTab('templates') },
        ];
      case 'history':
        return [
          {
            label: role === 'patient' ? 'My Full Timeline' : 'Patient Timeline',
            sub: 'Visits, Rx, labs & bills',
            onClick: () => onSelect('history'),
          },
          {
            label: 'Print / Share Summary',
            sub: 'Show to any doctor',
            onClick: () => onSelect('history'),
          },
        ];
      case 'feedback':
        return [
          { label: 'Reviews & Ratings', sub: 'Patient feedback feed', onClick: () => onSelect('feedback') },
          { label: 'Google Review Flow', sub: 'Post-visit automation', onClick: () => onOpenAutomationTab('workflows') },
        ];
      case 'automation':
        return [
          { label: '24/7 WhatsApp Bot', sub: 'Interactive simulator', onClick: () => onOpenAutomationTab('simulator') },
          { label: 'Active Reminders & Logs', sub: 'Toggle rules & status', onClick: () => onOpenAutomationTab('workflows') },
          { label: 'WhatsApp Templates', sub: 'Copy-ready messages', onClick: () => onOpenAutomationTab('templates') },
          { label: 'Help & Fixes', sub: 'Troubleshooting', onClick: () => onOpenAutomationTab('errors') },
        ];
      case 'profile':
        return [
          { label: 'Profile & Settings', sub: 'Saved details & config', onClick: () => onSelect('profile') },
          { label: darkMode ? 'Light Mode' : 'Dark Mode', sub: 'Switch appearance', onClick: toggleDarkMode },
          { label: 'Sign Out', sub: 'Return to login', onClick: () => { setHoveredNav(null); logout(); } },
        ];
    }
  };

  const renderSidebarContent = (isMobile = false) => (
    <div className="flex h-full flex-col">
      {/* Brand Header */}
      <div
        className={`flex h-16 items-center border-b border-slate-200/80 dark:border-slate-800 ${
          collapsed && !isMobile ? 'justify-center px-2' : 'justify-between px-4'
        }`}
      >
        {(!collapsed || isMobile) && (
          <div className="flex min-w-0 items-center gap-2.5 overflow-hidden">
            <ClinicLogo size={36} className="shadow-sm" />
            <div className="min-w-0">
              <p className="truncate text-sm font-extrabold leading-tight tracking-tight text-slate-900 dark:text-white">
                {CLINIC_NAME}
              </p>
              <span
                className={`mt-0.5 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold leading-none ${panelMeta.pillClass}`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${panelMeta.dotClass}`} />
                {panelMeta.label}
              </span>
            </div>
          </div>
        )}
        {isMobile ? (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
            aria-label="Close menu"
          >
            <X className="h-5 w-5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 lg:flex dark:hover:bg-slate-800 dark:hover:text-slate-200"
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight className="h-5 w-5" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        )}
      </div>

      {/* Clean Grouped Navigation */}
      <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
        {visibleGroups.map((group) => (
          <div key={group.group}>
            {(!collapsed || isMobile) && (
              <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                {group.group}
              </p>
            )}
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const active = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelect(item.id);
                      setMobileOpen(false);
                    }}
                    title={collapsed && !isMobile ? item.label : undefined}
                    className={`relative flex w-full items-center rounded-lg py-2.5 text-left text-[13px] font-medium transition-colors ${
                      collapsed && !isMobile ? 'justify-center px-0' : 'gap-3 px-3'
                    } ${
                      active
                        ? 'bg-brand-50 font-semibold text-brand-700 dark:bg-brand-900/30 dark:text-brand-300'
                        : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100'
                    }`}
                  >
                    {active && (
                      <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-brand-600 dark:bg-brand-400" />
                    )}
                    <span className={`shrink-0 ${active ? 'text-brand-600 dark:text-brand-400' : 'text-slate-400 dark:text-slate-500'}`}>
                      {item.icon}
                    </span>
                    {(!collapsed || isMobile) && <span className="truncate">{item.label}</span>}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Signed-in User Footer */}
      <div className="border-t border-slate-200/80 p-3 dark:border-slate-800">
        <button
          type="button"
          onClick={() => {
            onSelect('profile');
            setMobileOpen(false);
          }}
          className={`flex w-full items-center rounded-lg p-2 text-left transition hover:bg-slate-100/80 dark:hover:bg-slate-800/70 ${
            collapsed && !isMobile ? 'justify-center' : 'gap-2.5'
          }`}
        >
          <div
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white ${
              currentUser?.avatarColor || 'bg-brand-600'
            }`}
          >
            {getInitials(currentUser?.name)}
          </div>
          {(!collapsed || isMobile) && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">{currentUser?.name}</p>
              <p className="truncate text-[11px] capitalize text-slate-500 dark:text-slate-400">
                {currentUser?.role} • <span className="font-mono font-semibold text-brand-700 dark:text-brand-300">{getUserUniqueId(currentUser)}</span>
              </p>
            </div>
          )}
        </button>
        <button
          type="button"
          onClick={logout}
          className="mt-1 flex w-full items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-slate-500 transition hover:bg-rose-50 hover:text-rose-600 dark:text-slate-400 dark:hover:bg-rose-950/40 dark:hover:text-rose-300"
        >
          <LogOut className="h-3.5 w-3.5" />
          {(!collapsed || isMobile) && <span>Sign Out</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50/70 dark:bg-slate-950">
      {/* Desktop Sidebar */}
      <aside
        className={`no-print fixed inset-y-0 left-0 z-30 hidden border-r border-slate-200/80 bg-white transition-all duration-200 lg:block dark:border-slate-800 dark:bg-slate-900 ${
          collapsed ? 'w-[72px]' : 'w-[248px]'
        }`}
      >
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile Slide-in Drawer */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-40 flex lg:hidden">
          <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-10 w-[268px] max-w-[84vw] bg-white shadow-2xl dark:bg-slate-900">
            {renderSidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className={`flex min-h-screen flex-col transition-all duration-200 ${collapsed ? 'lg:pl-[72px]' : 'lg:pl-[248px]'}`}>
        {/* Clean Standard Top Navbar */}
        <header className="no-print sticky top-0 z-20 border-b border-slate-200/80 bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95">
          {/* Primary Header Row */}
          <div className="flex h-14 items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 lg:hidden dark:text-slate-400 dark:hover:bg-slate-800"
                aria-label="Open menu"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="flex min-w-0 items-center gap-2.5 text-sm">
                <ClinicLogo size={36} className={`shadow-sm ${collapsed ? '' : 'lg:hidden'}`} />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate text-base font-extrabold leading-tight tracking-tight text-slate-900 sm:text-lg dark:text-white">
                      {CLINIC_NAME}
                    </p>
                    <span
                      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${panelMeta.pillClass}`}
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${panelMeta.dotClass}`} />
                      {panelMeta.label}
                    </span>
                  </div>
                  <p className="truncate text-[11px] font-medium leading-tight text-slate-500 dark:text-slate-400">
                    {activeSection === 'dashboard'
                      ? `${CLINIC_TAGLINE} • ${settings.workingHours}`
                      : `${currentItem?.label} • ${settings.workingHours}`}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2.5">
              <button
                type="button"
                onClick={toggleDarkMode}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
                aria-label="Toggle theme"
                title={darkMode ? 'Light mode' : 'Dark mode'}
              >
                {darkMode ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
              </button>

              <button
                type="button"
                onClick={() => onSelect('profile')}
                className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white py-1 pl-1 pr-3 text-xs font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <span className={`flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold text-white ${currentUser?.avatarColor || 'bg-brand-600'}`}>
                  {getInitials(currentUser?.name)}
                </span>
                <span className="hidden whitespace-nowrap sm:inline">{getGreetingName(currentUser?.name)}</span>
              </button>
            </div>
          </div>

          {/* Standard Underline Horizontal Navigation Bar with Hover Dropdowns */}
          <nav
            aria-label="Section navigation"
            className="hidden h-11 items-center gap-0.5 overflow-x-auto border-t border-slate-100 px-3 sm:flex sm:px-5 xl:overflow-visible xl:px-8 dark:border-slate-800/80"
          >
            {allItems.map((item, idx) => {
              const active = activeSection === item.id;
              const isOpen = hoveredNav === item.id;
              const alignRight = idx >= allItems.length - 2;
              const dropdownLinks = getDropdownItems(item.id);
              return (
                <div
                  key={item.id}
                  className="relative flex h-full shrink-0 items-center"
                  onMouseEnter={() => setHoveredNav(item.id)}
                  onMouseLeave={() => setHoveredNav(null)}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelect(item.id);
                      setHoveredNav(null);
                    }}
                    className={`relative flex h-full items-center gap-0.5 whitespace-nowrap px-1.5 text-[11.5px] transition-colors xl:px-2.5 xl:text-[12.5px] ${
                      active
                        ? 'font-semibold text-brand-700 dark:text-brand-300'
                        : 'font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                    }`}
                  >
                    <span>{item.shortLabel}</span>
                    <ChevronDown
                      className={`hidden h-3 w-3 opacity-50 transition-transform duration-150 lg:inline ${
                        isOpen ? 'rotate-180 opacity-90' : ''
                      }`}
                    />
                    {/* Clean bottom underline indicator */}
                    <span
                      className={`absolute bottom-0 left-2 right-2 h-[2px] rounded-full transition-all duration-150 ${
                        active
                          ? 'bg-brand-600 dark:bg-brand-400'
                          : isOpen
                            ? 'bg-slate-300 dark:bg-slate-600'
                            : 'bg-transparent'
                      }`}
                    />
                  </button>

                  {/* Clean Floating Hover Dropdown (Desktop) */}
                  <div
                    className={`hidden lg:block absolute top-full z-40 w-60 pt-1.5 transition-all duration-150 ${
                      alignRight ? 'right-0' : 'left-0'
                    } ${
                      isOpen
                        ? 'pointer-events-auto translate-y-0 opacity-100'
                        : 'pointer-events-none -translate-y-1 opacity-0'
                    }`}
                  >
                    <div className="rounded-xl border border-slate-200/90 bg-white p-1.5 shadow-lg shadow-slate-900/10 dark:border-slate-700 dark:bg-slate-900 dark:shadow-black/40">
                      <p className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        {item.label}
                      </p>
                      {dropdownLinks.map((sub) => (
                        <button
                          key={sub.label}
                          type="button"
                          onClick={() => {
                            sub.onClick();
                            setHoveredNav(null);
                          }}
                          className="flex w-full flex-col rounded-lg px-3 py-2 text-left transition hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                          <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                            {sub.label}
                          </span>
                          {sub.sub && (
                            <span className="text-[11px] text-slate-500 dark:text-slate-400">
                              {sub.sub}
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })}
          </nav>
        </header>

        {/* Page Container */}
        <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 pb-8 sm:p-6 lg:p-8">
          {children}
        </main>

        {/* Complete Responsive Clinic Footer */}
        <Footer onNavigate={onSelect} />

        {/* Mobile Bottom Navigation Bar */}
        <nav
          aria-label="Mobile navigation"
          className="no-print fixed bottom-0 left-0 right-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur-lg lg:hidden dark:border-slate-800 dark:bg-slate-900/95"
          style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
        >
          <div className="grid grid-cols-5">
            {(
              [
                { id: 'dashboard' as NavSection, label: 'Home', icon: <LayoutDashboard className="h-5 w-5" /> },
                { id: 'workspace' as NavSection, label: roleWorkspaceLabel.mobileLabel, icon: <ClipboardList className="h-5 w-5" /> },
                { id: 'appointments' as NavSection, label: 'Visits', icon: <CalendarCheck2 className="h-5 w-5" /> },
                { id: 'reports' as NavSection, label: 'Reports', icon: <FileText className="h-5 w-5" /> },
              ] as const
            ).map((tab) => {
              const active = activeSection === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onSelect(tab.id)}
                  className={`flex flex-col items-center justify-center gap-1 py-2.5 text-[10px] font-medium transition ${
                    active ? 'font-semibold text-brand-600 dark:text-brand-400' : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <span className={`rounded-lg px-2.5 py-0.5 ${active ? 'bg-brand-50 dark:bg-brand-900/40' : ''}`}>
                    {tab.icon}
                  </span>
                  <span>{tab.label}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="flex flex-col items-center justify-center gap-1 py-2.5 text-[10px] font-medium text-slate-500 dark:text-slate-400"
              aria-label="Open full menu"
            >
              <span className="px-2.5 py-0.5">
                <Menu className="h-5 w-5" />
              </span>
              <span>More</span>
            </button>
          </div>
        </nav>
      </div>
    </div>
  );
};
