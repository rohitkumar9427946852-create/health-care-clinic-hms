import React, { useCallback, useEffect, useState } from 'react';
import { HMSProvider, useHMS } from './store/HMSContext';
import { NavSection } from './types';
import { LoginPage } from './pages/Login';
import { AppShell } from './layout/NavbarAndSidebar';
import { DashboardView } from './pages/Dashboard';
import { RoleWorkspace } from './pages/RoleWorkspace';
import { DoctorsView } from './pages/Doctors';
import { AppointmentsView } from './pages/Appointments';
import { CRMView } from './pages/LeadsCRM';
import { ReportsView } from './pages/Reports';
import { FeedbackView } from './pages/Feedback';
import { AutomationView, AutoTab } from './pages/Automation';
import { ProfileSettingsView } from './pages/ProfileSettings';
import { ToastContainer } from './shared/UI';

const VALID_SECTIONS: NavSection[] = [
  'dashboard',
  'workspace',
  'doctors',
  'appointments',
  'crm',
  'reports',
  'feedback',
  'automation',
  'profile',
];

const PortalRouter: React.FC = () => {
  const { currentUser, toasts, dismissToast } = useHMS();
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [preselectDoctorId, setPreselectDoctorId] = useState<string | null>(null);
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [autoTab, setAutoTab] = useState<AutoTab>('simulator');

  // Anchor browser history at #dashboard when user logs in
  useEffect(() => {
    if (!currentUser) return;
    const rawHash = window.location.hash.replace('#', '') as NavSection;
    const initial: NavSection = VALID_SECTIONS.includes(rawHash) ? rawHash : 'dashboard';
    setActiveSection(initial);
    // Always keep dashboard as base history entry so Back lands on Dashboard last
    window.history.replaceState({ section: 'dashboard' }, '', '#dashboard');
    if (initial !== 'dashboard') {
      window.history.pushState({ section: initial }, '', `#${initial}`);
    }
  }, [currentUser?.id]);

  // Handle browser & phone Back button — always falls back to Dashboard last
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

  return (
    <AppShell
      activeSection={activeSection}
      onSelect={handleSelectSection}
      onQuickBook={handleBookDoctor}
      onOpenAutomationTab={handleOpenAutomationTab}
    >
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
      {activeSection === 'crm' &&
        (currentUser.role === 'patient' || currentUser.role === 'doctor' ? (
          <DashboardView onNavigate={handleSelectSection} onQuickBook={handleBookDoctor} />
        ) : (
          <CRMView />
        ))}
      {activeSection === 'reports' && <ReportsView />}
      {activeSection === 'feedback' && <FeedbackView />}
      {activeSection === 'automation' &&
        (currentUser.role === 'patient' || currentUser.role === 'doctor' ? (
          <DashboardView onNavigate={handleSelectSection} onQuickBook={handleBookDoctor} />
        ) : (
          <AutomationView initialTab={autoTab} />
        ))}
      {activeSection === 'profile' && <ProfileSettingsView />}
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
