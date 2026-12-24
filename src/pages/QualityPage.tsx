import { useMemo, useState } from 'react';
import { Check, Edit3, Plus, Search, ShieldAlert, X } from 'lucide-react';
import { StatusBadge } from '@/components/ui/Badge';
import { EmptyState, PageHeader } from '@/components/ui/EmptyState';
import { Modal } from '@/components/ui/Modal';
import { DEFAULT_CHECKLIST_LABELS, HANDOVER_STATUSES } from '@/data/dictionaries';
import { hasPermission } from '@/data/permissions';
import { useToastStore } from '@/store/useToastStore';
import { useWeldProStore } from '@/store/useWeldProStore';
import type { ChecklistItem, HandoverStatus, QualityRecord } from '@/types/models';
import { createId, formatDateDisplay } from '@/utils/formatters';

export function QualityPage() {
  const toast = useToastStore((s) => s.push);
  const {
    qualityRecords,
    jobs,
    staff,
    activeRole,
    settings,
    createQualityRecord,
    updateQualityRecord,
    updateHandoverStatus,
  } = useWeldProStore();

  const canCreate = hasPermission(settings.permissions, activeRole, 'quality', 'create');
  const canEdit = hasPermission(settings.permissions, activeRole, 'quality', 'edit');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<QualityRecord | null>(null);

  const [jobId, setJobId] = useState('');
  const [installerId, setInstallerId] = useState('');
  const [appointmentDate, setAppointmentDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [appointmentWindow, setAppointmentWindow] = useState('09:30 AM – 01:00 PM');
  const [siteContact, setSiteContact] = useState('');
  const [visualInspectionNotes, setVisualInspectionNotes] = useState('');
  const [handoverStatus, setHandoverStatus] = useState<HandoverStatus>('In Inspection');
  const [acceptedQty, setAcceptedQty] = useState('0');
  const [rejectedQty, setRejectedQty] = useState('0');
  const [heldQty, setHeldQty] = useState('0');
  const [checklist, setChecklist] = useState<ChecklistItem[]>([]);

  const jobMap = useMemo(() => Object.fromEntries(jobs.map((j) => [j.id, j])), [jobs]);
  const staffMap = useMemo(() => Object.fromEntries(staff.map((s) => [s.id, s])), [staff]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return qualityRecords
      .filter((r) => !r.archived)
      .filter((r) => statusFilter === 'ALL' || r.handoverStatus === statusFilter)
      .filter((r) => {
        if (!q) return true;
        const job = jobMap[r.jobId];
        const inst = staffMap[r.installerId]?.name ?? '';
        return `${r.refId} ${job?.jobName ?? ''} ${job?.refId ?? ''} ${r.visualInspectionNotes} ${inst}`.toLowerCase().includes(q);
      });
  }, [qualityRecords, search, statusFilter, jobMap, staffMap]);

  const openCreate = () => {
    setEditing(null);
    const defaultJob = jobs.find((j) => !j.archived && ['Inspection', 'In Fabrication', 'Ready for Handover'].includes(j.stage)) ?? jobs[0];
    setJobId(defaultJob?.id ?? '');
    setInstallerId(staff[0]?.id ?? '');
    setAppointmentDate(new Date().toISOString().slice(0, 10));
    setAppointmentWindow('09:30 AM – 01:00 PM');
    setSiteContact('');
    setVisualInspectionNotes('');
    setHandoverStatus('In Inspection');
    setAcceptedQty(String(defaultJob?.targetQty ?? 0));
    setRejectedQty('0');
    setHeldQty('0');
    setChecklist(
      DEFAULT_CHECKLIST_LABELS.map((label) => ({
        id: createId('chk'),
        label,
        result: 'pending',
        note: '',
      }))
    );
    setFormOpen(true);
  };

  const openEdit = (r: QualityRecord) => {
    setEditing(r);
    setJobId(r.jobId);
    setInstallerId(r.installerId);
    setAppointmentDate(r.appointmentDate);
    setAppointmentWindow(r.appointmentWindow);
    setSiteContact(r.siteContact);
    setVisualInspectionNotes(r.visualInspectionNotes);
    setHandoverStatus(r.handoverStatus);
    setAcceptedQty(String(r.acceptedQty));
    setRejectedQty(String(r.rejectedQty));
    setHeldQty(String(r.heldQty));
    setChecklist(r.checklist);
    setFormOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      jobId,
      installerId,
      appointmentDate,
      appointmentWindow: appointmentWindow.trim(),
      siteContact: siteContact.trim(),
      visualInspectionNotes: visualInspectionNotes.trim(),
      handoverStatus,
      acceptedQty: Math.max(0, Number(acceptedQty) || 0),
      rejectedQty: Math.max(0, Number(rejectedQty) || 0),
      heldQty: Math.max(0, Number(heldQty) || 0),
      checklist,
    };
    const res = editing ? updateQualityRecord(editing.id, payload) : createQualityRecord(payload);
    if (res.ok) {
      if (editing) updateHandoverStatus(editing.id, handoverStatus);
      toast({ variant: 'success', title: editing ? 'Inspection updated' : 'Inspection created', message: 'Quantities synced to linked job.' });
      setFormOpen(false);
    } else {
      toast({ variant: 'error', title: 'Save failed', message: res.error });
    }
  };

  const setCheckResult = (id: string, result: ChecklistItem['result']) => {
    setChecklist((prev) => prev.map((c) => (c.id === id ? { ...c, result } : c)));
  };

  return (
    <div>
      <PageHeader
        title="Quality & Installation"
        badge="Module 05"
        subtitle="Document visual checks, accepted/rejected/held quantities & site handover appointments."
        actions={
          canCreate ? (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold rounded-md bg-weld-500 text-white hover:bg-weld-600 shadow-sm"
            >
              <Plus className="h-3.5 w-3.5" /> New Check Record
            </button>
          ) : undefined
        }
      />

      <div className="mb-4 px-3.5 py-2.5 rounded-md border border-amber-200 dark:border-amber-900 bg-amber-50/70 dark:bg-amber-950/30 text-[11px] text-amber-800 dark:text-amber-300 flex items-center gap-2">
        <ShieldAlert className="h-4 w-4 shrink-0" />
        <span>Demo operational observation log only — no claim of real-world structural, engineering, or safety certification is made.</span>
      </div>

      <div className="bg-white dark:bg-gunmetal-900 border border-concrete-200 dark:border-gunmetal-800 rounded-md p-3 mb-4 flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="h-3.5 w-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-gunmetal-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search job, installer, notes..."
            className="w-full h-8 pl-8 pr-3 text-xs rounded border border-concrete-200 dark:border-gunmetal-700 bg-concrete-50 dark:bg-gunmetal-950"
          />
        </div>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="h-8 px-2.5 text-xs rounded border border-concrete-200 dark:border-gunmetal-700 bg-concrete-50 dark:bg-gunmetal-950">
          <option value="ALL">All Handover Statuses</option>
          {HANDOVER_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState title="No inspection records found" description="Create a visual checklist record to prepare a job for handover." />
      ) : (
        <div className="bg-white dark:bg-gunmetal-900 border border-concrete-200 dark:border-gunmetal-800 rounded-md overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-concrete-50 dark:bg-gunmetal-950 border-b border-concrete-200 dark:border-gunmetal-800 text-[10px] uppercase tracking-wider text-gunmetal-500">
                <tr>
                  <th className="px-3 py-2.5">Ref ID</th>
                  <th className="px-3 py-2.5">Job</th>
                  <th className="px-3 py-2.5">Checklist</th>
                  <th className="px-3 py-2.5">Visual Notes</th>
                  <th className="px-3 py-2.5">Installer</th>
                  <th className="px-3 py-2.5">Appointment</th>
                  <th className="px-3 py-2.5 text-center">ACC / REJ / HLD</th>
                  <th className="px-3 py-2.5">Handover Status</th>
                  <th className="px-3 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-concrete-100 dark:divide-gunmetal-800">
                {filtered.map((r) => {
                  const passed = r.checklist.filter((c) => c.result === 'pass').length;
                  const failed = r.checklist.filter((c) => c.result === 'fail').length;
                  return (
                    <tr key={r.id} className="hover:bg-concrete-50/70 dark:hover:bg-gunmetal-800/40">
                      <td className="px-3 py-2.5 font-mono font-semibold text-weld-600 dark:text-weld-400 whitespace-nowrap">{r.refId}</td>
                      <td className="px-3 py-2.5 min-w-[170px] font-semibold">{jobMap[r.jobId]?.jobName ?? r.jobId}</td>
                      <td className="px-3 py-2.5 whitespace-nowrap font-mono text-[11px]">
                        <span className="text-emerald-600 font-bold">{passed}</span>/{r.checklist.length} pass
                        {failed > 0 && <span className="ml-1 text-rose-600 font-bold">({failed} fail)</span>}
                      </td>
                      <td className="px-3 py-2.5 max-w-[220px] truncate text-gunmetal-600 dark:text-gunmetal-400">{r.visualInspectionNotes || '—'}</td>
                      <td className="px-3 py-2.5 whitespace-nowrap">{staffMap[r.installerId]?.name ?? '—'}</td>
                      <td className="px-3 py-2.5 whitespace-nowrap text-[11px]">
                        <div>{formatDateDisplay(r.appointmentDate, settings.dateFormat)}</div>
                        <div className="text-gunmetal-500">{r.appointmentWindow}</div>
                      </td>
                      <td className="px-3 py-2.5 text-center font-mono text-[11px] whitespace-nowrap">
                        <span className="text-emerald-600 font-bold">{r.acceptedQty}</span> /{' '}
                        <span className="text-rose-600 font-bold">{r.rejectedQty}</span> /{' '}
                        <span className="text-amber-600 font-bold">{r.heldQty}</span>
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap"><StatusBadge label={r.handoverStatus} /></td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap">
                        {canEdit && (
                          <button type="button" onClick={() => openEdit(r)} className="p-1.5 rounded hover:bg-concrete-200 dark:hover:bg-gunmetal-700" title="Inspect & update">
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Quality Check — ${editing.refId}` : 'New Quality & Installation Record'}
        size="xl"
        footer={
          <>
            <button type="button" onClick={() => setFormOpen(false)} className="px-3.5 py-1.5 text-xs rounded border border-concrete-300 dark:border-gunmetal-700">Cancel</button>
            <button type="submit" form="qc-record-form" className="px-4 py-1.5 text-xs font-bold rounded bg-weld-500 text-white hover:bg-weld-600">Save Record</button>
          </>
        }
      >
        <form id="qc-record-form" onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold mb-1">Job</label>
              <select value={jobId} onChange={(e) => setJobId(e.target.value)} className="w-full h-9 px-2.5 text-xs rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950">
                {jobs.filter((j) => !j.archived).map((j) => <option key={j.id} value={j.id}>{j.refId} — {j.jobName}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1">Handover Status</label>
              <select value={handoverStatus} onChange={(e) => setHandoverStatus(e.target.value as HandoverStatus)} className="w-full h-9 px-2.5 text-xs rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950">
                {HANDOVER_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1">Installer / Lead</label>
              <select value={installerId} onChange={(e) => setInstallerId(e.target.value)} className="w-full h-9 px-2.5 text-xs rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950">
                {staff.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.role})</option>)}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-semibold mb-1">Appointment Date</label>
                <input type="date" value={appointmentDate} onChange={(e) => setAppointmentDate(e.target.value)} className="w-full h-9 px-2.5 text-xs rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950" />
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1">Window</label>
                <input type="text" value={appointmentWindow} onChange={(e) => setAppointmentWindow(e.target.value)} className="w-full h-9 px-2.5 text-xs rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950" />
              </div>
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
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold mb-1">Site Contact</label>
              <input type="text" value={siteContact} onChange={(e) => setSiteContact(e.target.value)} placeholder="Contact name & phone" className="w-full h-9 px-3 text-xs rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950" />
            </div>
          </div>

          <div className="border border-concrete-200 dark:border-gunmetal-800 rounded-md overflow-hidden">
            <div className="px-3 py-2 bg-concrete-50 dark:bg-gunmetal-950 text-xs font-bold border-b border-concrete-200 dark:border-gunmetal-800">
              Visual Inspection Checklist
            </div>
            <div className="divide-y divide-concrete-100 dark:divide-gunmetal-800">
              {checklist.map((item) => (
                <div key={item.id} className="px-3 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <span>{item.label}</span>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => setCheckResult(item.id, 'pass')}
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold border ${
                        item.result === 'pass' ? 'bg-emerald-600 text-white border-emerald-600' : 'border-concrete-300 dark:border-gunmetal-700'
                      }`}
                    >
                      <Check className="h-3 w-3" /> Pass
                    </button>
                    <button
                      type="button"
                      onClick={() => setCheckResult(item.id, 'fail')}
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold border ${
                        item.result === 'fail' ? 'bg-rose-600 text-white border-rose-600' : 'border-concrete-300 dark:border-gunmetal-700'
                      }`}
                    >
                      <X className="h-3 w-3" /> Fail
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold mb-1">Visual Inspection Notes</label>
            <textarea rows={2} value={visualInspectionNotes} onChange={(e) => setVisualInspectionNotes(e.target.value)} className="w-full px-3 py-2 text-xs rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950" />
          </div>
        </form>
      </Modal>
    </div>
  );
}
