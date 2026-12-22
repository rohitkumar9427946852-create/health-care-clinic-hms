import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  Check,
  ChevronDown,
  ChevronUp,
  Code2,
  Copy,
  MessageCircle,
  RotateCcw,
  Search,
  Send,
  Workflow,
} from 'lucide-react';
import { useHMS } from '../store/HMSContext';
import {
  N8N_WORKFLOW_GUIDES,
  TROUBLESHOOTING_ITEMS,
  WHATSAPP_TEMPLATES,
} from '../data/automationData';
import { Doctor } from '../types';
import { interpolateTemplate, todayIso } from '../utils';
import { SectionHeader, StatusBadge } from '../shared/UI';

export type AutoTab = 'simulator' | 'workflows' | 'n8n' | 'templates' | 'errors';

interface ChatMsg {
  id: string;
  sender: 'bot' | 'user';
  text: string;
  buttons?: { label: string; value: string }[];
  time: string;
}

export const AutomationView: React.FC<{ initialTab?: AutoTab }> = ({ initialTab }) => {
  const {
    currentUser,
    doctors,
    automationRules,
    automationLogs,
    toggleAutomationRule,
    addAppointment,
    settings,
    notify,
  } = useHMS();

  const [tab, setTab] = useState<AutoTab>(initialTab || 'simulator');
  React.useEffect(() => {
    if (initialTab) setTab(initialTab);
  }, [initialTab]);
  const [selectedWorkflowId, setSelectedWorkflowId] = useState(N8N_WORKFLOW_GUIDES[0].id);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [errorSearch, setErrorSearch] = useState('');
  const [errorCategory, setErrorCategory] = useState('All');
  const [expandedErr, setExpandedErr] = useState<string | null>(TROUBLESHOOTING_ITEMS[0].id);

  // Template preview customizer
  const [tplPatient, setTplPatient] = useState(currentUser?.name || 'Patient');
  const [tplDoctor, setTplDoctor] = useState(doctors[0]?.name || 'Dr. A.K. Verma');

  // Interactive 24/7 WhatsApp Booking Bot Simulator state
  const nowTime = () =>
    new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });

  const initialBotMessages = (): ChatMsg[] => [
    {
      id: 'm1',
      sender: 'bot',
      text: `Hello! Welcome to ${settings.clinicName} 24/7 WhatsApp Assistant.\n\nChoose a specialty below to see live open slots:`,
      buttons: doctors.slice(0, 4).map((d) => ({
        label: `${d.name} (${d.specialty.split(' ')[0]})`,
        value: `doc:${d.id}`,
      })),
      time: nowTime(),
    },
  ];

  const [messages, setMessages] = useState<ChatMsg[]>(initialBotMessages);
  const [pickedDoctor, setPickedDoctor] = useState<Doctor | null>(null);
  const [inputText, setInputText] = useState('');

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Fallback
    }
    setCopiedId(id);
    notify('Copied to clipboard', 'Ready to paste into Meta Business Manager or n8n.', 'info');
    setTimeout(() => setCopiedId(null), 1800);
  };

  const resetBot = () => {
    setPickedDoctor(null);
    setMessages(initialBotMessages());
  };

  const handleBotChoice = (label: string, value: string) => {
    const userMsg: ChatMsg = { id: `u-${Date.now()}`, sender: 'user', text: label, time: nowTime() };

    if (value.startsWith('doc:')) {
      const id = value.replace('doc:', '');
      const doc = doctors.find((d) => d.id === id);
      if (!doc) return;
      setPickedDoctor(doc);
      const botMsg: ChatMsg = {
        id: `b-${Date.now()}`,
        sender: 'bot',
        text: `Great choice! ${doc.name} (${doc.specialty}, ${settings.currency}${doc.fee}) has open slots for ${todayIso()}.\n\nTap a slot to book instantly & add to Google Calendar:`,
        buttons: doc.timeSlots.slice(0, 5).map((s) => ({ label: s, value: `slot:${s}` })),
        time: nowTime(),
      };
      setMessages((prev) => [...prev, userMsg, botMsg]);
      return;
    }

    if (value.startsWith('slot:') && pickedDoctor) {
      const slot = value.replace('slot:', '');
      const booked = addAppointment({
        patientName: currentUser?.name || 'WhatsApp Patient',
        patientPhone: currentUser?.phone || '+91 82698 28203',
        patientEmail: currentUser?.email || 'patient@healthcareclinic.in',
        doctorId: pickedDoctor.id,
        doctorName: pickedDoctor.name,
        specialty: pickedDoctor.specialty,
        date: todayIso(),
        timeSlot: slot,
        reason: 'Booked via 24/7 WhatsApp Bot Simulator',
        status: 'Confirmed',
        source: 'WhatsApp Bot',
      });
      if (!booked) {
        setMessages((prev) => [
          ...prev,
          userMsg,
          {
            id: `b-${Date.now()}`,
            sender: 'bot',
            text: `⚠️ Sorry, ${slot} with ${pickedDoctor.name} is already booked. Please choose another open slot:`,
            buttons: pickedDoctor.timeSlots.map((s) => ({ label: s, value: `slot:${s}` })),
            time: nowTime(),
          },
        ]);
        return;
      }
      const botMsg: ChatMsg = {
        id: `b-${Date.now()}`,
        sender: 'bot',
        text: `✅ Confirmed!\n\n🎫 Serial / Token No: #${String(booked.serialNo || 1).padStart(2, '0')}\n🆔 Booking ID: ${booked.id}\n👨‍⚕️ ${pickedDoctor.name}\n📅 ${todayIso()} at ${slot}\n📍 ${pickedDoctor.room}\n\n• Added to Google Calendar (${booked.calendarEventId})\n• Record saved automatically\n• Auto-reminders scheduled (24h & 2h before)`,
        buttons: [{ label: 'Book Another Slot', value: 'restart' }],
        time: nowTime(),
      };
      setMessages((prev) => [...prev, userMsg, botMsg]);
      return;
    }

    if (value === 'restart') {
      resetBot();
    }
  };

  const handleChatSend = (e: React.FormEvent) => {
    e.preventDefault();
    const txt = inputText.trim();
    if (!txt) return;
    setInputText('');
    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, sender: 'user', text: txt, time: nowTime() },
      {
        id: `b-${Date.now() + 1}`,
        sender: 'bot',
        text: `Got it! Our 24/7 booking flow responds instantly to button taps. Pick a doctor below to reserve a slot in Google Calendar:`,
        buttons: doctors.slice(0, 4).map((d) => ({
          label: `${d.name} (${d.specialty.split(' ')[0]})`,
          value: `doc:${d.id}`,
        })),
        time: nowTime(),
      },
    ]);
  };

  const selectedGuide = N8N_WORKFLOW_GUIDES.find((g) => g.id === selectedWorkflowId) || N8N_WORKFLOW_GUIDES[0];

  const filteredErrors = useMemo(
    () =>
      TROUBLESHOOTING_ITEMS.filter((item) => {
        if (errorCategory !== 'All' && item.category !== errorCategory) return false;
        const q = errorSearch.trim().toLowerCase();
        if (!q) return true;
        return (
          item.title.toLowerCase().includes(q) ||
          item.symptom.toLowerCase().includes(q) ||
          item.cause.toLowerCase().includes(q) ||
          item.errorCode.toLowerCase().includes(q)
        );
      }),
    [errorCategory, errorSearch]
  );

  const tabs: { id: AutoTab; label: string; icon: React.ReactNode }[] = [
    { id: 'simulator', label: '24/7 WhatsApp Bot', icon: <MessageCircle className="h-4 w-4" /> },
    { id: 'workflows', label: 'Active Flows & Logs', icon: <Bot className="h-4 w-4" /> },
    { id: 'n8n', label: 'Step-by-Step n8n Setup', icon: <Workflow className="h-4 w-4" /> },
    { id: 'templates', label: 'WhatsApp Templates', icon: <Copy className="h-4 w-4" /> },
    { id: 'errors', label: 'Common Errors & Fixes', icon: <AlertTriangle className="h-4 w-4" /> },
  ];

  return (
    <div>
      <SectionHeader
        badge="WHATSAPP & N8N AUTOMATION STUDIO"
        title="24/7 Booking, Reminders, Templates & n8n Setup"
        description="Test the live WhatsApp slot-booking bot, toggle active clinic automations, copy step-by-step n8n node guides, Meta message templates, and troubleshooting fixes."
      />

      {/* Horizontal Tab Bar */}
      <div className="mb-6 flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-bold transition ${
              tab === t.id
                ? 'bg-brand-600 text-white shadow-sm'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            {t.icon}
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: Interactive WhatsApp Booking Simulator */}
      {tab === 'simulator' && (
        <div className="grid gap-6 lg:grid-cols-5">
          <div className="card flex h-[560px] flex-col overflow-hidden lg:col-span-3">
            {/* WhatsApp Header */}
            <div className="flex items-center justify-between bg-[#075E54] px-4 py-3 text-white">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-white/20 text-sm font-bold">
                  HC
                </div>
                <div>
                  <p className="text-sm font-bold leading-tight">{settings.clinicName}</p>
                  <p className="text-[11px] text-emerald-100">24/7 Booking Bot • Online</p>
                </div>
              </div>
              <button
                type="button"
                onClick={resetBot}
                className="inline-flex items-center gap-1 rounded-lg bg-white/15 px-2.5 py-1.5 text-[11px] font-semibold hover:bg-white/25"
              >
                <RotateCcw className="h-3 w-3" />
                Reset
              </button>
            </div>

            {/* Chat Body */}
            <div className="flex-1 space-y-3 overflow-y-auto bg-[#e5ddd5] p-4 dark:bg-slate-950">
              {messages.map((m) => (
                <div key={m.id} className={`flex ${m.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div
                    className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs shadow-sm ${
                      m.sender === 'user'
                        ? 'rounded-tr-none bg-[#dcf8c6] text-slate-900 dark:bg-emerald-900 dark:text-emerald-50'
                        : 'rounded-tl-none bg-white text-slate-800 dark:bg-slate-800 dark:text-slate-100'
                    }`}
                  >
                    <p className="whitespace-pre-line leading-relaxed">{m.text}</p>
                    {m.buttons && (
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {m.buttons.map((b) => (
                          <button
                            key={b.value}
                            type="button"
                            onClick={() => handleBotChoice(b.label, b.value)}
                            className="rounded-lg border border-emerald-500/40 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-800 transition hover:bg-emerald-100 dark:border-emerald-600 dark:bg-emerald-950 dark:text-emerald-200"
                          >
                            {b.label}
                          </button>
                        ))}
                      </div>
                    )}
                    <p className="mt-1 text-right text-[10px] opacity-60">{m.time}</p>
                  </div>
                </div>
              ))}
            </div>

            {/* Chat Composer */}
            <form onSubmit={handleChatSend} className="flex items-center gap-2 border-t border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
              <input
                className="input py-2 text-xs"
                placeholder='Type "Hi" or "Book appointment"...'
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
              />
              <button type="submit" className="btn-primary shrink-0 px-3.5 py-2">
                <Send className="h-4 w-4" />
              </button>
            </form>
          </div>

          {/* Right Explainer */}
          <div className="space-y-4 lg:col-span-2">
            <div className="card p-5">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                What happens behind the scenes?
              </h3>
              <ol className="mt-3 space-y-3 text-xs text-slate-600 dark:text-slate-300">
                <li className="flex gap-2.5">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-600 text-[10px] font-bold text-white">1</span>
                  <span>Patient picks a doctor & time slot in WhatsApp — works 24/7 even when the clinic is closed.</span>
                </li>
                <li className="flex gap-2.5">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-600 text-[10px] font-bold text-white">2</span>
                  <span>n8n checks Google Calendar Free/Busy, prevents double-booking, and creates the event immediately.</span>
                </li>
                <li className="flex gap-2.5">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-600 text-[10px] font-bold text-white">3</span>
                  <span>The booking is added to this portal&apos;s <strong>Appointments</strong> table & Google Sheets CRM log.</span>
                </li>
                <li className="flex gap-2.5">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-600 text-[10px] font-bold text-white">4</span>
                  <span>24h reminder, 2h reminder, post-visit follow-up & Google review request trigger automatically.</span>
                </li>
              </ol>
            </div>
            <div className="card p-5">
              <p className="label">Connected Webhook Endpoint</p>
              <code className="block break-all rounded-xl bg-slate-900 p-3 text-[11px] text-emerald-300">
                {settings.n8nWebhookUrl}
              </code>
              <p className="mt-2 text-[11px] text-slate-500">
                Try clicking a doctor & slot on the left — a real appointment is saved right into your Appointments tab!
              </p>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Active Rules & Execution Logs */}
      {tab === 'workflows' && (
        <div className="grid gap-6 lg:grid-cols-5">
          <div className="space-y-3 lg:col-span-3">
            {automationRules.map((rule) => (
              <div key={rule.id} className="card flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">{rule.name}</h3>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      {rule.channel}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{rule.description}</p>
                  <p className="mt-2 text-[11px] text-slate-400">
                    Trigger: <strong>{rule.trigger}</strong> • {rule.runsCount} runs • {rule.successRate}% success • Last: {rule.lastRunAt}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => toggleAutomationRule(rule.id)}
                  className={`relative h-7 w-12 shrink-0 rounded-full transition ${
                    rule.enabled ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                  aria-label={`Toggle ${rule.name}`}
                >
                  <span
                    className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition ${
                      rule.enabled ? 'left-6' : 'left-1'
                    }`}
                  />
                </button>
              </div>
            ))}
          </div>

          <div className="card p-5 lg:col-span-2">
            <h3 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">Live Execution Log</h3>
            <div className="max-h-[480px] space-y-2.5 overflow-y-auto pr-1">
              {automationLogs.map((log) => (
                <div key={log.id} className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-bold text-slate-900 dark:text-white">{log.workflow}</span>
                    <StatusBadge status={log.status} />
                  </div>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{log.summary}</p>
                  <p className="mt-1 text-[11px] text-slate-400">{log.recipient} • {log.timestamp}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Step-by-Step n8n Setup */}
      {tab === 'n8n' && (
        <div className="space-y-5">
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            {N8N_WORKFLOW_GUIDES.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setSelectedWorkflowId(g.id)}
                className={`card p-4 text-left transition ${
                  selectedWorkflowId === g.id
                    ? 'border-brand-600 bg-brand-50/50 ring-1 ring-brand-600 dark:bg-brand-900/20'
                    : 'hover:border-brand-300'
                }`}
              >
                <span className="inline-block rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  {g.triggerBadge}
                </span>
                <p className="mt-2 text-xs font-bold text-slate-900 dark:text-white">{g.title}</p>
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">{g.subtitle}</p>
              </button>
            ))}
          </div>

          <div className="card p-6">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">{selectedGuide.title}</h2>
                <p className="mt-1 max-w-2xl text-xs text-slate-500 dark:text-slate-400">{selectedGuide.goal}</p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {selectedGuide.credentials.map((c) => (
                    <span key={c} className="rounded-lg bg-sky-50 px-2.5 py-1 text-[11px] font-semibold text-sky-700 dark:bg-sky-900/30 dark:text-sky-300">
                      Credential: {c}
                    </span>
                  ))}
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleCopy(selectedGuide.id, selectedGuide.snippet)}
                className="btn-secondary text-xs"
              >
                {copiedId === selectedGuide.id ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Code2 className="h-3.5 w-3.5" />}
                {copiedId === selectedGuide.id ? 'Copied JSON!' : 'Copy n8n JSON Snippet'}
              </button>
            </div>

            {/* Visual Node Pipeline */}
            <div className="mt-5 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
              {selectedGuide.nodes.map((node) => (
                <div
                  key={node.step}
                  className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-800/40"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-600 text-xs font-bold text-white">
                      {node.step}
                    </span>
                    <code className="truncate rounded bg-slate-200/70 px-1.5 py-0.5 text-[10px] text-slate-700 dark:bg-slate-700 dark:text-slate-200">
                      {node.nodeType.split('.')[1]}
                    </code>
                  </div>
                  <h4 className="mt-2.5 text-sm font-bold text-slate-900 dark:text-white">{node.nodeName}</h4>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">{node.purpose}</p>
                  <p className="mt-2 rounded-lg bg-white p-2 text-[11px] font-medium text-brand-800 dark:bg-slate-900 dark:text-brand-300">
                    Config: {node.keyConfig}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-5">
              <p className="label">Starter n8n Workflow Snippet</p>
              <pre className="overflow-x-auto rounded-xl bg-slate-950 p-4 text-[11px] leading-relaxed text-emerald-300">
                {selectedGuide.snippet}
              </pre>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: Ready-to-Use WhatsApp Message Templates */}
      {tab === 'templates' && (
        <div className="space-y-5">
          <div className="card grid gap-3 p-4 sm:grid-cols-2">
            <div>
              <label className="label">Live Preview Patient Name</label>
              <input className="input" value={tplPatient} onChange={(e) => setTplPatient(e.target.value)} />
            </div>
            <div>
              <label className="label">Live Preview Doctor Name</label>
              <select className="input" value={tplDoctor} onChange={(e) => setTplDoctor(e.target.value)}>
                {doctors.map((d) => (
                  <option key={d.id} value={d.name}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {WHATSAPP_TEMPLATES.map((tpl) => {
              const previewText = interpolateTemplate(tpl.body, {
                ...tpl.sampleVars,
                patient_name: tplPatient || tpl.sampleVars.patient_name,
                doctor_name: tplDoctor || tpl.sampleVars.doctor_name,
                clinic_name: settings.clinicName,
                review_url: settings.googleReviewUrl,
              });
              return (
                <div key={tpl.id} className="card flex flex-col p-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-brand-700 dark:text-brand-400">
                        {tpl.workflow} • {tpl.category}
                      </span>
                      <h3 className="mt-0.5 text-base font-bold text-slate-900 dark:text-white">{tpl.name}</h3>
                      <code className="text-[11px] text-slate-400">{tpl.metaName}</code>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy(tpl.id, tpl.body)}
                      className="btn-secondary px-3 py-1.5 text-xs"
                    >
                      {copiedId === tpl.id ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                      {copiedId === tpl.id ? 'Copied' : 'Copy'}
                    </button>
                  </div>

                  <div className="mt-3 flex-1 whitespace-pre-line rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5 text-xs leading-relaxed text-slate-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-slate-200">
                    {previewText}
                  </div>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {tpl.buttons.map((b) => (
                      <span key={b} className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-brand-700 dark:border-slate-700 dark:bg-slate-800 dark:text-brand-300">
                        [{b}]
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 5: Common Errors & Fixes */}
      {tab === 'errors' && (
        <div className="space-y-4">
          <div className="card grid gap-3 p-4 md:grid-cols-3">
            <div className="relative md:col-span-2">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                className="input pl-10"
                placeholder="Search error code, webhook, timezone, OAuth, Instagram..."
                value={errorSearch}
                onChange={(e) => setErrorSearch(e.target.value)}
              />
            </div>
            <select className="input" value={errorCategory} onChange={(e) => setErrorCategory(e.target.value)}>
              <option value="All">All Categories</option>
              <option value="WhatsApp API">WhatsApp API</option>
              <option value="Google Calendar">Google Calendar</option>
              <option value="Google Sheets">Google Sheets</option>
              <option value="n8n Webhooks">n8n Webhooks</option>
              <option value="Instagram API">Instagram API</option>
            </select>
          </div>

          <div className="space-y-3">
            {filteredErrors.map((err) => {
              const isOpen = expandedErr === err.id;
              return (
                <div key={err.id} className="card overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setExpandedErr(isOpen ? null : err.id)}
                    className="flex w-full items-center justify-between gap-3 p-5 text-left hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-[10px] font-bold text-rose-700 dark:bg-rose-900/30 dark:text-rose-300">
                          {err.category}
                        </span>
                        <code className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                          {err.errorCode}
                        </code>
                      </div>
                      <h3 className="mt-1.5 text-sm font-bold text-slate-900 dark:text-white">{err.title}</h3>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{err.symptom}</p>
                    </div>
                    {isOpen ? <ChevronUp className="h-5 w-5 shrink-0 text-slate-400" /> : <ChevronDown className="h-5 w-5 shrink-0 text-slate-400" />}
                  </button>

                  {isOpen && (
                    <div className="space-y-3 border-t border-slate-100 bg-slate-50/60 p-5 text-xs dark:border-slate-800 dark:bg-slate-800/30">
                      <p className="text-slate-700 dark:text-slate-300">
                        <strong>Root Cause:</strong> {err.cause}
                      </p>
                      <div>
                        <p className="font-bold text-slate-900 dark:text-white">How to Fix:</p>
                        <ul className="mt-1.5 list-disc space-y-1 pl-5 text-slate-600 dark:text-slate-300">
                          {err.fix.map((step) => (
                            <li key={step}>{step}</li>
                          ))}
                        </ul>
                      </div>
                      <p className="rounded-xl bg-emerald-50 p-3 font-medium text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
                        <strong>Prevention Tip:</strong> {err.prevention}
                      </p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
