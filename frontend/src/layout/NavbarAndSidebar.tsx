import React, { useState } from 'react';
import {
  Activity,
  Bot,
  CalendarCheck2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareHeart,
  Moon,
  Stethoscope,
  Sun,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { useHMS } from '../store/HMSContext';
import { NavSection } from '../types';
import { getGreetingName, getInitials } from '../utils';
import { AutoTab } from '../pages/Automation';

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
    hint: string;
    icon: React.ReactNode;
    roles?: ('admin' | 'doctor' | 'patient' | 'staff')[];
  }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    group: 'Core Portal',
    items: [
      { id: 'dashboard', label: 'Dashboard', hint: 'Overview & KPIs', icon: <LayoutDashboard className="h-4 w-4" /> },
      { id: 'doctors', label: 'Doctors Directory', hint: 'All specialists & fees', icon: <Stethoscope className="h-4 w-4" /> },
      { id: 'appointments', label: 'Appointments', hint: 'Booking & reminders', icon: <CalendarCheck2 className="h-4 w-4" /> },
    ],
  },
  {
    group: 'Records & Care',
    items: [
      {
        id: 'crm',
        label: 'Patients & Leads CRM',
        hint: 'Instagram, Web & Sheets',
        icon: <Users className="h-4 w-4" />,
        roles: ['admin', 'staff', 'doctor'],
      },
      { id: 'reports', label: 'Online Reports', hint: 'Lab results & Rx', icon: <FileText className="h-4 w-4" /> },
      { id: 'feedback', label: 'Feedback & Reviews', hint: 'Ratings & Google links', icon: <MessageSquareHeart className="h-4 w-4" /> },
    ],
  },
  {
    group: 'Automation & Account',
    items: [
      { id: 'automation', label: 'WhatsApp & n8n', hint: 'Bot, templates & fixes', icon: <Bot className="h-4 w-4" /> },
      { id: 'profile', label: 'Profile & Settings', hint: 'Saved details & config', icon: <UserCog className="h-4 w-4" /> },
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

  const visibleGroups = NAV_GROUPS.map((g) => ({
    ...g,
    items: g.items.filter((item) => !item.roles || (currentUser && item.roles.includes(currentUser.role))),
  })).filter((g) => g.items.length > 0);

  const currentItem = NAV_GROUPS.flatMap((g) => g.items).find((i) => i.id === activeSection);

  const renderSidebarContent = (isMobile = false) => (
    <div className="flex h-full flex-col">
      {/* Brand Header */}
      <div className="flex h-16 items-center justify-between border-b border-slate-200 px-4 dark:border-slate-800">
        <div className="flex items-center gap-2.5 overflow-hidden">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white shadow-sm">
            <Activity className="h-5 w-5" />
          </div>
          {(!collapsed || isMobile) && (
            <div className="min-w-0">
              <p className="truncate text-sm font-extrabold leading-tight text-slate-900 dark:text-white">
                Health Care Clinic
              </p>
              <p className="truncate text-[10px] font-medium text-slate-400">A Complete Health Care</p>
            </div>
          )}
        </div>
        {isMobile ? (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            className="hidden rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 lg:flex dark:hover:bg-slate-800 dark:hover:text-slate-200"
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        )}
      </div>

      {/* Grouped Navigation */}
      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {visibleGroups.map((group) => (
          <div key={group.group}>
            {(!collapsed || isMobile) && (
              <p className="mb-1.5 px-3 text-[10px] font-bold uppercase tracking-widest text-slate-400 dark:text-slate-500">
                {group.group}
              </p>
            )}
            <div className="space-y-1">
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
                    title={collapsed && !isMobile ? `${item.label} — ${item.hint}` : undefined}
                    className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition ${
                      active
                        ? 'bg-brand-600 text-white shadow-sm'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
                    }`}
                  >
                    <span className="shrink-0">{item.icon}</span>
                    {(!collapsed || isMobile) && (
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-bold leading-tight">{item.label}</span>
                        <span
                          className={`block truncate text-[10px] ${
                            active ? 'text-brand-100' : 'text-slate-400 dark:text-slate-500'
                          }`}
                        >
                          {item.hint}
                        </span>
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Signed-in User Footer */}
      <div className="border-t border-slate-200 p-3 dark:border-slate-800">
        <div className="flex items-center gap-2.5 rounded-xl bg-slate-50 p-2.5 dark:bg-slate-800/60">
          <div
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-bold text-white ${
              currentUser?.avatarColor || 'bg-brand-600'
            }`}
          >
            {(currentUser?.name ? getInitials(currentUser.name) : 'U')}
          </div>
          {(!collapsed || isMobile) && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-bold text-slate-900 dark:text-white">{currentUser?.name}</p>
              <p className="truncate text-[10px] font-semibold uppercase tracking-wide text-brand-700 dark:text-brand-400">
                {currentUser?.role}
              </p>
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={logout}
          className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 py-2 text-xs font-semibold text-slate-600 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-rose-950/40 dark:hover:text-rose-300"
        >
          <LogOut className="h-3.5 w-3.5" />
          {(!collapsed || isMobile) && <span>Switch Account / Logout</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      {/* Desktop Sidebar */}
      <aside
        className={`no-print fixed inset-y-0 left-0 z-30 hidden border-r border-slate-200 bg-white transition-all duration-200 lg:block dark:border-slate-800 dark:bg-slate-900 ${
          collapsed ? 'w-[76px]' : 'w-[264px]'
        }`}
      >
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-40 flex lg:hidden">
          <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-10 w-[272px] max-w-[85vw] bg-white shadow-2xl dark:bg-slate-900">
            {renderSidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className={`flex min-h-screen flex-col transition-all duration-200 ${collapsed ? 'lg:pl-[76px]' : 'lg:pl-[264px]'}`}>
        {/* Top Bar + Section Navbar */}
        <header className="no-print sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95">
          <div className="flex h-14 items-center justify-between gap-4 px-4 sm:px-6">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="rounded-xl p-2 text-slate-600 hover:bg-slate-100 lg:hidden dark:text-slate-300 dark:hover:bg-slate-800"
                aria-label="Open menu"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400">
                  <span className="truncate font-semibold text-slate-700 dark:text-slate-200">{settings.clinicName}</span>
                  <span>/</span>
                  <span className="font-semibold text-brand-700 dark:text-brand-400">
                    {currentItem?.label}
                  </span>
                </div>
                <p className="hidden truncate text-[11px] text-slate-500 sm:block dark:text-slate-400">
                  {settings.workingHours}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="hidden rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-700 md:inline-flex md:items-center md:gap-1.5 dark:bg-emerald-900/30 dark:text-emerald-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                24/7 WhatsApp Bot Ready
              </span>
              <button
                type="button"
                onClick={toggleDarkMode}
                className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                aria-label="Toggle theme"
                title="Toggle light/dark mode"
              >
                {darkMode ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={() => onSelect('profile')}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <span className={`flex h-6 w-6 items-center justify-center rounded-lg text-[10px] font-bold text-white ${currentUser?.avatarColor || 'bg-brand-600'}`}>
                  {getInitials(currentUser?.name)}
                </span>
                <span className="hidden whitespace-nowrap sm:inline">{getGreetingName(currentUser?.name)}</span>
              </button>
            </div>
          </div>

          {/* Top Horizontal Sections Navbar with Hover Dropdowns (Tablet & Desktop) */}
          <nav
            aria-label="Portal sections"
            className="hidden items-center gap-0.5 overflow-x-auto border-t border-slate-100 px-3 py-2 sm:flex sm:px-5 lg:gap-1 lg:overflow-visible dark:border-slate-800/80"
          >
            {(() => {
              const allItems = visibleGroups.flatMap((g) => g.items);
              const shortLabel: Record<NavSection, string> = {
                dashboard: 'Dashboard',
                doctors: 'Doctors',
                appointments: 'Appointments',
                crm: 'CRM',
                reports: 'Reports',
                feedback: 'Feedback',
                automation: 'Automation',
                profile: 'Profile',
              };

              const getDropdownItems = (
                id: NavSection
              ): { label: string; sub?: string; onClick: () => void }[] => {
                switch (id) {
                  case 'dashboard':
                    return [
                      { label: 'Overview & KPIs', sub: 'Live clinic snapshot', onClick: () => onSelect('dashboard') },
                      { label: 'Book Appointment', sub: 'Pick doctor & time slot', onClick: () => onQuickBook() },
                      { label: 'Open WhatsApp Bot', sub: '24/7 slot simulator', onClick: () => onOpenAutomationTab('simulator') },
                    ];
                  case 'doctors':
                    return [
                      ...doctors.map((d) => ({
                        label: d.name,
                        sub: `${d.specialty} • Book slot`,
                        onClick: () => onQuickBook(d.id),
                      })),
                      { label: 'View All Doctors', sub: 'Degrees, rooms & timings', onClick: () => onSelect('doctors') },
                    ];
                  case 'appointments':
                    return [
                      { label: 'All Appointments', sub: 'Calendar & status queue', onClick: () => onSelect('appointments') },
                      { label: 'Book New Slot', sub: 'Auto-syncs to Google Calendar', onClick: () => onQuickBook() },
                      { label: 'Reminder Templates', sub: '24h, 2h & follow-up', onClick: () => onOpenAutomationTab('templates') },
                    ];
                  case 'crm':
                    return [
                      { label: 'All Leads (Sheet View)', sub: 'Instagram, Web & WhatsApp', onClick: () => onSelect('crm') },
                      { label: 'Lead Capture Workflow', sub: 'n8n setup guide', onClick: () => onOpenAutomationTab('n8n') },
                    ];
                  case 'reports':
                    return [
                      { label: 'View Online Reports', sub: 'Lab results & prescriptions', onClick: () => onSelect('reports') },
                      { label: 'Report Ready Template', sub: 'WhatsApp alert message', onClick: () => onOpenAutomationTab('templates') },
                    ];
                  case 'feedback':
                    return [
                      { label: 'Reviews & Ratings', sub: 'Patient experience feed', onClick: () => onSelect('feedback') },
                      { label: 'Google Review Setup', sub: 'Post-visit automation', onClick: () => onOpenAutomationTab('workflows') },
                    ];
                  case 'automation':
                    return [
                      { label: '24/7 WhatsApp Bot', sub: 'Live booking simulator', onClick: () => onOpenAutomationTab('simulator') },
                      { label: 'Active Flows & Logs', sub: 'Toggle rules & delivery log', onClick: () => onOpenAutomationTab('workflows') },
                      { label: 'Step-by-Step n8n Setup', sub: 'Nodes, triggers & JSON', onClick: () => onOpenAutomationTab('n8n') },
                      { label: 'WhatsApp Templates', sub: 'Copy-ready messages', onClick: () => onOpenAutomationTab('templates') },
                      { label: 'Common Errors & Fixes', sub: 'Troubleshooting guide', onClick: () => onOpenAutomationTab('errors') },
                    ];
                  case 'profile':
                    return [
                      { label: 'My Saved Profile', sub: 'Details for future visits', onClick: () => onSelect('profile') },
                      { label: darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode', sub: 'Toggle appearance', onClick: toggleDarkMode },
                      { label: 'Logout / Switch Role', sub: 'Return to login page', onClick: logout },
                    ];
                }
              };

              return allItems.map((item, idx) => {
                const active = activeSection === item.id;
                const isOpen = hoveredNav === item.id;
                const alignRight = idx >= allItems.length - 2;
                const dropdownLinks = getDropdownItems(item.id);
                return (
                  <div
                    key={item.id}
                    className="relative shrink-0"
                    onMouseEnter={() => setHoveredNav(item.id)}
                    onMouseLeave={() => setHoveredNav(null)}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onSelect(item.id);
                        setHoveredNav(null);
                      }}
                      className={`group inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[11.5px] font-semibold transition-all duration-150 ${
                        active
                          ? 'bg-brand-600 text-white shadow-sm'
                          : isOpen
                            ? 'bg-brand-50 text-brand-700 shadow-sm dark:bg-brand-900/40 dark:text-brand-200'
                            : 'text-slate-600 hover:-translate-y-0.5 hover:bg-brand-50 hover:text-brand-700 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-brand-300'
                      }`}
                    >
                      <span className="shrink-0 transition-transform duration-150 group-hover:scale-110">
                        {item.icon}
                      </span>
                      <span>{shortLabel[item.id]}</span>
                      <ChevronDown
                        className={`hidden h-3 w-3 opacity-65 transition-transform duration-200 lg:inline ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>

                    {/* Floating Hover Dropdown Menu (Desktop) */}
                    <div
                      className={`hidden lg:block absolute top-full z-40 w-60 pt-2 transition-all duration-150 ${
                        alignRight ? 'right-0' : 'left-0'
                      } ${
                        isOpen
                          ? 'pointer-events-auto translate-y-0 opacity-100'
                          : 'pointer-events-none -translate-y-1 opacity-0'
                      }`}
                    >
                      <div className="rounded-2xl border border-slate-200/90 bg-white p-1.5 shadow-xl ring-1 ring-slate-900/5 dark:border-slate-700 dark:bg-slate-900 dark:ring-white/5">
                        <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          {item.label}
                        </div>
                        {dropdownLinks.map((sub) => (
                          <button
                            key={sub.label}
                            type="button"
                            onClick={() => {
                              sub.onClick();
                              setHoveredNav(null);
                            }}
                            className="flex w-full flex-col rounded-xl px-3 py-2 text-left transition hover:bg-brand-50 hover:text-brand-800 dark:hover:bg-slate-800 dark:hover:text-brand-200"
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
              });
            })()}
          </nav>
        </header>

        {/* Page Container */}
        <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 pb-24 sm:p-6 sm:pb-24 lg:p-8 lg:pb-8">
          {children}
        </main>

        {/* Mobile Bottom Navigation Bar */}
        <nav
          aria-label="Mobile quick navigation"
          className="no-print fixed bottom-0 left-0 right-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur-lg lg:hidden dark:border-slate-800 dark:bg-slate-900/95"
          style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
        >
          <div className="grid grid-cols-5">
            {(
              [
                { id: 'dashboard' as NavSection, label: 'Home', icon: <LayoutDashboard className="h-5 w-5" /> },
                { id: 'doctors' as NavSection, label: 'Doctors', icon: <Stethoscope className="h-5 w-5" /> },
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
                  className={`flex flex-col items-center justify-center gap-1 py-2.5 text-[10px] font-semibold transition ${
                    active
                      ? 'text-brand-600 dark:text-brand-400'
                      : 'text-slate-500 active:scale-95 dark:text-slate-400'
                  }`}
                >
                  <span
                    className={`rounded-xl px-2.5 py-1 transition ${
                      active ? 'bg-brand-50 dark:bg-brand-900/40' : ''
                    }`}
                  >
                    {tab.icon}
                  </span>
                  <span>{tab.label}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="flex flex-col items-center justify-center gap-1 py-2.5 text-[10px] font-semibold text-slate-500 transition active:scale-95 dark:text-slate-400"
              aria-label="Open full menu"
            >
              <span className="rounded-xl px-2.5 py-1">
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
