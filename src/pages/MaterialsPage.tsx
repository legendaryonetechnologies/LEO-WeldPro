import { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Download,
  FileSpreadsheet,
  History,
  Boxes,
  Plus,
  Printer,
  Search,
} from 'lucide-react';
import { StatusBadge } from '@/components/ui/Badge';
import { EmptyState, PageHeader, StatCard } from '@/components/ui/EmptyState';
import { Modal } from '@/components/ui/Modal';
import { PrintHeader } from '@/components/ui/PrintHeader';
import { GRADE_LABELS, PROFILE_TYPES } from '@/data/dictionaries';
import { hasPermission } from '@/data/permissions';
import { useToastStore } from '@/store/useToastStore';
import { useWeldProStore } from '@/store/useWeldProStore';
import type { GradeLabel, LedgerMovementType, MaterialStock, ProfileType } from '@/types/models';
import { exportToCSV, exportToExcel, triggerPrint } from '@/utils/exportUtils';
import { formatDateTimeDisplay, formatINR, formatNumber } from '@/utils/formatters';

export function MaterialsPage() {
  const toast = useToastStore((s) => s.push);
  const {
    materials,
    stockLedger,
    suppliers,
    branches,
    jobs,
    activeRole,
    activeBranchId,
    settings,
    createMaterial,
    recordStockMovement,
  } = useWeldProStore();

  const canCreate = hasPermission(settings.permissions, activeRole, 'materials', 'create');
  const canEdit = hasPermission(settings.permissions, activeRole, 'materials', 'edit');
  const canExport = hasPermission(settings.permissions, activeRole, 'materials', 'export');

  const [tab, setTab] = useState<'stock' | 'ledger'>('stock');
  const [search, setSearch] = useState('');
  const [gradeFilter, setGradeFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const [createOpen, setCreateOpen] = useState(false);
  const [moveOpen, setMoveOpen] = useState(false);
  const [selectedMat, setSelectedMat] = useState<MaterialStock | null>(null);

  // Create form
  const [metalSku, setMetalSku] = useState('');
  const [gradeLabel, setGradeLabel] = useState<GradeLabel>('MS IS-2062');
  const [profile, setProfile] = useState<ProfileType>('Square Hollow');
  const [size, setSize] = useState('50 × 50 × 3 mm');
  const [available, setAvailable] = useState('100');
  const [unit, setUnit] = useState<'kg' | 'm' | 'sheets'>('kg');
  const [minReorder, setMinReorder] = useState(String(settings.defaultReorderThreshold));
  const [unitCost, setUnitCost] = useState('75');
  const [supplierId, setSupplierId] = useState(suppliers[0]?.id ?? '');
  const [branchId, setBranchId] = useState(branches[0]?.id ?? 'br_cbe');
  const [batchLot, setBatchLot] = useState('LOT-NEW-01');
  const [createError, setCreateError] = useState('');

  // Movement form
  const [moveType, setMoveType] = useState<LedgerMovementType>('Reserve');
  const [moveQty, setMoveQty] = useState('10');
  const [moveJobId, setMoveJobId] = useState('');
  const [moveNote, setMoveNote] = useState('');
  const [moveError, setMoveError] = useState('');

  const supplierMap = useMemo(() => Object.fromEntries(suppliers.map((s) => [s.id, s])), [suppliers]);
  const matMap = useMemo(() => Object.fromEntries(materials.map((m) => [m.id, m])), [materials]);
  const jobMap = useMemo(() => Object.fromEntries(jobs.map((j) => [j.id, j])), [jobs]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return materials
      .filter((m) => !m.archived)
      .filter((m) => activeBranchId === 'ALL' || m.branchId === activeBranchId)
      .filter((m) => gradeFilter === 'ALL' || m.gradeLabel === gradeFilter)
      .filter((m) => statusFilter === 'ALL' || m.status === statusFilter)
      .filter((m) => {
        if (!q) return true;
        const sup = supplierMap[m.supplierId]?.name ?? '';
        return `${m.refId} ${m.metalSku} ${m.gradeLabel} ${m.profile} ${m.size} ${m.batchLot} ${sup}`.toLowerCase().includes(q);
      });
  }, [materials, search, gradeFilter, statusFilter, activeBranchId, supplierMap]);

  const stats = useMemo(() => {
    const active = materials.filter((m) => !m.archived && (activeBranchId === 'ALL' || m.branchId === activeBranchId));
    return {
      skus: active.length,
      low: active.filter((m) => m.status === 'Low Stock' || m.status === 'Depleted').length,
      offcuts: active.reduce((acc, m) => acc + m.offcutQty, 0),
      scrap: active.reduce((acc, m) => acc + m.scrap, 0),
    };
  }, [materials, activeBranchId]);

  const openMovement = (mat: MaterialStock, defaultType: LedgerMovementType = 'Reserve') => {
    setSelectedMat(mat);
    setMoveType(defaultType);
    setMoveQty('10');
    setMoveJobId(jobs.find((j) => !j.archived && ['Approved', 'Material Reserved', 'In Fabrication'].includes(j.stage))?.id ?? '');
    setMoveNote('');
    setMoveError('');
    setMoveOpen(true);
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const avail = Number(available);
    const reorder = Number(minReorder);
    const cost = Number(unitCost);
    if (!metalSku.trim()) {
      setCreateError('Metal SKU is required.');
      return;
    }
    if ([avail, reorder, cost].some((n) => !Number.isFinite(n) || n < 0)) {
      setCreateError('Quantities and cost must be nonnegative.');
      return;
    }
    const res = createMaterial({
      metalSku: metalSku.trim().toUpperCase(),
      gradeLabel,
      profile,
      size: size.trim(),
      lengthWeight: avail,
      unit,
      available: avail,
      reserved: 0,
      scrap: 0,
      offcutQty: 0,
      minReorder: reorder,
      unitCost: cost,
      supplierId,
      branchId,
      batchLot: batchLot.trim() || 'LOT-DEMO',
    });
    if (res.ok) {
      toast({ variant: 'success', title: 'Material added', message: `${res.data?.metalSku} recorded with opening ledger entry.` });
      setCreateOpen(false);
      setMetalSku('');
    } else {
      setCreateError(res.error ?? 'Failed to add material');
    }
  };

  const handleMovement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMat) return;
    const qty = Number(moveQty);
    if (!Number.isFinite(qty) || qty <= 0) {
      setMoveError('Quantity must be greater than zero.');
      return;
    }
    const res = recordStockMovement({
      materialId: selectedMat.id,
      type: moveType,
      qty,
      jobId: moveJobId || undefined,
      note: moveNote,
    });
    if (res.ok) {
      toast({ variant: 'success', title: `Stock ${moveType}`, message: `${qty} ${selectedMat.unit} updated on ${selectedMat.metalSku}.` });
      setMoveOpen(false);
    } else {
      setMoveError(res.error ?? 'Movement blocked.');
    }
  };

  const buildRows = () =>
    filtered.map((m) => ({
      'Reference ID': m.refId,
      'Metal SKU': m.metalSku,
      Grade: m.gradeLabel,
      Profile: m.profile,
      Size: m.size,
      'Total Wt/Len': m.lengthWeight,
      Available: m.available,
      Reserved: m.reserved,
      Offcuts: m.offcutQty,
      Scrap: m.scrap,
      Unit: m.unit,
      Batch: m.batchLot,
      Supplier: supplierMap[m.supplierId]?.name ?? m.supplierId,
      Status: m.status,
    }));

  return (
    <div>
      <PrintHeader title="Material Stock & Ledger" />
      <PageHeader
        title="Material Stock"
        badge="Module 03"
        subtitle="Batch/lot traceability, reservations, issues, returns, offcuts, scrap & append-only ledger."
        actions={
          <>
            {canExport && (
              <>
                <button
                  type="button"
                  onClick={() => exportToCSV('leo-weldpro-materials.csv', buildRows())}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-900 hover:bg-concrete-50 dark:hover:bg-gunmetal-800"
                >
                  <Download className="h-3.5 w-3.5" /> CSV
                </button>
                <button
                  type="button"
                  onClick={() => exportToExcel('leo-weldpro-materials.xlsx', 'Materials', buildRows())}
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
                onClick={() => {
                  setCreateError('');
                  setCreateOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold rounded-md bg-weld-500 text-white hover:bg-weld-600 shadow-sm"
              >
                <Plus className="h-3.5 w-3.5" /> Add Metal SKU
              </button>
            )}
          </>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        <StatCard label="Active SKUs" value={stats.skus} accent="gunmetal" icon={<Boxes className="h-4 w-4" />} />
        <StatCard label="Low / Depleted" value={stats.low} accent={stats.low > 0 ? 'rose' : 'emerald'} subtext="Below reorder level" />
        <StatCard label="Tagged Offcuts" value={formatNumber(stats.offcuts)} accent="amber" subtext="Reusable units (mixed UOM)" />
        <StatCard label="Recorded Scrap" value={formatNumber(stats.scrap)} accent="weld" subtext="Logged in stock ledger" />
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 mb-3 no-print">
        <button
          type="button"
          onClick={() => setTab('stock')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-md border ${
            tab === 'stock' ? 'bg-gunmetal-900 text-white border-gunmetal-900 dark:bg-weld-500 dark:border-weld-500' : 'bg-white dark:bg-gunmetal-900 border-concrete-200 dark:border-gunmetal-800'
          }`}
        >
          <Boxes className="h-3.5 w-3.5" /> Stock Inventory ({filtered.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('ledger')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-md border ${
            tab === 'ledger' ? 'bg-gunmetal-900 text-white border-gunmetal-900 dark:bg-weld-500 dark:border-weld-500' : 'bg-white dark:bg-gunmetal-900 border-concrete-200 dark:border-gunmetal-800'
          }`}
        >
          <History className="h-3.5 w-3.5" /> Append-Only Ledger ({stockLedger.length})
        </button>
      </div>

      {tab === 'stock' ? (
        <>
          <div className="bg-white dark:bg-gunmetal-900 border border-concrete-200 dark:border-gunmetal-800 rounded-md p-3 mb-4 flex flex-wrap items-center gap-2.5 no-print">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="h-3.5 w-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-gunmetal-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search SKU, batch lot, profile, supplier..."
                className="w-full h-8 pl-8 pr-3 text-xs rounded border border-concrete-200 dark:border-gunmetal-700 bg-concrete-50 dark:bg-gunmetal-950 focus:outline-none focus:border-weld-500"
              />
            </div>
            <select value={gradeFilter} onChange={(e) => setGradeFilter(e.target.value)} className="h-8 px-2.5 text-xs rounded border border-concrete-200 dark:border-gunmetal-700 bg-concrete-50 dark:bg-gunmetal-950">
              <option value="ALL">All Grades</option>
              {GRADE_LABELS.map((g) => <option key={g} value={g}>{g}</option>)}
            </select>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="h-8 px-2.5 text-xs rounded border border-concrete-200 dark:border-gunmetal-700 bg-concrete-50 dark:bg-gunmetal-950">
              <option value="ALL">All Statuses</option>
              <option value="In Stock">In Stock</option>
              <option value="Low Stock">Low Stock</option>
              <option value="Reserved">Reserved</option>
              <option value="Depleted">Depleted</option>
            </select>
          </div>

          {filtered.length === 0 ? (
            <EmptyState title="No material records match" description="Adjust filters or add a new metal SKU." />
          ) : (
            <div className="bg-white dark:bg-gunmetal-900 border border-concrete-200 dark:border-gunmetal-800 rounded-md overflow-hidden shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-concrete-50 dark:bg-gunmetal-950 border-b border-concrete-200 dark:border-gunmetal-800 text-[10px] uppercase tracking-wider text-gunmetal-500">
                    <tr>
                      <th className="px-3 py-2.5">Ref ID</th>
                      <th className="px-3 py-2.5">Metal SKU / Lot</th>
                      <th className="px-3 py-2.5">Grade</th>
                      <th className="px-3 py-2.5">Profile</th>
                      <th className="px-3 py-2.5">Size</th>
                      <th className="px-3 py-2.5 text-right">Available</th>
                      <th className="px-3 py-2.5 text-right">Reserved</th>
                      <th className="px-3 py-2.5 text-right">Offcut / Scrap</th>
                      <th className="px-3 py-2.5">Status</th>
                      <th className="px-3 py-2.5 text-right no-print">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-concrete-100 dark:divide-gunmetal-800">
                    {filtered.map((m) => (
                      <tr key={m.id} className="hover:bg-concrete-50/70 dark:hover:bg-gunmetal-800/40">
                        <td className="px-3 py-2.5 font-mono text-[11px] text-gunmetal-500 whitespace-nowrap">{m.refId}</td>
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          <div className="font-mono font-bold text-gunmetal-900 dark:text-white">{m.metalSku}</div>
                          <div className="text-[10px] text-gunmetal-500">{m.batchLot} · {supplierMap[m.supplierId]?.name ?? '—'}</div>
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap">{m.gradeLabel}</td>
                        <td className="px-3 py-2.5 whitespace-nowrap text-gunmetal-600 dark:text-gunmetal-400">{m.profile}</td>
                        <td className="px-3 py-2.5 whitespace-nowrap font-mono text-[11px]">{m.size}</td>
                        <td className="px-3 py-2.5 text-right font-mono font-bold whitespace-nowrap">
                          {formatNumber(m.available)} <span className="text-[10px] font-normal text-gunmetal-400">{m.unit}</span>
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono text-indigo-600 dark:text-indigo-400 whitespace-nowrap">
                          {formatNumber(m.reserved)} {m.unit}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono text-[11px] whitespace-nowrap">
                          <span className="text-amber-600 dark:text-amber-400">{m.offcutQty}</span> /{' '}
                          <span className="text-rose-600 dark:text-rose-400">{m.scrap}</span>
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap"><StatusBadge label={m.status} /></td>
                        <td className="px-3 py-2.5 text-right whitespace-nowrap no-print">
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => openMovement(m, 'Reserve')}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded border border-concrete-300 dark:border-gunmetal-700 hover:border-weld-500 hover:text-weld-600"
                            >
                              <ArrowLeftRight className="h-3 w-3" /> Move Stock
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      ) : (
        <div className="bg-white dark:bg-gunmetal-900 border border-concrete-200 dark:border-gunmetal-800 rounded-md overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-concrete-50 dark:bg-gunmetal-950 border-b border-concrete-200 dark:border-gunmetal-800 text-[10px] uppercase tracking-wider text-gunmetal-500">
                <tr>
                  <th className="px-3 py-2.5">Timestamp</th>
                  <th className="px-3 py-2.5">Type</th>
                  <th className="px-3 py-2.5">SKU / Lot</th>
                  <th className="px-3 py-2.5 text-right">Qty</th>
                  <th className="px-3 py-2.5">Linked Job</th>
                  <th className="px-3 py-2.5">Note</th>
                  <th className="px-3 py-2.5">Actor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-concrete-100 dark:divide-gunmetal-800">
                {stockLedger.map((entry) => (
                  <tr key={entry.id} className="hover:bg-concrete-50/70 dark:hover:bg-gunmetal-800/40">
                    <td className="px-3 py-2 text-[11px] font-mono text-gunmetal-500 whitespace-nowrap">{formatDateTimeDisplay(entry.timestamp)}</td>
                    <td className="px-3 py-2 whitespace-nowrap font-semibold">{entry.type}</td>
                    <td className="px-3 py-2 whitespace-nowrap font-mono">{matMap[entry.materialId]?.metalSku ?? entry.materialId} <span className="text-[10px] text-gunmetal-400">({entry.batchLot})</span></td>
                    <td className="px-3 py-2 text-right font-mono font-bold whitespace-nowrap">{entry.qty} {entry.unit}</td>
                    <td className="px-3 py-2 whitespace-nowrap text-weld-600 dark:text-weld-400 font-mono text-[11px]">{entry.jobId ? jobMap[entry.jobId]?.refId ?? entry.jobId : '—'}</td>
                    <td className="px-3 py-2 text-gunmetal-600 dark:text-gunmetal-400 min-w-[200px]">{entry.note}</td>
                    <td className="px-3 py-2 text-[11px] whitespace-nowrap">{entry.actorName} <span className="text-gunmetal-400">({entry.actorRole})</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add Material Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Add New Metal SKU"
        size="lg"
        footer={
          <>
            <button type="button" onClick={() => setCreateOpen(false)} className="px-3.5 py-1.5 text-xs rounded border border-concrete-300 dark:border-gunmetal-700">Cancel</button>
            <button type="submit" form="mat-form" className="px-4 py-1.5 text-xs font-bold rounded bg-weld-500 text-white hover:bg-weld-600">Add SKU</button>
          </>
        }
      >
        <form id="mat-form" onSubmit={handleCreate} className="space-y-3.5">
          {createError && <div className="p-2 rounded bg-rose-50 dark:bg-rose-950/40 text-rose-600 text-xs">{createError}</div>}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold mb-1">Metal SKU *</label>
              <input type="text" value={metalSku} onChange={(e) => setMetalSku(e.target.value)} placeholder="e.g., MS-SHS-40x40x2" className="w-full h-9 px-3 text-xs font-mono rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1">Batch / Lot</label>
              <input type="text" value={batchLot} onChange={(e) => setBatchLot(e.target.value)} className="w-full h-9 px-3 text-xs font-mono rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1">Grade Label</label>
              <select value={gradeLabel} onChange={(e) => setGradeLabel(e.target.value as GradeLabel)} className="w-full h-9 px-2.5 text-xs rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950">
                {GRADE_LABELS.map((g) => <option key={g} value={g}>{g}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1">Profile</label>
              <select value={profile} onChange={(e) => setProfile(e.target.value as ProfileType)} className="w-full h-9 px-2.5 text-xs rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950">
                {PROFILE_TYPES.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1">Size / Spec</label>
              <input type="text" value={size} onChange={(e) => setSize(e.target.value)} className="w-full h-9 px-3 text-xs font-mono rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-semibold mb-1">Opening Qty</label>
                <input type="number" step="any" min="0" value={available} onChange={(e) => setAvailable(e.target.value)} className="w-full h-9 px-2.5 text-xs font-mono rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950" />
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1">Unit</label>
                <select value={unit} onChange={(e) => setUnit(e.target.value as typeof unit)} className="w-full h-9 px-2 text-xs font-mono rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950">
                  <option value="kg">kg</option>
                  <option value="m">m</option>
                  <option value="sheets">sheets</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-semibold mb-1">Min Reorder</label>
                <input type="number" step="any" min="0" value={minReorder} onChange={(e) => setMinReorder(e.target.value)} className="w-full h-9 px-2.5 text-xs font-mono rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950" />
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1">Unit Cost (₹)</label>
                <input type="number" step="any" min="0" value={unitCost} onChange={(e) => setUnitCost(e.target.value)} className="w-full h-9 px-2.5 text-xs font-mono rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950" />
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1">Supplier</label>
              <select value={supplierId} onChange={(e) => setSupplierId(e.target.value)} className="w-full h-9 px-2.5 text-xs rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950">
                {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1">Yard / Branch</label>
              <select value={branchId} onChange={(e) => setBranchId(e.target.value)} className="w-full h-9 px-2.5 text-xs rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950">
                {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </div>
          </div>
        </form>
      </Modal>

      {/* Stock Movement Modal */}
      <Modal
        open={moveOpen}
        onClose={() => setMoveOpen(false)}
        title={selectedMat ? `Stock Movement — ${selectedMat.metalSku}` : 'Stock Movement'}
        subtitle={
          selectedMat
            ? `Available: ${selectedMat.available} ${selectedMat.unit} · Reserved: ${selectedMat.reserved} ${selectedMat.unit} · Offcuts: ${selectedMat.offcutQty} · Unit Cost: ${formatINR(selectedMat.unitCost)}`
            : ''
        }
        size="md"
        footer={
          <>
            <button type="button" onClick={() => setMoveOpen(false)} className="px-3.5 py-1.5 text-xs rounded border border-concrete-300 dark:border-gunmetal-700">Cancel</button>
            <button type="submit" form="move-form" className="px-4 py-1.5 text-xs font-bold rounded bg-weld-500 text-white hover:bg-weld-600">Record Entry</button>
          </>
        }
      >
        <form id="move-form" onSubmit={handleMovement} className="space-y-3.5">
          {moveError && <div className="p-2 rounded bg-rose-50 dark:bg-rose-950/40 text-rose-600 text-xs">{moveError}</div>}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold mb-1">Movement Type</label>
              <select value={moveType} onChange={(e) => setMoveType(e.target.value as LedgerMovementType)} className="w-full h-9 px-2.5 text-xs rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950">
                <option value="Reserve">Reserve for Job</option>
                <option value="Issue">Issue to Bay</option>
                <option value="Return">Return to Stock</option>
                <option value="Receipt">Receipt (New Lot)</option>
                <option value="Release">Release Reservation</option>
                <option value="Offcut">Tag Reusable Offcut</option>
                <option value="Scrap">Record Scrap</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1">Quantity ({selectedMat?.unit})</label>
              <input type="number" step="any" min="0.01" value={moveQty} onChange={(e) => setMoveQty(e.target.value)} className="w-full h-9 px-2.5 text-xs font-mono rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950" />
            </div>
          </div>
          <div>
            <label className="block text-[11px] font-semibold mb-1">Link to Job (optional)</label>
            <select value={moveJobId} onChange={(e) => setMoveJobId(e.target.value)} className="w-full h-9 px-2.5 text-xs rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950">
              <option value="">No job link</option>
              {jobs.filter((j) => !j.archived).map((j) => (
                <option key={j.id} value={j.id}>{j.refId} — {j.jobName} ({j.stage})</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold mb-1">Ledger Note</label>
            <input type="text" value={moveNote} onChange={(e) => setMoveNote(e.target.value)} placeholder="Rack location, batch note, reason..." className="w-full h-9 px-3 text-xs rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950" />
          </div>
        </form>
      </Modal>
    </div>
  );
}
