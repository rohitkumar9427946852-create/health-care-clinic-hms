# Database Folder (`database/`)

Yahan **Health Care Clinic** ka poora database structure rakha gaya hai:

- **`schema.sql`** — Complete SQL tables (`users`, `doctors`, `appointments`, `leads`, `reports`, `feedback`, `automation_rules`, `automation_logs`, `clinic_settings`). Ise aap seedha **PostgreSQL**, **MySQL**, **SQLite**, ya **Supabase** mein import kar sakte hain.
- **`db.json`** — Lightweight local JSON database jo `backend/server.js` turant read/write karta hai (bina koi extra database server install kiye).

## Production DB par Switch Kaise Karein?
1. Supabase / PostgreSQL / MySQL account banayein.
2. `schema.sql` ko SQL Editor mein run karein.
3. `backend/.env` mein `DATABASE_URL` add karein.
