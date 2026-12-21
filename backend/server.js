/**
 * Health Care Clinic — Backend REST API Server (Zero external dependencies)
 * Connects directly to ../database/db.json
 *
 * Run:
 *   cd backend
 *   node server.js
 *
 * Endpoints:
 *   GET    /api/health
 *   GET    /api/settings
 *   GET    /api/doctors
 *   GET    /api/appointments
 *   POST   /api/appointments
 *   GET    /api/leads
 *   POST   /api/leads
 *   GET    /api/reports
 *   GET    /api/feedback
 *   POST   /api/feedback
 *   GET    /api/webhooks/whatsapp   (Meta hub.challenge verification)
 *   POST   /api/webhooks/whatsapp   (Inbound WhatsApp messages -> n8n/DB)
 *   POST   /api/webhooks/lead       (Website form / Instagram DM capture)
 */

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DB_PATH = path.resolve(__dirname, '..', 'database', 'db.json');
const PORT = Number(process.env.PORT || 4000);
const VERIFY_TOKEN = process.env.WHATSAPP_VERIFY_TOKEN || 'healthcare_clinic_verify_2026';

function readDb() {
  const raw = fs.readFileSync(DB_PATH, 'utf-8');
  return JSON.parse(raw);
}

function writeDb(data) {
  fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2), 'utf-8');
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

function normalizePhone(phone = '') {
  const digits = String(phone).replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`;
  if (digits.startsWith('91') && digits.length === 12) {
    return `+91 ${digits.slice(2, 7)} ${digits.slice(7)}`;
  }
  return `+${digits}`;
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
    // Health Check
    if (req.method === 'GET' && pathname === '/api/health') {
      return sendJson(res, 200, {
        status: 'ok',
        clinic: 'Health Care Clinic',
        database: 'database/db.json',
        timestamp: new Date().toISOString(),
      });
    }

    // Read Endpoints
    if (req.method === 'GET' && pathname === '/api/settings') {
      return sendJson(res, 200, readDb().settings);
    }
    if (req.method === 'GET' && pathname === '/api/doctors') {
      return sendJson(res, 200, readDb().doctors);
    }
    if (req.method === 'GET' && pathname === '/api/appointments') {
      return sendJson(res, 200, readDb().appointments);
    }
    if (req.method === 'GET' && pathname === '/api/leads') {
      return sendJson(res, 200, readDb().leads);
    }
    if (req.method === 'GET' && pathname === '/api/reports') {
      return sendJson(res, 200, readDb().reports);
    }
    if (req.method === 'GET' && pathname === '/api/feedback') {
      return sendJson(res, 200, readDb().feedback);
    }

    // Create Appointment
    if (req.method === 'POST' && pathname === '/api/appointments') {
      const body = await parseBody(req);
      const db = readDb();
      const apt = {
        id: `APT-${Math.floor(1000 + Math.random() * 9000)}`,
        ...body,
        patientPhone: normalizePhone(body.patientPhone),
        status: body.status || 'Confirmed',
        source: body.source || 'API',
        createdAt: new Date().toISOString(),
      };
      db.appointments.unshift(apt);
      writeDb(db);
      return sendJson(res, 201, apt);
    }

    // Capture Lead (Website Form / Instagram DM)
    if (
      req.method === 'POST' &&
      (pathname === '/api/leads' || pathname === '/api/webhooks/lead')
    ) {
      const body = await parseBody(req);
      const db = readDb();
      const lead = {
        id: `LD-${Math.floor(1000 + Math.random() * 9000)}`,
        name: body.name || 'New Lead',
        phone: normalizePhone(body.phone),
        email: body.email || '',
        source: body.source || 'Website Form',
        interest: body.interest || 'General Consultation',
        stage: 'New Lead',
        notes: body.notes || '',
        createdAt: new Date().toISOString(),
      };
      db.leads.unshift(lead);
      writeDb(db);
      return sendJson(res, 201, { saved: true, lead });
    }

    // Save Feedback
    if (req.method === 'POST' && pathname === '/api/feedback') {
      const body = await parseBody(req);
      const db = readDb();
      const entry = {
        id: `FB-${Math.floor(1000 + Math.random() * 9000)}`,
        ...body,
        createdAt: new Date().toISOString(),
      };
      db.feedback.unshift(entry);
      writeDb(db);
      return sendJson(res, 201, entry);
    }

    // Meta WhatsApp Webhook Verification (GET hub.challenge)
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

    // Inbound WhatsApp Cloud API Webhook (POST)
    if (req.method === 'POST' && pathname === '/api/webhooks/whatsapp') {
      const payload = await parseBody(req);
      console.log('Inbound WhatsApp webhook:', JSON.stringify(payload).slice(0, 300));
      return sendJson(res, 200, { received: true });
    }

    return sendJson(res, 404, { error: `Route not found: ${req.method} ${pathname}` });
  } catch (err) {
    console.error(err);
    return sendJson(res, 500, { error: 'Internal server error' });
  }
});

server.listen(PORT, () => {
  console.log(`Health Care Clinic Backend API running at http://localhost:${PORT}`);
  console.log(`Connected to database: ${DB_PATH}`);
});
