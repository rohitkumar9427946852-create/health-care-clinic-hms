import React, { useState } from 'react';
import { Building2, Moon, RotateCcw, Save, ShieldCheck, Sun, UserCheck } from 'lucide-react';
import { useHMS } from '../store/HMSContext';
import { getInitials } from '../utils';
import { SectionHeader } from '../shared/UI';

export const ProfileSettingsView: React.FC = () => {
  const { currentUser, settings, darkMode, toggleDarkMode, updateProfile, updateSettings, resetDemoData } = useHMS();

  // Personal saved details
  const [name, setName] = useState(currentUser?.name || '');
  const [phone, setPhone] = useState(currentUser?.phone || '');
  const [dob, setDob] = useState(currentUser?.dateOfBirth || '');
  const [gender, setGender] = useState(currentUser?.gender || 'Prefer not to say');
  const [bloodGroup, setBloodGroup] = useState(currentUser?.bloodGroup || '');
  const [address, setAddress] = useState(currentUser?.address || '');
  const [emergencyContact, setEmergencyContact] = useState(currentUser?.emergencyContact || '');
  const [insuranceId, setInsuranceId] = useState(currentUser?.insuranceId || '');
  const [medicalNotes, setMedicalNotes] = useState(currentUser?.medicalNotes || '');
  const [specialization, setSpecialization] = useState(currentUser?.specialization || '');
  const [licenseNumber, setLicenseNumber] = useState(currentUser?.licenseNumber || '');

  // Clinic & Integration settings (Admin/Staff)
  const [clinicName, setClinicName] = useState(settings.clinicName);
  const [clinicPhone, setClinicPhone] = useState(settings.phone);
  const [clinicAddress, setClinicAddress] = useState(settings.address);
  const [workingHours, setWorkingHours] = useState(settings.workingHours);
  const [googleSheetUrl, setGoogleSheetUrl] = useState(settings.googleSheetUrl);
  const [googleReviewUrl, setGoogleReviewUrl] = useState(settings.googleReviewUrl);
  const [googleCalendarId, setGoogleCalendarId] = useState(settings.googleCalendarId);
  const [n8nWebhookUrl, setN8nWebhookUrl] = useState(settings.n8nWebhookUrl);
  const [upiId, setUpiId] = useState(settings.upiId || '');

  const canEditClinic = currentUser?.role === 'admin' || currentUser?.role === 'staff';

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfile({
      name: name.trim(),
      phone: phone.trim(),
      dateOfBirth: dob || undefined,
      gender: gender as typeof currentUser extends { gender?: infer G } ? G : never,
      bloodGroup: bloodGroup || undefined,
      address: address || undefined,
      emergencyContact: emergencyContact || undefined,
      insuranceId: insuranceId || undefined,
      medicalNotes: medicalNotes || undefined,
      specialization: specialization || undefined,
      licenseNumber: licenseNumber || undefined,
    });
  };

  const handleSaveClinic = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings({
      clinicName,
      phone: clinicPhone,
      address: clinicAddress,
      workingHours,
      googleSheetUrl,
      googleReviewUrl,
      googleCalendarId,
      n8nWebhookUrl,
      upiId: upiId.trim(),
    });
  };

  return (
    <div>
      <SectionHeader
        badge="PROFILE & SETTINGS"
        title="Saved Details for Future Visits & Clinic Integrations"
        description="Everything saved here persists across logins and auto-fills appointments, reminders, reports, and automation links."
        actions={
          <button type="button" onClick={toggleDarkMode} className="btn-secondary">
            {darkMode ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-slate-600" />}
            {darkMode ? 'Light Mode' : 'Dark Mode'}
          </button>
        }
      />

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Saved Personal Profile */}
        <form onSubmit={handleSaveProfile} className="card space-y-4 p-6">
          <div className="flex items-center gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
            <div className={`flex h-12 w-12 items-center justify-center rounded-2xl text-base font-bold text-white ${currentUser?.avatarColor || 'bg-brand-600'}`}>
              {getInitials(currentUser?.name)}
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">Personal Profile</h2>
              <p className="text-xs text-slate-500">
                {currentUser?.email} • Role:{' '}
                <strong className="uppercase text-brand-700 dark:text-brand-400">{currentUser?.role}</strong>
              </p>
            </div>
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2">
            <div>
              <label className="label">Full Name</label>
              <input className="input" value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
            <div>
              <label className="label">WhatsApp Phone</label>
              <input className="input" value={phone} onChange={(e) => setPhone(e.target.value)} required />
            </div>
            <div>
              <label className="label">Date of Birth</label>
              <input type="date" className="input" value={dob} onChange={(e) => setDob(e.target.value)} />
            </div>
            <div>
              <label className="label">Gender</label>
              <select className="input" value={gender} onChange={(e) => setGender(e.target.value as typeof gender)}>
                <option>Prefer not to say</option>
                <option>Male</option>
                <option>Female</option>
                <option>Other</option>
              </select>
            </div>
            {currentUser?.role === 'patient' ? (
              <>
                <div>
                  <label className="label">Blood Group</label>
                  <input className="input" value={bloodGroup} onChange={(e) => setBloodGroup(e.target.value)} placeholder="O+" />
                </div>
                <div>
                  <label className="label">Insurance ID</label>
                  <input className="input" value={insuranceId} onChange={(e) => setInsuranceId(e.target.value)} placeholder="Policy number" />
                </div>
                <div className="sm:col-span-2">
                  <label className="label">Emergency Contact</label>
                  <input className="input" value={emergencyContact} onChange={(e) => setEmergencyContact(e.target.value)} placeholder="Name & phone" />
                </div>
              </>
            ) : (
              <>
                <div>
                  <label className="label">Specialization / Title</label>
                  <input className="input" value={specialization} onChange={(e) => setSpecialization(e.target.value)} />
                </div>
                <div>
                  <label className="label">License / Staff ID</label>
                  <input className="input" value={licenseNumber} onChange={(e) => setLicenseNumber(e.target.value)} />
                </div>
              </>
            )}
          </div>

          <div>
            <label className="label">Residential / Clinic Address</label>
            <input className="input" value={address} onChange={(e) => setAddress(e.target.value)} />
          </div>

          <div>
            <label className="label">Saved Medical Notes / Preferences</label>
            <textarea
              className="input min-h-[75px]"
              value={medicalNotes}
              onChange={(e) => setMedicalNotes(e.target.value)}
              placeholder="Allergies, preferred reminder timing, ongoing medications..."
            />
          </div>

          <button type="submit" className="btn-primary">
            <Save className="h-4 w-4" />
            Save Profile for Future Visits
          </button>
        </form>

        {/* Right: Clinic & Integration Config */}
        <div className="space-y-6">
          {canEditClinic ? (
            <form onSubmit={handleSaveClinic} className="card space-y-4 p-6">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-4 dark:border-slate-800">
                <Building2 className="h-5 w-5 text-brand-600 dark:text-brand-400" />
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">Clinic & Automation Integrations</h2>
                  <p className="text-xs text-slate-500">Used by WhatsApp templates, Calendar links & n8n exports</p>
                </div>
              </div>
              <div className="grid gap-3.5 sm:grid-cols-2">
                <div>
                  <label className="label">Hospital / Clinic Name</label>
                  <input className="input" value={clinicName} onChange={(e) => setClinicName(e.target.value)} />
                </div>
                <div>
                  <label className="label">WhatsApp / Front Desk Phone</label>
                  <input className="input" value={clinicPhone} onChange={(e) => setClinicPhone(e.target.value)} />
                </div>
              </div>
              <div>
                <label className="label">Address</label>
                <input className="input" value={clinicAddress} onChange={(e) => setClinicAddress(e.target.value)} />
              </div>
              <div>
                <label className="label">Working Hours</label>
                <input className="input" value={workingHours} onChange={(e) => setWorkingHours(e.target.value)} />
              </div>
              <div>
                <label className="label">Google Calendar ID</label>
                <input className="input font-mono text-xs" value={googleCalendarId} onChange={(e) => setGoogleCalendarId(e.target.value)} />
              </div>
              <div>
                <label className="label">Google Sheets Master CRM URL</label>
                <input className="input font-mono text-xs" value={googleSheetUrl} onChange={(e) => setGoogleSheetUrl(e.target.value)} />
              </div>
              <div>
                <label className="label">Google Review URL</label>
                <input className="input font-mono text-xs" value={googleReviewUrl} onChange={(e) => setGoogleReviewUrl(e.target.value)} />
              </div>
              <div>
                <label className="label">Clinic UPI ID (for Online Payment)</label>
                <input
                  className="input font-mono text-xs"
                  placeholder="Enter your clinic UPI ID (e.g. yourname@okicici)"
                  value={upiId}
                  onChange={(e) => setUpiId(e.target.value)}
                />
              </div>
              <div>
                <label className="label">n8n Production Webhook URL</label>
                <input className="input font-mono text-xs" value={n8nWebhookUrl} onChange={(e) => setN8nWebhookUrl(e.target.value)} />
              </div>
              <button type="submit" className="btn-primary">
                <Save className="h-4 w-4" />
                Save Integration Settings
              </button>
            </form>
          ) : (
            <div className="card p-6">
              <div className="flex items-center gap-2 text-brand-700 dark:text-brand-300">
                <ShieldCheck className="h-5 w-5" />
                <h2 className="text-base font-bold">Your Data Privacy & Future Access</h2>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Your contact info, blood group, emergency contact, and insurance details are stored locally so every future appointment booking, WhatsApp reminder, and online lab report stays connected seamlessly.
              </p>
              <div className="mt-4 rounded-xl bg-slate-50 p-4 text-xs text-slate-600 dark:bg-slate-800/50 dark:text-slate-300">
                <p className="font-bold text-slate-900 dark:text-white">{settings.clinicName}</p>
                <p className="mt-1">{settings.address}</p>
                <p className="mt-1">{settings.workingHours}</p>
                <p className="mt-1">Helpdesk & WhatsApp: {settings.phone}</p>
              </div>
            </div>
          )}

          <div className="card flex flex-wrap items-center justify-between gap-3 p-5">
            <div className="flex items-center gap-3">
              <UserCheck className="h-5 w-5 text-slate-400" />
              <div>
                <p className="text-sm font-bold text-slate-900 dark:text-white">Reset Demo Workspace</p>
                <p className="text-xs text-slate-500">Restore original sample doctors, appointments, leads & reports.</p>
              </div>
            </div>
            <button type="button" onClick={resetDemoData} className="btn-secondary text-xs">
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Data
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
