import React, { useMemo, useState } from 'react';
import {
  BadgeIndianRupee,
  Download,
  MessageCircle,
  Plus,
  Receipt,
  Trash2,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { useHMS } from '../store/HMSContext';
import { ExpenseRecord, Invoice, InvoiceItem } from '../types';
import { formatDateReadable, sanitizePhone10, todayIso } from '../utils';
import { Modal, SectionHeader, StatCard, StatusBadge } from '../shared/UI';

const formatINR = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;

export const BillingView: React.FC = () => {
  const { doctors, invoices, expenses, settings, addInvoice, markInvoicePaid, addExpense } = useHMS();
  const [tab, setTab] = useState<'invoices' | 'expenses'>('invoices');
  const [showInvModal, setShowInvModal] = useState(false);
  const [showExpModal, setShowExpModal] = useState(false);

  // Invoice form
  const [patientName, setPatientName] = useState('');
  const [patientPhone, setPatientPhone] = useState('');
  const [doctorId, setDoctorId] = useState(doctors[0]?.id || 'doc-1');
  const [items, setItems] = useState<InvoiceItem[]>([
    { label: 'OPD Consultation Fee', category: 'OPD', qty: 1, rate: doctors[0]?.fee || 500 },
  ]);
  const [discount, setDiscount] = useState(0);
  const [paymentMode, setPaymentMode] = useState<'Cash' | 'Online (UPI)' | 'Card'>('Cash');
  const [paymentStatus, setPaymentStatus] = useState<'Paid' | 'Pending'>('Paid');
  const [paymentRef, setPaymentRef] = useState('');
  const [invError, setInvError] = useState('');

  // Expense form
  const [expTitle, setExpTitle] = useState('');
  const [expCategory, setExpCategory] = useState<ExpenseRecord['category']>('Lab Supplies');
  const [expAmount, setExpAmount] = useState('');
  const [expMode, setExpMode] = useState<ExpenseRecord['paymentMode']>('Cash');

  const today = todayIso();
  const subtotal = items.reduce((s, i) => s + (Number(i.qty) || 0) * (Number(i.rate) || 0), 0);
  const totalAmount = Math.max(0, subtotal - (Number(discount) || 0));

  const stats = useMemo(() => {
    const paidIncome = invoices
      .filter((i) => i.paymentStatus === 'Paid')
      .reduce((s, i) => s + (i.totalAmount || 0), 0);
    const pendingIncome = invoices
      .filter((i) => i.paymentStatus !== 'Paid')
      .reduce((s, i) => s + (i.totalAmount || 0), 0);
    const totalExpenses = expenses.reduce((s, e) => s + (e.amount || 0), 0);
    const todayIncome = invoices
      .filter((i) => i.date === today && i.paymentStatus === 'Paid')
      .reduce((s, i) => s + (i.totalAmount || 0), 0);
    return { paidIncome, pendingIncome, totalExpenses, net: paidIncome - totalExpenses, todayIncome };
  }, [invoices, expenses, today]);

  const handleSaveInvoice = (e: React.FormEvent) => {
    e.preventDefault();
    setInvError('');
    if (!patientName.trim()) return;
    if (patientPhone && patientPhone.length !== 10) {
      setInvError('Mobile number must be exactly 10 digits (or leave empty).');
      return;
    }
    const cleanItems = items.filter((i) => i.label.trim() && i.rate > 0);
    if (!cleanItems.length) {
      setInvError('Please add at least one bill item.');
      return;
    }
    const doc = doctors.find((d) => d.id === doctorId);
    addInvoice({
      patientName: patientName.trim(),
      patientPhone: patientPhone.length === 10 ? `+91 ${patientPhone.slice(0, 5)} ${patientPhone.slice(5)}` : undefined,
      doctorId,
      doctorName: doc?.name,
      date: todayIso(),
      items: cleanItems,
      discount: Number(discount) || 0,
      totalAmount,
      paymentMode,
      paymentStatus,
      paymentRef: paymentRef.trim() || undefined,
    });
    setShowInvModal(false);
    setPatientName('');
    setPatientPhone('');
    setDiscount(0);
    setPaymentRef('');
    setItems([{ label: 'OPD Consultation Fee', category: 'OPD', qty: 1, rate: doctors[0]?.fee || 500 }]);
  };

  const handleSaveExpense = (e: React.FormEvent) => {
    e.preventDefault();
    if (!expTitle.trim() || Number(expAmount) <= 0) return;
    addExpense({
      date: todayIso(),
      title: expTitle.trim(),
      category: expCategory,
      amount: Number(expAmount),
      paymentMode: expMode,
    });
    setShowExpModal(false);
    setExpTitle('');
    setExpAmount('');
  };

  const downloadInvoice = (inv: Invoice) => {
    const esc = (v: string | number | undefined) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const rows = inv.items
      .map(
        (i, idx) =>
          `<tr><td>${idx + 1}</td><td>${esc(i.label)} (${esc(i.category)})</td><td style="text-align:center">${i.qty}</td><td style="text-align:right">${formatINR(i.rate)}</td><td style="text-align:right"><strong>${formatINR(i.qty * i.rate)}</strong></td></tr>`
      )
      .join('');
    const html = `<!doctype html><html lang="en"><head><meta charset="UTF-8"/><title>Invoice ${esc(inv.id)}</title>
<style>*{box-sizing:border-box;margin:0;padding:0}body{font-family:'Segoe UI',Arial,sans-serif;background:#f4f4f4;color:#000;padding:24px 12px}.actions{max-width:680px;margin:0 auto 12px;text-align:right}.btn{background:#000;color:#fff;border:none;padding:8px 16px;border-radius:6px;cursor:pointer;font-weight:700}.sheet{max-width:680px;margin:0 auto;background:#fff;border:2px solid #000;padding:28px}.hdr{text-align:center;border-bottom:2px solid #000;padding-bottom:12px;margin-bottom:16px}h1{font-size:22px;text-transform:uppercase}.meta{display:table;width:100%;font-size:12px;margin-bottom:14px}.ml{display:table-cell;width:55%}.mr{display:table-cell;width:45%;text-align:right}table{width:100%;border-collapse:collapse;font-size:12.5px;margin-bottom:14px}th,td{border:1px solid #000;padding:8px}th{background:#efefef;font-size:11px;text-transform:uppercase}.tot{text-align:right;font-size:13px;line-height:1.7}@media print{body{background:#fff;padding:0}.actions{display:none}}</style></head><body>
<div class="actions"><button class="btn" onclick="window.print()">Print / Save as PDF</button></div>
<div class="sheet">
  <div class="hdr"><h1>${esc(settings.clinicName)}</h1><div style="font-size:11px;margin-top:3px">${esc(settings.address)} | Ph: ${esc(settings.phone)}</div></div>
  <div style="text-align:center;border:1px solid #000;background:#efefef;padding:5px;font-weight:800;font-size:12px;letter-spacing:1px;margin-bottom:14px">TAX / PAYMENT INVOICE</div>
  <div class="meta"><div class="ml"><strong>Patient:</strong> ${esc(inv.patientName)}<br/><strong>Mobile:</strong> ${esc(inv.patientPhone || '—')}<br/><strong>Doctor:</strong> ${esc(inv.doctorName || '—')}</div><div class="mr"><strong>Invoice No:</strong> ${esc(inv.id)}<br/><strong>Date:</strong> ${esc(formatDateReadable(inv.date))}<br/><strong>Status:</strong> ${esc(inv.paymentStatus)} (${esc(inv.paymentMode)})</div></div>
  <table><thead><tr><th>#</th><th>Description</th><th style="text-align:center">Qty</th><th style="text-align:right">Rate</th><th style="text-align:right">Amount</th></tr></thead><tbody>${rows}</tbody></table>
  <div class="tot">Discount: &minus; ${formatINR(inv.discount)}<br/><strong style="font-size:16px">Grand Total: ${formatINR(inv.totalAmount)}</strong></div>
  <div style="margin-top:32px;text-align:right;font-size:11px"><span style="display:inline-block;border-top:1px solid #000;padding-top:4px;min-width:150px;font-weight:700">Authorized Billing Desk</span></div>
</div></body></html>`;
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Invoice_${inv.id}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        badge="BILLING & ACCOUNTS"
        title="Invoices, OPD/Lab Bills & Daily Expenses"
        description="Generate combined OPD, Lab Test, Therapy & Medicine invoices, track daily clinic expenses, and monitor net profit."
        actions={
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setShowExpModal(true)} className="btn-secondary">
              <TrendingDown className="h-4 w-4 text-rose-500" /> Log Expense
            </button>
            <button type="button" onClick={() => setShowInvModal(true)} className="btn-primary">
              <Plus className="h-4 w-4" /> Create Invoice
            </button>
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Verified Income" value={formatINR(stats.paidIncome)} subtext={`Today: ${formatINR(stats.todayIncome)}`} icon={<TrendingUp className="h-5 w-5" />} accent="emerald" />
        <StatCard label="Pending Bills" value={formatINR(stats.pendingIncome)} subtext="Unpaid invoices" icon={<Receipt className="h-5 w-5" />} accent="amber" />
        <StatCard label="Total Expenses" value={formatINR(stats.totalExpenses)} subtext={`${expenses.length} entries`} icon={<TrendingDown className="h-5 w-5" />} accent="rose" />
        <StatCard label="Net Profit" value={formatINR(stats.net)} subtext="Income minus expenses" icon={<Wallet className="h-5 w-5" />} accent="teal" />
      </div>

      <div className="flex gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
        <button type="button" onClick={() => setTab('invoices')} className={`rounded-lg px-4 py-2 text-xs font-semibold ${tab === 'invoices' ? 'bg-brand-600 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700'}`}>
          Invoices ({invoices.length})
        </button>
        <button type="button" onClick={() => setTab('expenses')} className={`rounded-lg px-4 py-2 text-xs font-semibold ${tab === 'expenses' ? 'bg-rose-600 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700'}`}>
          Expenses ({expenses.length})
        </button>
      </div>

      {tab === 'invoices' ? (
        <div className="card divide-y divide-slate-100 overflow-hidden dark:divide-slate-800">
          {invoices.map((inv) => (
            <div key={inv.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold text-slate-500">{inv.id}</span>
                  <span className="text-sm font-bold text-slate-900 dark:text-white">{inv.patientName}</span>
                  <StatusBadge status={inv.paymentStatus} />
                </div>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {formatDateReadable(inv.date)} • {inv.items.length} item(s) • {inv.paymentMode} • Total: <strong>{formatINR(inv.totalAmount)}</strong>
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {inv.paymentStatus !== 'Paid' && (
                  <button type="button" onClick={() => markInvoicePaid(inv.id)} className="btn-primary px-3 py-1.5 text-xs">
                    Mark Paid
                  </button>
                )}
                <button type="button" onClick={() => downloadInvoice(inv)} className="btn-secondary px-3 py-1.5 text-xs">
                  <Download className="h-3.5 w-3.5" /> Print Invoice
                </button>
                {inv.patientPhone && (
                  <a
                    href={`https://wa.me/91${sanitizePhone10(inv.patientPhone)}?text=${encodeURIComponent(`*${settings.clinicName} — Invoice ${inv.id}*\nPatient: ${inv.patientName}\nTotal: ${formatINR(inv.totalAmount)} (${inv.paymentStatus})`)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
                  </a>
                )}
              </div>
            </div>
          ))}
          {!invoices.length && <p className="p-10 text-center text-sm text-slate-400">No invoices yet. Click &quot;Create Invoice&quot; to bill a patient.</p>}
        </div>
      ) : (
        <div className="card divide-y divide-slate-100 overflow-hidden dark:divide-slate-800">
          {expenses.map((ex) => (
            <div key={ex.id} className="flex items-center justify-between gap-3 p-4">
              <div>
                <p className="text-sm font-bold text-slate-900 dark:text-white">{ex.title}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {formatDateReadable(ex.date)} • {ex.category} • {ex.paymentMode}
                </p>
              </div>
              <p className="text-sm font-extrabold text-rose-600 dark:text-rose-400">- {formatINR(ex.amount)}</p>
            </div>
          ))}
          {!expenses.length && <p className="p-10 text-center text-sm text-slate-400">No expenses logged yet.</p>}
        </div>
      )}

      {/* Create Invoice Modal */}
      <Modal open={showInvModal} onClose={() => setShowInvModal(false)} title="Create OPD / Lab / Therapy Invoice" maxWidth="max-w-2xl">
        <form onSubmit={handleSaveInvoice} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="label">Patient Name *</label>
              <input className="input" value={patientName} onChange={(e) => setPatientName(e.target.value)} required />
            </div>
            <div>
              <label className="label">Mobile ({patientPhone.length}/10)</label>
              <input type="tel" inputMode="numeric" minLength={10} maxLength={10} pattern="[0-9]{10}" className="input tracking-wider" value={patientPhone} onChange={(e) => setPatientPhone(sanitizePhone10(e.target.value))} placeholder="Optional 10-digit" />
            </div>
            <div>
              <label className="label">Doctor</label>
              <select className="input" value={doctorId} onChange={(e) => setDoctorId(e.target.value)}>
                {doctors.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </div>
          </div>
          <div>
            <div className="mb-2 flex items-center justify-between">
              <label className="label mb-0">Bill Items</label>
              <button type="button" onClick={() => setItems((prev) => [...prev, { label: '', category: 'Lab Test', qty: 1, rate: 300 }])} className="btn-secondary px-2.5 py-1 text-[11px]">
                <Plus className="h-3 w-3" /> Add Item
              </button>
            </div>
            <div className="space-y-2">
              {items.map((it, i) => (
                <div key={i} className="grid grid-cols-12 items-center gap-1.5">
                  <input className="input col-span-5 py-1.5 text-xs" placeholder="Service (e.g., CBC Test)" value={it.label} onChange={(e) => setItems((prev) => prev.map((x, idx) => idx === i ? { ...x, label: e.target.value } : x))} />
                  <select className="input col-span-2 py-1.5 text-[11px]" value={it.category} onChange={(e) => setItems((prev) => prev.map((x, idx) => idx === i ? { ...x, category: e.target.value as InvoiceItem['category'] } : x))}>
                    <option>OPD</option><option>Lab Test</option><option>Therapy / OT</option><option>Medicine</option><option>Other</option>
                  </select>
                  <input type="number" min={1} className="input col-span-2 py-1.5 text-xs" value={it.qty} onChange={(e) => setItems((prev) => prev.map((x, idx) => idx === i ? { ...x, qty: Number(e.target.value) } : x))} />
                  <input type="number" min={0} className="input col-span-2 py-1.5 text-xs" value={it.rate} onChange={(e) => setItems((prev) => prev.map((x, idx) => idx === i ? { ...x, rate: Number(e.target.value) } : x))} />
                  <button type="button" onClick={() => setItems((prev) => prev.filter((_, idx) => idx !== i))} className="col-span-1 flex justify-center text-slate-400 hover:text-rose-600"><Trash2 className="h-3.5 w-3.5" /></button>
                </div>
              ))}
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="label">Discount (₹)</label>
              <input type="number" min={0} className="input" value={discount} onChange={(e) => setDiscount(Number(e.target.value))} />
            </div>
            <div>
              <label className="label">Payment Mode</label>
              <select className="input" value={paymentMode} onChange={(e) => setPaymentMode(e.target.value as typeof paymentMode)}>
                <option>Cash</option><option>Online (UPI)</option><option>Card</option>
              </select>
            </div>
            <div>
              <label className="label">Status</label>
              <select className="input" value={paymentStatus} onChange={(e) => setPaymentStatus(e.target.value as typeof paymentStatus)}>
                <option>Paid</option><option>Pending</option>
              </select>
            </div>
          </div>
          <div className="flex items-center justify-between rounded-xl bg-brand-50 px-4 py-3 text-sm font-bold text-brand-800 dark:bg-brand-950/40 dark:text-brand-200">
            <span className="inline-flex items-center gap-1.5"><BadgeIndianRupee className="h-4 w-4" /> Grand Total</span>
            <span className="text-lg">{formatINR(totalAmount)}</span>
          </div>
          {invError && <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">{invError}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowInvModal(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Save Invoice</button>
          </div>
        </form>
      </Modal>

      {/* Log Expense Modal */}
      <Modal open={showExpModal} onClose={() => setShowExpModal(false)} title="Log Clinic Daily Expense">
        <form onSubmit={handleSaveExpense} className="space-y-4">
          <div>
            <label className="label">Expense Title *</label>
            <input className="input" placeholder="e.g., Lab reagent kit, Electricity bill" value={expTitle} onChange={(e) => setExpTitle(e.target.value)} required />
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="label">Category</label>
              <select className="input" value={expCategory} onChange={(e) => setExpCategory(e.target.value as ExpenseRecord['category'])}>
                <option>Lab Supplies</option><option>Medicines</option><option>Rent & Utilities</option><option>Staff / Tea</option><option>Maintenance</option><option>Other</option>
              </select>
            </div>
            <div>
              <label className="label">Amount (₹) *</label>
              <input type="number" min={1} className="input" value={expAmount} onChange={(e) => setExpAmount(e.target.value)} required />
            </div>
            <div>
              <label className="label">Paid Via</label>
              <select className="input" value={expMode} onChange={(e) => setExpMode(e.target.value as ExpenseRecord['paymentMode'])}>
                <option>Cash</option><option>Online (UPI)</option><option>Bank</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowExpModal(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Save Expense</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
