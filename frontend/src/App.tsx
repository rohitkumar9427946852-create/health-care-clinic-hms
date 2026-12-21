import React, { useState } from 'react';
import { HMSProvider, useHMS } from './store/HMSContext';
import { NavSection } from './types';
import { LoginPage } from './pages/Login';
import { AppShell } from './layout/NavbarAndSidebar';
import { DashboardView } from './pages/Dashboard';
import { DoctorsView } from './pages/Doctors';
import { AppointmentsView } from './pages/Appointments';
import { CRMView } from './pages/LeadsCRM';
import { ReportsView } from './pages/Reports';
import { FeedbackView } from './pages/Feedback';
import { AutomationView, AutoTab } from './pages/Automation';
import { ProfileSettingsView } from './pages/ProfileSettings';
import { ToastContainer } from './shared/UI';

const PortalRouter: React.FC = () => {
  const { currentUser, toasts, dismissToast } = useHMS();
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [preselectDoctorId, setPreselectDoctorId] = useState<string | null>(null);
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [autoTab, setAutoTab] = useState<AutoTab>('simulator');

  const handleSelectSection = (section: NavSection) => {
    setActiveSection(section);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBookDoctor = (doctorId?: string) => {
    setPreselectDoctorId(doctorId || null);
    setActiveSection('appointments');
    setBookingModalOpen(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenAutomationTab = (tab: AutoTab) => {
    setAutoTab(tab);
    setActiveSection('automation');
  };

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
        <DashboardView onNavigate={setActiveSection} onQuickBook={handleBookDoctor} />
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
        (currentUser.role === 'patient' ? (
          <DashboardView onNavigate={setActiveSection} onQuickBook={handleBookDoctor} />
        ) : (
          <CRMView />
        ))}
      {activeSection === 'reports' && <ReportsView />}
      {activeSection === 'feedback' && <FeedbackView />}
      {activeSection === 'automation' && <AutomationView initialTab={autoTab} />}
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
