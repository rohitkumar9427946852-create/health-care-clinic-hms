# Database Folder (`database/`)

**Health Care Clinic** ka database layer — **MongoDB Atlas** ke saath ready!

- **`mongoModels.js`** — Mongoose schemas (`User`, `Doctor`, `Appointment`, `Lead`, `Report`, `Feedback`, `ClinicSettings`). Jab `backend/.env` mein `MONGODB_URI` paste karenge, saara data automatically MongoDB Atlas mein save hoga!
- **`db.json`** — Local fallback JSON database (agar `MONGODB_URI` blank ho to bina crash hue chalne ke liye).
- **`schema.sql`** — Optional SQL schema (agar kabhi PostgreSQL / MySQL / Supabase use karna ho).

## MongoDB Atlas Free Setup (2 Minutes)
1. https://www.mongodb.com/atlas par free account banayein.
2. **Build a Database → M0 Free Cluster** banayein.
3. **Database Access** mein username/password banayein aur **Network Access** mein `0.0.0.0/0` allow karein.
4. **Connect → Drivers (Node.js)** se connection string copy karein.
5. `backend/.env` file mein paste karein:
   ```env
   MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/healthcare_clinic?retryWrites=true&w=majority
   ```
6. `backend` mein `npm install` aur `npm start` run karein — **3 doctors & settings automatically seed** ho jayenge!
