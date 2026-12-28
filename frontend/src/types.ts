export type UserRole = 'admin' | 'doctor' | 'patient' | 'staff';

export type NavSection =
  | 'dashboard'
  | 'workspace'
  | 'doctors'
  | 'appointments'
  | 'prescriptions'
  | 'tokens'
  | 'billing'
  | 'crm'
  | 'reports'
  | 'history'
  | 'feedback'
  | 'automation'
  | 'profile';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  phone: string; // E.164 or formatted WhatsApp number
  password: string;
  role: UserRole;
  avatarColor: string;
  // Saved personal / clinical details for future visits
  dateOfBirth?: string;
  gender?: 'Male' | 'Female' | 'Other' | 'Prefer not to say';
  bloodGroup?: string;
  address?: string;
  emergencyContact?: string;
  insuranceId?: string;
  medicalNotes?: string;
  // Doctor / staff specific
  uniqueCode?: string;
  specialization?: string;
  licenseNumber?: string;
  linkedDoctorId?: string;
  createdAt: string;
  lastLoginAt: string;
}

export type DoctorStatus = 'Available' | 'In Consultation' | 'On Break' | 'Off Duty';

export interface Doctor {
  id: string;
  name: string;
  specialty: string;
  department: string;
  qualifications: string;
  experienceYears: number;
  fee: number;
  room: string;
  phone: string;
  email: string;
  rating: number;
  reviewCount: number;
  status: DoctorStatus;
  availableDays: string[];
  timeSlots: string[];
  languages: string[];
  bio: string;
  avatarInitials: string;
  avatarGradient: string;
}

export type AppointmentStatus =
  | 'Confirmed'
  | 'Checked-In'
  | 'Completed'
  | 'Cancelled'
  | 'No-Show';

export type LeadSource = 'WhatsApp Bot' | 'Website Form' | 'Instagram DM' | 'Walk-In' | 'Phone';

export type VisitType = 'New Visit' | 'Follow-Up' | 'Emergency';

export interface Appointment {
  id: string;
  serialNo?: number; // Daily sequential token / serial number per doctor & date
  patientName: string;
  patientPhone: string;
  patientEmail: string;
  patientId?: string;
  patientAge?: number;
  patientGender?: 'Male' | 'Female' | 'Other';
  patientBloodGroup?: string;
  patientAddress?: string;
  patientAllergies?: string;
  emergencyContact?: string;
  visitType?: VisitType;
  doctorId: string;
  doctorName: string;
  specialty: string;
  date: string; // YYYY-MM-DD
  timeSlot: string; // e.g., "10:30 AM"
  reason: string;
  status: AppointmentStatus;
  source: LeadSource;
  calendarSynced: boolean;
  calendarEventId?: string;
  sheetSynced: boolean;
  reminder24hSent: boolean;
  reminder2hSent: boolean;
  followUpSent: boolean;
  reviewRequested: boolean;
  paymentMode?: 'Pay at Clinic' | 'Cash (Pay at Clinic)' | 'Online (UPI)' | 'Online Payment (UPI)';
  paymentStatus?: 'Pay at Clinic' | 'Pending Verification' | 'Paid';
  paymentRef?: string;
  consultationFee?: number;
  forwardedFromDoctorId?: string;
  forwardedFromDoctorName?: string;
  forwardedNote?: string;
  notes?: string;
  createdAt: string;
}

export type LeadStage = 'New Lead' | 'Contacted' | 'Booked' | 'Visited' | 'Follow-Up';

export interface LeadRecord {
  id: string;
  name: string;
  phone: string;
  email: string;
  source: LeadSource;
  interest: string;
  stage: LeadStage;
  assignedTo: string;
  preferredSlot?: string;
  notes: string;
  sheetRowNumber: number;
  createdAt: string;
  lastContactedAt?: string;
}

export type ReportStatus = 'Normal' | 'Needs Attention' | 'Critical' | 'Pending Review';

export interface ReportMetric {
  group?: string;
  label: string;
  value: string;
  reference: string;
  flag: 'Normal' | 'High' | 'Low';
}

export interface MedicalReport {
  id: string;
  patientId?: string;
  patientName: string;
  patientEmail: string;
  patientPhone: string;
  patientAge?: number;
  patientGender?: 'Male' | 'Female' | 'Other';
  patientBloodGroup?: string;
  referredBy?: string;
  centre?: string;
  labInCharge?: string;
  symptoms?: string[];
  externalFileUrl?: string;
  doctorId: string;
  doctorName: string;
  title: string;
  category: 'Lab Blood Work' | 'Imaging & X-Ray' | 'Dental Scan' | 'Physio Assessment' | 'Cardiology' | 'Prescription';
  date: string;
  status: ReportStatus;
  fileName: string;
  fileSize: string;
  summary: string;
  metrics: ReportMetric[];
  whatsappNotified: boolean;
}

