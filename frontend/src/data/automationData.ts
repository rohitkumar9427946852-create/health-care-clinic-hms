export interface N8nNodeStep {
  step: number;
  nodeName: string;
  nodeType: string;
  purpose: string;
  keyConfig: string;
}

export interface N8nWorkflowGuide {
  id: string;
  title: string;
  subtitle: string;
  triggerBadge: string;
  goal: string;
  credentials: string[];
  nodes: N8nNodeStep[];
  snippet: string;
}

export const N8N_WORKFLOW_GUIDES: N8nWorkflowGuide[] = [
  {
    id: 'wf-booking',
    title: '1. 24/7 WhatsApp Appointment Booking → Google Calendar',
    subtitle: 'Let patients choose specialty, doctor, and free time slot automatically',
    triggerBadge: 'WhatsApp Trigger',
    goal: 'Zero missed calls after clinic hours. Checks real-time calendar availability, prevents double-booking, creates event, and saves patient row to Google Sheets.',
    credentials: ['Meta WhatsApp Cloud API', 'Google Calendar OAuth2', 'Google Sheets OAuth2'],
    nodes: [
      {
        step: 1,
        nodeName: 'WhatsApp Trigger',
        nodeType: 'n8n-nodes-base.whatsAppTrigger',
        purpose: 'Receives inbound patient messages, button replies, and interactive list selections.',
        keyConfig: 'Webhook URL + Verify Token + Subscribe to "messages" field.',
      },
      {
        step: 2,
        nodeName: 'Normalize & Check Session (Code)',
        nodeType: 'n8n-nodes-base.code',
        purpose: 'Cleans phone to E.164 format (+91...) and checks conversation step (menu → doctor → slot).',
        keyConfig: 'Strip spaces/dashes; lookup current state in Google Sheets "Sessions" tab.',
      },
      {
        step: 3,
        nodeName: 'Google Calendar: Get Free/Busy',
        nodeType: 'n8n-nodes-base.googleCalendar',
        purpose: 'Fetches busy blocks for the chosen doctor on the requested date.',
        keyConfig: 'Calendar ID per doctor or tag; Timezone: Asia/Kolkata.',
      },
      {
        step: 4,
        nodeName: 'WhatsApp Send Interactive List',
        nodeType: 'n8n-nodes-base.httpRequest',
        purpose: 'Sends up to 10 clickable time slots directly in WhatsApp chat.',
        keyConfig: 'POST /v21.0/{phone_number_id}/messages with type="interactive" list.',
      },
      {
        step: 5,
        nodeName: 'Google Calendar: Create Event',
        nodeType: 'n8n-nodes-base.googleCalendar',
        purpose: 'Books the chosen slot with patient name, phone, reason, and meet/clinic room.',
        keyConfig: 'Summary: "{{doctor_name}} — {{patient_name}}"; sendUpdates: "all".',
      },
      {
        step: 6,
        nodeName: 'Google Sheets: Append Row',
        nodeType: 'n8n-nodes-base.googleSheets',
        purpose: 'Saves booking record in the "Appointments" tab with Calendar Event ID.',
        keyConfig: 'Columns: ID, Date, Slot, Doctor, Patient, Phone, Source, Status=Confirmed.',
      },
      {
        step: 7,
        nodeName: 'WhatsApp Confirmation Template',
        nodeType: 'n8n-nodes-base.httpRequest',
        purpose: 'Sends booking confirmation with date, room, map link, and reschedule keyword.',
        keyConfig: 'Template: booking_confirmed_v1 (Utility category).',
      },
    ],
    snippet: `{
  "name": "WhatsApp 24/7 Booking -> Google Calendar",
  "nodes": [
    { "name": "WhatsApp Trigger", "type": "n8n-nodes-base.whatsAppTrigger", "typeVersion": 1 },
    { "name": "Check Free Slots", "type": "n8n-nodes-base.googleCalendar", "parameters": { "operation": "getAll", "calendar": "={{$json.calendarId}}" } },
    { "name": "Create Event", "type": "n8n-nodes-base.googleCalendar", "parameters": { "operation": "create", "summary": "={{$json.doctor}} - {{$json.patientName}}" } },
    { "name": "Save to Sheet", "type": "n8n-nodes-base.googleSheets", "parameters": { "operation": "append", "sheetName": "Appointments" } }
  ]
}`,
  },
  {
    id: 'wf-reminders',
    title: '2. Automatic Appointment Reminders (24h & 2h)',
    subtitle: 'Cut no-shows by up to 60% with proactive WhatsApp confirmations',
    triggerBadge: 'Schedule Trigger',
    goal: 'Automatically scans upcoming appointments and sends reminders 24 hours and 2 hours before the slot, logging delivery status back to Google Sheets.',
    credentials: ['Meta WhatsApp Cloud API (Approved Templates)', 'Google Sheets OAuth2'],
    nodes: [
      {
        step: 1,
        nodeName: 'Schedule Trigger',
        nodeType: 'n8n-nodes-base.scheduleTrigger',
        purpose: 'Runs every 30 minutes to check upcoming visits in the clinic timezone.',
        keyConfig: 'Interval: 30 minutes | Workflow timezone set in Settings.',
      },
      {
        step: 2,
        nodeName: 'Google Sheets: Read Confirmed Rows',
        nodeType: 'n8n-nodes-base.googleSheets',
        purpose: 'Reads appointments where Status = Confirmed.',
        keyConfig: 'Filter: Reminder24h != TRUE OR Reminder2h != TRUE.',
      },
      {
        step: 3,
        nodeName: 'IF: Time Window Match',
        nodeType: 'n8n-nodes-base.if',
        purpose: 'Routes visits 23–25h away to 24h branch and 1.5–2.5h away to 2h branch.',
        keyConfig: 'Compare DateTime.fromISO(slot) diffNow("hours").',
      },
      {
        step: 4,
        nodeName: 'Send Reminder Template',
        nodeType: 'n8n-nodes-base.httpRequest',
        purpose: 'Sends Meta-approved utility template with Confirm / Reschedule quick replies.',
        keyConfig: 'Templates: appointment_reminder_24h / appointment_reminder_2h.',
      },
      {
        step: 5,
        nodeName: 'Google Sheets: Update Flag',
        nodeType: 'n8n-nodes-base.googleSheets',
        purpose: 'Marks Reminder24h=TRUE or Reminder2h=TRUE to avoid duplicate messages.',
        keyConfig: 'Match column: Appointment ID.',
      },
    ],
    snippet: `{
  "name": "Auto Reminders 24h & 2h",
  "nodes": [
    { "name": "Every 30m", "type": "n8n-nodes-base.scheduleTrigger", "parameters": { "rule": { "interval": [{ "field": "minutes", "minutesInterval": 30 }] } } },
    { "name": "Read Appointments", "type": "n8n-nodes-base.googleSheets", "parameters": { "operation": "read", "sheetName": "Appointments" } },
    { "name": "Send Template", "type": "n8n-nodes-base.httpRequest", "parameters": { "method": "POST", "url": "https://graph.facebook.com/v21.0/PHONE_ID/messages" } }
  ]
}`,
  },
  {
    id: 'wf-followup',
    title: '3. Post-Visit Follow-Up & Google Review Request',
    subtitle: 'Build trust, check recovery, and grow 5-star Google Maps reviews',
    triggerBadge: 'Wait + Webhook',
    goal: 'Automatically follows up after a completed appointment, asks for a quick 1–5 rating, routes 4–5 stars to your Google Review link, and alerts the clinic owner on low scores.',
    credentials: ['Meta WhatsApp Cloud API', 'Google Sheets OAuth2', 'Gmail/Slack Alert (optional)'],
    nodes: [
      {
        step: 1,
        nodeName: 'Status Changed Webhook',
        nodeType: 'n8n-nodes-base.webhook',
        purpose: 'Triggered when HMS or receptionist marks appointment as "Completed".',
        keyConfig: 'POST /webhook/visit-completed with patient phone, doctor, summary.',
      },
      {
        step: 2,
        nodeName: 'Wait Node (2 Hours)',
        nodeType: 'n8n-nodes-base.wait',
        purpose: 'Gives patient time to get home before sending the care check-in.',
        keyConfig: 'Resume after 2 hours (avoid sending after 9:30 PM clinic quiet hours).',
      },
      {
        step: 3,
        nodeName: 'WhatsApp Care Follow-Up',
        nodeType: 'n8n-nodes-base.httpRequest',
        purpose: 'Sends post-visit message asking how they feel + portal report link.',
        keyConfig: 'Template: post_visit_followup_v1.',
      },
      {
        step: 4,
        nodeName: 'Switch: Rating Router',
        nodeType: 'n8n-nodes-base.switch',
        purpose: '4–5 stars → send Google Review link; 1–3 stars → private callback alert.',
        keyConfig: 'Protects public reputation while solving patient issues fast.',
      },
      {
        step: 5,
        nodeName: 'Update Feedback Sheet',
        nodeType: 'n8n-nodes-base.googleSheets',
        purpose: 'Saves rating, feedback text, and ReviewSent flag for monthly analytics.',
        keyConfig: 'Sheet tab: "Feedback".',
      },
    ],
    snippet: `{
  "name": "Post-Visit Follow-up & Google Review",
  "nodes": [
    { "name": "Visit Completed", "type": "n8n-nodes-base.webhook", "parameters": { "path": "visit-completed" } },
    { "name": "Wait 2 Hours", "type": "n8n-nodes-base.wait", "parameters": { "amount": 2, "unit": "hours" } },
    { "name": "Route Rating", "type": "n8n-nodes-base.switch" }
  ]
}`,
  },
  {
    id: 'wf-leads',
    title: '4. Instagram + Website Form Lead Capture → Google Sheets',
    subtitle: 'Bring every inquiry into one unified CRM sheet with instant replies',
    triggerBadge: 'Webhook + Meta API',
    goal: 'Captures leads from website forms and Instagram comments/DMs into a single Google Sheet tab, prevents duplicates, and replies within 10 seconds on WhatsApp/DM.',
    credentials: ['Meta App (Instagram Messaging)', 'Google Sheets OAuth2', 'WhatsApp Cloud API'],
    nodes: [
      {
        step: 1,
        nodeName: 'Website Form Webhook',
        nodeType: 'n8n-nodes-base.webhook',
        purpose: 'Accepts JSON POST from your website booking or contact form.',
        keyConfig: 'Fields: name, phone, email, service_interest, preferred_time.',
      },
      {
        step: 2,
        nodeName: 'Instagram DM / Comment Trigger',
        nodeType: 'n8n-nodes-base.webhook',
        purpose: 'Listens for Meta Graph API webhooks (e.g., keyword "BOOK" or "ALIGN").',
        keyConfig: 'Handle GET hub.challenge verification for Meta callback setup.',
      },
      {
        step: 3,
        nodeName: 'Set: Unified Schema',
        nodeType: 'n8n-nodes-base.set',
        purpose: 'Maps both sources into identical columns: Name, Phone, Source, Interest, Stage.',
        keyConfig: 'Stage defaults to "New Lead".',
      },
      {
        step: 4,
        nodeName: 'Deduplicate by Phone (Sheets Lookup)',
        nodeType: 'n8n-nodes-base.googleSheets',
        purpose: 'Checks if lead already exists; updates notes instead of duplicating rows.',
        keyConfig: 'Lookup column: Phone (E.164).',
      },
      {
        step: 5,
        nodeName: 'Instant Welcome Reply',
        nodeType: 'n8n-nodes-base.httpRequest',
        purpose: 'Sends immediate WhatsApp/DM greeting with clickable booking link.',
        keyConfig: 'Template: lead_instant_reply_v1.',
      },
    ],
    snippet: `{
  "name": "Unified Lead Capture (IG + Website -> Sheets)",
  "nodes": [
    { "name": "Web Form Webhook", "type": "n8n-nodes-base.webhook", "parameters": { "path": "web-lead" } },
    { "name": "IG Graph Webhook", "type": "n8n-nodes-base.webhook", "parameters": { "path": "ig-lead" } },
    { "name": "Append or Update Sheet", "type": "n8n-nodes-base.googleSheets", "parameters": { "operation": "appendOrUpdate", "sheetName": "Leads" } }
  ]
}`,
  },
];

