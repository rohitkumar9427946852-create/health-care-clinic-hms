import React, { useMemo, useState } from 'react';
import {
  Award,
  CalendarPlus,
  Clock,
  Globe,
  Mail,
  MapPin,
  Phone,
  Plus,
  Search,
  Star,
} from 'lucide-react';
import { useHMS } from '../store/HMSContext';
import { Doctor, DoctorStatus } from '../types';
import { Modal, SectionHeader, StatusBadge } from '../shared/UI';

interface DoctorsViewProps {
  onBookDoctor: (doctorId: string) => void;
}

export const DoctorsView: React.FC<DoctorsViewProps> = ({ onBookDoctor }) => {
  const { doctors, currentUser, settings, addDoctor, updateDoctorStatus } = useHMS();
  const [search, setSearch] = useState('');
  const [specialtyFilter, setSpecialtyFilter] = useState('All');
  const [selectedDoctor, setSelectedDoctor] = useState<Doctor | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);

  // Add doctor form state
  const [name, setName] = useState('');
  const [specialty, setSpecialty] = useState('General Physician');
  const [department, setDepartment] = useState('');
  const [qualifications, setQualifications] = useState('');
  const [experienceYears, setExperienceYears] = useState(5);
  const [fee, setFee] = useState(600);
  const [room, setRoom] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [bio, setBio] = useState('');

  const canManage = currentUser?.role === 'admin' || currentUser?.role === 'staff';
  const specialties = useMemo(() => ['All', ...Array.from(new Set(doctors.map((d) => d.specialty)))], [doctors]);

  const filtered = useMemo(
    () =>
      doctors.filter((d) => {
        const matchSpec = specialtyFilter === 'All' || d.specialty === specialtyFilter;
        const q = search.trim().toLowerCase();
        const matchSearch =
          !q ||
          d.name.toLowerCase().includes(q) ||
          d.specialty.toLowerCase().includes(q) ||
          d.department.toLowerCase().includes(q) ||
          d.languages.some((l) => l.toLowerCase().includes(q));
        return matchSpec && matchSearch;
      }),
    [doctors, search, specialtyFilter]
  );

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    addDoctor({
      name: name.startsWith('Dr.') ? name.trim() : `Dr. ${name.trim()}`,
      specialty,
      department: department.trim() || specialty,
      qualifications: qualifications.trim() || 'MBBS, MD',
      experienceYears: Number(experienceYears) || 5,
      fee: Number(fee) || 600,
      room: room.trim() || 'Chamber 4 • Health Care Clinic',
      phone: phone.trim() || '+91 82698 28203',
      email: email.trim() || 'doctor@healthcareclinic.in',
      status: 'Available',
      availableDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
      timeSlots: ['09:30 AM', '11:00 AM', '02:00 PM', '04:00 PM', '05:30 PM'],
      languages: ['English', 'Hindi'],
      bio: bio.trim() || 'Dedicated specialist providing evidence-based care with follow-up support.',
    });
    setShowAddModal(false);
    setName('');
    setDepartment('');
    setQualifications('');
    setRoom('');
    setPhone('');
    setEmail('');
    setBio('');
  };

  return (
    <div>
      <SectionHeader
        badge="DOCTORS DIRECTORY"
        title="Every Specialist & Live Availability"
        description="Inspect complete doctor details — qualifications, consultation fees, clinic room, languages, ratings, and bookable time slots."
        actions={
          canManage && (
            <button type="button" onClick={() => setShowAddModal(true)} className="btn-primary">
              <Plus className="h-4 w-4" />
              Add Doctor
            </button>
          )
        }
      />

      {/* Search & Specialty Chips */}
      <div className="card mb-6 flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative w-full lg:max-w-sm">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            className="input pl-10"
            placeholder="Search doctor name, specialty, or language..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {specialties.map((spec) => (
            <button
              key={spec}
              type="button"
              onClick={() => setSpecialtyFilter(spec)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                specialtyFilter === spec
                  ? 'bg-brand-600 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
              }`}
            >
              {spec}
            </button>
          ))}
        </div>
      </div>

      {/* Doctor Cards Grid */}
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {filtered.map((doc) => (
          <div key={doc.id} className="card flex flex-col p-5 hover:border-brand-300 hover:shadow-card dark:hover:border-brand-700">
            <div className="flex items-start gap-3.5">
              <div
                className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${doc.avatarGradient} text-lg font-extrabold text-white shadow-sm`}
              >
                {doc.avatarInitials}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-[15px] font-bold leading-snug text-slate-900 dark:text-white">{doc.name}</h3>
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-bold text-amber-700 dark:bg-amber-900/30 dark:text-amber-300">
                    <Star className="h-3 w-3 fill-current" />
                    {doc.rating.toFixed(1)}
                  </span>
                </div>
                <p className="text-xs font-semibold text-brand-700 dark:text-brand-400">{doc.specialty}</p>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{doc.qualifications}</p>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <StatusBadge status={doc.status} />
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Fee:{' '}
                <strong className="text-slate-900 dark:text-white">
                  {settings.currency}
                  {doc.fee}
                </strong>
              </span>
            </div>

            <div className="mt-4 space-y-1.5 rounded-xl bg-slate-50 p-3 text-xs text-slate-600 dark:bg-slate-800/50 dark:text-slate-300">
              <p className="flex items-center gap-2">
                <Award className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                {doc.experienceYears} yrs exp • {doc.department}
              </p>
              <p className="flex items-center gap-2">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                {doc.room}
              </p>
              <p className="flex items-center gap-2">
                <Clock className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                {doc.availableDays.join(', ')}
              </p>
              <p className="flex items-center gap-2">
                <Globe className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                {doc.languages.join(', ')}
              </p>
            </div>

            {/* Slot chips preview */}
            <div className="mb-4 mt-4">
              <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                Open Slots
              </p>
              <div className="flex flex-wrap gap-1.5">
                {doc.timeSlots.slice(0, 4).map((slot) => (
                  <span
                    key={slot}
                    className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    {slot}
                  </span>
                ))}
                {doc.timeSlots.length > 4 && (
                  <span className="rounded-lg bg-slate-100 px-2 py-1 text-[11px] font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                    +{doc.timeSlots.length - 4} more
                  </span>
                )}
              </div>
            </div>

            {/* Actions */}
            <div className="mt-auto flex items-center gap-2 pt-4 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => onBookDoctor(doc.id)}
                className="btn-primary flex-1 py-2 text-xs"
              >
                <CalendarPlus className="h-3.5 w-3.5" />
                Book Slot
              </button>
              <button
                type="button"
                onClick={() => setSelectedDoctor(doc)}
                className="btn-secondary py-2 text-xs"
              >
                Full Details
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Doctor Full Profile Modal */}
      <Modal
        open={Boolean(selectedDoctor)}
        onClose={() => setSelectedDoctor(null)}
        title={selectedDoctor?.name || ''}
        subtitle={`${selectedDoctor?.specialty} • ${selectedDoctor?.department}`}
        maxWidth="max-w-2xl"
      >
        {selectedDoctor && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-4">
              <div
                className={`flex h-20 w-20 items-center justify-center rounded-2xl bg-gradient-to-br ${selectedDoctor.avatarGradient} text-2xl font-extrabold text-white`}
              >
                {selectedDoctor.avatarInitials}
              </div>
              <div className="flex-1">
                <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  {selectedDoctor.qualifications}
                </p>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {selectedDoctor.experienceYears} years experience • {selectedDoctor.reviewCount} patient reviews ({selectedDoctor.rating} ★)
                </p>
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  <StatusBadge status={selectedDoctor.status} />
                  {canManage && (
                    <select
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium dark:border-slate-700 dark:bg-slate-800"
                      value={selectedDoctor.status}
                      onChange={(e) => {
                        const next = e.target.value as DoctorStatus;
                        updateDoctorStatus(selectedDoctor.id, next);
                        setSelectedDoctor({ ...selectedDoctor, status: next });
                      }}
                    >
                      <option value="Available">Available</option>
                      <option value="In Consultation">In Consultation</option>
                      <option value="On Break">On Break</option>
                      <option value="Off Duty">Off Duty</option>
                    </select>
                  )}
                </div>
              </div>
            </div>

            <p className="rounded-xl bg-slate-50 p-4 text-sm leading-relaxed text-slate-600 dark:bg-slate-800/50 dark:text-slate-300">
              {selectedDoctor.bio}
            </p>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-200 p-3.5 text-xs dark:border-slate-800">
                <p className="font-semibold text-slate-500 dark:text-slate-400">Direct Contact</p>
                <p className="mt-1.5 flex items-center gap-2 font-medium text-slate-800 dark:text-slate-200">
                  <Phone className="h-3.5 w-3.5 text-brand-600" /> {selectedDoctor.phone}
                </p>
                <p className="mt-1 flex items-center gap-2 font-medium text-slate-800 dark:text-slate-200">
                  <Mail className="h-3.5 w-3.5 text-brand-600" /> {selectedDoctor.email}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 p-3.5 text-xs dark:border-slate-800">
                <p className="font-semibold text-slate-500 dark:text-slate-400">Clinic Room & Fee</p>
                <p className="mt-1.5 flex items-center gap-2 font-medium text-slate-800 dark:text-slate-200">
                  <MapPin className="h-3.5 w-3.5 text-brand-600" /> {selectedDoctor.room}
                </p>
                <p className="mt-1 font-bold text-slate-900 dark:text-white">
                  Consultation Fee: {settings.currency}
                  {selectedDoctor.fee}
                </p>
              </div>
            </div>

            <div>
              <p className="label">Available Time Slots ({selectedDoctor.availableDays.join(', ')})</p>
              <div className="flex flex-wrap gap-2">
                {selectedDoctor.timeSlots.map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => {
                      const id = selectedDoctor.id;
                      setSelectedDoctor(null);
                      onBookDoctor(id);
                    }}
                    className="rounded-xl border border-brand-200 bg-brand-50 px-3 py-1.5 text-xs font-semibold text-brand-700 hover:bg-brand-100 dark:border-brand-800 dark:bg-brand-900/30 dark:text-brand-300"
                  >
                    {slot}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Add Doctor Modal */}
      <Modal
        open={showAddModal}
        onClose={() => setShowAddModal(false)}
        title="Add New Doctor Profile"
        subtitle="Automatically becomes bookable in Appointments & WhatsApp 24/7 Bot"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid gap-3.5 sm:grid-cols-2">
            <div>
              <label className="label">Full Name *</label>
              <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Dr. Full Name" required />
            </div>
            <div>
              <label className="label">Specialty *</label>
              <input className="input" value={specialty} onChange={(e) => setSpecialty(e.target.value)} placeholder="Orthopedic" required />
            </div>
            <div>
              <label className="label">Department</label>
              <input className="input" value={department} onChange={(e) => setDepartment(e.target.value)} placeholder="Bone & Joint Care" />
            </div>
            <div>
              <label className="label">Qualifications</label>
              <input className="input" value={qualifications} onChange={(e) => setQualifications(e.target.value)} placeholder="MBBS, MS (Ortho)" />
            </div>
            <div>
              <label className="label">Experience (Years)</label>
              <input type="number" className="input" value={experienceYears} onChange={(e) => setExperienceYears(Number(e.target.value))} />
            </div>
            <div>
              <label className="label">Consultation Fee ({settings.currency})</label>
              <input type="number" className="input" value={fee} onChange={(e) => setFee(Number(e.target.value))} />
            </div>
            <div>
              <label className="label">Room / Suite</label>
              <input className="input" value={room} onChange={(e) => setRoom(e.target.value)} placeholder="Block A • Room 205" />
            </div>
            <div>
              <label className="label">Phone</label>
              <input className="input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 98100 00000" />
            </div>
          </div>
          <div>
            <label className="label">Email</label>
            <input type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="doctor@healthcareclinic.in" />
          </div>
          <div>
            <label className="label">Short Bio</label>
            <textarea className="input min-h-[80px]" value={bio} onChange={(e) => setBio(e.target.value)} placeholder="Areas of expertise and clinical focus..." />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowAddModal(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              Save Doctor Profile
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