export interface FeedbackEntry {
  id: string;
  patientName: string;
  patientEmail: string;
  doctorId: string;
  doctorName: string;
  appointmentId?: string;
  rating: number;
  category: 'Consultation' | 'Wait Time' | 'Cleanliness' | 'Booking Experience' | 'Reports & Lab';
  comment: string;
  googleReviewClicked: boolean;
  source: 'Patient Portal' | 'WhatsApp Follow-Up' | 'Google Reviews';
  createdAt: string;
}

export interface AutomationRule {
  id: string;
  name: string;
  description: string;
  trigger: string;
  channel: 'WhatsApp' | 'Google Calendar' | 'Google Sheets' | 'Instagram + Web';
  enabled: boolean;
  runsCount: number;
  successRate: number;
  lastRunAt: string;
}

export interface AutomationLog {
  id: string;
  timestamp: string;
  workflow: string;
  channel: 'WhatsApp' | 'Google Calendar' | 'Google Sheets' | 'Instagram' | 'Website Form';
  recipient: string;
  summary: string;
  status: 'Delivered' | 'Synced' | 'Scheduled' | 'Error';
}

export interface ClinicSettings {
  clinicName: string;
  tagline: string;
  phone: string;
  email: string;
  address: string;
  workingHours: string;
  currency: string;
  whatsappNumber: string;
  googleCalendarId: string;
  googleSheetUrl: string;
  googleReviewUrl: string;
  n8nWebhookUrl: string;
  upiId?: string;
  mapUrl?: string;
  instagramUrl?: string;
  facebookUrl?: string;
  youtubeUrl?: string;
  timezone: string;
}

export type AttendanceStatus = 'Present' | 'Half Day' | 'Late' | 'Leave' | 'On Call';

export interface AttendanceRecord {
  id: string;
  userId: string;
  userName: string;
  role: 'doctor' | 'staff';
  date: string; // YYYY-MM-DD
  shift: string;
  checkIn?: string; // e.g., "09:02 AM"
  checkOut?: string; // e.g., "08:05 PM"
  hoursWorked?: number;
  status: AttendanceStatus;
  notes?: string;
}

export type OTStatus = 'Scheduled' | 'In Progress' | 'Completed' | 'Postponed';

export interface OTScheduleItem {
  id: string;
  patientName: string;
  patientPhone: string;
  doctorId: string;
  doctorName: string;
  procedure: string;
  room: string;
  date: string; // YYYY-MM-DD
  time: string;
  duration: string;
  status: OTStatus;
  notes?: string;
}

export interface SalaryRecord {
  userId: string;
  name: string;
  role: 'doctor' | 'staff';
  title: string;
  baseSalary: number;
  consultationSharePct: number; // e.g. 20% for doctors, 0% for staff
  bonus: number;
  deductions: number;
  paymentStatus: 'Pending' | 'Paid';
  lastPaidDate?: string;
}

export interface PrescriptionMedicine {
  name: string;
  dosage: string;
  timing: string; // e.g., "1-0-1"
  food: string; // e.g., "After Food"
  duration: string; // e.g., "5 Days"
}

export interface Prescription {
  id: string;
  patientId?: string;
  patientName: string;
  patientPhone: string;
  patientEmail?: string;
  patientAge?: number;
  patientGender?: 'Male' | 'Female' | 'Other';
  patientBloodGroup?: string;
  patientAllergies?: string;
  doctorId: string;
  doctorName: string;
  date: string;
  chiefComplaints?: string[];
  diagnosis?: string;
  vitals?: string;
  medicines: PrescriptionMedicine[];
  advice?: string;
  nextFollowUpDate?: string;
  followUpReminderSent?: boolean;
}

export interface InvoiceItem {
  label: string;
  category: 'OPD' | 'Lab Test' | 'Therapy / OT' | 'Medicine' | 'Other';
  qty: number;
  rate: number;
}

export interface Invoice {
  id: string;
  patientId?: string;
  patientName: string;
  patientPhone?: string;
  doctorId?: string;
  doctorName?: string;
  date: string;
  items: InvoiceItem[];
  discount: number;
  totalAmount: number;
  paymentMode: 'Cash' | 'Online (UPI)' | 'Card';
  paymentStatus: 'Paid' | 'Pending';
  paymentRef?: string;
  notes?: string;
}

export interface ExpenseRecord {
  id: string;
  date: string;
  title: string;
  category: 'Rent & Utilities' | 'Lab Supplies' | 'Medicines' | 'Staff / Tea' | 'Maintenance' | 'Other';
  amount: number;
  paymentMode: 'Cash' | 'Online (UPI)' | 'Bank';
  notes?: string;
}