export interface WhatsAppTemplate {
  id: string;
  name: string;
  metaName: string;
  category: 'Utility' | 'Marketing' | 'Authentication';
  workflow: string;
  body: string;
  buttons: string[];
  sampleVars: Record<string, string>;
}

export const WHATSAPP_TEMPLATES: WhatsAppTemplate[] = [
  {
    id: 'tpl-1',
    name: 'Booking Confirmation',
    metaName: 'booking_confirmed_v1',
    category: 'Utility',
    workflow: '24/7 WhatsApp Booking',
    body: 'Hello {{patient_name}}! ✅ Your appointment at {{clinic_name}} is confirmed.\n\n👨‍⚕️ Doctor: {{doctor_name}}\n📅 Date: {{date}}\n⏰ Time: {{time_slot}}\n📍 Location: {{room}}\n\nReply RESCHEDULE anytime to change your slot or view reports in the portal: {{portal_url}}',
    buttons: ['Add to Calendar', 'Reschedule', 'Directions'],
    sampleVars: {
      patient_name: 'Patient',
      clinic_name: 'Health Care Clinic',
      doctor_name: 'Dr. A.K. Verma',
      date: '22 Dec 2026',
      time_slot: '10:00 AM',
      room: 'Chamber 1 • Health Care Clinic',
      portal_url: 'https://portal.healthcareclinic.in',
    },
  },
  {
    id: 'tpl-2',
    name: '24-Hour Reminder',
    metaName: 'appointment_reminder_24h',
    category: 'Utility',
    workflow: 'Auto Reminders',
    body: 'Hi {{patient_name}}, this is a friendly reminder from {{clinic_name}} about your appointment tomorrow:\n\n👨‍⚕️ {{doctor_name}}\n📅 {{date}} at {{time_slot}}\n\nPlease arrive 10 mins early and carry previous reports if any. Tap below to confirm your visit.',
    buttons: ['Yes, I Will Attend', 'Need to Reschedule'],
    sampleVars: {
      patient_name: 'Patient',
      clinic_name: 'Health Care Clinic',
      doctor_name: 'Dr. V.K. Verma',
      date: '23 Dec 2026',
      time_slot: '12:00 PM',
    },
  },
  {
    id: 'tpl-3',
    name: '2-Hour Quick Reminder',
    metaName: 'appointment_reminder_2h',
    category: 'Utility',
    workflow: 'Auto Reminders',
    body: '⏰ Quick reminder, {{patient_name}}! Your consultation with {{doctor_name}} starts in 2 hours at {{time_slot}} ({{room}}).\n\nNeed parking or directions? Reply HELP and our front desk will assist you right away.',
    buttons: ['On My Way', 'Running Late'],
    sampleVars: {
      patient_name: 'Patient',
      doctor_name: 'Dr. V.K. Verma',
      time_slot: '04:30 PM',
      room: 'Chamber 2 • Therapy Wing',
    },
  },
  {
    id: 'tpl-4',
    name: 'Post-Visit Follow-Up',
    metaName: 'post_visit_followup_v1',
    category: 'Utility',
    workflow: 'Post-Visit Care',
    body: 'Hello {{patient_name}}, thank you for visiting {{doctor_name}} today at {{clinic_name}}. 💙\n\nWe hope you are feeling better! Your consultation summary and prescriptions are available in your patient portal.\n\nIf you have any questions about medicines or symptoms, simply reply to this message.',
    buttons: ['Feeling Great', 'Have a Question'],
    sampleVars: {
      patient_name: 'Patient',
      doctor_name: 'Dr. A.K. Verma',
      clinic_name: 'Health Care Clinic',
    },
  },
  {
    id: 'tpl-5',
    name: 'Google Review Request',
    metaName: 'google_review_request_v1',
    category: 'Utility',
    workflow: 'Post-Visit Care',
    body: 'Hi {{patient_name}}! ⭐ We truly appreciate your trust in {{clinic_name}}.\n\nCould you spare 30 seconds to share your experience with {{doctor_name}} on Google? Your review helps other patients choose confident care:\n{{review_url}}',
    buttons: ['Leave a Google Review'],
    sampleVars: {
      patient_name: 'Patient',
      clinic_name: 'Health Care Clinic',
      doctor_name: 'Dr. Santosh Verma',
      review_url: 'https://g.page/r/health-care-clinic/review',
    },
  },
  {
    id: 'tpl-6',
    name: 'Instagram / Web Lead Instant Reply',
    metaName: 'lead_instant_reply_v1',
    category: 'Marketing',
    workflow: 'Lead Capture',
    body: 'Welcome to {{clinic_name}}, {{patient_name}}! 👋\n\nThanks for your inquiry about {{interest}} via {{source}}. Would you like to see the earliest available slots with our specialist?\n\nReply 1 to book instantly or 2 to speak with our coordinator.',
    buttons: ['Book a Slot', 'Talk to Staff'],
    sampleVars: {
      clinic_name: 'Health Care Clinic',
      patient_name: 'Patient',
      interest: 'Neurotherapy & Physiotherapy Consultation',
      source: 'Instagram',
    },
  },
  {
    id: 'tpl-7',
    name: 'Online Report Ready Alert',
    metaName: 'report_ready_alert_v1',
    category: 'Utility',
    workflow: 'Online Reports',
    body: '📄 Good news {{patient_name}}! Your {{report_title}} reviewed by {{doctor_name}} is now ready.\n\nLog in securely to download your PDF report and view metrics: {{portal_url}}\n\nReply BOOK if you wish to schedule a follow-up review.',
    buttons: ['Open Patient Portal', 'Book Follow-Up'],
    sampleVars: {
      patient_name: 'Patient',
      report_title: 'General Checkup & Prescription',
      doctor_name: 'Dr. A.K. Verma',
      portal_url: 'https://portal.healthcareclinic.in',
    },
  },
  {
    id: 'tpl-8',
    name: 'No-Show Reschedule Recovery',
    metaName: 'noshow_reschedule_v1',
    category: 'Utility',
    workflow: 'Auto Reminders',
    body: 'Hi {{patient_name}}, we missed you at your {{time_slot}} appointment with {{doctor_name}} today. Hope everything is okay!\n\nWhenever you are ready, tap below to pick a fresh slot with zero waiting time.',
    buttons: ['Pick New Slot', 'Call Clinic'],
    sampleVars: {
      patient_name: 'Patient',
      time_slot: '05:30 PM',
      doctor_name: 'Dr. Santosh Verma',
    },
  },
];

