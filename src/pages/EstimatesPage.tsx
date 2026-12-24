import { useMemo, useState } from 'react';
import {
  Archive,
  CheckCircle2,
  Copy,
  Download,
  Edit3,
  Eye,
  FileSpreadsheet,
  Plus,
  Printer,
  ReceiptIndianRupee,
  RotateCcw,
  Search,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { StatusBadge } from '@/components/ui/Badge';
import { EmptyState, PageHeader } from '@/components/ui/EmptyState';
import { Drawer, Modal } from '@/components/ui/Modal';
import { PrintHeader } from '@/components/ui/PrintHeader';
import { ESTIMATE_STATUSES, FINISH_TYPES } from '@/data/dictionaries';
import { hasPermission } from '@/data/permissions';
import { useToastStore } from '@/store/useToastStore';
import { useWeldProStore } from '@/store/useWeldProStore';
import type { Estimate, EstimateStatus, FinishType } from '@/types/models';
import { calculateEstimateTotals } from '@/utils/calculations';
import { exportToCSV, exportToExcel, triggerPrint } from '@/utils/exportUtils';
import { formatDateDisplay, formatINR } from '@/utils/formatters';

export function EstimatesPage() {
  const navigate = useNavigate();
  const toast = useToastStore((s) => s.push);
  const {
    estimates,
    jobs,
    clients,
    activeRole,
    settings,
    createEstimate,
    updateEstimate,
    approveEstimate,
    archiveEstimate,
    duplicateEstimate,
    createInvoiceFromEstimate,
  } = useWeldProStore();

  const canCreate = hasPermission(settings.permissions, activeRole, 'estimates', 'create');
  const canEdit = hasPermission(settings.permissions, activeRole, 'estimates', 'edit');
  const canApprove = hasPermission(settings.permissions, activeRole, 'estimates', 'approve');
  const canArchive = hasPermission(settings.permissions, activeRole, 'estimates', 'archive');
  const canExport = hasPermission(settings.permissions, activeRole, 'estimates', 'export');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [showArchived, setShowArchived] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Estimate | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);

  // Form fields
  const [jobId, setJobId] = useState('');
  const [materialQty, setMaterialQty] = useState('100');
  const [materialUnit, setMaterialUnit] = useState<'kg' | 'm' | 'ft' | 'pcs'>('kg');
  const [quantity, setQuantity] = useState('1');
  const [rate, setRate] = useState('85');
  const [labourHours, setLabourHours] = useState('20');
  const [labourRate, setLabourRate] = useState(String(settings.defaultLabourRate));
  const [finish, setFinish] = useState<FinishType>('Red Oxide Primer');
  const [finishCost, setFinishCost] = useState('5000');
  const [transport, setTransport] = useState('2500');
  const [discount, setDiscount] = useState('0');
  const [taxRate, setTaxRate] = useState(String(settings.defaultTaxRate));
  const [validUntil, setValidUntil] = useState(() => new Date(Date.now() + 21 * 86400000).toISOString().slice(0, 10));
  const [status, setStatus] = useState<EstimateStatus>('Draft');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');

  const jobMap = useMemo(() => Object.fromEntries(jobs.map((j) => [j.id, j])), [jobs]);
  const clientMap = useMemo(() => Object.fromEntries(clients.map((c) => [c.id, c])), [clients]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return estimates
      .filter((e) => (showArchived ? e.archived : !e.archived))
      .filter((e) => statusFilter === 'ALL' || e.status === statusFilter)
      .filter((e) => {
        if (!q) return true;
        const job = jobMap[e.jobId];
        const client = job ? clientMap[job.clientId]?.name ?? '' : '';
        return `${e.refId} ${job?.jobName ?? ''} ${job?.refId ?? ''} ${client} ${e.finish}`.toLowerCase().includes(q);
      });
  }, [estimates, search, statusFilter, showArchived, jobMap, clientMap]);

  const liveTotals = useMemo(
    () =>
      calculateEstimateTotals({
        materialQty: Number(materialQty) || 0,
        quantity: Number(quantity) || 0,
        rate: Number(rate) || 0,
        labourHours: Number(labourHours) || 0,
        labourRate: Number(labourRate) || 0,
        finishCost: Number(finishCost) || 0,
        transport: Number(transport) || 0,
        discount: Number(discount) || 0,
        taxRate: Number(taxRate) || 0,
        lineItems: [],
      }),
    [materialQty, quantity, rate, labourHours, labourRate, finishCost, transport, discount, taxRate]
  );

  const detailEst = useMemo(() => estimates.find((e) => e.id === detailId) ?? null, [estimates, detailId]);

  const openCreate = () => {
    setEditing(null);
    setJobId(jobs.find((j) => !j.archived)?.id ?? '');
    setMaterialQty('150');
    setMaterialUnit('kg');
    setQuantity('1');
    setRate('85');
    setLabourHours('24');
    setLabourRate(String(settings.defaultLabourRate));
    setFinish('Powder Coating');
    setFinishCost('6500');
    setTransport('3000');
    setDiscount('0');
    setTaxRate(String(settings.defaultTaxRate));
    setValidUntil(new Date(Date.now() + 21 * 86400000).toISOString().slice(0, 10));
    setStatus('Pending Review');
    setNotes('');
    setFormError('');
    setFormOpen(true);
  };

  const openEdit = (est: Estimate) => {
    setEditing(est);
    setJobId(est.jobId);
    setMaterialQty(String(est.materialQty));
    setMaterialUnit(est.materialUnit);
    setQuantity(String(est.quantity));
    setRate(String(est.rate));
    setLabourHours(String(est.labourHours));
    setLabourRate(String(est.labourRate));
    setFinish(est.finish);
    setFinishCost(String(est.finishCost));
    setTransport(String(est.transport));
    setDiscount(String(est.discount));
    setTaxRate(String(est.taxRate));
    setValidUntil(est.validUntil);
    setStatus(est.status);
    setNotes(est.notes);
    setFormError('');
    setFormOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!jobId) {
      setFormError('Please link this estimate to a fabrication job.');
      return;
    }
    const nums = [materialQty, quantity, rate, labourHours, labourRate, finishCost, transport, discount, taxRate].map(Number);
    if (nums.some((n) => !Number.isFinite(n) || n < 0)) {
      setFormError('All numeric values must be nonnegative.');
      return;
    }
    const payload = {
      jobId,
      materialQty: Number(materialQty),
      materialUnit,
      quantity: Number(quantity),
      rate: Number(rate),
      labourHours: Number(labourHours),
      labourRate: Number(labourRate),
      finish,
      finishCost: Number(finishCost),
      transport: Number(transport),
      discount: Number(discount),
      taxRate: Number(taxRate),
      validUntil,
      status,
      notes: notes.trim(),
      lineItems: [],
    };
    const res = editing ? updateEstimate(editing.id, payload) : createEstimate(payload);
    if (res.ok) {
      toast({ variant: 'success', title: editing ? 'Estimate updated' : 'Estimate created', message: editing?.refId ?? '' });
      setFormOpen(false);
    } else {
      setFormError(res.error ?? 'Save failed');
    }
  };

  const buildRows = () =>
    filtered.map((e) => {
      const t = calculateEstimateTotals(e);
      return {
        'Reference ID': e.refId,
        Job: jobMap[e.jobId]?.jobName ?? e.jobId,
        'Material Qty': `${e.materialQty} ${e.materialUnit}`,
        Quantity: e.quantity,
        'Rate (INR)': e.rate,
        'Labour Hours': e.labourHours,
        Finish: e.finish,
        'Subtotal (INR)': t.lineSubtotal,
        'Tax (INR)': t.taxAmount,
        'Total (INR)': t.grandTotal,
        Status: e.status,
      };
    });

  return (
    <div>
      <PrintHeader title="Estimate Register" />
      <PageHeader
        title="Estimate Builder"
        badge="Module 02"
        subtitle="Calculate quotes from user-entered rates, labour hours, finishes & demo tax (not engineering certification)."
        actions={
          <>
            {canExport && (
              <>
                <button
                  type="button"
                  onClick={() => exportToCSV('leo-weldpro-estimates.csv', buildRows())}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-900 hover:bg-concrete-50 dark:hover:bg-gunmetal-800"
                >
                  <Download className="h-3.5 w-3.5" /> CSV
                </button>
                <button
                  type="button"
                  onClick={() => exportToExcel('leo-weldpro-estimates.xlsx', 'Estimates', buildRows())}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-900 hover:bg-concrete-50 dark:hover:bg-gunmetal-800"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" /> Excel
                </button>
                <button
                  type="button"
                  onClick={triggerPrint}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-900 hover:bg-concrete-50 dark:hover:bg-gunmetal-800"
                >
                  <Printer className="h-3.5 w-3.5" /> Print
                </button>
              </>
            )}
            {canCreate && (
              <button
                type="button"
                onClick={openCreate}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold rounded-md bg-weld-500 text-white hover:bg-weld-600 shadow-sm"
              >
                <Plus className="h-3.5 w-3.5" /> New Estimate
              </button>
            )}
          </>
        }
      />

      {/* Filter toolbar */}
      <div className="bg-white dark:bg-gunmetal-900 border border-concrete-200 dark:border-gunmetal-800 rounded-md p-3 mb-4 flex flex-wrap items-center gap-2.5 no-print">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="h-3.5 w-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-gunmetal-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search estimate ref, job, client, finish..."
            className="w-full h-8 pl-8 pr-3 text-xs rounded border border-concrete-200 dark:border-gunmetal-700 bg-concrete-50 dark:bg-gunmetal-950 focus:outline-none focus:border-weld-500"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter by status"
          className="h-8 px-2.5 text-xs rounded border border-concrete-200 dark:border-gunmetal-700 bg-concrete-50 dark:bg-gunmetal-950"
        >
          <option value="ALL">All Statuses</option>
          {ESTIMATE_STATUSES.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => setShowArchived((s) => !s)}
          className={`h-8 px-2.5 text-xs font-semibold rounded border ${
            showArchived
              ? 'border-weld-500 bg-weld-50 text-weld-700 dark:bg-weld-950/40 dark:text-weld-300'
              : 'border-concrete-200 dark:border-gunmetal-700 hover:bg-concrete-100 dark:hover:bg-gunmetal-800'
          }`}
        >
          {showArchived ? 'Viewing Archived' : 'Active Estimates'}
        </button>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No estimates found"
          description="Create a cost quote linked to any measured fabrication job."
        />
      ) : (
        <div className="bg-white dark:bg-gunmetal-900 border border-concrete-200 dark:border-gunmetal-800 rounded-md overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-concrete-50 dark:bg-gunmetal-950 border-b border-concrete-200 dark:border-gunmetal-800 text-[10px] uppercase tracking-wider text-gunmetal-500">
                <tr>
                  <th className="px-3 py-2.5">Reference ID</th>
                  <th className="px-3 py-2.5">Job</th>
                  <th className="px-3 py-2.5 text-right">Material Wt/Len</th>
                  <th className="px-3 py-2.5 text-right">Qty</th>
                  <th className="px-3 py-2.5 text-right">Rate</th>
                  <th className="px-3 py-2.5 text-right">Labour Hrs</th>
                  <th className="px-3 py-2.5">Finish</th>
                  <th className="px-3 py-2.5 text-right">Total (INR)</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5 text-right no-print">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-concrete-100 dark:divide-gunmetal-800">
                {filtered.map((est) => {
                  const totals = calculateEstimateTotals(est);
                  const job = jobMap[est.jobId];
                  return (
                    <tr key={est.id} className="hover:bg-concrete-50/70 dark:hover:bg-gunmetal-800/40">
                      <td className="px-3 py-2.5 font-mono font-semibold text-weld-600 dark:text-weld-400 whitespace-nowrap">
                        {est.refId}
                      </td>
                      <td className="px-3 py-2.5 min-w-[180px]">
                        <button
                          type="button"
                          onClick={() => setDetailId(est.id)}
                          className="font-semibold text-gunmetal-900 dark:text-white hover:text-weld-600 text-left"
                        >
                          {job?.jobName ?? 'Unlinked Job'}
                        </button>
                        <div className="text-[10px] text-gunmetal-500">
                          {job?.refId} · {job ? clientMap[job.clientId]?.name : '—'}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono whitespace-nowrap">
                        {est.materialQty} {est.materialUnit}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono">{est.quantity}</td>
                      <td className="px-3 py-2.5 text-right font-mono whitespace-nowrap">{formatINR(est.rate)}</td>
                      <td className="px-3 py-2.5 text-right font-mono">{est.labourHours} h</td>
                      <td className="px-3 py-2.5 whitespace-nowrap text-gunmetal-600 dark:text-gunmetal-400">{est.finish}</td>
                      <td className="px-3 py-2.5 text-right font-mono font-bold whitespace-nowrap">
                        {formatINR(est.approvedSnapshot?.total ?? totals.grandTotal)}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <StatusBadge label={est.status} />
                      </td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap no-print">
                        <div className="inline-flex items-center gap-1">
                          <button type="button" onClick={() => setDetailId(est.id)} title="View quote breakdown" className="p-1.5 rounded hover:bg-concrete-200 dark:hover:bg-gunmetal-700">
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                          {canApprove && est.status !== 'Approved' && est.status !== 'Superseded' && !est.archived && (
                            <button
                              type="button"
                              onClick={() => {
                                approveEstimate(est.id);
                                toast({ variant: 'success', title: 'Estimate approved', message: `${est.refId} locked & linked job moved to Approved.` });
                              }}
                              title="Approve estimate"
                              className="p-1.5 rounded hover:bg-emerald-100 dark:hover:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {canEdit && !est.archived && est.status !== 'Approved' && (
                            <button type="button" onClick={() => openEdit(est)} title="Edit estimate" className="p-1.5 rounded hover:bg-concrete-200 dark:hover:bg-gunmetal-700">
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {canCreate && !est.archived && (
                            <button
                              type="button"
                              onClick={() => {
                                const res = duplicateEstimate(est.id);
                                if (res.ok) toast({ variant: 'success', title: 'Estimate duplicated', message: res.data?.refId });
                              }}
                              title="Duplicate"
                              className="p-1.5 rounded hover:bg-concrete-200 dark:hover:bg-gunmetal-700"
                            >
                              <Copy className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {canArchive && (
                            <button
                              type="button"
                              onClick={() => archiveEstimate(est.id, !est.archived)}
                              title={est.archived ? 'Restore' : 'Archive'}
                              className="p-1.5 rounded hover:bg-concrete-200 dark:hover:bg-gunmetal-700"
                            >
                              {est.archived ? <RotateCcw className="h-3.5 w-3.5" /> : <Archive className="h-3.5 w-3.5" />}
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

      {/* Create/Edit Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Edit Estimate — ${editing.refId}` : 'New Cost Estimate'}
        subtitle="Totals compute live using currency-safe INR rounding."
        size="xl"
        footer={
          <>
            <button type="button" onClick={() => setFormOpen(false)} className="px-3.5 py-1.5 text-xs font-semibold rounded border border-concrete-300 dark:border-gunmetal-700">
              Cancel
            </button>
            <button type="submit" form="est-form" className="px-4 py-1.5 text-xs font-bold rounded bg-weld-500 text-white hover:bg-weld-600">
              {editing ? 'Save Estimate' : 'Create Estimate'}
            </button>
          </>
        }
      >
        <form id="est-form" onSubmit={handleSave} className="space-y-4">
          {formError && <div className="p-2.5 rounded bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-xs">{formError}</div>}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-[11px] font-semibold mb-1">Linked Job *</label>
              <select value={jobId} onChange={(e) => setJobId(e.target.value)} className="w-full h-9 px-2.5 text-xs rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950">
                <option value="">Select job...</option>
                {jobs.filter((j) => !j.archived).map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.refId} — {j.jobName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1">Status</label>
              <select value={status} onChange={(e) => setStatus(e.target.value as EstimateStatus)} className="w-full h-9 px-2.5 text-xs rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950">
                {ESTIMATE_STATUSES.map((st) => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold mb-1">Material Length / Weight (per unit)</label>
              <div className="flex gap-2">
                <input type="number" step="any" min="0" value={materialQty} onChange={(e) => setMaterialQty(e.target.value)} className="flex-1 h-9 px-2.5 text-xs font-mono rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950" />
                <select value={materialUnit} onChange={(e) => setMaterialUnit(e.target.value as typeof materialUnit)} className="w-20 h-9 px-2 text-xs font-mono rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950">
                  <option value="kg">kg</option>
                  <option value="m">m</option>
                  <option value="ft">ft</option>
                  <option value="pcs">pcs</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-semibold mb-1">Quantity</label>
                <input type="number" step="any" min="0" value={quantity} onChange={(e) => setQuantity(e.target.value)} className="w-full h-9 px-2.5 text-xs font-mono rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950" />
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1">Material Rate (₹)</label>
                <input type="number" step="any" min="0" value={rate} onChange={(e) => setRate(e.target.value)} className="w-full h-9 px-2.5 text-xs font-mono rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-semibold mb-1">Labour Hours</label>
                <input type="number" step="any" min="0" value={labourHours} onChange={(e) => setLabourHours(e.target.value)} className="w-full h-9 px-2.5 text-xs font-mono rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950" />
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1">Labour Rate / hr (₹)</label>
                <input type="number" step="any" min="0" value={labourRate} onChange={(e) => setLabourRate(e.target.value)} className="w-full h-9 px-2.5 text-xs font-mono rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-semibold mb-1">Finish</label>
                <select value={finish} onChange={(e) => setFinish(e.target.value as FinishType)} className="w-full h-9 px-2 text-xs rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950">
                  {FINISH_TYPES.map((f) => <option key={f} value={f}>{f}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1">Finish Cost (₹)</label>
                <input type="number" step="any" min="0" value={finishCost} onChange={(e) => setFinishCost(e.target.value)} className="w-full h-9 px-2.5 text-xs font-mono rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950" />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[11px] font-semibold mb-1">Transport (₹)</label>
                <input type="number" step="any" min="0" value={transport} onChange={(e) => setTransport(e.target.value)} className="w-full h-9 px-2.5 text-xs font-mono rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950" />
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1">Discount (₹)</label>
                <input type="number" step="any" min="0" value={discount} onChange={(e) => setDiscount(e.target.value)} className="w-full h-9 px-2.5 text-xs font-mono rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950" />
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1">Tax % (Demo)</label>
                <input type="number" step="any" min="0" max="100" value={taxRate} onChange={(e) => setTaxRate(e.target.value)} className="w-full h-9 px-2.5 text-xs font-mono rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950" />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold mb-1">Valid Until</label>
              <input type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} className="w-full h-9 px-2.5 text-xs rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950" />
            </div>
          </div>

          {/* Live Calculation Summary */}
          <div className="p-3.5 rounded-md bg-gunmetal-950 text-gunmetal-100 grid grid-cols-2 sm:grid-cols-5 gap-3 font-mono text-xs">
            <div><div className="text-[10px] text-gunmetal-400">Material</div><div className="font-bold">{formatINR(liveTotals.materialCost)}</div></div>
            <div><div className="text-[10px] text-gunmetal-400">Labour</div><div className="font-bold">{formatINR(liveTotals.labourCost)}</div></div>
            <div><div className="text-[10px] text-gunmetal-400">Subtotal</div><div className="font-bold">{formatINR(liveTotals.lineSubtotal)}</div></div>
            <div><div className="text-[10px] text-gunmetal-400">Tax ({taxRate || 0}%)</div><div className="font-bold">{formatINR(liveTotals.taxAmount)}</div></div>
            <div><div className="text-[10px] text-weld-400">Grand Total</div><div className="font-extrabold text-weld-400 text-sm">{formatINR(liveTotals.grandTotal, true)}</div></div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold mb-1">Notes</label>
            <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Delivery terms, coating notes..." className="w-full px-3 py-2 text-xs rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950" />
          </div>
        </form>
      </Modal>

      {/* Detail Drawer */}
      <Drawer
        open={Boolean(detailEst)}
        onClose={() => setDetailId(null)}
        title={detailEst ? `Estimate ${detailEst.refId}` : ''}
        subtitle={detailEst ? jobMap[detailEst.jobId]?.jobName : ''}
      >
        {detailEst && (() => {
          const t = calculateEstimateTotals(detailEst);
          return (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <StatusBadge label={detailEst.status} />
                <div className="flex items-center gap-2">
                  {canApprove && detailEst.status !== 'Approved' && detailEst.status !== 'Superseded' && (
                    <button
                      type="button"
                      onClick={() => {
                        approveEstimate(detailEst.id);
                        toast({ variant: 'success', title: 'Estimate approved', message: `${detailEst.refId} snapshot frozen.` });
                      }}
                      className="px-3 py-1 text-xs font-bold rounded bg-emerald-600 text-white hover:bg-emerald-700"
                    >
                      Approve Quote
                    </button>
                  )}
                  {detailEst.status === 'Approved' && (
                    <button
                      type="button"
                      onClick={() => {
                        const res = createInvoiceFromEstimate(detailEst.id);
                        if (res.ok) {
                          toast({ variant: 'success', title: 'Invoice created', message: `${res.data?.refId} created in Billing.` });
                          setDetailId(null);
                          navigate('/billing');
                        } else {
                          toast({ variant: 'warning', title: 'Already invoiced', message: res.error });
                        }
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1 text-xs font-bold rounded bg-weld-500 text-white hover:bg-weld-600"
                    >
                      <ReceiptIndianRupee className="h-3.5 w-3.5" /> Generate Invoice
                    </button>
                  )}
                </div>
              </div>

              <div className="border border-concrete-200 dark:border-gunmetal-800 rounded-md overflow-hidden text-xs">
                <div className="px-3 py-2 bg-concrete-50 dark:bg-gunmetal-950 font-bold border-b border-concrete-200 dark:border-gunmetal-800">
                  Cost Breakdown
                </div>
                <div className="p-3 space-y-2 font-mono">
                  <div className="flex justify-between"><span>Material ({detailEst.materialQty} {detailEst.materialUnit} × {detailEst.quantity} × {formatINR(detailEst.rate)})</span><span>{formatINR(t.materialCost, true)}</span></div>
                  <div className="flex justify-between"><span>Labour ({detailEst.labourHours} hrs × {formatINR(detailEst.labourRate)}/hr)</span><span>{formatINR(t.labourCost, true)}</span></div>
                  <div className="flex justify-between"><span>Finish ({detailEst.finish})</span><span>{formatINR(t.finishCost, true)}</span></div>
                  <div className="flex justify-between"><span>Transport</span><span>{formatINR(t.transportCost, true)}</span></div>
                  <div className="flex justify-between border-t border-concrete-200 dark:border-gunmetal-800 pt-2"><span>Line Subtotal</span><span>{formatINR(t.lineSubtotal, true)}</span></div>
                  <div className="flex justify-between text-rose-600"><span>Discount</span><span>- {formatINR(t.discount, true)}</span></div>
                  <div className="flex justify-between"><span>Demo Tax ({detailEst.taxRate}%)</span><span>{formatINR(t.taxAmount, true)}</span></div>
                  <div className="flex justify-between border-t border-concrete-300 dark:border-gunmetal-700 pt-2 text-sm font-extrabold text-weld-600 dark:text-weld-400">
                    <span>Grand Total (INR)</span>
                    <span>{formatINR(t.grandTotal, true)}</span>
                  </div>
                </div>
              </div>

              {detailEst.approvedSnapshot && (
                <div className="p-3 rounded-md bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-xs">
                  <div className="font-bold text-emerald-800 dark:text-emerald-300">Historical Approval Snapshot Locked</div>
                  <div className="text-[11px] text-emerald-700 dark:text-emerald-400 mt-0.5">
                    Approved at {formatINR(detailEst.approvedSnapshot.total, true)} by {detailEst.approvedSnapshot.approvedBy} on {formatDateDisplay(detailEst.approvedSnapshot.approvedAt.slice(0, 10), settings.dateFormat)}.
                  </div>
                </div>
              )}

              <div className="text-xs text-gunmetal-600 dark:text-gunmetal-400">
                <div><span className="font-semibold">Valid Until:</span> {formatDateDisplay(detailEst.validUntil, settings.dateFormat)}</div>
                <div className="mt-1"><span className="font-semibold">Notes:</span> {detailEst.notes || '—'}</div>
              </div>
              <p className="text-[10px] text-gunmetal-400 italic">
                Commercial demo quote only. Tax rates and calculations are manual demo configuration and not financial or engineering certification.
              </p>
            </div>
          );
        })()}
      </Drawer>
    </div>
  );
}
