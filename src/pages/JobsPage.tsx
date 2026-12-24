import { useMemo, useState } from 'react';
import {
  Archive,
  Copy,
  Download,
  Edit3,
  Eye,
  FileSpreadsheet,
  FileText,
  LayoutGrid,
  List,
  Plus,
  Printer,
  RotateCcw,
  Ruler,
  Search,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { PriorityBadge, StatusBadge } from '@/components/ui/Badge';
import { EmptyState, PageHeader } from '@/components/ui/EmptyState';
import { Drawer, Modal } from '@/components/ui/Modal';
import { PrintHeader } from '@/components/ui/PrintHeader';
import { DIMENSION_UNITS, ITEM_TYPES, JOB_STAGES } from '@/data/dictionaries';
import { hasPermission } from '@/data/permissions';
import { useToastStore } from '@/store/useToastStore';
import { useWeldProStore } from '@/store/useWeldProStore';
import type { DimensionUnit, ItemType, JobMeasurement, JobStage, LocalAttachment } from '@/types/models';
import { computeEnvelopeAreaSqM } from '@/utils/calculations';
import { exportToCSV, exportToExcel, triggerPrint } from '@/utils/exportUtils';
import { createId, formatDateDisplay, formatDateTimeDisplay } from '@/utils/formatters';

type SortField = 'updatedAt' | 'dueDate' | 'refId' | 'jobName';

export function JobsPage() {
  const navigate = useNavigate();
  const toast = useToastStore((s) => s.push);
  const {
    jobs,
    clients,
    branches,
    materials,
    estimates,
    fabricationTasks,
    qualityRecords,
    activeRole,
    activeBranchId,
    settings,
    createJob,
    updateJob,
    advanceJobStage,
    archiveJob,
    duplicateJob,
    addClient,
  } = useWeldProStore();

  const canCreate = hasPermission(settings.permissions, activeRole, 'jobs', 'create');
  const canEdit = hasPermission(settings.permissions, activeRole, 'jobs', 'edit');
  const canApprove = hasPermission(settings.permissions, activeRole, 'jobs', 'approve');
  const canArchive = hasPermission(settings.permissions, activeRole, 'jobs', 'archive');
  const canExport = hasPermission(settings.permissions, activeRole, 'jobs', 'export');

  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');
  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState<string>('ALL');
  const [showArchived, setShowArchived] = useState(false);
  const [sortBy, setSortBy] = useState<SortField>('updatedAt');
  const [sortAsc, setSortAsc] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editingJob, setEditingJob] = useState<JobMeasurement | null>(null);
  const [detailJobId, setDetailJobId] = useState<string | null>(null);
  const [quickClientOpen, setQuickClientOpen] = useState(false);

  // Form state
  const [jobName, setJobName] = useState('');
  const [clientId, setClientId] = useState('');
  const [itemType, setItemType] = useState<ItemType>('Main Gate');
  const [length, setLength] = useState('0');
  const [width, setWidth] = useState('0');
  const [height, setHeight] = useState('0');
  const [unit, setUnit] = useState<DimensionUnit>('mm');
  const [drawingNote, setDrawingNote] = useState('');
  const [installationSite, setInstallationSite] = useState('');
  const [branchId, setBranchId] = useState(branches[0]?.id ?? 'br_cbe');
  const [priority, setPriority] = useState<'Low' | 'Normal' | 'High' | 'Urgent'>('Normal');
  const [dueDate, setDueDate] = useState(() => new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10));
  const [targetQty, setTargetQty] = useState('1');
  const [stage, setStage] = useState<JobStage>('Measured');
  const [revisionNote, setRevisionNote] = useState('');
  const [attachments, setAttachments] = useState<LocalAttachment[]>([]);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  // Quick client form
  const [ncName, setNcName] = useState('');
  const [ncContact, setNcContact] = useState('');
  const [ncPhone, setNcPhone] = useState('');
  const [ncCity, setNcCity] = useState('Coimbatore');

  const clientMap = useMemo(() => Object.fromEntries(clients.map((c) => [c.id, c])), [clients]);
  const branchMap = useMemo(() => Object.fromEntries(branches.map((b) => [b.id, b])), [branches]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return jobs
      .filter((j) => (showArchived ? j.archived : !j.archived))
      .filter((j) => activeBranchId === 'ALL' || j.branchId === activeBranchId)
      .filter((j) => stageFilter === 'ALL' || j.stage === stageFilter)
      .filter((j) => {
        if (!q) return true;
        const cName = clientMap[j.clientId]?.name ?? '';
        return `${j.refId} ${j.jobName} ${cName} ${j.itemType} ${j.installationSite}`.toLowerCase().includes(q);
      })
      .sort((a, b) => {
        const av = a[sortBy] ?? '';
        const bv = b[sortBy] ?? '';
        const cmp = String(av).localeCompare(String(bv));
        return sortAsc ? cmp : -cmp;
      });
  }, [jobs, search, stageFilter, showArchived, activeBranchId, sortBy, sortAsc, clientMap]);

  const detailJob = useMemo(() => jobs.find((j) => j.id === detailJobId) ?? null, [jobs, detailJobId]);

  const openCreate = () => {
    setEditingJob(null);
    setJobName('');
    setClientId(clients[0]?.id ?? '');
    setItemType('Main Gate');
    setLength('2400');
    setWidth('100');
    setHeight('1800');
    setUnit('mm');
    setDrawingNote('');
    setInstallationSite('');
    setBranchId(activeBranchId === 'ALL' ? (branches[0]?.id ?? 'br_cbe') : activeBranchId);
    setPriority('Normal');
    setDueDate(new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10));
    setTargetQty('1');
    setStage('Measured');
    setRevisionNote('');
    setAttachments([]);
    setFormErrors({});
    setFormOpen(true);
  };

  const openEdit = (job: JobMeasurement) => {
    setEditingJob(job);
    setJobName(job.jobName);
    setClientId(job.clientId);
    setItemType(job.itemType);
    setLength(String(job.length));
    setWidth(String(job.width));
    setHeight(String(job.height));
    setUnit(job.unit);
    setDrawingNote(job.drawingNote);
    setInstallationSite(job.installationSite);
    setBranchId(job.branchId);
    setPriority(job.priority);
    setDueDate(job.dueDate);
    setTargetQty(String(job.targetQty));
    setStage(job.stage);
    setRevisionNote('');
    setAttachments(job.attachments ?? []);
    setFormErrors({});
    setFormOpen(true);
  };

  const handleFileAttach = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1_500_000) {
      toast({ variant: 'warning', title: 'File too large for local demo', message: 'Please attach files under 1.5 MB.' });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setAttachments((prev) => [
        ...prev,
        {
          id: createId('att'),
          name: file.name,
          type: file.type,
          size: file.size,
          dataUrl: typeof reader.result === 'string' && file.type.startsWith('image/') ? reader.result : undefined,
          uploadedAt: new Date().toISOString(),
        },
      ]);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!jobName.trim()) errs.jobName = 'Job title is required.';
    if (!clientId) errs.clientId = 'Select a client.';
    const l = Number(length);
    const w = Number(width);
    const h = Number(height);
    const qty = Number(targetQty);
    if (!Number.isFinite(l) || l < 0) errs.length = 'Must be nonnegative.';
    if (!Number.isFinite(w) || w < 0) errs.width = 'Must be nonnegative.';
    if (!Number.isFinite(h) || h < 0) errs.height = 'Must be nonnegative.';
    if (!Number.isFinite(qty) || qty < 1) errs.targetQty = 'Minimum 1 unit.';
    if (!installationSite.trim()) errs.installationSite = 'Installation site is required.';
    if (Object.keys(errs).length > 0) {
      setFormErrors(errs);
      return;
    }

    if (editingJob) {
      const res = updateJob(
        editingJob.id,
        {
          jobName: jobName.trim(),
          clientId,
          itemType,
          length: l,
          width: w,
          height: h,
          unit,
          drawingNote: drawingNote.trim(),
          installationSite: installationSite.trim(),
          branchId,
          priority,
          dueDate,
          targetQty: qty,
          stage,
          attachments,
        },
        revisionNote
      );
      if (res.ok) {
        toast({ variant: 'success', title: 'Job updated', message: `${editingJob.refId} saved.` });
        setFormOpen(false);
      } else {
        toast({ variant: 'error', title: 'Update failed', message: res.error });
      }
    } else {
      const res = createJob({
        jobName: jobName.trim(),
        clientId,
        itemType,
        length: l,
        width: w,
        height: h,
        unit,
        drawingNote: drawingNote.trim(),
        installationSite: installationSite.trim(),
        branchId,
        priority,
        dueDate,
        targetQty: qty,
        acceptedQty: 0,
        rejectedQty: 0,
        heldQty: 0,
        stage,
        attachments,
      });
      if (res.ok) {
        toast({ variant: 'success', title: 'Job created', message: `${res.data?.refId} recorded.` });
        setFormOpen(false);
      } else {
        toast({ variant: 'error', title: 'Create failed', message: res.error });
      }
    }
  };

  const handleQuickClientSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ncName.trim()) return;
    const res = addClient({
      code: `CLI-${100 + clients.length + 1}`,
      name: ncName.trim(),
      contactPerson: ncContact.trim() || 'Operations Desk',
      phone: ncPhone.trim() || '+91 90000 00000',
      email: 'client.demo@leoweldpro.example',
      city: ncCity.trim() || 'Coimbatore',
      address: `${ncCity.trim() || 'Coimbatore'}, Tamil Nadu`,
      taxLabel: '33DEMO0000C1Z0',
    });
    if (res.ok && res.data) {
      setClientId(res.data.id);
      setQuickClientOpen(false);
      setNcName('');
      setNcContact('');
      setNcPhone('');
      toast({ variant: 'success', title: 'Client added', message: res.data.name });
    }
  };

  const buildExportRows = () =>
    filtered.map((j) => ({
      'Reference ID': j.refId,
      Job: j.jobName,
      Client: clientMap[j.clientId]?.name ?? j.clientId,
      'Item Type': j.itemType,
      Length: j.length,
      Width: j.width,
      Height: j.height,
      Unit: j.unit,
      Version: `v${j.version}`,
      Stage: j.stage,
      Priority: j.priority,
      'Due Date': j.dueDate,
      Site: j.installationSite,
      'Target Qty': j.targetQty,
      'Accepted Qty': j.acceptedQty,
      'Rejected Qty': j.rejectedQty,
      'Held Qty': j.heldQty,
    }));

  const toggleSort = (field: SortField) => {
    if (sortBy === field) setSortAsc((a) => !a);
    else {
      setSortBy(field);
      setSortAsc(true);
    }
  };

  return (
    <div>
      <PrintHeader title="Jobs & Measurements Register" />
      <PageHeader
        title="Jobs & Measurements"
        badge="Module 01"
        subtitle="Record-only fabrication dimensions, specification versions, and installation sites (demo only)."
        actions={
          <>
            {canExport && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    exportToCSV('leo-weldpro-jobs.csv', buildExportRows());
                    toast({ variant: 'info', title: 'CSV exported', message: `${filtered.length} job records exported.` });
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-900 hover:bg-concrete-50 dark:hover:bg-gunmetal-800"
                >
                  <Download className="h-3.5 w-3.5" /> CSV
                </button>
                <button
                  type="button"
                  onClick={() => {
                    exportToExcel('leo-weldpro-jobs.xlsx', 'Jobs', buildExportRows());
                    toast({ variant: 'info', title: 'Excel exported', message: `${filtered.length} job records exported.` });
                  }}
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
                <Plus className="h-3.5 w-3.5" /> New Job
              </button>
            )}
          </>
        }
      />

      {/* Toolbar */}
      <div className="bg-white dark:bg-gunmetal-900 border border-concrete-200 dark:border-gunmetal-800 rounded-md p-3 mb-4 flex flex-wrap items-center gap-2.5 no-print">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="h-3.5 w-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-gunmetal-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search reference ID, job, client, site..."
            className="w-full h-8 pl-8 pr-3 text-xs rounded border border-concrete-200 dark:border-gunmetal-700 bg-concrete-50 dark:bg-gunmetal-950 focus:outline-none focus:border-weld-500"
          />
        </div>
        <select
          value={stageFilter}
          onChange={(e) => setStageFilter(e.target.value)}
          aria-label="Filter by stage"
          className="h-8 px-2.5 text-xs rounded border border-concrete-200 dark:border-gunmetal-700 bg-concrete-50 dark:bg-gunmetal-950"
        >
          <option value="ALL">All Stages</option>
          {JOB_STAGES.map((st) => (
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
          {showArchived ? 'Viewing Archived' : 'Active Jobs'}
        </button>
        <div className="flex rounded border border-concrete-200 dark:border-gunmetal-700 overflow-hidden ml-auto">
          <button
            type="button"
            onClick={() => setViewMode('table')}
            aria-label="Table view"
            className={`p-1.5 ${viewMode === 'table' ? 'bg-gunmetal-800 text-white' : 'hover:bg-concrete-100 dark:hover:bg-gunmetal-800'}`}
          >
            <List className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setViewMode('cards')}
            aria-label="Measurement card view"
            className={`p-1.5 ${viewMode === 'cards' ? 'bg-gunmetal-800 text-white' : 'hover:bg-concrete-100 dark:hover:bg-gunmetal-800'}`}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No jobs match your filters"
          description="Adjust your search or stage filter, or record a new fabrication job measurement."
          action={
            canCreate ? (
              <button
                type="button"
                onClick={openCreate}
                className="px-3.5 py-1.5 text-xs font-bold rounded bg-weld-500 text-white hover:bg-weld-600"
              >
                + Record First Job
              </button>
            ) : undefined
          }
        />
      ) : viewMode === 'cards' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((job) => (
            <div
              key={job.id}
              className="bg-white dark:bg-gunmetal-900 border border-concrete-200 dark:border-gunmetal-800 border-l-4 border-l-weld-500 rounded-md p-4 flex flex-col gap-3 shadow-sm hover:shadow transition"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-weld-600 dark:text-weld-400">{job.refId}</span>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-concrete-100 dark:bg-gunmetal-800 text-gunmetal-600 dark:text-gunmetal-300">
                      v{job.version}
                    </span>
                    <PriorityBadge priority={job.priority} />
                  </div>
                  <h3 className="text-sm font-bold text-gunmetal-900 dark:text-white mt-1 truncate">{job.jobName}</h3>
                  <p className="text-[11px] text-gunmetal-500 truncate">{clientMap[job.clientId]?.name ?? '—'}</p>
                </div>
                <StatusBadge label={job.stage} />
              </div>

              {/* Technical Measurement Box */}
              <div className="grid grid-cols-3 gap-2 bg-concrete-50 dark:bg-gunmetal-950 border border-concrete-200 dark:border-gunmetal-800 rounded p-2.5 font-mono text-center">
                <div>
                  <div className="text-[9px] uppercase tracking-wider text-gunmetal-500">Length</div>
                  <div className="text-xs font-bold">{job.length} <span className="text-[10px] font-normal text-gunmetal-400">{job.unit}</span></div>
                </div>
                <div className="border-x border-concrete-200 dark:border-gunmetal-800">
                  <div className="text-[9px] uppercase tracking-wider text-gunmetal-500">Width</div>
                  <div className="text-xs font-bold">{job.width} <span className="text-[10px] font-normal text-gunmetal-400">{job.unit}</span></div>
                </div>
                <div>
                  <div className="text-[9px] uppercase tracking-wider text-gunmetal-500">Height</div>
                  <div className="text-xs font-bold">{job.height} <span className="text-[10px] font-normal text-gunmetal-400">{job.unit}</span></div>
                </div>
              </div>

              <div className="flex items-center justify-between text-[11px] text-gunmetal-500">
                <span>{job.itemType} · Qty {job.targetQty}</span>
                <span>Due {formatDateDisplay(job.dueDate, settings.dateFormat)}</span>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-concrete-100 dark:border-gunmetal-800">
                <div className="flex items-center gap-2 text-[10px] font-mono">
                  <span className="text-emerald-600 dark:text-emerald-400">ACC {job.acceptedQty}</span>
                  <span className="text-rose-600 dark:text-rose-400">REJ {job.rejectedQty}</span>
                  <span className="text-amber-600 dark:text-amber-400">HLD {job.heldQty}</span>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setDetailJobId(job.id)}
                    className="p-1.5 rounded hover:bg-concrete-100 dark:hover:bg-gunmetal-800 text-gunmetal-600 dark:text-gunmetal-300"
                    title="View details"
                  >
                    <Eye className="h-3.5 w-3.5" />
                  </button>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => openEdit(job)}
                      className="p-1.5 rounded hover:bg-concrete-100 dark:hover:bg-gunmetal-800 text-gunmetal-600 dark:text-gunmetal-300"
                      title="Edit job"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="bg-white dark:bg-gunmetal-900 border border-concrete-200 dark:border-gunmetal-800 rounded-md overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-concrete-50 dark:bg-gunmetal-950 border-b border-concrete-200 dark:border-gunmetal-800 text-[10px] uppercase tracking-wider text-gunmetal-500">
                <tr>
                  <th className="px-3 py-2.5 cursor-pointer hover:text-gunmetal-900 dark:hover:text-white" onClick={() => toggleSort('refId')}>
                    Reference ID
                  </th>
                  <th className="px-3 py-2.5 cursor-pointer hover:text-gunmetal-900 dark:hover:text-white" onClick={() => toggleSort('jobName')}>
                    Job
                  </th>
                  <th className="px-3 py-2.5">Client</th>
                  <th className="px-3 py-2.5">Item Type</th>
                  <th className="px-3 py-2.5 text-right">Length</th>
                  <th className="px-3 py-2.5 text-right">Width</th>
                  <th className="px-3 py-2.5 text-right">Height</th>
                  <th className="px-3 py-2.5">Stage</th>
                  <th className="px-3 py-2.5 cursor-pointer hover:text-gunmetal-900 dark:hover:text-white" onClick={() => toggleSort('updatedAt')}>
                    Last Updated
                  </th>
                  <th className="px-3 py-2.5 text-right no-print">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-concrete-100 dark:divide-gunmetal-800">
                {filtered.map((job) => (
                  <tr key={job.id} className="hover:bg-concrete-50/70 dark:hover:bg-gunmetal-800/40">
                    <td className="px-3 py-2.5 font-mono font-semibold text-weld-600 dark:text-weld-400 whitespace-nowrap">
                      {job.refId}
                      <span className="ml-1.5 text-[10px] text-gunmetal-400">v{job.version}</span>
                    </td>
                    <td className="px-3 py-2.5 min-w-[200px]">
                      <button
                        type="button"
                        onClick={() => setDetailJobId(job.id)}
                        className="font-semibold text-gunmetal-900 dark:text-white hover:text-weld-600 text-left"
                      >
                        {job.jobName}
                      </button>
                      <div className="text-[10px] text-gunmetal-500 flex items-center gap-1.5 mt-0.5">
                        <PriorityBadge priority={job.priority} />
                        <span>Due {formatDateDisplay(job.dueDate, settings.dateFormat)}</span>
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-gunmetal-700 dark:text-gunmetal-300 whitespace-nowrap">
                      {clientMap[job.clientId]?.name ?? '—'}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap text-gunmetal-600 dark:text-gunmetal-400">{job.itemType}</td>
                    <td className="px-3 py-2.5 text-right font-mono whitespace-nowrap">
                      {job.length} <span className="text-[10px] text-gunmetal-400">{job.unit}</span>
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono whitespace-nowrap">
                      {job.width} <span className="text-[10px] text-gunmetal-400">{job.unit}</span>
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono whitespace-nowrap">
                      {job.height} <span className="text-[10px] text-gunmetal-400">{job.unit}</span>
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <StatusBadge label={job.stage} />
                    </td>
                    <td className="px-3 py-2.5 text-[11px] text-gunmetal-500 whitespace-nowrap">
                      {formatDateDisplay(job.updatedAt.slice(0, 10), settings.dateFormat)}
                    </td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap no-print">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setDetailJobId(job.id)}
                          title="View details"
                          className="p-1.5 rounded hover:bg-concrete-200 dark:hover:bg-gunmetal-700 text-gunmetal-600 dark:text-gunmetal-300"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        {canEdit && !job.archived && (
                          <button
                            type="button"
                            onClick={() => openEdit(job)}
                            title="Edit & revise"
                            className="p-1.5 rounded hover:bg-concrete-200 dark:hover:bg-gunmetal-700 text-gunmetal-600 dark:text-gunmetal-300"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {canCreate && !job.archived && (
                          <button
                            type="button"
                            onClick={() => {
                              const res = duplicateJob(job.id);
                              if (res.ok) toast({ variant: 'success', title: 'Job duplicated', message: res.data?.refId });
                            }}
                            title="Duplicate job"
                            className="p-1.5 rounded hover:bg-concrete-200 dark:hover:bg-gunmetal-700 text-gunmetal-600 dark:text-gunmetal-300"
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {canArchive && (
                          <button
                            type="button"
                            onClick={() => {
                              archiveJob(job.id, !job.archived);
                              toast({
                                variant: 'info',
                                title: job.archived ? 'Job restored' : 'Job archived',
                                message: job.refId,
                              });
                            }}
                            title={job.archived ? 'Restore job' : 'Archive job'}
                            className="p-1.5 rounded hover:bg-concrete-200 dark:hover:bg-gunmetal-700 text-gunmetal-600 dark:text-gunmetal-300"
                          >
                            {job.archived ? <RotateCcw className="h-3.5 w-3.5" /> : <Archive className="h-3.5 w-3.5" />}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="px-3 py-2 border-t border-concrete-200 dark:border-gunmetal-800 bg-concrete-50 dark:bg-gunmetal-950 text-[11px] text-gunmetal-500 flex items-center justify-between">
            <span>Showing {filtered.length} record{filtered.length === 1 ? '' : 's'}</span>
            <span>Click a job name for revision history & linked records</span>
          </div>
        </div>
      )}

      {/* Create / Edit Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingJob ? `Edit Job — ${editingJob.refId}` : 'New Fabrication Job & Measurement'}
        subtitle="Record-only demo measurements. Changing dimensions creates a new revision version automatically."
        size="xl"
        footer={
          <>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-3.5 py-1.5 text-xs font-semibold rounded border border-concrete-300 dark:border-gunmetal-700 hover:bg-concrete-100 dark:hover:bg-gunmetal-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="job-form"
              className="px-4 py-1.5 text-xs font-bold rounded bg-weld-500 text-white hover:bg-weld-600"
            >
              {editingJob ? 'Save Changes' : 'Create Job'}
            </button>
          </>
        }
      >
        <form id="job-form" onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold mb-1">Job Title *</label>
              <input
                type="text"
                value={jobName}
                onChange={(e) => setJobName(e.target.value)}
                placeholder="e.g., East Bay Sliding Gate"
                className="w-full h-9 px-3 text-xs rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950 focus:outline-none focus:border-weld-500"
              />
              {formErrors.jobName && <p className="text-[11px] text-rose-500 mt-0.5">{formErrors.jobName}</p>}
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] font-semibold">Client *</label>
                <button
                  type="button"
                  onClick={() => setQuickClientOpen(true)}
                  className="text-[10px] font-bold text-weld-600 dark:text-weld-400 hover:underline"
                >
                  + Quick Add
                </button>
              </div>
              <select
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                className="w-full h-9 px-2.5 text-xs rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950"
              >
                <option value="">Select client...</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.city})
                  </option>
                ))}
              </select>
              {formErrors.clientId && <p className="text-[11px] text-rose-500 mt-0.5">{formErrors.clientId}</p>}
            </div>

            <div>
              <label className="block text-[11px] font-semibold mb-1">Item Type</label>
              <select
                value={itemType}
                onChange={(e) => setItemType(e.target.value as ItemType)}
                className="w-full h-9 px-2.5 text-xs rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950"
              >
                {ITEM_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Measurement Grid */}
          <div className="p-3.5 rounded-md bg-concrete-50 dark:bg-gunmetal-950 border border-concrete-200 dark:border-gunmetal-800">
            <div className="flex items-center gap-1.5 text-xs font-bold text-gunmetal-800 dark:text-gunmetal-200 mb-3">
              <Ruler className="h-3.5 w-3.5 text-weld-500" />
              <span>Technical Dimensions (Envelope Indicator: {computeEnvelopeAreaSqM(Number(length) || 0, Number(width) || 0, unit)} m²)</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-semibold mb-1">Length</label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={length}
                  onChange={(e) => setLength(e.target.value)}
                  className="w-full h-9 px-2.5 text-xs font-mono rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-900"
                />
                {formErrors.length && <p className="text-[11px] text-rose-500">{formErrors.length}</p>}
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1">Width</label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={width}
                  onChange={(e) => setWidth(e.target.value)}
                  className="w-full h-9 px-2.5 text-xs font-mono rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-900"
                />
                {formErrors.width && <p className="text-[11px] text-rose-500">{formErrors.width}</p>}
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1">Height</label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={height}
                  onChange={(e) => setHeight(e.target.value)}
                  className="w-full h-9 px-2.5 text-xs font-mono rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-900"
                />
                {formErrors.height && <p className="text-[11px] text-rose-500">{formErrors.height}</p>}
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1">Unit</label>
                <select
                  value={unit}
                  onChange={(e) => setUnit(e.target.value as DimensionUnit)}
                  className="w-full h-9 px-2.5 text-xs font-mono rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-900"
                >
                  {DIMENSION_UNITS.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-[11px] font-semibold mb-1">Installation Site *</label>
              <input
                type="text"
                value={installationSite}
                onChange={(e) => setInstallationSite(e.target.value)}
                placeholder="e.g., Gate 2, Peelamedu Plant, Coimbatore"
                className="w-full h-9 px-3 text-xs rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950"
              />
              {formErrors.installationSite && <p className="text-[11px] text-rose-500 mt-0.5">{formErrors.installationSite}</p>}
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1">Workshop Branch</label>
              <select
                value={branchId}
                onChange={(e) => setBranchId(e.target.value)}
                className="w-full h-9 px-2.5 text-xs rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950"
              >
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1">Target Qty</label>
              <input
                type="number"
                min="1"
                value={targetQty}
                onChange={(e) => setTargetQty(e.target.value)}
                className="w-full h-9 px-2.5 text-xs font-mono rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950"
              />
              {formErrors.targetQty && <p className="text-[11px] text-rose-500">{formErrors.targetQty}</p>}
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1">Delivery Due Date</label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full h-9 px-2.5 text-xs rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as typeof priority)}
                className="w-full h-9 px-2.5 text-xs rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950"
              >
                <option value="Low">Low</option>
                <option value="Normal">Normal</option>
                <option value="High">High</option>
                <option value="Urgent">Urgent</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1">Workflow Stage</label>
              <select
                value={stage}
                onChange={(e) => setStage(e.target.value as JobStage)}
                className="w-full h-9 px-2.5 text-xs rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950"
              >
                {JOB_STAGES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold mb-1">Drawing Note (record-only observation)</label>
            <textarea
              rows={3}
              value={drawingNote}
              onChange={(e) => setDrawingNote(e.target.value)}
              placeholder="Client aperture note, roller pocket clearance, finish note..."
              className="w-full px-3 py-2 text-xs rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950"
            />
          </div>

          {editingJob && (
            <div>
              <label className="block text-[11px] font-semibold mb-1">Revision Note (logged if dimensions changed)</label>
              <input
                type="text"
                value={revisionNote}
                onChange={(e) => setRevisionNote(e.target.value)}
                placeholder="Reason for updating measurement..."
                className="w-full h-9 px-3 text-xs rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950"
              />
            </div>
          )}

          <div>
            <label className="block text-[11px] font-semibold mb-1">Local Attachment Preview (stored in browser only)</label>
            <input
              type="file"
              accept="image/*,.pdf,.txt"
              onChange={handleFileAttach}
              className="text-xs file:mr-3 file:py-1 file:px-3 file:rounded file:border-0 file:text-xs file:font-semibold file:bg-gunmetal-800 file:text-white hover:file:bg-gunmetal-700"
            />
            {attachments.length > 0 && (
              <div className="flex flex-wrap gap-2 mt-2">
                {attachments.map((att) => (
                  <div key={att.id} className="flex items-center gap-2 px-2 py-1 rounded border border-concrete-200 dark:border-gunmetal-700 bg-concrete-50 dark:bg-gunmetal-950 text-[11px]">
                    <FileText className="h-3.5 w-3.5 text-weld-500" />
                    <span className="truncate max-w-[160px]">{att.name}</span>
                    <button
                      type="button"
                      onClick={() => setAttachments((p) => p.filter((x) => x.id !== att.id))}
                      className="text-rose-500 font-bold"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </form>
      </Modal>

      {/* Quick Add Client Modal */}
      <Modal
        open={quickClientOpen}
        onClose={() => setQuickClientOpen(false)}
        title="Quick Add Client"
        size="sm"
        footer={
          <>
            <button type="button" onClick={() => setQuickClientOpen(false)} className="px-3 py-1.5 text-xs rounded border">
              Cancel
            </button>
            <button type="submit" form="qc-form" className="px-3 py-1.5 text-xs font-bold rounded bg-weld-500 text-white">
              Add Client
            </button>
          </>
        }
      >
        <form id="qc-form" onSubmit={handleQuickClientSave} className="space-y-3">
          <div>
            <label className="block text-[11px] font-semibold mb-1">Client Name *</label>
            <input
              type="text"
              required
              value={ncName}
              onChange={(e) => setNcName(e.target.value)}
              className="w-full h-9 px-3 text-xs rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold mb-1">Contact Person</label>
            <input
              type="text"
              value={ncContact}
              onChange={(e) => setNcContact(e.target.value)}
              className="w-full h-9 px-3 text-xs rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] font-semibold mb-1">Phone</label>
              <input
                type="text"
                value={ncPhone}
                onChange={(e) => setNcPhone(e.target.value)}
                className="w-full h-9 px-3 text-xs rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1">City</label>
              <input
                type="text"
                value={ncCity}
                onChange={(e) => setNcCity(e.target.value)}
                className="w-full h-9 px-3 text-xs rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950"
              />
            </div>
          </div>
        </form>
      </Modal>

      {/* Detail Drawer */}
      <Drawer
        open={Boolean(detailJob)}
        onClose={() => setDetailJobId(null)}
        title={detailJob ? `${detailJob.refId} — ${detailJob.jobName}` : ''}
        subtitle={detailJob ? `${clientMap[detailJob.clientId]?.name ?? '—'} · ${branchMap[detailJob.branchId]?.name ?? '—'}` : ''}
        headerActions={
          detailJob && canEdit ? (
            <button
              type="button"
              onClick={() => {
                setDetailJobId(null);
                openEdit(detailJob);
              }}
              className="px-2.5 py-1 text-xs font-semibold rounded border border-concrete-300 dark:border-gunmetal-700 hover:bg-concrete-100 dark:hover:bg-gunmetal-800"
            >
              Edit
            </button>
          ) : undefined
        }
      >
        {detailJob && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <StatusBadge label={detailJob.stage} />
                <PriorityBadge priority={detailJob.priority} />
                <span className="text-xs font-mono text-gunmetal-500">Version v{detailJob.version}</span>
              </div>
              <div className="flex items-center gap-2">
                {canApprove && detailJob.stage === 'Measured' && (
                  <button
                    type="button"
                    onClick={() => {
                      advanceJobStage(detailJob.id, 'Spec Approved', 'Specification approved in Jobs module');
                      toast({ variant: 'success', title: 'Spec approved', message: detailJob.refId });
                    }}
                    className="px-2.5 py-1 text-xs font-bold rounded bg-emerald-600 text-white hover:bg-emerald-700"
                  >
                    Approve Spec
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => navigate('/estimates')}
                  className="px-2.5 py-1 text-xs font-semibold rounded bg-weld-500 text-white hover:bg-weld-600"
                >
                  Open Estimates
                </button>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5 bg-concrete-50 dark:bg-gunmetal-950 border border-concrete-200 dark:border-gunmetal-800 rounded-md p-3 font-mono text-center">
              <div>
                <div className="text-[10px] uppercase text-gunmetal-500">Length</div>
                <div className="text-base font-bold">{detailJob.length} {detailJob.unit}</div>
              </div>
              <div className="border-x border-concrete-200 dark:border-gunmetal-800">
                <div className="text-[10px] uppercase text-gunmetal-500">Width</div>
                <div className="text-base font-bold">{detailJob.width} {detailJob.unit}</div>
              </div>
              <div>
                <div className="text-[10px] uppercase text-gunmetal-500">Height</div>
                <div className="text-base font-bold">{detailJob.height} {detailJob.unit}</div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
              <div className="p-2 rounded border border-concrete-200 dark:border-gunmetal-800">
                <div className="text-[10px] text-gunmetal-500 uppercase">Target</div>
                <div className="text-sm font-mono font-bold">{detailJob.targetQty}</div>
              </div>
              <div className="p-2 rounded border border-emerald-200 dark:border-emerald-900 bg-emerald-50/50 dark:bg-emerald-950/30">
                <div className="text-[10px] text-emerald-700 dark:text-emerald-400 uppercase">Accepted</div>
                <div className="text-sm font-mono font-bold text-emerald-700 dark:text-emerald-400">{detailJob.acceptedQty}</div>
              </div>
              <div className="p-2 rounded border border-rose-200 dark:border-rose-900 bg-rose-50/50 dark:bg-rose-950/30">
                <div className="text-[10px] text-rose-700 dark:text-rose-400 uppercase">Rejected</div>
                <div className="text-sm font-mono font-bold text-rose-700 dark:text-rose-400">{detailJob.rejectedQty}</div>
              </div>
              <div className="p-2 rounded border border-amber-200 dark:border-amber-900 bg-amber-50/50 dark:bg-amber-950/30">
                <div className="text-[10px] text-amber-700 dark:text-amber-400 uppercase">Held</div>
                <div className="text-sm font-mono font-bold text-amber-700 dark:text-amber-400">{detailJob.heldQty}</div>
              </div>
            </div>

            <div className="text-xs space-y-1.5">
              <div><span className="font-semibold text-gunmetal-500">Item Type:</span> {detailJob.itemType}</div>
              <div><span className="font-semibold text-gunmetal-500">Installation Site:</span> {detailJob.installationSite}</div>
              <div><span className="font-semibold text-gunmetal-500">Due Date:</span> {formatDateDisplay(detailJob.dueDate, settings.dateFormat)}</div>
              <div><span className="font-semibold text-gunmetal-500">Drawing Note:</span> {detailJob.drawingNote || '—'}</div>
            </div>

            {/* Linked Entities */}
            <div className="border-t border-concrete-200 dark:border-gunmetal-800 pt-4">
              <h4 className="text-xs font-bold uppercase tracking-wider text-gunmetal-500 mb-2">Linked Workshop Records</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                <div className="p-2.5 rounded border border-concrete-200 dark:border-gunmetal-800">
                  <div className="font-semibold">Estimates ({estimates.filter((e) => e.jobId === detailJob.id).length})</div>
                  <div className="text-[11px] text-gunmetal-500 mt-0.5">
                    {estimates.filter((e) => e.jobId === detailJob.id).map((e) => e.refId).join(', ') || 'None yet'}
                  </div>
                </div>
                <div className="p-2.5 rounded border border-concrete-200 dark:border-gunmetal-800">
                  <div className="font-semibold">Reserved Materials ({detailJob.reservedMaterialIds.length})</div>
                  <div className="text-[11px] text-gunmetal-500 mt-0.5">
                    {detailJob.reservedMaterialIds.map((id) => materials.find((m) => m.id === id)?.metalSku ?? id).join(', ') || 'None reserved'}
                  </div>
                </div>
                <div className="p-2.5 rounded border border-concrete-200 dark:border-gunmetal-800">
                  <div className="font-semibold">Fabrication Tasks ({fabricationTasks.filter((t) => t.jobId === detailJob.id).length})</div>
                  <div className="text-[11px] text-gunmetal-500 mt-0.5">
                    {fabricationTasks.filter((t) => t.jobId === detailJob.id).map((t) => `${t.refId} (${t.stage})`).join(', ') || 'Not scheduled'}
                  </div>
                </div>
                <div className="p-2.5 rounded border border-concrete-200 dark:border-gunmetal-800">
                  <div className="font-semibold">Quality Records ({qualityRecords.filter((q) => q.jobId === detailJob.id).length})</div>
                  <div className="text-[11px] text-gunmetal-500 mt-0.5">
                    {qualityRecords.filter((q) => q.jobId === detailJob.id).map((q) => `${q.refId} (${q.handoverStatus})`).join(', ') || 'Not inspected'}
                  </div>
                </div>
              </div>
            </div>

            {/* Revision History */}
            <div className="border-t border-concrete-200 dark:border-gunmetal-800 pt-4">
              <h4 className="text-xs font-bold uppercase tracking-wider text-gunmetal-500 mb-2">Measurement Revision History</h4>
              <div className="space-y-2">
                {[...detailJob.revisions].reverse().map((rev) => (
                  <div key={rev.version} className="p-2.5 rounded bg-concrete-50 dark:bg-gunmetal-950 border border-concrete-200 dark:border-gunmetal-800 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-weld-600 dark:text-weld-400">
                        v{rev.version} — {rev.length} × {rev.width} × {rev.height} {rev.unit}
                      </span>
                      <span className="text-[10px] text-gunmetal-500">{formatDateTimeDisplay(rev.timestamp)}</span>
                    </div>
                    <p className="text-[11px] text-gunmetal-600 dark:text-gunmetal-400 mt-0.5">
                      {rev.note} · by {rev.updatedBy}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
