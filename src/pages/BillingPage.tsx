import { useMemo, useState } from 'react';
import {
  Ban,
  Download,
  FileSpreadsheet,
  Plus,
  Printer,
  ReceiptIndianRupee,
  Search,
  Wallet,
} from 'lucide-react';
import { StatusBadge } from '@/components/ui/Badge';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState, PageHeader, StatCard } from '@/components/ui/EmptyState';
import { Modal } from '@/components/ui/Modal';
import { PrintHeader } from '@/components/ui/PrintHeader';
import { BILLING_STATUSES } from '@/data/dictionaries';
import { hasPermission } from '@/data/permissions';
import { useToastStore } from '@/store/useToastStore';
import { useWeldProStore } from '@/store/useWeldProStore';
import type { BillingRecordType, PaymentEntry, PurchaseBillingRecord } from '@/types/models';
import { calculateBillingTotals } from '@/utils/calculations';
import { exportToCSV, exportToExcel, triggerPrint } from '@/utils/exportUtils';
import { formatDateDisplay, formatINR } from '@/utils/formatters';

export function BillingPage() {
  const toast = useToastStore((s) => s.push);
  const {
    billingRecords,
    clients,
    suppliers,
    jobs,
    activeRole,
    settings,
    createBillingRecord,
    recordBillingPayment,
    voidBillingRecord,
  } = useWeldProStore();

  const canCreate = hasPermission(settings.permissions, activeRole, 'billing', 'create');
  const canEdit = hasPermission(settings.permissions, activeRole, 'billing', 'edit');
  const canExport = hasPermission(settings.permissions, activeRole, 'billing', 'export');

  const [typeFilter, setTypeFilter] = useState<'ALL' | BillingRecordType>('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const [selectedRec, setSelectedRec] = useState<PurchaseBillingRecord | null>(null);
  const [voidTarget, setVoidTarget] = useState<PurchaseBillingRecord | null>(null);

  // Create form
  const [recordType, setRecordType] = useState<BillingRecordType>('Client Invoice');
  const [supplierId, setSupplierId] = useState(suppliers[0]?.id ?? '');
  const [clientId, setClientId] = useState(clients[0]?.id ?? '');
  const [jobId, setJobId] = useState('');
  const [materials, setMaterials] = useState('');
  const [purchaseCost, setPurchaseCost] = useState('25000');
  const [discount, setDiscount] = useState('0');
  const [taxRate, setTaxRate] = useState(String(settings.defaultTaxRate));
  const [clientInvoiceRef, setClientInvoiceRef] = useState('');
  const [deposit, setDeposit] = useState('0');
  const [dueDate, setDueDate] = useState(() => new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10));
  const [notes, setNotes] = useState('');

  // Payment form
  const [payAmount, setPayAmount] = useState('');
  const [payMode, setPayMode] = useState<PaymentEntry['mode']>('Bank Transfer (Demo)');
  const [payType, setPayType] = useState<PaymentEntry['type']>('Payment');
  const [payRef, setPayRef] = useState('');
  const [payNote, setPayNote] = useState('');
  const [payError, setPayError] = useState('');

  const clientMap = useMemo(() => Object.fromEntries(clients.map((c) => [c.id, c])), [clients]);
  const supplierMap = useMemo(() => Object.fromEntries(suppliers.map((s) => [s.id, s])), [suppliers]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return billingRecords
      .filter((b) => !b.archived)
      .filter((b) => typeFilter === 'ALL' || b.recordType === typeFilter)
      .filter((b) => statusFilter === 'ALL' || b.status === statusFilter)
      .filter((b) => {
        if (!q) return true;
        const party = b.recordType === 'Client Invoice' ? clientMap[b.clientId ?? '']?.name ?? '' : supplierMap[b.supplierId ?? '']?.name ?? '';
        return `${b.refId} ${party} ${b.materials} ${b.clientInvoiceRef}`.toLowerCase().includes(q);
      });
  }, [billingRecords, typeFilter, statusFilter, search, clientMap, supplierMap]);

  const summary = useMemo(() => {
    let receivables = 0;
    let payables = 0;
    let collected = 0;
    for (const r of billingRecords) {
      if (r.archived || r.status === 'Voided') continue;
      const t = calculateBillingTotals(r);
      if (r.recordType === 'Client Invoice') {
        receivables += t.balance;
        collected += t.netPaid;
      } else {
        payables += t.balance;
      }
    }
    return { receivables, payables, collected };
  }, [billingRecords]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const cost = Math.max(0, Number(purchaseCost) || 0);
    const dep = Math.max(0, Number(deposit) || 0);
    const res = createBillingRecord({
      recordType,
      supplierId: recordType === 'Supplier Purchase' ? supplierId : undefined,
      clientId: recordType === 'Client Invoice' ? clientId : undefined,
      jobId: jobId || undefined,
      materials: materials.trim(),
      lineItems: [],
      purchaseCost: cost,
      discount: Math.max(0, Number(discount) || 0),
      taxRate: Math.max(0, Number(taxRate) || 0),
      clientInvoiceRef: clientInvoiceRef.trim(),
      deposit: dep,
      paid: dep,
      dueDate,
      status: dep > 0 ? 'Partial' : 'Posted',
      payments:
        dep > 0
          ? [
              {
                id: 'init',
                amount: dep,
                mode: 'Bank Transfer (Demo)',
                reference: 'DEMO-INIT-DEP',
                note: 'Initial deposit on creation',
                date: new Date().toISOString().slice(0, 10),
                type: 'Deposit',
              },
            ]
          : [],
      notes: notes.trim(),
    });
    if (res.ok) {
      toast({ variant: 'success', title: `${recordType} created`, message: res.data?.refId });
      setCreateOpen(false);
      setMaterials('');
    } else {
      toast({ variant: 'error', title: 'Save failed', message: res.error });
    }
  };

  const openPayment = (rec: PurchaseBillingRecord) => {
    const totals = calculateBillingTotals(rec);
    setSelectedRec(rec);
    setPayAmount(String(totals.balance));
    setPayType('Payment');
    setPayRef(`DEMO-${Math.floor(1000 + Math.random() * 9000)}`);
    setPayNote('');
    setPayError('');
    setPayOpen(true);
  };

  const handlePayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRec) return;
    const res = recordBillingPayment(selectedRec.id, {
      amount: Number(payAmount),
      mode: payMode,
      reference: payRef.trim() || 'DEMO-REF',
      note: payNote.trim(),
      date: new Date().toISOString().slice(0, 10),
      type: payType,
    });
    if (res.ok) {
      toast({ variant: 'success', title: `Demo ${payType.toLowerCase()} logged`, message: 'Simulated ledger entry saved locally.' });
      setPayOpen(false);
    } else {
      setPayError(res.error ?? 'Failed');
    }
  };

  const buildRows = () =>
    filtered.map((r) => {
      const t = calculateBillingTotals(r);
      return {
        'Reference ID': r.refId,
        Type: r.recordType,
        Party: r.recordType === 'Client Invoice' ? clientMap[r.clientId ?? '']?.name ?? '' : supplierMap[r.supplierId ?? '']?.name ?? '',
        Materials: r.materials,
        'Subtotal (INR)': t.lineSubtotal,
        'Tax (INR)': t.taxAmount,
        'Payable (INR)': t.payable,
        'Paid (INR)': t.netPaid,
        'Balance (INR)': t.balance,
        Status: r.status,
      };
    });

  return (
    <div>
      <PrintHeader title="Purchases & Billing Ledger" />
      <PageHeader
        title="Purchases & Billing"
        badge="Module 06"
        subtitle="Track material purchases, client invoices, deposits & demo payment balances (no real gateway)."
        actions={
          <>
            {canExport && (
              <>
                <button type="button" onClick={() => exportToCSV('leo-weldpro-billing.csv', buildRows())} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-900">
                  <Download className="h-3.5 w-3.5" /> CSV
                </button>
                <button type="button" onClick={() => exportToExcel('leo-weldpro-billing.xlsx', 'Billing', buildRows())} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-900">
                  <FileSpreadsheet className="h-3.5 w-3.5" /> Excel
                </button>
                <button type="button" onClick={triggerPrint} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-900">
                  <Printer className="h-3.5 w-3.5" /> Print
                </button>
              </>
            )}
            {canCreate && (
              <button
                type="button"
                onClick={() => setCreateOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold rounded-md bg-weld-500 text-white hover:bg-weld-600 shadow-sm"
              >
                <Plus className="h-3.5 w-3.5" /> New Entry
              </button>
            )}
          </>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
        <StatCard label="Client Receivables" value={formatINR(summary.receivables)} accent="weld" icon={<ReceiptIndianRupee className="h-4 w-4" />} subtext="Open invoice balance" />
        <StatCard label="Supplier Payables" value={formatINR(summary.payables)} accent="amber" icon={<Wallet className="h-4 w-4" />} subtext="Open purchase balance" />
        <StatCard label="Demo Collected" value={formatINR(summary.collected)} accent="emerald" subtext="Recorded local payments" />
      </div>

      <div className="bg-white dark:bg-gunmetal-900 border border-concrete-200 dark:border-gunmetal-800 rounded-md p-3 mb-4 flex flex-wrap items-center gap-2.5 no-print">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="h-3.5 w-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-gunmetal-400" />
          <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search ref ID, party, materials..." className="w-full h-8 pl-8 pr-3 text-xs rounded border border-concrete-200 dark:border-gunmetal-700 bg-concrete-50 dark:bg-gunmetal-950" />
        </div>
        <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value as typeof typeFilter)} className="h-8 px-2.5 text-xs rounded border border-concrete-200 dark:border-gunmetal-700 bg-concrete-50 dark:bg-gunmetal-950">
          <option value="ALL">All Types</option>
          <option value="Client Invoice">Client Invoices</option>
          <option value="Supplier Purchase">Supplier Purchases</option>
        </select>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="h-8 px-2.5 text-xs rounded border border-concrete-200 dark:border-gunmetal-700 bg-concrete-50 dark:bg-gunmetal-950">
          <option value="ALL">All Statuses</option>
          {BILLING_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState title="No billing records match" description="Create a supplier purchase or client invoice." />
      ) : (
        <div className="bg-white dark:bg-gunmetal-900 border border-concrete-200 dark:border-gunmetal-800 rounded-md overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-concrete-50 dark:bg-gunmetal-950 border-b border-concrete-200 dark:border-gunmetal-800 text-[10px] uppercase tracking-wider text-gunmetal-500">
                <tr>
                  <th className="px-3 py-2.5">Ref ID</th>
                  <th className="px-3 py-2.5">Party / Type</th>
                  <th className="px-3 py-2.5">Materials</th>
                  <th className="px-3 py-2.5 text-right">Payable</th>
                  <th className="px-3 py-2.5 text-right">Deposit</th>
                  <th className="px-3 py-2.5 text-right">Paid</th>
                  <th className="px-3 py-2.5 text-right">Balance</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5 text-right no-print">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-concrete-100 dark:divide-gunmetal-800">
                {filtered.map((r) => {
                  const t = calculateBillingTotals(r);
                  const partyName = r.recordType === 'Client Invoice'
                    ? clientMap[r.clientId ?? '']?.name ?? '—'
                    : supplierMap[r.supplierId ?? '']?.name ?? '—';
                  return (
                    <tr key={r.id} className="hover:bg-concrete-50/70 dark:hover:bg-gunmetal-800/40">
                      <td className="px-3 py-2.5 font-mono font-semibold text-weld-600 dark:text-weld-400 whitespace-nowrap">
                        {r.refId}
                        <div className="text-[10px] text-gunmetal-400 font-sans">Due {formatDateDisplay(r.dueDate, settings.dateFormat)}</div>
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <div className="font-semibold">{partyName}</div>
                        <div className="text-[10px] text-gunmetal-500">{r.recordType}</div>
                      </td>
                      <td className="px-3 py-2.5 min-w-[180px] text-gunmetal-600 dark:text-gunmetal-400">{r.materials}</td>
                      <td className="px-3 py-2.5 text-right font-mono whitespace-nowrap">{formatINR(t.payable)}</td>
                      <td className="px-3 py-2.5 text-right font-mono text-gunmetal-500 whitespace-nowrap">{formatINR(r.deposit)}</td>
                      <td className="px-3 py-2.5 text-right font-mono text-emerald-600 dark:text-emerald-400 whitespace-nowrap">{formatINR(t.netPaid)}</td>
                      <td className="px-3 py-2.5 text-right font-mono font-bold whitespace-nowrap">{formatINR(t.balance)}</td>
                      <td className="px-3 py-2.5 whitespace-nowrap"><StatusBadge label={r.status} /></td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap no-print">
                        <div className="inline-flex items-center gap-1">
                          {canEdit && r.status !== 'Voided' && t.balance > 0.01 && (
                            <button
                              type="button"
                              onClick={() => openPayment(r)}
                              className="px-2 py-1 text-[11px] font-semibold rounded bg-emerald-600 text-white hover:bg-emerald-700"
                            >
                              Log Payment
                            </button>
                          )}
                          {canEdit && r.status !== 'Voided' && (
                            <button
                              type="button"
                              onClick={() => setVoidTarget(r)}
                              title="Void record"
                              className="p-1.5 rounded hover:bg-rose-100 dark:hover:bg-rose-900/40 text-rose-600"
                            >
                              <Ban className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="New Purchase / Invoice Entry"
        size="lg"
        footer={
          <>
            <button type="button" onClick={() => setCreateOpen(false)} className="px-3.5 py-1.5 text-xs rounded border">Cancel</button>
            <button type="submit" form="bill-form" className="px-4 py-1.5 text-xs font-bold rounded bg-weld-500 text-white">Create Entry</button>
          </>
        }
      >
        <form id="bill-form" onSubmit={handleCreate} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold mb-1">Entry Type</label>
              <select value={recordType} onChange={(e) => setRecordType(e.target.value as BillingRecordType)} className="w-full h-9 px-2.5 text-xs rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950">
                <option value="Client Invoice">Client Invoice</option>
                <option value="Supplier Purchase">Supplier Purchase</option>
              </select>
            </div>
            {recordType === 'Client Invoice' ? (
              <div>
                <label className="block text-[11px] font-semibold mb-1">Client</label>
                <select value={clientId} onChange={(e) => setClientId(e.target.value)} className="w-full h-9 px-2.5 text-xs rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950">
                  {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
            ) : (
              <div>
                <label className="block text-[11px] font-semibold mb-1">Supplier</label>
                <select value={supplierId} onChange={(e) => setSupplierId(e.target.value)} className="w-full h-9 px-2.5 text-xs rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950">
                  {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
            )}
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold mb-1">Materials / Description *</label>
              <input type="text" required value={materials} onChange={(e) => setMaterials(e.target.value)} placeholder="e.g., MS SHS 50×50×3mm lot or Fabrication Job invoice" className="w-full h-9 px-3 text-xs rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1">Base Cost (₹)</label>
              <input type="number" step="any" min="0" value={purchaseCost} onChange={(e) => setPurchaseCost(e.target.value)} className="w-full h-9 px-2.5 text-xs font-mono rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-semibold mb-1">Discount (₹)</label>
                <input type="number" step="any" min="0" value={discount} onChange={(e) => setDiscount(e.target.value)} className="w-full h-9 px-2.5 text-xs font-mono rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950" />
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1">Tax % (Demo)</label>
                <input type="number" step="any" min="0" value={taxRate} onChange={(e) => setTaxRate(e.target.value)} className="w-full h-9 px-2.5 text-xs font-mono rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950" />
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1">Initial Deposit (₹)</label>
              <input type="number" step="any" min="0" value={deposit} onChange={(e) => setDeposit(e.target.value)} className="w-full h-9 px-2.5 text-xs font-mono rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1">Due Date</label>
              <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="w-full h-9 px-2.5 text-xs rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1">Link Job (optional)</label>
              <select value={jobId} onChange={(e) => setJobId(e.target.value)} className="w-full h-9 px-2.5 text-xs rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950">
                <option value="">None</option>
                {jobs.filter((j) => !j.archived).map((j) => <option key={j.id} value={j.id}>{j.refId} — {j.jobName}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1">Vendor / Invoice Ref</label>
              <input type="text" value={clientInvoiceRef} onChange={(e) => setClientInvoiceRef(e.target.value)} className="w-full h-9 px-3 text-xs font-mono rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950" />
            </div>
          </div>
          <div>
            <label className="block text-[11px] font-semibold mb-1">Notes</label>
            <input type="text" value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full h-9 px-3 text-xs rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950" />
          </div>
        </form>
      </Modal>

      {/* Payment Modal */}
      <Modal
        open={payOpen}
        onClose={() => setPayOpen(false)}
        title={selectedRec ? `Log Simulated Payment — ${selectedRec.refId}` : 'Log Payment'}
        subtitle="Demo ledger entry only — no real banking or UPI transfer occurs."
        size="sm"
        footer={
          <>
            <button type="button" onClick={() => setPayOpen(false)} className="px-3 py-1.5 text-xs rounded border">Cancel</button>
            <button type="submit" form="pay-form" className="px-3.5 py-1.5 text-xs font-bold rounded bg-emerald-600 text-white">Save Ledger Entry</button>
          </>
        }
      >
        <form id="pay-form" onSubmit={handlePayment} className="space-y-3">
          {payError && <div className="p-2 rounded bg-rose-50 dark:bg-rose-950/40 text-rose-600 text-xs">{payError}</div>}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] font-semibold mb-1">Entry Type</label>
              <select value={payType} onChange={(e) => setPayType(e.target.value as PaymentEntry['type'])} className="w-full h-9 px-2 text-xs rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950">
                <option value="Payment">Payment</option>
                <option value="Deposit">Deposit</option>
                <option value="Refund">Refund</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1">Amount (₹)</label>
              <input type="number" step="any" min="0.01" value={payAmount} onChange={(e) => setPayAmount(e.target.value)} className="w-full h-9 px-2.5 text-xs font-mono rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950" />
            </div>
          </div>
          <div>
            <label className="block text-[11px] font-semibold mb-1">Simulated Mode</label>
            <select value={payMode} onChange={(e) => setPayMode(e.target.value as PaymentEntry['mode'])} className="w-full h-9 px-2.5 text-xs rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950">
              <option value="Bank Transfer (Demo)">Bank Transfer (Demo)</option>
              <option value="UPI (Demo)">UPI (Demo)</option>
              <option value="Cash Ledger">Cash Ledger</option>
              <option value="Cheque Ledger">Cheque Ledger</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold mb-1">Reference</label>
            <input type="text" value={payRef} onChange={(e) => setPayRef(e.target.value)} className="w-full h-9 px-3 text-xs font-mono rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950" />
          </div>
          <div>
            <label className="block text-[11px] font-semibold mb-1">Note</label>
            <input type="text" value={payNote} onChange={(e) => setPayNote(e.target.value)} className="w-full h-9 px-3 text-xs rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950" />
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(voidTarget)}
        onClose={() => setVoidTarget(null)}
        onConfirm={() => {
          if (voidTarget) {
            voidBillingRecord(voidTarget.id, 'Voided by user in demo');
            toast({ variant: 'warning', title: 'Record voided', message: `${voidTarget.refId} preserved in history as Voided.` });
          }
        }}
        title="Void billing record?"
        description={`This will mark ${voidTarget?.refId} as Voided instead of deleting it, keeping audit history intact.`}
        confirmLabel="Void Record"
        danger
      />
    </div>
  );
}
