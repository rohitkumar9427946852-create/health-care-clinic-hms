-- =====================================================================
-- Health Care Clinic — Database Schema (SQL)
-- "A Complete Health Care" • "Your Health is our priority"
-- Compatible with PostgreSQL / MySQL / SQLite (minor type adjustments)
-- =====================================================================

-- 1. Users (Role-based Login & Saved Profile Details)
CREATE TABLE users (
  id                VARCHAR(40) PRIMARY KEY,
  name              VARCHAR(120) NOT NULL,
  email             VARCHAR(160) UNIQUE NOT NULL,
  phone             VARCHAR(30)  NOT NULL,
  password_hash     VARCHAR(255) NOT NULL,
  role              VARCHAR(20)  NOT NULL CHECK (role IN ('admin', 'doctor', 'patient', 'staff')),
  date_of_birth     DATE,
  gender            VARCHAR(30),
  blood_group       VARCHAR(10),
  address           TEXT,
  emergency_contact VARCHAR(160),
  insurance_id      VARCHAR(80),
  medical_notes     TEXT,
  specialization    VARCHAR(160),
  license_number    VARCHAR(160),
  linked_doctor_id  VARCHAR(40),
  created_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  last_login_at     TIMESTAMP
);

-- 2. Doctors Directory
CREATE TABLE doctors (
  id                VARCHAR(40) PRIMARY KEY,
  name              VARCHAR(120) NOT NULL,
  specialty         VARCHAR(120) NOT NULL,
  department        VARCHAR(160),
  qualifications    TEXT NOT NULL,
  experience_years  INT DEFAULT 0,
  fee               INT NOT NULL DEFAULT 500,
  room              VARCHAR(120),
  phone             VARCHAR(30),
  email             VARCHAR(160),
  rating            DECIMAL(2,1) DEFAULT 5.0,
  review_count      INT DEFAULT 0,
  status            VARCHAR(30) DEFAULT 'Available',
  available_days    TEXT, -- JSON array
  time_slots        TEXT, -- JSON array
  languages         TEXT, -- JSON array
  bio               TEXT
);

-- 3. Appointments & Google Calendar Sync
CREATE TABLE appointments (
  id                 VARCHAR(40) PRIMARY KEY,
  patient_name       VARCHAR(120) NOT NULL,
  patient_phone      VARCHAR(30)  NOT NULL,
  patient_email      VARCHAR(160),
  patient_id         VARCHAR(40) REFERENCES users(id),
  doctor_id          VARCHAR(40) NOT NULL REFERENCES doctors(id),
  date               DATE NOT NULL,
  time_slot          VARCHAR(20) NOT NULL,
  reason             TEXT,
  status             VARCHAR(30) DEFAULT 'Confirmed',
  source             VARCHAR(40) DEFAULT 'WhatsApp Bot',
  calendar_synced    BOOLEAN DEFAULT FALSE,
  calendar_event_id  VARCHAR(120),
  sheet_synced       BOOLEAN DEFAULT FALSE,
  reminder_24h_sent  BOOLEAN DEFAULT FALSE,
  reminder_2h_sent   BOOLEAN DEFAULT FALSE,
  followup_sent      BOOLEAN DEFAULT FALSE,
  review_requested   BOOLEAN DEFAULT FALSE,
  notes              TEXT,
  created_at         TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 4. Patients & Leads CRM (Instagram + Website Form + WhatsApp -> Google Sheets)
CREATE TABLE leads (
  id                VARCHAR(40) PRIMARY KEY,
  name              VARCHAR(120) NOT NULL,
  phone             VARCHAR(30)  NOT NULL,
  email             VARCHAR(160),
  source            VARCHAR(40) NOT NULL,
  interest          TEXT,
  stage             VARCHAR(30) DEFAULT 'New Lead',
  assigned_to       VARCHAR(120),
  preferred_slot    VARCHAR(80),
  notes             TEXT,
  sheet_row_number  INT,
  created_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  last_contacted_at TIMESTAMP
);

-- 5. Online Medical Reports & Prescriptions
CREATE TABLE reports (
  id                 VARCHAR(40) PRIMARY KEY,
  patient_name       VARCHAR(120) NOT NULL,
  patient_email      VARCHAR(160),
  patient_phone      VARCHAR(30),
  doctor_id          VARCHAR(40) REFERENCES doctors(id),
  title              VARCHAR(200) NOT NULL,
  category           VARCHAR(60)  NOT NULL,
  date               DATE NOT NULL,
  status             VARCHAR(30) DEFAULT 'Normal',
  file_name          VARCHAR(255),
  file_size          VARCHAR(30),
  summary            TEXT,
  metrics_json       TEXT, -- JSON array of { label, value, reference, flag }
  whatsapp_notified  BOOLEAN DEFAULT FALSE
);

-- 6. Feedback & Google Reviews
CREATE TABLE feedback (
  id                    VARCHAR(40) PRIMARY KEY,
  patient_name          VARCHAR(120) NOT NULL,
  patient_email         VARCHAR(160),
  doctor_id             VARCHAR(40) REFERENCES doctors(id),
  appointment_id        VARCHAR(40) REFERENCES appointments(id),
  rating                INT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  category              VARCHAR(60),
  comment               TEXT,
  google_review_clicked BOOLEAN DEFAULT FALSE,
  source                VARCHAR(40) DEFAULT 'Patient Portal',
  created_at            TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 7. Automation Rules & Logs (n8n + WhatsApp Cloud API)
CREATE TABLE automation_rules (
  id            VARCHAR(40) PRIMARY KEY,
  name          VARCHAR(200) NOT NULL,
  description   TEXT,
  trigger_name  VARCHAR(160),
  channel       VARCHAR(40),
  enabled       BOOLEAN DEFAULT TRUE,
  runs_count    INT DEFAULT 0,
  success_rate  DECIMAL(4,1) DEFAULT 100.0,
  last_run_at   VARCHAR(80)
);

CREATE TABLE automation_logs (
  id          VARCHAR(40) PRIMARY KEY,
  workflow    VARCHAR(120),
  channel     VARCHAR(40),
  recipient   VARCHAR(160),
  summary     TEXT,
  status      VARCHAR(30),
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 8. Clinic Settings
CREATE TABLE clinic_settings (
  id                  INT PRIMARY KEY DEFAULT 1,
  clinic_name         VARCHAR(160) NOT NULL,
  tagline             VARCHAR(255),
  phone               VARCHAR(100),
  email               VARCHAR(160),
  address             TEXT,
  working_hours       VARCHAR(255),
  currency            VARCHAR(10) DEFAULT '₹',
  whatsapp_number     VARCHAR(40),
  google_calendar_id  VARCHAR(255),
  google_sheet_url    TEXT,
  google_review_url   TEXT,
  n8n_webhook_url     TEXT,
  timezone            VARCHAR(60) DEFAULT 'Asia/Kolkata'
);
