/**
 * Health Care Clinic — Real-Time Backend API (MongoDB Atlas + Live SSE)
 *
 * Full CRUD + Auth + Webhooks + Real-Time Server-Sent Events (/api/events)
 * Auto-falls back to ../database/db.json if MONGODB_URI is not set.
 */

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DB_PATH = path.resolve(__dirname, '..', 'database', 'db.json');
const FRONTEND_DIST = path.resolve(__dirname, '..', 'frontend', 'dist');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

function serveStaticFrontend(req, res, pathname) {
  if (req.method !== 'GET' || pathname.startsWith('/api/')) return false;
  if (!fs.existsSync(FRONTEND_DIST)) return false;

  const safePath = path.normalize(pathname).replace(/^(\.\.[/\\])+/, '');
  let filePath = path.join(FRONTEND_DIST, safePath === '/' ? 'index.html' : safePath);

  if (!filePath.startsWith(FRONTEND_DIST)) return false;
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(FRONTEND_DIST, 'index.html');
  }
  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(res);
  return true;
}

try {
  const dotenv = await import('dotenv');
  dotenv.config({ path: path.resolve(__dirname, '.env') });
} catch {
  // Optional
}

const PORT = Number(process.env.PORT || 4000);
const MONGODB_URI = (process.env.MONGODB_URI || '').trim().replace(/^['"]|['"]$/g, '');
const VERIFY_TOKEN = process.env.WHATSAPP_VERIFY_TOKEN || 'healthcare_clinic_verify_2026';

let mongoReady = false;
let mongoError = null;
let models = null;

function readJsonDb() {
  return JSON.parse(fs.readFileSync(DB_PATH, 'utf-8'));
}

function writeJsonDb(data) {
  fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2), 'utf-8');
}

