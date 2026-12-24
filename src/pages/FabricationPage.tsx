import { useMemo, useState } from 'react';
import { Columns3, Edit3, List, Plus, Search } from 'lucide-react';
import { StatusBadge } from '@/components/ui/Badge';
import { EmptyState, PageHeader } from '@/components/ui/EmptyState';
import { Modal } from '@/components/ui/Modal';
import { FABRICATION_OPERATIONS, FABRICATION_STAGES } from '@/data/dictionaries';
import { hasPermission } from '@/data/permissions';
import { useToastStore } from '@/store/useToastStore';
import { useWeldProStore } from '@/store/useWeldProStore';
import type { FabricationStage, FabricationTask } from '@/types/models';
import { formatDateDisplay } from '@/utils/formatters';

export function FabricationPage() {
  const toast = useToastStore((s) => s.push);
  const {
    fabricationTasks,
    jobs,
    staff,
    workstations,
    activeRole,
    settings,
    createFabricationTask,
    updateFabricationTask,
    moveFabricationStage,
  } = useWeldProStore();

  const canCreate = hasPermission(settings.permissions, activeRole, 'fabrication', 'create');
  const canEdit = hasPermission(settings.permissions, activeRole, 'fabrication', 'edit');

  const [viewMode, setViewMode] = useState<'board' | 'table'>('board');
  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState('ALL');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<FabricationTask | null>(null);

  const [jobId, setJobId] = useState('');
  const [operation, setOperation] = useState<FabricationTask['operation']>('Cutting');
  const [workerId, setWorkerId] = useState('');
  const [workstationId, setWorkstationId] = useState('');
  const [plannedDate, setPlannedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [plannedHours, setPlannedHours] = useState('8');
  const [actualHours, setActualHours] = useState('0');
  const [acceptedQty, setAcceptedQty] = useState('0');
  const [rejectedQty, setRejectedQty] = useState('0');
  const [heldQty, setHeldQty] = useState('0');
  const [stage, setStage] = useState<FabricationStage>('Queued');
  const [batchLot, setBatchLot] = useState('LOT-BH-2411');
  const [notes, setNotes] = useState('');

  const jobMap = useMemo(() => Object.fromEntries(jobs.map((j) => [j.id, j])), [jobs]);
  const staffMap = useMemo(() => Object.fromEntries(staff.map((s) => [s.id, s])), [staff]);
  const wsMap = useMemo(() => Object.fromEntries(workstations.map((w) => [w.id, w])), [workstations]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return fabricationTasks
      .filter((t) => !t.archived)
      .filter((t) => stageFilter === 'ALL' || t.stage === stageFilter)
      .filter((t) => {
        if (!q) return true;
        const job = jobMap[t.jobId];
        const worker = staffMap[t.workerId]?.name ?? '';
        const ws = wsMap[t.workstationId]?.name ?? '';
        return `${t.refId} ${job?.jobName ?? ''} ${job?.refId ?? ''} ${t.operation} ${worker} ${ws} ${t.batchLot}`.toLowerCase().includes(q);
      });
  }, [fabricationTasks, search, stageFilter, jobMap, staffMap, wsMap]);

  const openCreate = () => {
    setEditing(null);
    setJobId(jobs.find((j) => !j.archived && !['Handed Over', 'Cancelled'].includes(j.stage))?.id ?? '');
    setOperation('Cutting');
    setWorkerId(staff.find((s) => s.role === 'Welder')?.id ?? staff[0]?.id ?? '');
    setWorkstationId(workstations[0]?.id ?? '');
    setPlannedDate(new Date().toISOString().slice(0, 10));
    setPlannedHours('8');
    setActualHours('0');
    setAcceptedQty('0');
    setRejectedQty('0');
    setHeldQty('0');
    setStage('Queued');
    setBatchLot('LOT-BH-2411');
    setNotes('');
    setFormOpen(true);
  };

  const openEdit = (t: FabricationTask) => {
    setEditing(t);
    setJobId(t.jobId);
    setOperation(t.operation);
    setWorkerId(t.workerId);
    setWorkstationId(t.workstationId);
    setPlannedDate(t.plannedDate);
    setPlannedHours(String(t.plannedHours));
    setActualHours(String(t.actualHours));
    setAcceptedQty(String(t.acceptedQty));
    setRejectedQty(String(t.rejectedQty));
    setHeldQty(String(t.heldQty));
    setStage(t.stage);
    setBatchLot(t.batchLot);
    setNotes(t.notes);
    setFormOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      jobId,
      operation,
      workerId,
      workstationId,
      plannedDate,
      plannedHours: Math.max(0, Number(plannedHours) || 0),
      actualHours: Math.max(0, Number(actualHours) || 0),
      acceptedQty: Math.max(0, Number(acceptedQty) || 0),
      rejectedQty: Math.max(0, Number(rejectedQty) || 0),
      heldQty: Math.max(0, Number(heldQty) || 0),
      stage,
      batchLot: batchLot.trim() || 'PENDING',
      notes: notes.trim(),
    };
    const res = editing ? updateFabricationTask(editing.id, payload) : createFabricationTask(payload);
    if (res.ok) {
      toast({ variant: 'success', title: editing ? 'Task updated' : 'Task scheduled', message: editing?.refId ?? res.data?.refId });
      setFormOpen(false);
    } else {
      toast({ variant: 'error', title: 'Action failed', message: res.error });
    }
  };

  const boardColumns: FabricationStage[] = ['Queued', 'Cutting', 'Assembly', 'Finishing', 'Inspection', 'Rework', 'Completed'];

  return (
    <div>
      <PageHeader
        title="Fabrication Queue"
        badge="Module 04"
        subtitle="Cutting, assembly, finishing, inspection & rework board with labour hours and batch tracking."
        actions={
          canCreate ? (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold rounded-md bg-weld-500 text-white hover:bg-weld-600 shadow-sm"
            >
              <Plus className="h-3.5 w-3.5" /> Schedule Operation
            </button>
          ) : undefined
        }
      />

      <div className="bg-white dark:bg-gunmetal-900 border border-concrete-200 dark:border-gunmetal-800 rounded-md p-3 mb-4 flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="h-3.5 w-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-gunmetal-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search job, operation, worker, workstation..."
            className="w-full h-8 pl-8 pr-3 text-xs rounded border border-concrete-200 dark:border-gunmetal-700 bg-concrete-50 dark:bg-gunmetal-950"
          />
        </div>
        <select value={stageFilter} onChange={(e) => setStageFilter(e.target.value)} className="h-8 px-2.5 text-xs rounded border border-concrete-200 dark:border-gunmetal-700 bg-concrete-50 dark:bg-gunmetal-950">
          <option value="ALL">All Stages</option>
          {FABRICATION_STAGES.map((st) => <option key={st} value={st}>{st}</option>)}
        </select>
        <div className="flex rounded border border-concrete-200 dark:border-gunmetal-700 overflow-hidden ml-auto">
          <button type="button" onClick={() => setViewMode('board')} aria-label="Kanban board" className={`p-1.5 ${viewMode === 'board' ? 'bg-gunmetal-800 text-white' : ''}`}>
            <Columns3 className="h-3.5 w-3.5" />
          </button>
          <button type="button" onClick={() => setViewMode('table')} aria-label="Table view" className={`p-1.5 ${viewMode === 'table' ? 'bg-gunmetal-800 text-white' : ''}`}>
            <List className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState title="No fabrication tasks found" description="Schedule cutting, assembly, finishing, or rework operations." />
      ) : viewMode === 'board' ? (
        <div className="flex gap-3 overflow-x-auto pb-3">
          {boardColumns.map((col) => {
            const colTasks = filtered.filter((t) => t.stage === col);
            return (
              <div key={col} className="w-72 shrink-0 bg-concrete-50 dark:bg-gunmetal-900/70 border border-concrete-200 dark:border-gunmetal-800 rounded-md p-2.5 flex flex-col gap-2.5">
                <div className="flex items-center justify-between px-1">
                  <StatusBadge label={col} />
                  <span className="text-[11px] font-mono font-bold text-gunmetal-500">{colTasks.length}</span>
                </div>
                {colTasks.length === 0 ? (
                  <div className="text-[11px] text-gunmetal-400 text-center py-6 border border-dashed border-concrete-300 dark:border-gunmetal-700 rounded">
                    Empty
                  </div>
                ) : (
                  colTasks.map((t) => (
                    <div key={t.id} className="bg-white dark:bg-gunmetal-900 border border-concrete-200 dark:border-gunmetal-800 rounded p-3 shadow-sm space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[11px] font-bold text-weld-600 dark:text-weld-400">{t.refId}</span>
                        {canEdit && (
                          <button type="button" onClick={() => openEdit(t)} className="text-gunmetal-400 hover:text-weld-500">
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                      <div>
                        <div className="text-xs font-bold leading-snug">{jobMap[t.jobId]?.jobName ?? t.jobId}</div>
                        <div className="text-[11px] text-gunmetal-500">{t.operation}</div>
                      </div>
                      <div className="text-[10px] text-gunmetal-500 space-y-0.5">
                        <div>Worker: <span className="font-semibold text-gunmetal-700 dark:text-gunmetal-300">{staffMap[t.workerId]?.name ?? '—'}</span></div>
                        <div>Bay: <span className="font-semibold text-gunmetal-700 dark:text-gunmetal-300">{wsMap[t.workstationId]?.code ?? '—'}</span> · Lot {t.batchLot}</div>
                        <div>Hrs: <span className="font-mono font-bold">{t.actualHours}/{t.plannedHours}h</span> · {formatDateDisplay(t.plannedDate, settings.dateFormat)}</div>
                      </div>
                      {canEdit && (
                        <select
                          value={t.stage}
                          onChange={(e) => {
                            moveFabricationStage(t.id, e.target.value as FabricationStage);
                            toast({ variant: 'info', title: 'Stage updated', message: `${t.refId} → ${e.target.value}` });
                          }}
                          aria-label={`Move ${t.refId} stage`}
                          className="w-full h-7 px-2 text-[11px] rounded border border-concrete-200 dark:border-gunmetal-700 bg-concrete-50 dark:bg-gunmetal-950"
                        >
                          {FABRICATION_STAGES.map((st) => <option key={st} value={st}>{st}</option>)}
                        </select>
                      )}
                    </div>
                  ))
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-white dark:bg-gunmetal-900 border border-concrete-200 dark:border-gunmetal-800 rounded-md overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-concrete-50 dark:bg-gunmetal-950 border-b border-concrete-200 dark:border-gunmetal-800 text-[10px] uppercase tracking-wider text-gunmetal-500">
                <tr>
                  <th className="px-3 py-2.5">Ref ID</th>
                  <th className="px-3 py-2.5">Job</th>
                  <th className="px-3 py-2.5">Operation</th>
                  <th className="px-3 py-2.5">Worker</th>
                  <th className="px-3 py-2.5">Workstation</th>
                  <th className="px-3 py-2.5">Planned Date</th>
                  <th className="px-3 py-2.5 text-right">Actual Hrs</th>
                  <th className="px-3 py-2.5">Stage</th>
                  <th className="px-3 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-concrete-100 dark:divide-gunmetal-800">
                {filtered.map((t) => (
                  <tr key={t.id} className="hover:bg-concrete-50/70 dark:hover:bg-gunmetal-800/40">
                    <td className="px-3 py-2.5 font-mono font-semibold text-weld-600 dark:text-weld-400 whitespace-nowrap">{t.refId}</td>
                    <td className="px-3 py-2.5 min-w-[180px] font-semibold">{jobMap[t.jobId]?.jobName ?? t.jobId}</td>
                    <td className="px-3 py-2.5 whitespace-nowrap">{t.operation}</td>
                    <td className="px-3 py-2.5 whitespace-nowrap">{staffMap[t.workerId]?.name ?? '—'}</td>
                    <td className="px-3 py-2.5 whitespace-nowrap">{wsMap[t.workstationId]?.name ?? '—'}</td>
                    <td className="px-3 py-2.5 whitespace-nowrap">{formatDateDisplay(t.plannedDate, settings.dateFormat)}</td>
                    <td className="px-3 py-2.5 text-right font-mono">{t.actualHours} / {t.plannedHours} h</td>
                    <td className="px-3 py-2.5 whitespace-nowrap"><StatusBadge label={t.stage} /></td>
                    <td className="px-3 py-2.5 text-right">
                      {canEdit && (
                        <button type="button" onClick={() => openEdit(t)} className="p-1.5 rounded hover:bg-concrete-200 dark:hover:bg-gunmetal-700">
                          <Edit3 className="h-3.5 w-3.5" />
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

      {/* Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Edit Task — ${editing.refId}` : 'Schedule Fabrication Operation'}
        size="lg"
        footer={
          <>
            <button type="button" onClick={() => setFormOpen(false)} className="px-3.5 py-1.5 text-xs rounded border border-concrete-300 dark:border-gunmetal-700">Cancel</button>
            <button type="submit" form="fab-form" className="px-4 py-1.5 text-xs font-bold rounded bg-weld-500 text-white hover:bg-weld-600">Save Task</button>
          </>
        }
      >
        <form id="fab-form" onSubmit={handleSave} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold mb-1">Job *</label>
              <select value={jobId} onChange={(e) => setJobId(e.target.value)} className="w-full h-9 px-2.5 text-xs rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950">
                {jobs.filter((j) => !j.archived).map((j) => <option key={j.id} value={j.id}>{j.refId} — {j.jobName}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1">Operation</label>
              <select value={operation} onChange={(e) => setOperation(e.target.value as FabricationTask['operation'])} className="w-full h-9 px-2.5 text-xs rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950">
                {FABRICATION_OPERATIONS.map((op) => <option key={op} value={op}>{op}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1">Assigned Worker *</label>
              <select value={workerId} onChange={(e) => setWorkerId(e.target.value)} className="w-full h-9 px-2.5 text-xs rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950">
                {staff.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.role})</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1">Workstation / Bay</label>
              <select value={workstationId} onChange={(e) => setWorkstationId(e.target.value)} className="w-full h-9 px-2.5 text-xs rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950">
                {workstations.map((w) => <option key={w.id} value={w.id}>{w.code} — {w.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1">Planned Date</label>
              <input type="date" value={plannedDate} onChange={(e) => setPlannedDate(e.target.value)} className="w-full h-9 px-2.5 text-xs rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1">Stage</label>
              <select value={stage} onChange={(e) => setStage(e.target.value as FabricationStage)} className="w-full h-9 px-2.5 text-xs rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950">
                {FABRICATION_STAGES.map((st) => <option key={st} value={st}>{st}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-semibold mb-1">Planned Hrs</label>
                <input type="number" step="0.5" min="0" value={plannedHours} onChange={(e) => setPlannedHours(e.target.value)} className="w-full h-9 px-2.5 text-xs font-mono rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950" />
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1">Actual Hrs</label>
                <input type="number" step="0.5" min="0" value={actualHours} onChange={(e) => setActualHours(e.target.value)} className="w-full h-9 px-2.5 text-xs font-mono rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950" />
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1">Batch / Lot</label>
              <input type="text" value={batchLot} onChange={(e) => setBatchLot(e.target.value)} className="w-full h-9 px-3 text-xs font-mono rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950" />
            </div>
            <div className="sm:col-span-2 grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[11px] font-semibold mb-1 text-emerald-600">Accepted Qty</label>
                <input type="number" min="0" value={acceptedQty} onChange={(e) => setAcceptedQty(e.target.value)} className="w-full h-9 px-2.5 text-xs font-mono rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950" />
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1 text-rose-600">Rejected Qty</label>
                <input type="number" min="0" value={rejectedQty} onChange={(e) => setRejectedQty(e.target.value)} className="w-full h-9 px-2.5 text-xs font-mono rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950" />
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1 text-amber-600">Held Qty</label>
                <input type="number" min="0" value={heldQty} onChange={(e) => setHeldQty(e.target.value)} className="w-full h-9 px-2.5 text-xs font-mono rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950" />
              </div>
            </div>
          </div>
          <div>
            <label className="block text-[11px] font-semibold mb-1">Operational Observation Notes</label>
            <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full px-3 py-2 text-xs rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950" />
          </div>
        </form>
      </Modal>
    </div>
  );
}
