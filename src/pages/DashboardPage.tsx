import { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Boxes,
  Calculator,
  CalendarClock,
  Clock,
  Hammer,
  Plus,
  Ruler,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { PriorityBadge, StatusBadge } from '@/components/ui/Badge';
import { PageHeader, StatCard } from '@/components/ui/EmptyState';
import { useWeldProStore } from '@/store/useWeldProStore';
import { calculateBillingTotals, calculateEstimateTotals } from '@/utils/calculations';
import { daysUntil, formatDateDisplay, formatDateTimeDisplay, formatINR, formatNumber } from '@/utils/formatters';

export function DashboardPage() {
  const navigate = useNavigate();
  const {
    jobs,
    estimates,
    materials,
    fabricationTasks,
    billingRecords,
    activityLog,
    clients,
    staff,
    activeBranchId,
    activeRole,
    settings,
  } = useWeldProStore();

  const clientMap = useMemo(() => Object.fromEntries(clients.map((c) => [c.id, c])), [clients]);
  const staffMap = useMemo(() => Object.fromEntries(staff.map((s) => [s.id, s])), [staff]);

  const branchJobs = useMemo(
    () => jobs.filter((j) => !j.archived && (activeBranchId === 'ALL' || j.branchId === activeBranchId)),
    [jobs, activeBranchId]
  );

  const metrics = useMemo(() => {
    const activeJobIds = new Set(branchJobs.map((j) => j.id));
    const pendingQuotes = estimates.filter(
      (e) => !e.archived && activeJobIds.has(e.jobId) && ['Draft', 'Pending Review', 'Sent'].includes(e.status)
    );
    const pendingQuotesValue = pendingQuotes.reduce((acc, e) => acc + calculateEstimateTotals(e).grandTotal, 0);

    const activeFab = fabricationTasks.filter((t) => !t.archived && activeJobIds.has(t.jobId));
    const plannedHrs = activeFab.reduce((acc, t) => acc + t.plannedHours, 0);
    const actualHrs = activeFab.reduce((acc, t) => acc + t.actualHours, 0);
    const reworkCount = activeFab.filter((t) => t.stage === 'Rework').length;

    const branchMats = materials.filter((m) => !m.archived && (activeBranchId === 'ALL' || m.branchId === activeBranchId));
    const lowStockCount = branchMats.filter((m) => m.status === 'Low Stock' || m.status === 'Depleted').length;
    const kgAvailable = branchMats.filter((m) => m.unit === 'kg').reduce((acc, m) => acc + m.available, 0);
    const kgReserved = branchMats.filter((m) => m.unit === 'kg').reduce((acc, m) => acc + m.reserved, 0);

    const dueSoonJobs = branchJobs
      .filter((j) => !['Handed Over', 'Cancelled'].includes(j.stage))
      .map((j) => ({ job: j, days: daysUntil(j.dueDate) }))
      .sort((a, b) => a.days - b.days);

    const receivables = billingRecords
      .filter((b) => !b.archived && b.recordType === 'Client Invoice' && b.status !== 'Voided')
      .reduce((acc, b) => acc + calculateBillingTotals(b).balance, 0);

    return {
      totalJobs: branchJobs.length,
      inProgressJobs: branchJobs.filter((j) => !['Handed Over', 'Cancelled'].includes(j.stage)).length,
      pendingQuotesCount: pendingQuotes.length,
      pendingQuotesValue,
      plannedHrs,
      actualHrs,
      reworkCount,
      lowStockCount,
      kgAvailable,
      kgReserved,
      dueSoonJobs,
      receivables,
    };
  }, [branchJobs, estimates, fabricationTasks, materials, billingRecords, activeBranchId]);

  const stageChartData = useMemo(() => {
    const counts: Record<string, number> = {};
    branchJobs.forEach((j) => {
      counts[j.stage] = (counts[j.stage] ?? 0) + 1;
    });
    const order = [
      'Draft',
      'Measured',
      'Spec Approved',
      'Quoted',
      'Approved',
      'Material Reserved',
      'In Fabrication',
      'Inspection',
      'Ready for Handover',
      'Handed Over',
    ];
    return order
      .filter((st) => (counts[st] ?? 0) > 0)
      .map((st) => ({ stage: st.replace('Material Reserved', 'Reserved').replace('Ready for Handover', 'Ready'), count: counts[st] }));
  }, [branchJobs]);

  const labourChartData = useMemo(() => {
    const map: Record<string, { name: string; planned: number; actual: number }> = {};
    fabricationTasks
      .filter((t) => !t.archived)
      .forEach((t) => {
        const w = staffMap[t.workerId]?.name.split(' ')[0] ?? 'Other';
        if (!map[w]) map[w] = { name: w, planned: 0, actual: 0 };
        map[w].planned += t.plannedHours;
        map[w].actual += t.actualHours;
      });
    return Object.values(map);
  }, [fabricationTasks, staffMap]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Workshop Operations Dashboard"
        badge={activeRole}
        subtitle={`Live metrics computed from local store · ${settings.businessName}`}
        actions={
          <>
            <button
              type="button"
              onClick={() => navigate('/jobs')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-md bg-weld-500 text-white hover:bg-weld-600 shadow-sm"
            >
              <Plus className="h-3.5 w-3.5" /> New Job
            </button>
            <button
              type="button"
              onClick={() => navigate('/estimates')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-900 hover:bg-concrete-50 dark:hover:bg-gunmetal-800"
            >
              <Calculator className="h-3.5 w-3.5" /> Estimate
            </button>
            <button
              type="button"
              onClick={() => navigate('/materials')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-900 hover:bg-concrete-50 dark:hover:bg-gunmetal-800"
            >
              <Boxes className="h-3.5 w-3.5" /> Stock Ledger
            </button>
          </>
        }
      />

      {/* Primary KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <StatCard
          label="Quotes Pending"
          value={metrics.pendingQuotesCount}
          subtext={formatINR(metrics.pendingQuotesValue)}
          accent="weld"
          icon={<Calculator className="h-4 w-4" />}
          onClick={() => navigate('/estimates')}
        />
        <StatCard
          label="Active Jobs"
          value={metrics.inProgressJobs}
          subtext={`${metrics.totalJobs} total recorded`}
          accent="sky"
          icon={<Ruler className="h-4 w-4" />}
          onClick={() => navigate('/jobs')}
        />
        <StatCard
          label="Metal Available (kg)"
          value={formatNumber(metrics.kgAvailable)}
          subtext={`${formatNumber(metrics.kgReserved)} kg reserved · ${metrics.lowStockCount} low`}
          accent={metrics.lowStockCount > 0 ? 'amber' : 'emerald'}
          icon={<Boxes className="h-4 w-4" />}
          onClick={() => navigate('/materials')}
        />
        <StatCard
          label="Labour Hours"
          value={`${metrics.actualHrs}h`}
          subtext={`of ${metrics.plannedHrs}h planned · ${metrics.reworkCount} rework`}
          accent={metrics.reworkCount > 0 ? 'rose' : 'gunmetal'}
          icon={<Clock className="h-4 w-4" />}
          onClick={() => navigate('/fabrication')}
        />
        <StatCard
          label="Open Receivables"
          value={formatINR(metrics.receivables)}
          subtext="Client invoices balance"
          accent="emerald"
          icon={<Hammer className="h-4 w-4" />}
          onClick={() => navigate('/billing')}
        />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white dark:bg-gunmetal-900 border border-concrete-200 dark:border-gunmetal-800 rounded-md p-4 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-sm font-bold">Jobs by Workflow Stage</h2>
              <p className="text-[11px] text-gunmetal-500">Live count from active Jobs & Measurements</p>
            </div>
            <button type="button" onClick={() => navigate('/jobs')} className="text-[11px] font-semibold text-weld-600 dark:text-weld-400 hover:underline inline-flex items-center gap-1">
              View All <ArrowRight className="h-3 w-3" />
            </button>
          </div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stageChartData} margin={{ top: 8, right: 8, left: -18, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#9ca3af33" />
                <XAxis dataKey="stage" tick={{ fontSize: 10 }} angle={-20} textAnchor="end" interval={0} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip contentStyle={{ fontSize: 12, borderRadius: 6 }} />
                <Bar dataKey="count" name="Jobs" radius={[4, 4, 0, 0]}>
                  {stageChartData.map((_, i) => (
                    <Cell key={i} fill={i % 2 === 0 ? '#f96810' : '#353a42'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white dark:bg-gunmetal-900 border border-concrete-200 dark:border-gunmetal-800 rounded-md p-4 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-sm font-bold">Labour: Planned vs Actual Hours</h2>
              <p className="text-[11px] text-gunmetal-500">Aggregated from Fabrication Queue assignments</p>
            </div>
            <button type="button" onClick={() => navigate('/reports')} className="text-[11px] font-semibold text-weld-600 dark:text-weld-400 hover:underline inline-flex items-center gap-1">
              Reports <ArrowRight className="h-3 w-3" />
            </button>
          </div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={labourChartData} margin={{ top: 8, right: 8, left: -18, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#9ca3af33" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip contentStyle={{ fontSize: 12, borderRadius: 6 }} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="planned" name="Planned Hrs" fill="#656d79" radius={[3, 3, 0, 0]} />
                <Bar dataKey="actual" name="Actual Hrs" fill="#f96810" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Bottom Panels: Delivery Deadlines & Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
        <div className="lg:col-span-3 bg-white dark:bg-gunmetal-900 border border-concrete-200 dark:border-gunmetal-800 rounded-md p-4 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-weld-500" />
              <h2 className="text-sm font-bold">Upcoming Delivery Deadlines</h2>
            </div>
            <button type="button" onClick={() => navigate('/jobs')} className="text-[11px] font-semibold text-weld-600 dark:text-weld-400 hover:underline">
              Manage Jobs
            </button>
          </div>
          <div className="divide-y divide-concrete-100 dark:divide-gunmetal-800">
            {metrics.dueSoonJobs.slice(0, 6).map(({ job, days }) => (
              <div key={job.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-weld-600 dark:text-weld-400">{job.refId}</span>
                    <PriorityBadge priority={job.priority} />
                    <span className="font-semibold truncate">{job.jobName}</span>
                  </div>
                  <div className="text-[11px] text-gunmetal-500 mt-0.5 truncate">
                    {clientMap[job.clientId]?.name ?? '—'} · {job.installationSite}
                  </div>
                </div>
                <div className="text-right shrink-0 flex items-center gap-2.5">
                  <StatusBadge label={job.stage} />
                  <div className="w-20 font-mono text-[11px]">
                    <div className={days < 0 ? 'text-rose-600 font-bold' : days <= 3 ? 'text-amber-600 font-bold' : 'text-gunmetal-600 dark:text-gunmetal-300'}>
                      {days < 0 ? `${Math.abs(days)}d late` : days === 0 ? 'Due today' : `In ${days}d`}
                    </div>
                    <div className="text-[10px] text-gunmetal-400">{formatDateDisplay(job.dueDate, settings.dateFormat)}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-2 bg-white dark:bg-gunmetal-900 border border-concrete-200 dark:border-gunmetal-800 rounded-md p-4 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold">Recent Workshop Activity</h2>
            {metrics.lowStockCount > 0 && (
              <button
                type="button"
                onClick={() => navigate('/materials')}
                className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-700 dark:text-amber-400 bg-amber-100 dark:bg-amber-950/50 px-2 py-0.5 rounded"
              >
                <AlertTriangle className="h-3 w-3" /> {metrics.lowStockCount} Low Stock
              </button>
            )}
          </div>
          <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
            {activityLog.slice(0, 8).map((act) => (
              <div key={act.id} className="border-l-2 border-weld-500/70 pl-3 py-0.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-bold text-[11px]">{act.refId}</span>
                  <span className="text-[10px] text-gunmetal-400 whitespace-nowrap">{formatDateTimeDisplay(act.timestamp)}</span>
                </div>
                <p className="text-[11px] text-gunmetal-600 dark:text-gunmetal-300">{act.summary}</p>
                <div className="text-[10px] text-gunmetal-400">{act.actorName} · {act.actorRole}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
