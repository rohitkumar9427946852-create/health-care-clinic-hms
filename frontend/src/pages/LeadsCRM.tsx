import React, { useMemo, useState } from 'react';
import {
  Download,
  ExternalLink,
  FileSpreadsheet,
  Globe,
  Instagram,
  MessageCircle,
  Plus,
  Search,
} from 'lucide-react';
import { useHMS } from '../store/HMSContext';
import { LeadSource, LeadStage } from '../types';
import { exportToCsv, formatDateReadable, formatSourceLabel, isValidPhone10, maskPhone, sanitizePhone10 } from '../utils';
import { Modal, SectionHeader, SensitiveText } from '../shared/UI';

export const CRMView: React.FC = () => {
  const { leads, settings, addLead, updateLeadStage } = useHMS();
  const [search, setSearch] = useState('');
  const [sourceFilter, setSourceFilter] = useState('All');
  const [stageFilter, setStageFilter] = useState('All');
  const [showCaptureModal, setShowCaptureModal] = useState(false);

  // Simulator form for Website / Instagram lead capture
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [source, setSource] = useState<LeadSource>('Instagram DM');
  const [interest, setInterest] = useState('');
  const [preferredSlot, setPreferredSlot] = useState('');
  const [notes, setNotes] = useState('');

  const filtered = useMemo(() => {
    return leads.filter((l) => {
      if (sourceFilter !== 'All' && l.source !== sourceFilter) return false;
      if (stageFilter !== 'All' && l.stage !== stageFilter) return false;
      const q = search.trim().toLowerCase();
      if (
        q &&
        !l.name.toLowerCase().includes(q) &&
        !l.phone.toLowerCase().includes(q) &&
        !l.interest.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [leads, search, sourceFilter, stageFilter]);

  const handleCapture = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !isValidPhone10(phone)) return;
    addLead({
      name: name.trim(),
      phone: phone.trim(),
      email: email.trim() || 'lead@example.com',
      source,
      interest: interest.trim() || 'General Inquiry',
      stage: 'New Lead',
      assignedTo: source === 'Instagram DM' ? 'WhatsApp Bot' : 'Front Desk Staff',
      preferredSlot: preferredSlot.trim() || 'Flexible',
      notes: notes.trim() || `Auto-captured from ${source}; instant WhatsApp welcome sent.`,
    });
    setShowCaptureModal(false);
    setName('');
    setPhone('');
    setEmail('');
    setInterest('');
    setPreferredSlot('');
    setNotes('');
  };

  const handleExportCsv = () => {
    exportToCsv(
      'HealthCareClinic_Leads.csv',
      ['Lead ID', 'Date', 'Name', 'Mobile', 'Source', 'Interest', 'Stage', 'Notes'],
      filtered.map((l) => [
        l.id,
        l.createdAt,
        l.name,
        l.phone,
        formatSourceLabel(l.source),
        l.interest,
        l.stage,
        l.notes,
      ])
    );
  };

  const sourceIcon = (s: LeadSource) => {
    if (s === 'Instagram DM') return <Instagram className="h-3.5 w-3.5 text-pink-600" />;
    if (s === 'Website Form') return <Globe className="h-3.5 w-3.5 text-sky-600" />;
    return <MessageCircle className="h-3.5 w-3.5 text-emerald-600" />;
  };

  const counts = {
    instagram: leads.filter((l) => l.source === 'Instagram DM').length,
    website: leads.filter((l) => l.source === 'Website Form').length,
    whatsapp: leads.filter((l) => l.source === 'WhatsApp Bot').length,
    booked: leads.filter((l) => l.stage === 'Booked' || l.stage === 'Visited' || l.stage === 'Follow-Up').length,
  };

  return (
    <div>
      <SectionHeader
        badge="PATIENTS & LEADS CRM"
        title="Unified Leads from Instagram, Web & WhatsApp"
        description="Every inquiry lands in one Google Sheets–ready table with E.164 phone normalization, stage tracking, and CSV export."
        actions={
          <>
            <button type="button" onClick={handleExportCsv} className="btn-secondary">
              <Download className="h-4 w-4" />
              Export Google Sheet CSV
            </button>
            <button type="button" onClick={() => setShowCaptureModal(true)} className="btn-primary">
              <Plus className="h-4 w-4" />
              Simulate Web / IG Lead
            </button>
          </>
        }
      />

      {/* Source Breakdown Banner */}
      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card flex items-center justify-between p-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Instagram DMs / Ads</p>
            <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">{counts.instagram}</p>
          </div>
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-pink-50 text-pink-600 dark:bg-pink-900/30 dark:text-pink-300">
            <Instagram className="h-5 w-5" />
          </span>
        </div>
        <div className="card flex items-center justify-between p-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Website Forms</p>
            <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">{counts.website}</p>
          </div>
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-900/30 dark:text-sky-300">
            <Globe className="h-5 w-5" />
          </span>
        </div>
        <div className="card flex items-center justify-between p-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">WhatsApp Inquiries</p>
            <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">{counts.whatsapp}</p>
          </div>
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-300">
            <MessageCircle className="h-5 w-5" />
          </span>
        </div>
        <div className="card flex items-center justify-between p-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Converted to Visit</p>
            <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">{counts.booked}</p>
          </div>
          <a
            href={settings.googleSheetUrl}
            target="_blank"
            rel="noreferrer"
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700 hover:bg-brand-100 dark:bg-brand-900/30 dark:text-brand-300"
            title="Configured Google Sheet Link"
          >
            <FileSpreadsheet className="h-5 w-5" />
          </a>
        </div>
      </div>

      {/* Filters */}
      <div className="card mb-5 grid gap-3 p-4 md:grid-cols-4">
        <div className="relative md:col-span-2">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            className="input pl-10"
            placeholder="Search name, phone, or treatment interest..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select className="input" value={sourceFilter} onChange={(e) => setSourceFilter(e.target.value)}>
          <option value="All">All Sources</option>
          <option value="Instagram DM">Instagram DM</option>
          <option value="Website Form">Website Form</option>
          <option value="WhatsApp Bot">WhatsApp Bot</option>
          <option value="Walk-In">Walk-In</option>
          <option value="Phone">Phone</option>
        </select>
        <select className="input" value={stageFilter} onChange={(e) => setStageFilter(e.target.value)}>
          <option value="All">All Pipeline Stages</option>
          {(['New Lead', 'Contacted', 'Booked', 'Visited', 'Follow-Up'] as LeadStage[]).map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {/* Mobile Lead Cards (No Sideways Scroll) */}
      <div className="space-y-3 md:hidden">
        {filtered.map((lead) => (
          <div key={lead.id} className="card space-y-2.5 p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-slate-900 dark:text-white">{lead.name}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  <SensitiveText value={lead.phone} maskedValue={maskPhone(lead.phone)} />
                </p>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                {sourceIcon(lead.source)}
                {lead.source}
              </span>
            </div>
            <p className="text-xs font-medium text-slate-700 dark:text-slate-300">{lead.interest}</p>
            <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5 dark:border-slate-800">
              <span className="font-mono text-[11px] text-slate-400">Row #{lead.sheetRowNumber}</span>
              <select
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                value={lead.stage}
                onChange={(e) => updateLeadStage(lead.id, e.target.value as LeadStage)}
              >
                <option value="New Lead">New Lead</option>
                <option value="Contacted">Contacted</option>
                <option value="Booked">Booked</option>
                <option value="Visited">Visited</option>
                <option value="Follow-Up">Follow-Up</option>
              </select>
            </div>
          </div>
        ))}
      </div>

      {/* Desktop Google Sheets Preview Table */}
      <div className="card hidden overflow-hidden md:block">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-emerald-50/50 px-5 py-3 dark:border-slate-800 dark:bg-emerald-950/20">
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
            <FileSpreadsheet className="h-4 w-4" />
            Google Sheets Auto-Sync Schema — Tab: &quot;Leads&quot;
          </div>
          <a
            href={settings.googleSheetUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline dark:text-brand-400"
          >
            Sheet URL <ExternalLink className="h-3 w-3" />
          </a>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 dark:bg-slate-800/70 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3 font-semibold">Row #</th>
                <th className="px-4 py-3 font-semibold">Lead Contact</th>
                <th className="px-4 py-3 font-semibold">Source</th>
                <th className="px-4 py-3 font-semibold">Interest & Slot</th>
                <th className="px-4 py-3 font-semibold">Stage</th>
                <th className="px-4 py-3 font-semibold">Owner & Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((lead) => (
                <tr key={lead.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-3.5 font-mono text-xs text-slate-400">#{lead.sheetRowNumber}</td>
                  <td className="px-4 py-3.5">
                    <p className="font-bold text-slate-900 dark:text-white">{lead.name}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      <SensitiveText value={lead.phone} maskedValue={maskPhone(lead.phone)} />
                    </p>
                  </td>
                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                      {sourceIcon(lead.source)}
                      {lead.source}
                    </span>
                  </td>
                  <td className="px-4 py-3.5">
                    <p className="font-medium text-slate-800 dark:text-slate-200">{lead.interest}</p>
                    <p className="text-xs text-slate-400">
                      {lead.preferredSlot || 'Flexible'} • {formatDateReadable(lead.createdAt)}
                    </p>
                  </td>
                  <td className="px-4 py-3.5">
                    <select
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                      value={lead.stage}
                      onChange={(e) => updateLeadStage(lead.id, e.target.value as LeadStage)}
                    >
                      <option value="New Lead">New Lead</option>
                      <option value="Contacted">Contacted</option>
                      <option value="Booked">Booked</option>
                      <option value="Visited">Visited</option>
                      <option value="Follow-Up">Follow-Up</option>
                    </select>
                  </td>
                  <td className="px-4 py-3.5">
                    <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">{lead.assignedTo}</p>
                    <p className="max-w-[260px] truncate text-xs text-slate-400">{lead.notes}</p>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Simulate Lead Modal */}
      <Modal
        open={showCaptureModal}
        onClose={() => setShowCaptureModal(false)}
        title="Capture Website / Instagram Lead"
        subtitle="Captures Website & Instagram inquiries into your unified Google Sheets–ready CRM"
      >
        <form onSubmit={handleCapture} className="space-y-4">
          <div className="grid gap-3.5 sm:grid-cols-2">
            <div>
              <label className="label">Lead Name *</label>
              <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Patient Name" required />
            </div>
            <div>
              <label className="label">Phone * ({phone.length}/10)</label>
              <input
                type="tel"
                inputMode="numeric"
                minLength={10}
                maxLength={10}
                pattern="[0-9]{10}"
                className="input tracking-wider"
                value={phone}
                onChange={(e) => setPhone(sanitizePhone10(e.target.value))}
                placeholder="10-digit number"
                required
              />
            </div>
            <div>
              <label className="label">Email</label>
              <input type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="patient@example.com" />
            </div>
            <div>
              <label className="label">Source Channel</label>
              <select className="input" value={source} onChange={(e) => setSource(e.target.value as LeadSource)}>
                <option value="Instagram DM">Instagram DM</option>
                <option value="Website Form">Website Form</option>
                <option value="WhatsApp Bot">WhatsApp Bot</option>
              </select>
            </div>
            <div>
              <label className="label">Treatment Interest</label>
              <input className="input" value={interest} onChange={(e) => setInterest(e.target.value)} placeholder="e.g., Teeth Whitening / Physio" />
            </div>
            <div>
              <label className="label">Preferred Slot</label>
              <input className="input" value={preferredSlot} onChange={(e) => setPreferredSlot(e.target.value)} placeholder="e.g., Sat Morning" />
            </div>
          </div>
          <div>
            <label className="label">Message / Form Notes</label>
            <textarea className="input min-h-[75px]" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Commented keyword or website form note..." />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowCaptureModal(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              Append to CRM & Sheet
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