export interface TroubleshootingItem {
  id: string;
  category: 'WhatsApp API' | 'Google Calendar' | 'Google Sheets' | 'n8n Webhooks' | 'Instagram API';
  title: string;
  errorCode: string;
  symptom: string;
  cause: string;
  fix: string[];
  prevention: string;
}

export const TROUBLESHOOTING_ITEMS: TroubleshootingItem[] = [
  {
    id: 'err-1',
    category: 'WhatsApp API',
    title: 'Error #131047 — Re-engagement message failed (24-Hour Window)',
    errorCode: '131047',
    symptom: 'Free-form reminder or follow-up message fails silently when sent the next day.',
    cause: 'Meta only allows free-form text messages inside a 24-hour customer service window after the patient last messaged you.',
    fix: [
      'Convert all 24h reminders, 2h reminders, and post-visit follow-ups into Meta-approved Message Templates (Utility category).',
      'In n8n HTTP Request node, switch type from "text" to "template" with exact name and language code (e.g., "en" or "en_US").',
      'Verify template parameters count matches {{1}}, {{2}}, {{3}} placeholders exactly.',
    ],
    prevention: 'Keep templates submitted 48 hours before clinic go-live and avoid promotional words inside Utility templates.',
  },
  {
    id: 'err-2',
    category: 'WhatsApp API',
    title: 'Invalid or Missing Country Code (E.164 Phone Format)',
    errorCode: '131026',
    symptom: 'Messages send to some patients but fail for website/Instagram form leads.',
    cause: 'Leads often enter "98765 43210" or "09876543210" without the country code ("91" / "+91").',
    fix: [
      'Add a Code normalization node right after every trigger: strip non-digits, remove leading "0", and prepend default country code (e.g. "91") if length == 10.',
      'Use consistent E.164 format across Google Sheets lookups to prevent duplicate patient rows.',
    ],
    prevention: 'Validate phone inputs on the website form and store normalized digits in column B.',
  },
  {
    id: 'err-3',
    category: 'Google Calendar',
    title: 'Double-Booking or Wrong Slot Timezone Offset',
    errorCode: 'TZ-OFFSET',
    symptom: 'Patients pick 10:30 AM in WhatsApp, but Google Calendar creates the event at 4:00 PM or 5:00 AM.',
    cause: 'n8n server runs in UTC by default while the clinic operates in local time (e.g., Asia/Kolkata +05:30).',
    fix: [
      'Set the clinic timezone explicitly in n8n Workflow Settings AND inside the Google Calendar node ("Timezone" field).',
      'Pass ISO-8601 strings with explicit offset (e.g., 2026-12-22T10:30:00+05:30) instead of naive strings.',
      'Always re-check Free/Busy right before Create Event to catch two patients clicking the same slot simultaneously.',
    ],
    prevention: 'Add an automated test event check in onboarding for DST or UTC offsets.',
  },
  {
    id: 'err-4',
    category: 'Google Sheets',
    title: '429 Too Many Requests / OAuth Token Expired',
    errorCode: 'HTTP 429 / 401',
    symptom: 'Lead capture or reminder workflow stops updating rows intermittently.',
    cause: 'Google Sheets API caps writes at ~60 requests/min/user, or Google Cloud OAuth consent is still in "Testing" mode (expires every 7 days).',
    fix: [
      'Enable "Retry On Fail" in n8n Google Sheets node (3 tries, 3000ms wait between tries).',
      'Batch read all confirmed rows once per Schedule run instead of querying row-by-row inside a loop.',
      'In Google Cloud Console → OAuth Consent Screen, switch publishing status from "Testing" to "In Production" so refresh tokens do not expire weekly.',
    ],
    prevention: 'Archive older rows every quarter or migrate to Postgres/Supabase once a clinic exceeds 50k rows.',
  },
  {
    id: 'err-5',
    category: 'n8n Webhooks',
    title: 'Meta Webhook Verification Failed (hub.challenge)',
    errorCode: 'WEBHOOK-403',
    symptom: 'Meta Developer Dashboard rejects your n8n webhook URL during setup.',
    cause: 'Meta sends a GET request with hub.mode, hub.verify_token, and hub.challenge, expecting a plain-text 200 response containing only hub.challenge.',
    fix: [
      'Configure your n8n Webhook node to accept GET (or use a separate GET Webhook node on the same path) with Respond = "Using Respond to Webhook Node".',
      'Check query.hub.verify_token matches your secret string.',
      'Return {{ $json.query["hub.challenge"] }} as plain text (not JSON) with status 200.',
    ],
    prevention: 'Use the Production webhook URL (without "-test") once verified in Meta App Dashboard.',
  },
  {
    id: 'err-6',
    category: 'Instagram API',
    title: 'Instagram DMs Not Triggering n8n Workflow',
    errorCode: 'IG-PERM',
    symptom: 'Website form leads arrive fine, but Instagram comments/DMs never appear.',
    cause: 'Instagram account is not switched to Business/Creator linked to a Facebook Page, or "Allow Access to Messages" toggle is off.',
    fix: [
      'Confirm Instagram Professional account is linked to the Facebook Page inside Meta Business Suite.',
      'On the Instagram mobile app: Settings → Messages and story replies → Message controls → Enable "Allow Access to Messages".',
      'Ensure Meta App permissions include instagram_manage_messages and pages_messaging.',
    ],
    prevention: 'Test with an external non-admin Instagram account before handing off to clinic staff.',
  },
];
