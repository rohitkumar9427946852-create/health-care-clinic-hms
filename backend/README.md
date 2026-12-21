# Backend Folder (`backend/`)

Lightweight Node.js REST API server for **Health Care Clinic** — directly connected to `../database/db.json`.

## Start Server
```powershell
cd backend
npm start
```
Runs at: `http://localhost:4000` (health check: `http://localhost:4000/api/health`).

## Available API Routes
- `GET /api/health` — Server status
- `GET /api/doctors` — Dr. A.K. Verma, Dr. V.K. Verma, Dr. Santosh Verma
- `GET /api/appointments` & `POST /api/appointments`
- `GET /api/leads` & `POST /api/leads` (Instagram / Website Form)
- `GET /api/reports`
- `GET /api/feedback` & `POST /api/feedback`
- `GET /api/webhooks/whatsapp` — Meta `hub.challenge` webhook verification
- `POST /api/webhooks/whatsapp` — Inbound WhatsApp Cloud API messages
- `POST /api/webhooks/lead` — Unified website/Instagram webhook
