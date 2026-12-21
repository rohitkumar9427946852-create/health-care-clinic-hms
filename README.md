# Health Care Clinic — Hospital Management & Automation System

*"A Complete Health Care" • "Your Health is our priority"*

Clean 3-folder architecture — **Frontend**, **Backend**, and **Database** clearly separated:

```text
Hospital MGT/
├── frontend/             ← React + TypeScript + Vite + Tailwind UI
│   ├── src/
│   │   ├── pages/        ← Har section ki alag file
│   │   │   ├── Login.tsx
│   │   │   ├── Dashboard.tsx
│   │   │   ├── Doctors.tsx
│   │   │   ├── Appointments.tsx
│   │   │   ├── LeadsCRM.tsx
│   │   │   ├── Reports.tsx
│   │   │   ├── Feedback.tsx
│   │   │   ├── Automation.tsx
│   │   │   └── ProfileSettings.tsx
│   │   ├── layout/NavbarAndSidebar.tsx
│   │   ├── data/clinicData.ts & automationData.ts
│   │   ├── store/HMSContext.tsx
│   │   └── shared/UI.tsx
│   └── package.json
│
├── backend/              ← Node.js REST API + Webhooks
│   ├── server.js         ← API routes (/api/doctors, /appointments, /leads, /webhooks)
│   ├── .env.example      ← WhatsApp, Google Calendar/Sheets, n8n, DB config
│   ├── package.json
│   └── README.md
│
├── database/             ← Database Schema & Seed Data
│   ├── schema.sql        ← Complete SQL tables (PostgreSQL / MySQL / SQLite / Supabase)
│   ├── db.json           ← Live local JSON database (Health Care Clinic)
│   └── README.md
│
├── .gitignore
├── package.json          ← Root shortcut scripts
└── README.md
```

## Doctors Included
1. **Dr. A.K. Verma** — `B.H.M.S. - A.H.M.C. - M.P.M.S.U. (Jabalpur - M.P.)` — General Physician
2. **Dr. V.K. Verma** — `Neurotherapist (from Canada, North America) • Physiotherapist (Delhi, India)`
3. **Dr. Santosh Verma** — Consultant Doctor

## Timings & Phone
- **Morning:** 9 AM – 2 PM | **Evening:** 3 PM – 8 PM | **Sunday:** 10 AM – 2 PM
- **Phone / WhatsApp:** `8269828203`, `8871531901`

## Run Locally
```powershell
# 1. Frontend install & run
cd frontend
npm install
npm run dev

# 2. Backend API run (in another terminal)
cd backend
npm start
```

## Demo Login (Password: `password123`)
- `admin@healthcareclinic.in` — Dr. A.K. Verma (Admin)
- `doctor@healthcareclinic.in` — Dr. V.K. Verma (Doctor)
- `patient@healthcareclinic.in` — Guest Patient
- `staff@healthcareclinic.in` — Front Desk Staff
