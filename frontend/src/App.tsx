import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { HMSProvider, useHMS } from './store/HMSContext';
import { NavSection } from './types';
import { LoginPage } from './pages/Login';
import { AppShell } from './layout/NavbarAndSidebar';
import { DashboardView } from './pages/Dashboard';
import type { AutoTab } from './pages/Automation';
import { ToastContainer } from './shared/UI';

// Lazy-load secondary pages for faster initial mobile loading (code-splitting)
const RoleWorkspace = lazy(() => import('./pages/RoleWorkspace').then((m) => ({ default: m.RoleWorkspace })));
const DoctorsView = lazy(() => import('./pages/Doctors').then((m) => ({ default: m.DoctorsView })));
const AppointmentsView = lazy(() => import('./pages/Appointments').then((m) => ({ default: m.AppointmentsView })));
const PrescriptionsView = lazy(() => import('./pages/Prescriptions').then((m) => ({ default: m.PrescriptionsView })));
const TokenDisplayView = lazy(() => import('./pages/TokenDisplay').then((m) => ({ default: m.TokenDisplayView })));
const BillingView = lazy(() => import('./pages/Billing').then((m) => ({ default: m.BillingView })));
const CRMView = lazy(() => import('./pages/LeadsCRM').then((m) => ({ default: m.CRMView })));
const ReportsView = lazy(() => import('./pages/Reports').then((m) => ({ default: m.ReportsView })));
const PatientHistoryView = lazy(() =>
  import('./pages/PatientHistory').then((m) => ({ default: m.PatientHistoryView }))
);
const FeedbackView = lazy(() => import('./pages/Feedback').then((m) => ({ default: m.FeedbackView })));
const AutomationView = lazy(() => import('./pages/Automation').then((m) => ({ default: m.AutomationView })));
const ProfileSettingsView = lazy(() => import('./pages/ProfileSettings').then((m) => ({ default: m.ProfileSettingsView })));

const VALID_SECTIONS: NavSection[] = [
  'dashboard',
  'workspace',
  'doctors',
  'appointments',
  'prescriptions',
  'tokens',
  'billing',
  'crm',
  'reports',
  'history',
  'feedback',
  'automation',
  'profile',
];

const PageLoader: React.FC = () => (
  <div className="flex min-h-[260px] items-center justify-center">
    <div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-200 border-t-brand-600" />
  </div>
);

const PortalRouter: React.FC = () => {
  const { currentUser, toasts, dismissToast } = useHMS();
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [preselectDoctorId, setPreselectDoctorId] = useState<string | null>(null);
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [autoTab, setAutoTab] = useState<AutoTab>('simulator');

  useEffect(() => {
    if (!currentUser) return;
    const rawHash = window.location.hash.replace('#', '') as NavSection;
    const initial: NavSection = VALID_SECTIONS.includes(rawHash) ? rawHash : 'dashboard';
    setActiveSection(initial);
    window.history.replaceState({ section: 'dashboard' }, '', '#dashboard');
    if (initial !== 'dashboard') {
      window.history.pushState({ section: initial }, '', `#${initial}`);
    }
  }, [currentUser?.id]);

  useEffect(() => {
    const onPopState = (ev: PopStateEvent) => {
      if (!currentUser) return;
      const next = (ev.state?.section || window.location.hash.replace('#', '')) as NavSection;
      const resolved: NavSection = VALID_SECTIONS.includes(next) ? next : 'dashboard';
      setBookingModalOpen(false);
      setActiveSection(resolved);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [currentUser]);

  const handleSelectSection = useCallback((section: NavSection) => {
    setActiveSection((prev) => {
      if (prev !== section) {
        window.history.pushState({ section }, '', `#${section}`);
      }
      return section;
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleBookDoctor = useCallback(
    (doctorId?: string) => {
      setPreselectDoctorId(doctorId || null);
      handleSelectSection('appointments');
      setBookingModalOpen(true);
    },
    [handleSelectSection]
  );

  const handleOpenAutomationTab = useCallback(
    (tab: AutoTab) => {
      setAutoTab(tab);
      handleSelectSection('automation');
    },
    [handleSelectSection]
  );

  if (!currentUser) {
    return (
      <>
        <LoginPage />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  const isStaffOrAdmin = currentUser.role === 'admin' || currentUser.role === 'staff';

  return (
    <AppShell
      activeSection={activeSection}
      onSelect={handleSelectSection}
      onQuickBook={handleBookDoctor}
      onOpenAutomationTab={handleOpenAutomationTab}
    >
      <Suspense fallback={<PageLoader />}>
        {activeSection === 'dashboard' && (
          <DashboardView onNavigate={handleSelectSection} onQuickBook={handleBookDoctor} />
        )}
        {activeSection === 'workspace' && (
          <RoleWorkspace onNavigate={handleSelectSection} onQuickBook={handleBookDoctor} />
        )}
        {activeSection === 'doctors' && <DoctorsView onBookDoctor={handleBookDoctor} />}
        {activeSection === 'appointments' && (
          <AppointmentsView
            preselectDoctorId={preselectDoctorId}
            bookingModalOpen={bookingModalOpen}
            setBookingModalOpen={setBookingModalOpen}
          />
        )}
        {activeSection === 'prescriptions' &&
          (currentUser.role === 'doctor' || currentUser.role === 'staff' ? (
            <PrescriptionsView />
          ) : (
            <DashboardView onNavigate={handleSelectSection} onQuickBook={handleBookDoctor} />
          ))}
        {activeSection === 'tokens' &&
          (currentUser.role === 'patient' ? (
            <TokenDisplayView />
          ) : (
            <DashboardView onNavigate={handleSelectSection} onQuickBook={handleBookDoctor} />
          ))}
        {activeSection === 'billing' &&
          (isStaffOrAdmin ? (
            <BillingView />
          ) : (
            <DashboardView onNavigate={handleSelectSection} onQuickBook={handleBookDoctor} />
          ))}
        {activeSection === 'crm' &&
          (isStaffOrAdmin ? (
            <CRMView />
          ) : (
            <DashboardView onNavigate={handleSelectSection} onQuickBook={handleBookDoctor} />
          ))}
        {activeSection === 'reports' && <ReportsView />}
        {activeSection === 'history' && <PatientHistoryView />}
        {activeSection === 'feedback' && <FeedbackView />}
        {activeSection === 'automation' &&
          (isStaffOrAdmin ? (
            <AutomationView initialTab={autoTab} />
          ) : (
            <DashboardView onNavigate={handleSelectSection} onQuickBook={handleBookDoctor} />
          ))}
        {activeSection === 'profile' && <ProfileSettingsView />}
      </Suspense>
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </AppShell>
  );
};

export function App() {
  return (
    <HMSProvider>
      <PortalRouter />
    </HMSProvider>
  );
}

export default App;