function normalizePhone(phone = '') {
  const digits = String(phone).replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`;
  if (digits.startsWith('91') && digits.length === 12) {
    return `+91 ${digits.slice(2, 7)} ${digits.slice(7)}`;
  }
  return `+${digits}`;
}

function last10(val = '') {
  const digits = String(val).replace(/\D/g, '');
  return digits.length >= 10 ? digits.slice(-10) : '';
}

function makeId(prefix) {
  return `${prefix}-${Math.floor(1000 + Math.random() * 9000)}`;
}

// Secure built-in scrypt password hashing (zero extra npm dependencies)
function hashPassword(plain = '') {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(plain), salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

function isHashedPassword(stored = '') {
  return String(stored).startsWith('scrypt$') && String(stored).split('$').length === 3;
}

function verifyPassword(plain = '', stored = '') {
  const s = String(stored || '');
  if (!isHashedPassword(s)) {
    return s === String(plain);
  }
  const [, salt, originalHex] = s.split('$');
  const derived = crypto.scryptSync(String(plain), salt, 64);
  const original = Buffer.from(originalHex, 'hex');
  if (derived.length !== original.length) return false;
  return crypto.timingSafeEqual(derived, original);
}

// In-memory auto-generated OTP store (5-minute TTL)
const otpStore = new Map();

function generateOtpCode() {
  return String(crypto.randomInt(100000, 999999));
}

// Connect to MongoDB Atlas (tries default DNS first, falls back to 8.8.8.8/1.1.1.1 on querySrv errors)
if (MONGODB_URI) {
  try {
    const mongoose = (await import('mongoose')).default;
    const { createModels } = await import('../database/mongoModels.js');
    models = createModels(mongoose);
    try {
      await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
    } catch (firstErr) {
      if (String(firstErr?.message || '').includes('querySrv')) {
        const dns = await import('node:dns');
        dns.setServers(['8.8.8.8', '1.1.1.1']);
        await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
      } else {
        throw firstErr;
      }
    }
    mongoReady = true;
    mongoError = null;
    console.log('✅ Connected to MongoDB Atlas!');

    // Ensure legacy non-sparse unique email index doesn't block accounts without email
    try {
      const idxList = await models.UserModel.collection.indexes();
      const emailIdx = idxList.find((idx) => idx.name === 'email_1');
      if (emailIdx && emailIdx.unique && !emailIdx.sparse) {
        await models.UserModel.collection.dropIndex('email_1');
        console.log('🔧 Upgraded email_1 index to sparse unique index.');
      }
      await models.UserModel.syncIndexes();
    } catch (idxErr) {
      console.warn('ℹ️ Index sync skipped:', idxErr?.message);
    }

    const seed = readJsonDb();
    if ((await models.DoctorModel.countDocuments()) === 0 && seed.doctors?.length) {
      await models.DoctorModel.insertMany(seed.doctors);
      console.log(`🌱 Seeded ${seed.doctors.length} doctors into MongoDB.`);
    }
    if ((await models.ClinicSettingsModel.countDocuments()) === 0 && seed.settings) {
      await models.ClinicSettingsModel.create({ key: 'default', ...seed.settings });
      console.log('🌱 Seeded clinic settings into MongoDB.');
    }
    if ((await models.UserModel.countDocuments()) === 0 && seed.users?.length) {
      const adminOnly = seed.users
        .filter((u) => u.id === 'usr-admin' || u.role === 'admin')
        .map((u) => ({
          ...u,
          password: hashPassword(u.password || 'password123'),
        }));
      if (adminOnly.length) {
        await models.UserModel.insertMany(adminOnly);
        console.log('🌱 Seeded default Admin account into MongoDB.');
      }
    }
  } catch (err) {
    mongoError = err?.message || 'Unknown MongoDB error';
    console.error('⚠️ MongoDB connection failed, falling back to local db.json:', mongoError);
    mongoReady = false;
  }
} else {
  mongoError = 'MONGODB_URI environment variable is not set';
  console.log('ℹ️ MONGODB_URI not set — using local database/db.json');
}

// ---------------------------------------------------------------------------
// Live Real-Time Broadcaster (Server-Sent Events)
// ---------------------------------------------------------------------------
const sseClients = new Set();

function broadcast(eventType, payload = {}) {
  const msg = `event: ${eventType}\ndata: ${JSON.stringify({ ...payload, at: new Date().toISOString() })}\n\n`;
  for (const res of sseClients) {
    try {
      res.write(msg);
    } catch {
      sseClients.delete(res);
    }
  }
}

function sendJson(res, status, payload) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type,Authorization',
  });
  res.end(JSON.stringify(payload));
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk.toString();
    });
    req.on('end', () => {
      if (!body) return resolve({});
      try {
        resolve(JSON.parse(body));
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function matchUser(users, identifier) {
  const cleaned = String(identifier || '').trim().toLowerCase();
  const cleanedUpper = String(identifier || '').trim().toUpperCase();
  const l10 = cleaned.startsWith('hcc-') ? '' : last10(identifier);
  const exact = users.find(
    (u) =>
      String(u.email || '').toLowerCase() === cleaned ||
      String(u.uniqueCode || '').toUpperCase() === cleanedUpper ||
      String(u.id || '').toUpperCase() === cleanedUpper
  );
  if (exact) return exact;
  if (l10) {
    const matches = users.filter((u) => last10(u.phone) === l10);
    if (matches.length === 1) return matches[0];
    if (matches.length > 1) return { __ambiguous: true };
  }
  return null;
}

function sanitizeUser(u) {
  if (!u) return null;
  const obj = typeof u.toObject === 'function' ? u.toObject() : { ...u };
  delete obj.password;
  return obj;
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type,Authorization',
    });
    return res.end();
  }

  const url = new URL(req.url || '/', `http://localhost:${PORT}`);
  const pathname = url.pathname;

  try {
    // Live SSE Stream
    if (req.method === 'GET' && pathname === '/api/events') {
      res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
        'Access-Control-Allow-Origin': '*',
      });
      res.write(`event: connected\ndata: ${JSON.stringify({ mode: mongoReady ? 'mongodb' : 'json' })}\n\n`);
      sseClients.add(res);
      req.on('close', () => sseClients.delete(res));
      return;
    }

    // Health
    if (req.method === 'GET' && pathname === '/api/health') {
      const hasWa =
        Boolean((process.env.WHATSAPP_TOKEN || '').trim()) &&
        Boolean((process.env.WHATSAPP_PHONE_NUMBER_ID || '').trim());
      const smsProvider = hasWa
        ? 'whatsapp'
        : (process.env.FAST2SMS_API_KEY || '').trim()
          ? 'fast2sms'
          : (process.env.TWILIO_ACCOUNT_SID || '').trim()
            ? 'twilio'
            : 'none';
      return sendJson(res, 200, {
        status: 'ok',
        clinic: 'Health Care Clinic',
        database: mongoReady ? 'MongoDB Atlas' : 'database/db.json',
        mongoConfigured: Boolean(MONGODB_URI),
        mongoError: mongoReady ? null : mongoError,
        smsProvider,
        liveClients: sseClients.size,
        timestamp: new Date().toISOString(),
      });
    }

    // Bootstrap (fetch full clinic dataset in 1 request)
    if (req.method === 'GET' && pathname === '/api/bootstrap') {
      if (mongoReady) {
        const [
          doctors,
          appointments,
          leads,
          reports,
          feedback,
          settings,
          users,
          attendance,
          otSchedule,
          salaries,
          prescriptions,
          invoices,
          expenses,
        ] = await Promise.all([
          models.DoctorModel.find().lean(),
          models.AppointmentModel.find().sort({ createdAt: -1 }).lean(),
          models.LeadModel.find().sort({ createdAt: -1 }).lean(),
          models.ReportModel.find().sort({ createdAt: -1 }).lean(),
          models.FeedbackModel.find().sort({ createdAt: -1 }).lean(),
          models.ClinicSettingsModel.findOne({ key: 'default' }).lean(),
          models.UserModel.find().lean(),
          models.AttendanceModel.find().sort({ date: -1, createdAt: -1 }).lean(),
          models.OTScheduleModel.find().sort({ date: -1, createdAt: -1 }).lean(),
          models.SalaryModel.find().lean(),
          models.PrescriptionModel.find().sort({ createdAt: -1 }).lean(),
          models.InvoiceModel.find().sort({ createdAt: -1 }).lean(),
          models.ExpenseModel.find().sort({ date: -1, createdAt: -1 }).lean(),
        ]);
        return sendJson(res, 200, {
          database: 'mongodb',
          doctors,
          appointments,
          leads,
          reports,
          feedback,
          settings: settings || null,
          users: users.map(sanitizeUser),
          attendance,
          otSchedule,
          salaries,
          prescriptions,
          invoices,
          expenses,
        });
      }
      const db = readJsonDb();
      return sendJson(res, 200, {
        database: 'json',
        doctors: db.doctors || [],
        appointments: db.appointments || [],
        leads: db.leads || [],
        reports: db.reports || [],
        feedback: db.feedback || [],
        settings: db.settings || null,
        users: (db.users || []).map(sanitizeUser),
        attendance: db.attendance || [],
        otSchedule: db.otSchedule || [],
        salaries: db.salaries || [],
        prescriptions: db.prescriptions || [],
        invoices: db.invoices || [],
        expenses: db.expenses || [],
      });
    }

    // ---------------- AUTH ----------------
    if (req.method === 'POST' && pathname === '/api/auth/login') {
      const { identifier, password } = await parseBody(req);
      const users = mongoReady ? await models.UserModel.find().lean() : readJsonDb().users || [];
      const found = matchUser(users, identifier);
      if (found?.__ambiguous) {
        return sendJson(res, 409, {
          ok: false,
          error:
            'Multiple accounts share this mobile number. Please sign in using your Email or Unique ID (e.g., HCC-PT-xxxx).',
        });
      }
      if (!found) {
        return sendJson(res, 404, {
          ok: false,
          error: 'No account found with this Unique ID, email, or mobile number.',
        });
      }
      if (!verifyPassword(password, found.password)) {
        return sendJson(res, 401, { ok: false, error: 'Incorrect password. Please try again.' });
      }
      // Seamlessly upgrade legacy plain-text passwords to scrypt hash
      const upgradeFields = { lastLoginAt: new Date() };
      if (!isHashedPassword(found.password)) {
        upgradeFields.password = hashPassword(password);
      }
      if (mongoReady) {
        await models.UserModel.updateOne({ id: found.id }, upgradeFields);
      } else if (upgradeFields.password) {
        const db = readJsonDb();
        db.users = (db.users || []).map((u) =>
          u.id === found.id ? { ...u, password: upgradeFields.password } : u
        );
        writeJsonDb(db);
      }
      return sendJson(res, 200, { ok: true, user: sanitizeUser(found) });
    }

    if (req.method === 'POST' && pathname === '/api/auth/request-otp') {
      const { identifier } = await parseBody(req);
      const users = mongoReady ? await models.UserModel.find().lean() : readJsonDb().users || [];
      const found = matchUser(users, identifier);
      if (found?.__ambiguous) {
        return sendJson(res, 409, {
          ok: false,
          error: 'Multiple accounts share this mobile number. Please enter your Email or Unique ID.',
        });
      }
      if (!found) {
        return sendJson(res, 404, {
          ok: false,
          error: 'No account found with this mobile number, email, or Unique ID.',
        });
      }
      const otp = generateOtpCode();
      otpStore.set(found.id, { otp, expiresAt: Date.now() + 5 * 60 * 1000 });

      const phone10 = last10(found.phone);
      const waToken = (process.env.WHATSAPP_TOKEN || '').trim();
      const waPhoneId = (process.env.WHATSAPP_PHONE_NUMBER_ID || '').trim();
      const waTemplate = (process.env.WHATSAPP_OTP_TEMPLATE || '').trim();
      const fast2smsKey = (process.env.FAST2SMS_API_KEY || '').trim();
      const twilioSid = (process.env.TWILIO_ACCOUNT_SID || '').trim();
      const twilioToken = (process.env.TWILIO_AUTH_TOKEN || '').trim();
      const twilioFrom = (process.env.TWILIO_PHONE_NUMBER || '').trim();

      // 0) Try Meta WhatsApp Cloud API (if configured in Render)
      if (waToken && waPhoneId) {
        if (!phone10) {
          return sendJson(res, 400, {
            ok: false,
            error: 'No 10-digit WhatsApp mobile number is linked to this account.',
          });
        }
        try {
          const waBody = waTemplate
            ? {
                messaging_product: 'whatsapp',
                to: `91${phone10}`,
                type: 'template',
                template: {
                  name: waTemplate,
                  language: { code: 'en' },
                  components: [
                    { type: 'body', parameters: [{ type: 'text', text: otp }] },
                  ],
                },
              }
            : {
                messaging_product: 'whatsapp',
                to: `91${phone10}`,
                type: 'text',
                text: {
                  body: `Your Health Care Clinic password reset OTP is ${otp}. Valid for 5 minutes. Do not share this code.`,
                },
              };
          const waRes = await fetch(`https://graph.facebook.com/v21.0/${waPhoneId}/messages`, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${waToken}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(waBody),
          });
          const waData = await waRes.json().catch(() => ({}));
          if (waRes.ok && waData?.messages?.[0]?.id) {
            return sendJson(res, 200, {
              ok: true,
              smsSent: true,
              provider: 'whatsapp',
              expiresInSeconds: 300,
              maskedPhone: `+91 ••••• ••${phone10.slice(-3)}`,
            });
          }
          const waErr = waData?.error?.message || `HTTP ${waRes.status}`;
          console.error('WhatsApp OTP rejected:', waErr);
          if (!fast2smsKey && !twilioSid) {
            return sendJson(res, 502, {
              ok: false,
              error: `WhatsApp OTP failed (${waErr}). Check WHATSAPP_TOKEN / template in Render.`,
            });
          }
        } catch (err) {
          console.error('WhatsApp OTP error:', err?.message);
          if (!fast2smsKey && !twilioSid) {
            return sendJson(res, 502, {
              ok: false,
              error: 'Could not reach WhatsApp API right now. Please try again.',
            });
          }
        }
      }

      // 1) Try Fast2SMS (popular Indian SMS gateway)
      if (fast2smsKey && !phone10) {
        return sendJson(res, 400, {
          ok: false,
          error: 'No 10-digit mobile number is linked to this account for SMS OTP.',
        });
      }
      if (fast2smsKey && phone10) {
        try {
          const fast2smsRoute = (process.env.FAST2SMS_ROUTE || 'otp').trim();
          const smsPayload =
            fast2smsRoute === 'q'
              ? {
                  route: 'q',
                  message: `Your Health Care Clinic password reset OTP is ${otp}. Valid for 5 minutes.`,
                  language: 'english',
                  numbers: phone10,
                }
              : {
                  route: 'otp',
                  variables_values: otp,
                  numbers: phone10,
                };
          const smsRes = await fetch('https://www.fast2sms.com/dev/bulkV2', {
            method: 'POST',
            headers: {
              authorization: fast2smsKey,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(smsPayload),
          });
          const smsData = await smsRes.json().catch(() => ({}));
          if (smsRes.ok && smsData?.return === true) {
            return sendJson(res, 200, {
              ok: true,
              smsSent: true,
              provider: 'fast2sms',
              expiresInSeconds: 300,
              maskedPhone: `+91 ••••• ••${phone10.slice(-3)}`,
            });
          }
          const providerMsg = Array.isArray(smsData?.message)
            ? smsData.message.join(', ')
            : smsData?.message || `HTTP ${smsRes.status}`;
          console.error('Fast2SMS rejected:', providerMsg);
          return sendJson(res, 502, {
            ok: false,
            error: `SMS sending failed (${providerMsg}). Please check Fast2SMS key/balance in Render.`,
          });
        } catch (smsErr) {
          console.error('Fast2SMS error:', smsErr?.message);
          return sendJson(res, 502, {
            ok: false,
            error: 'Could not reach Fast2SMS gateway right now. Please try again in a moment.',
          });
        }
      }

      // 2) Try Twilio SMS (global SMS gateway)
      if (twilioSid && twilioToken && twilioFrom && phone10) {
        try {
          const bodyParams = new URLSearchParams({
            To: `+91${phone10}`,
            From: twilioFrom,
            Body: `Your Health Care Clinic password reset OTP is ${otp}. Valid for 5 minutes. Do not share this code.`,
          });
          const auth = Buffer.from(`${twilioSid}:${twilioToken}`).toString('base64');
          const twRes = await fetch(
            `https://api.twilio.com/2010-04-01/Accounts/${twilioSid}/Messages.json`,
            {
              method: 'POST',
              headers: {
                Authorization: `Basic ${auth}`,
                'Content-Type': 'application/x-www-form-urlencoded',
              },
              body: bodyParams.toString(),
            }
          );
          if (twRes.ok) {
            return sendJson(res, 200, {
              ok: true,
              smsSent: true,
              expiresInSeconds: 300,
              maskedPhone: `+91 ••••• ••${phone10.slice(-3)}`,
            });
          }
        } catch (twErr) {
          console.error('Twilio error:', twErr?.message);
        }
      }

      // Fallback ONLY when no SMS provider env key is configured yet
      return sendJson(res, 200, {
        ok: true,
        smsSent: false,
        otp,
        expiresInSeconds: 300,
        maskedPhone: phone10 ? `+91 ••••• ••${phone10.slice(-3)}` : '',
      });
    }

    if (req.method === 'POST' && pathname === '/api/auth/verify-otp') {
      const { identifier, otp } = await parseBody(req);
      const users = mongoReady ? await models.UserModel.find().lean() : readJsonDb().users || [];
      const found = matchUser(users, identifier);
      if (!found || found.__ambiguous) {
        return sendJson(res, 404, { ok: false, error: 'Account not found.' });
      }
      const record = otpStore.get(found.id);
      if (!record || Date.now() > record.expiresAt) {
        otpStore.delete(found.id);
        return sendJson(res, 400, { ok: false, error: 'OTP expired. Please generate a new OTP.' });
      }
      if (record.otp !== String(otp || '').trim()) {
        return sendJson(res, 400, { ok: false, error: 'Invalid OTP code. Please check and try again.' });
      }
      return sendJson(res, 200, { ok: true, user: sanitizeUser(found) });
    }

    if (req.method === 'POST' && pathname === '/api/auth/register') {
      const body = await parseBody(req);
      const email = String(body.email || '').trim().toLowerCase();
      const plainPassword = String(body.password || '');
      if (!plainPassword || plainPassword.length < 6) {
        return sendJson(res, 400, { ok: false, error: 'Password must be at least 6 characters.' });
      }
      const users = mongoReady ? await models.UserModel.find().lean() : readJsonDb().users || [];
      if (email && users.some((u) => String(u.email || '').toLowerCase() === email)) {
        return sendJson(res, 409, {
          ok: false,
          error: 'An account with this email already exists. Please Sign In or use Forgot Password.',
        });
      }
      const safeRole = ['patient', 'doctor', 'staff'].includes(body.role) ? body.role : 'patient';
      const prefix = safeRole === 'doctor' ? 'DOC' : safeRole === 'staff' ? 'STF' : 'PT';
      let uniqueCode = String(body.uniqueCode || '').trim().toUpperCase();
      if (!uniqueCode || users.some((u) => String(u.uniqueCode || '').toUpperCase() === uniqueCode)) {
        do {
          uniqueCode = `HCC-${prefix}-${crypto.randomInt(1000, 9999)}`;
        } while (users.some((u) => String(u.uniqueCode || '').toUpperCase() === uniqueCode));
      }
      let userId = String(body.id || '').trim();
      if (!userId || users.some((u) => u.id === userId)) {
        userId = `usr-${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}`;
      }
      const newUser = {
        ...body,
        name: String(body.name || '').trim(),
        role: safeRole,
        id: userId,
        uniqueCode,
        phone: normalizePhone(body.phone) || String(body.phone || '').trim(),
        password: hashPassword(plainPassword),
        createdAt: new Date().toISOString(),
        lastLoginAt: new Date().toISOString(),
      };
      if (email) {
        newUser.email = email;
      } else {
        delete newUser.email;
      }
      if (mongoReady) {
        try {
          await models.UserModel.create(newUser);
        } catch (createErr) {
          if (createErr?.code === 11000) {
            return sendJson(res, 409, {
              ok: false,
              error: 'An account with this email or ID already exists. Please Sign In or use Forgot Password.',
            });
          }
          console.error('Mongo register error:', createErr?.message);
          return sendJson(res, 500, {
            ok: false,
            error: `Database save failed (${createErr?.message || 'unknown error'}).`,
          });
        }
      } else {
        const db = readJsonDb();
        db.users.unshift(newUser);
        writeJsonDb(db);
      }
      broadcast('data_updated', { resource: 'users', action: 'create' });
      return sendJson(res, 201, { ok: true, user: sanitizeUser(newUser) });
    }

    if (req.method === 'POST' && pathname === '/api/auth/reset-password') {
      const { identifier, newPassword, otp } = await parseBody(req);
      const users = mongoReady ? await models.UserModel.find().lean() : readJsonDb().users || [];
      const found = matchUser(users, identifier);
      if (!found || found.__ambiguous) {
        return sendJson(res, 404, { ok: false, error: 'No account found with this ID, email, or mobile number.' });
      }
      if (!newPassword || newPassword.length < 6) {
        return sendJson(res, 400, { ok: false, error: 'Password must be at least 6 characters.' });
      }
      if (otp) {
        const record = otpStore.get(found.id);
        if (!record || Date.now() > record.expiresAt || record.otp !== String(otp).trim()) {
          return sendJson(res, 400, { ok: false, error: 'Invalid or expired OTP.' });
        }
        otpStore.delete(found.id);
      }
      const hashed = hashPassword(newPassword);
      if (mongoReady) {
        await models.UserModel.updateOne({ id: found.id }, { password: hashed });
      } else {
        const db = readJsonDb();
        db.users = db.users.map((u) => (u.id === found.id ? { ...u, password: hashed } : u));
        writeJsonDb(db);
      }
      broadcast('data_updated', { resource: 'users', action: 'password_reset' });
      return sendJson(res, 200, { ok: true });
    }

    const userPatch = pathname.match(/^\/api\/users\/([^/]+)$/);
    if (req.method === 'PATCH' && userPatch) {
      const id = decodeURIComponent(userPatch[1]);
      const updates = await parseBody(req);
      let updated = null;
      if (mongoReady) {
        updated = await models.UserModel.findOneAndUpdate({ id }, updates, { new: true }).lean();
      } else {
        const db = readJsonDb();
        db.users = db.users.map((u) => (u.id === id ? (updated = { ...u, ...updates }) : u));
        writeJsonDb(db);
      }
      if (!updated) return sendJson(res, 404, { error: 'User not found' });
      broadcast('data_updated', { resource: 'users', action: 'update' });
      return sendJson(res, 200, updated);
    }

    // ---------------- SETTINGS ----------------
    if (req.method === 'GET' && pathname === '/api/settings') {
      const data = mongoReady
        ? await models.ClinicSettingsModel.findOne({ key: 'default' }).lean()
        : readJsonDb().settings;
      return sendJson(res, 200, data || {});
    }

    if (req.method === 'PATCH' && pathname === '/api/settings') {
      const updates = await parseBody(req);
      let updated;
      if (mongoReady) {
        updated = await models.ClinicSettingsModel.findOneAndUpdate(
          { key: 'default' },
          { key: 'default', ...updates },
          { new: true, upsert: true }
        ).lean();
      } else {
        const db = readJsonDb();
        db.settings = { ...db.settings, ...updates };
        updated = db.settings;
        writeJsonDb(db);
      }
      broadcast('data_updated', { resource: 'settings', action: 'update' });
      return sendJson(res, 200, updated);
    }

    // ---------------- DOCTORS ----------------
    if (req.method === 'GET' && pathname === '/api/doctors') {
      const data = mongoReady ? await models.DoctorModel.find().lean() : readJsonDb().doctors;
      return sendJson(res, 200, data);
    }

    if (req.method === 'POST' && pathname === '/api/doctors') {
      const body = await parseBody(req);
      const doc = { id: body.id || makeId('doc'), ...body };
      if (mongoReady) await models.DoctorModel.create(doc);
      else {
        const db = readJsonDb();
        db.doctors.push(doc);
        writeJsonDb(db);
      }
      broadcast('data_updated', { resource: 'doctors', action: 'create' });
      return sendJson(res, 201, doc);
    }

    const docPatch = pathname.match(/^\/api\/doctors\/([^/]+)$/);
    if (req.method === 'PATCH' && docPatch) {
      const id = decodeURIComponent(docPatch[1]);
      const updates = await parseBody(req);
      let updated = null;
      if (mongoReady) {
        updated = await models.DoctorModel.findOneAndUpdate({ id }, updates, { new: true }).lean();
      } else {
        const db = readJsonDb();
        db.doctors = db.doctors.map((d) => (d.id === id ? (updated = { ...d, ...updates }) : d));
        writeJsonDb(db);
      }
      if (!updated) return sendJson(res, 404, { error: 'Doctor not found' });
      broadcast('data_updated', { resource: 'doctors', action: 'update' });
      return sendJson(res, 200, updated);
    }

    // ---------------- APPOINTMENTS ----------------
    if (req.method === 'GET' && pathname === '/api/appointments') {
      const data = mongoReady
        ? await models.AppointmentModel.find().sort({ createdAt: -1 }).lean()
        : readJsonDb().appointments;
      return sendJson(res, 200, data);
    }

    if (req.method === 'POST' && pathname === '/api/appointments') {
      const body = await parseBody(req);
      // Prevent duplicate double-booking for the same doctor, date & slot
      const existingList = mongoReady
        ? await models.AppointmentModel.find({
            doctorId: body.doctorId,
            date: body.date,
            status: { $ne: 'Cancelled' },
          }).lean()
        : (readJsonDb().appointments || []).filter(
            (a) => a.doctorId === body.doctorId && a.date === body.date && a.status !== 'Cancelled'
          );
      if (existingList.some((a) => a.timeSlot === body.timeSlot)) {
        return sendJson(res, 409, {
          error: 'This time slot is already booked for the selected doctor.',
        });
      }
      let computedSerial = Number(body.serialNo) || 0;
      if (!computedSerial) {
        computedSerial = existingList.length + 1;
      }
      const apt = {
        id: body.id || makeId('APT'),
        ...body,
        serialNo: computedSerial,
        patientPhone: normalizePhone(body.patientPhone),
        status: body.status || 'Confirmed',
        source: body.source || 'API',
        createdAt: new Date().toISOString(),
      };
      if (mongoReady) await models.AppointmentModel.create(apt);
      else {
        const db = readJsonDb();
        db.appointments.unshift(apt);
        writeJsonDb(db);
      }
      broadcast('data_updated', { resource: 'appointments', action: 'create' });
      return sendJson(res, 201, apt);
    }

    const aptPatch = pathname.match(/^\/api\/appointments\/([^/]+)$/);
    if (req.method === 'PATCH' && aptPatch) {
      const id = decodeURIComponent(aptPatch[1]);
      const updates = await parseBody(req);
      let updated = null;
      if (mongoReady) {
        updated = await models.AppointmentModel.findOneAndUpdate({ id }, updates, { new: true }).lean();
      } else {
        const db = readJsonDb();
        db.appointments = db.appointments.map((a) => (a.id === id ? (updated = { ...a, ...updates }) : a));
        writeJsonDb(db);
      }
      if (!updated) return sendJson(res, 404, { error: 'Appointment not found' });
      broadcast('data_updated', { resource: 'appointments', action: 'update' });
      return sendJson(res, 200, updated);
    }

    // ---------------- LEADS ----------------
    if (req.method === 'GET' && pathname === '/api/leads') {
      const data = mongoReady
        ? await models.LeadModel.find().sort({ createdAt: -1 }).lean()
        : readJsonDb().leads;
      return sendJson(res, 200, data);
    }

    if (req.method === 'POST' && (pathname === '/api/leads' || pathname === '/api/webhooks/lead')) {
      const body = await parseBody(req);
      const normPhone = normalizePhone(body.phone);
      const l10 = last10(normPhone);

      // Deduplicate leads by mobile number (update existing instead of creating duplicate row)
      if (l10) {
        const allLeads = mongoReady ? await models.LeadModel.find().lean() : readJsonDb().leads || [];
        const existing = allLeads.find((l) => last10(l.phone) === l10);
        if (existing) {
          const updates = {
            name: body.name || existing.name,
            source: body.source || existing.source,
            interest: body.interest || existing.interest,
            notes: body.notes || existing.notes,
            lastContactedAt: new Date().toISOString(),
          };
          let updated = null;
          if (mongoReady) {
            updated = await models.LeadModel.findOneAndUpdate({ id: existing.id }, updates, { new: true }).lean();
          } else {
            const db = readJsonDb();
            db.leads = db.leads.map((l) => (l.id === existing.id ? (updated = { ...l, ...updates }) : l));
            writeJsonDb(db);
          }
          broadcast('data_updated', { resource: 'leads', action: 'update' });
          return sendJson(res, 200, { saved: true, deduplicated: true, lead: updated });
        }
      }

      const lead = {
        id: body.id || makeId('LD'),
        ...body,
        name: body.name || 'New Lead',
        phone: normPhone,
        source: body.source || 'Website Form',
        interest: body.interest || 'General Consultation',
        stage: body.stage || 'New Lead',
        createdAt: new Date().toISOString(),
      };
      if (mongoReady) await models.LeadModel.create(lead);
      else {
        const db = readJsonDb();
        db.leads.unshift(lead);
        writeJsonDb(db);
      }
      broadcast('data_updated', { resource: 'leads', action: 'create' });
      return sendJson(res, 201, { saved: true, lead });
    }

    const leadPatch = pathname.match(/^\/api\/leads\/([^/]+)$/);
    if (req.method === 'PATCH' && leadPatch) {
      const id = decodeURIComponent(leadPatch[1]);
      const updates = await parseBody(req);
      let updated = null;
      if (mongoReady) {
        updated = await models.LeadModel.findOneAndUpdate({ id }, updates, { new: true }).lean();
      } else {
        const db = readJsonDb();
        db.leads = db.leads.map((l) => (l.id === id ? (updated = { ...l, ...updates }) : l));
        writeJsonDb(db);
      }
      if (!updated) return sendJson(res, 404, { error: 'Lead not found' });
      broadcast('data_updated', { resource: 'leads', action: 'update' });
      return sendJson(res, 200, updated);
    }

    // ---------------- REPORTS ----------------
    if (req.method === 'GET' && pathname === '/api/reports') {
      const data = mongoReady
        ? await models.ReportModel.find().sort({ createdAt: -1 }).lean()
        : readJsonDb().reports;
      return sendJson(res, 200, data);
    }

    if (req.method === 'POST' && pathname === '/api/reports') {
      const body = await parseBody(req);
      const report = { id: body.id || makeId('RPT'), ...body, createdAt: new Date().toISOString() };
      if (mongoReady) await models.ReportModel.create(report);
      else {
        const db = readJsonDb();
        db.reports.unshift(report);
        writeJsonDb(db);
      }
      broadcast('data_updated', { resource: 'reports', action: 'create' });
      return sendJson(res, 201, report);
    }

    const reportPatch = pathname.match(/^\/api\/reports\/([^/]+)$/);
    if (req.method === 'PATCH' && reportPatch) {
      const id = decodeURIComponent(reportPatch[1]);
      const updates = await parseBody(req);
      let updated = null;
      if (mongoReady) {
        updated = await models.ReportModel.findOneAndUpdate({ id }, updates, { new: true }).lean();
      } else {
        const db = readJsonDb();
        db.reports = db.reports.map((r) => (r.id === id ? (updated = { ...r, ...updates }) : r));
        writeJsonDb(db);
      }
      if (!updated) return sendJson(res, 404, { error: 'Report not found' });
      broadcast('data_updated', { resource: 'reports', action: 'update' });
      return sendJson(res, 200, updated);
    }

    // ---------------- FEEDBACK ----------------
    if (req.method === 'GET' && pathname === '/api/feedback') {
      const data = mongoReady
        ? await models.FeedbackModel.find().sort({ createdAt: -1 }).lean()
        : readJsonDb().feedback;
      return sendJson(res, 200, data);
    }

    if (req.method === 'POST' && pathname === '/api/feedback') {
      const body = await parseBody(req);
      const entry = { id: body.id || makeId('FB'), ...body, createdAt: new Date().toISOString() };
      if (mongoReady) await models.FeedbackModel.create(entry);
      else {
        const db = readJsonDb();
        db.feedback.unshift(entry);
        writeJsonDb(db);
      }
      broadcast('data_updated', { resource: 'feedback', action: 'create' });
      return sendJson(res, 201, entry);
    }

    // ---------------- ATTENDANCE ----------------
    if (req.method === 'GET' && pathname === '/api/attendance') {
      const data = mongoReady
        ? await models.AttendanceModel.find().sort({ date: -1, createdAt: -1 }).lean()
        : readJsonDb().attendance || [];
      return sendJson(res, 200, data);
    }

    if (req.method === 'POST' && pathname === '/api/attendance') {
      const body = await parseBody(req);
      const entry = { id: body.id || makeId('ATT'), ...body };
      if (mongoReady) {
        await models.AttendanceModel.findOneAndUpdate({ id: entry.id }, entry, { upsert: true, new: true });
      } else {
        const db = readJsonDb();
        db.attendance = [entry, ...(db.attendance || []).filter((a) => a.id !== entry.id)];
        writeJsonDb(db);
      }
      broadcast('data_updated', { resource: 'attendance', action: 'upsert' });
      return sendJson(res, 201, entry);
    }

    const attPatch = pathname.match(/^\/api\/attendance\/([^/]+)$/);
    if (req.method === 'PATCH' && attPatch) {
      const id = decodeURIComponent(attPatch[1]);
      const updates = await parseBody(req);
      let updated = null;
      if (mongoReady) {
        updated = await models.AttendanceModel.findOneAndUpdate({ id }, updates, { new: true, upsert: true }).lean();
      } else {
        const db = readJsonDb();
        const list = db.attendance || [];
        const exists = list.some((a) => a.id === id);
        db.attendance = exists
          ? list.map((a) => (a.id === id ? (updated = { ...a, ...updates }) : a))
          : [(updated = { id, ...updates }), ...list];
        writeJsonDb(db);
      }
      broadcast('data_updated', { resource: 'attendance', action: 'update' });
      return sendJson(res, 200, updated);
    }

    // ---------------- OT / PROCEDURE SCHEDULE ----------------
    if (req.method === 'GET' && pathname === '/api/ot-schedule') {
      const data = mongoReady
        ? await models.OTScheduleModel.find().sort({ date: -1, createdAt: -1 }).lean()
        : readJsonDb().otSchedule || [];
      return sendJson(res, 200, data);
    }

    if (req.method === 'POST' && pathname === '/api/ot-schedule') {
      const body = await parseBody(req);
      const entry = { id: body.id || makeId('OT'), ...body };
      if (mongoReady) await models.OTScheduleModel.create(entry);
      else {
        const db = readJsonDb();
        db.otSchedule = [entry, ...(db.otSchedule || [])];
        writeJsonDb(db);
      }
      broadcast('data_updated', { resource: 'otSchedule', action: 'create' });
      return sendJson(res, 201, entry);
    }

    const otPatch = pathname.match(/^\/api\/ot-schedule\/([^/]+)$/);
    if (req.method === 'PATCH' && otPatch) {
      const id = decodeURIComponent(otPatch[1]);
      const updates = await parseBody(req);
      let updated = null;
      if (mongoReady) {
        updated = await models.OTScheduleModel.findOneAndUpdate({ id }, updates, { new: true }).lean();
      } else {
        const db = readJsonDb();
        db.otSchedule = (db.otSchedule || []).map((o) => (o.id === id ? (updated = { ...o, ...updates }) : o));
        writeJsonDb(db);
      }
      if (!updated) return sendJson(res, 404, { error: 'OT item not found' });
      broadcast('data_updated', { resource: 'otSchedule', action: 'update' });
      return sendJson(res, 200, updated);
    }

    // ---------------- SALARIES / PAYROLL ----------------
    if (req.method === 'GET' && pathname === '/api/salaries') {
      const data = mongoReady ? await models.SalaryModel.find().lean() : readJsonDb().salaries || [];
      return sendJson(res, 200, data);
    }

    const salaryPatch = pathname.match(/^\/api\/salaries\/([^/]+)$/);
    if (req.method === 'PATCH' && salaryPatch) {
      const userId = decodeURIComponent(salaryPatch[1]);
      const updates = await parseBody(req);
      let updated = null;
      if (mongoReady) {
        updated = await models.SalaryModel.findOneAndUpdate(
          { userId },
          { ...updates, userId },
          { new: true, upsert: true }
        ).lean();
      } else {
        const db = readJsonDb();
        const list = db.salaries || [];
        const exists = list.some((s) => s.userId === userId);
        db.salaries = exists
          ? list.map((s) => (s.userId === userId ? (updated = { ...s, ...updates }) : s))
          : [...list, (updated = { userId, ...updates })];
        writeJsonDb(db);
      }
      broadcast('data_updated', { resource: 'salaries', action: 'update' });
      return sendJson(res, 200, updated);
    }

    // ---------------- PRESCRIPTIONS (Rx) ----------------
    if (req.method === 'GET' && pathname === '/api/prescriptions') {
      const data = mongoReady
        ? await models.PrescriptionModel.find().sort({ createdAt: -1 }).lean()
        : readJsonDb().prescriptions || [];
      return sendJson(res, 200, data);
    }

    if (req.method === 'POST' && pathname === '/api/prescriptions') {
      const body = await parseBody(req);
      const entry = { id: body.id || makeId('RX'), ...body, createdAt: new Date().toISOString() };
      if (mongoReady) await models.PrescriptionModel.create(entry);
      else {
        const db = readJsonDb();
        db.prescriptions = [entry, ...(db.prescriptions || [])];
        writeJsonDb(db);
      }
      broadcast('data_updated', { resource: 'prescriptions', action: 'create' });
      return sendJson(res, 201, entry);
    }

    const rxPatch = pathname.match(/^\/api\/prescriptions\/([^/]+)$/);
    if (req.method === 'PATCH' && rxPatch) {
      const id = decodeURIComponent(rxPatch[1]);
      const updates = await parseBody(req);
      let updated = null;
      if (mongoReady) {
        updated = await models.PrescriptionModel.findOneAndUpdate({ id }, updates, { new: true }).lean();
      } else {
        const db = readJsonDb();
        db.prescriptions = (db.prescriptions || []).map((r) => (r.id === id ? (updated = { ...r, ...updates }) : r));
        writeJsonDb(db);
      }
      if (!updated) return sendJson(res, 404, { error: 'Prescription not found' });
      broadcast('data_updated', { resource: 'prescriptions', action: 'update' });
      return sendJson(res, 200, updated);
    }

    // ---------------- BILLING / INVOICES ----------------
    if (req.method === 'GET' && pathname === '/api/invoices') {
      const data = mongoReady
        ? await models.InvoiceModel.find().sort({ createdAt: -1 }).lean()
        : readJsonDb().invoices || [];
      return sendJson(res, 200, data);
    }

    if (req.method === 'POST' && pathname === '/api/invoices') {
      const body = await parseBody(req);
      const entry = { id: body.id || makeId('INV'), ...body, createdAt: new Date().toISOString() };
      if (mongoReady) await models.InvoiceModel.create(entry);
      else {
        const db = readJsonDb();
        db.invoices = [entry, ...(db.invoices || [])];
        writeJsonDb(db);
      }
      broadcast('data_updated', { resource: 'invoices', action: 'create' });
      return sendJson(res, 201, entry);
    }

    const invPatch = pathname.match(/^\/api\/invoices\/([^/]+)$/);
    if (req.method === 'PATCH' && invPatch) {
      const id = decodeURIComponent(invPatch[1]);
      const updates = await parseBody(req);
      let updated = null;
      if (mongoReady) {
        updated = await models.InvoiceModel.findOneAndUpdate({ id }, updates, { new: true }).lean();
      } else {
        const db = readJsonDb();
        db.invoices = (db.invoices || []).map((i) => (i.id === id ? (updated = { ...i, ...updates }) : i));
        writeJsonDb(db);
      }
      if (!updated) return sendJson(res, 404, { error: 'Invoice not found' });
      broadcast('data_updated', { resource: 'invoices', action: 'update' });
      return sendJson(res, 200, updated);
    }

    // ---------------- DAILY EXPENSES ----------------
    if (req.method === 'GET' && pathname === '/api/expenses') {
      const data = mongoReady
        ? await models.ExpenseModel.find().sort({ date: -1, createdAt: -1 }).lean()
        : readJsonDb().expenses || [];
      return sendJson(res, 200, data);
    }

    if (req.method === 'POST' && pathname === '/api/expenses') {
      const body = await parseBody(req);
      const entry = { id: body.id || makeId('EXP'), ...body, createdAt: new Date().toISOString() };
      if (mongoReady) await models.ExpenseModel.create(entry);
      else {
        const db = readJsonDb();
        db.expenses = [entry, ...(db.expenses || [])];
        writeJsonDb(db);
      }
      broadcast('data_updated', { resource: 'expenses', action: 'create' });
      return sendJson(res, 201, entry);
    }

    // ---------------- WHATSAPP WEBHOOKS ----------------
    if (req.method === 'GET' && pathname === '/api/webhooks/whatsapp') {
      const mode = url.searchParams.get('hub.mode');
      const token = url.searchParams.get('hub.verify_token');
      const challenge = url.searchParams.get('hub.challenge');
      if (mode === 'subscribe' && token === VERIFY_TOKEN) {
        res.writeHead(200, { 'Content-Type': 'text/plain' });
        return res.end(challenge || '');
      }
      return sendJson(res, 403, { error: 'Verification token mismatch' });
    }

    if (req.method === 'POST' && pathname === '/api/webhooks/whatsapp') {
      const payload = await parseBody(req);
      broadcast('whatsapp_message', { payload });
      return sendJson(res, 200, { received: true });
    }

    // Serve built React frontend (single-server Render hosting!)
    if (serveStaticFrontend(req, res, pathname)) return;

    return sendJson(res, 404, { error: `Route not found: ${req.method} ${pathname}` });
  } catch (err) {
    console.error(err);
    return sendJson(res, 500, { error: 'Internal server error' });
  }
});

server.listen(PORT, () => {
  console.log(`Health Care Clinic API running at http://localhost:${PORT}`);
  console.log(`Live real-time stream: http://localhost:${PORT}/api/events`);
});
