import { useMemo, useState } from 'react';
import { Download, FileSpreadsheet, Printer } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { PageHeader, StatCard } from '@/components/ui/EmptyState';
import { PrintHeader } from '@/components/ui/PrintHeader';
import { useWeldProStore } from '@/store/useWeldProStore';
import { calculateEstimateTotals } from '@/utils/calculations';
import { exportToCSV, exportToExcel, triggerPrint } from '@/utils/exportUtils';
import { daysUntil, formatINR, formatNumber } from '@/utils/formatters';

type ReportTab = 'quotes' | 'stages' | 'metal' | 'labour' | 'deadlines';

export function ReportsPage() {
  const { jobs, estimates, materials, fabricationTasks, staff, clients, activeBranchId } = useWeldProStore();
  const [tab, setTab] = useState<ReportTab>('quotes');

  const jobMap = useMemo(() => Object.fromEntries(jobs.map((j) => [j.id, j])), [jobs]);
  const staffMap = useMemo(() => Object.fromEntries(staff.map((s) => [s.id, s])), [staff]);
  const clientMap = useMemo(() => Object.fromEntries(clients.map((c) => [c.id, c])), [clients]);

  const branchJobs = useMemo(
    () => jobs.filter((j) => !j.archived && (activeBranchId === 'ALL' || j.branchId === activeBranchId)),
    [jobs, activeBranchId]
  );

  const reportData = useMemo(() => {
    if (tab === 'quotes') {
      const rows = estimates
        .filter((e) => !e.archived && ['Draft', 'Pending Review', 'Sent'].includes(e.status))
        .map((e) => {
          const t = calculateEstimateTotals(e);
          return {
            Ref: e.refId,
            Job: jobMap[e.jobId]?.jobName ?? e.jobId,
            Status: e.status,
            Finish: e.finish,
            'Labour Hrs': e.labourHours,
            'Total (INR)': t.grandTotal,
            _val: t.grandTotal,
            _label: e.refId,
          };
        });
      return {
        title: 'Quotes Pending Report',
        rows,
        kpiLabel: 'Total Pending Value',
        kpiValue: formatINR(rows.reduce((a, r) => a + r._val, 0)),
        chartKey: '_val',
        chartName: 'Quote Total (INR)',
      };
    }

    if (tab === 'stages') {
      const map: Record<string, number> = {};
      branchJobs.forEach((j) => {
        map[j.stage] = (map[j.stage] ?? 0) + 1;
      });
      const rows = Object.entries(map).map(([Stage, Count]) => ({ Stage, Count, _val: Count, _label: Stage }));
      return {
        title: 'Jobs by Stage Distribution',
        rows,
        kpiLabel: 'Active Jobs',
        kpiValue: String(branchJobs.length),
        chartKey: '_val',
        chartName: 'Job Count',
      };
    }

    if (tab === 'metal') {
      const rows = materials
        .filter((m) => !m.archived && (activeBranchId === 'ALL' || m.branchId === activeBranchId))
        .map((m) => ({
          SKU: m.metalSku,
          Grade: m.gradeLabel,
          Unit: m.unit,
          Available: m.available,
          Reserved: m.reserved,
          Offcuts: m.offcutQty,
          Scrap: m.scrap,
          Status: m.status,
          _val: m.available,
          _label: m.metalSku,
        }));
      return {
        title: 'Metal Usage & Inventory Report',
        rows,
        kpiLabel: 'Active SKUs',
        kpiValue: String(rows.length),
        chartKey: '_val',
        chartName: 'Available Qty',
      };
    }

    if (tab === 'labour') {
      const map: Record<string, { Worker: string; Planned: number; Actual: number; Tasks: number }> = {};
      fabricationTasks
        .filter((t) => !t.archived)
        .forEach((t) => {
          const w = staffMap[t.workerId]?.name ?? 'Unassigned';
          if (!map[w]) map[w] = { Worker: w, Planned: 0, Actual: 0, Tasks: 0 };
          map[w].Planned += t.plannedHours;
          map[w].Actual += t.actualHours;
          map[w].Tasks += 1;
        });
      const rows = Object.values(map).map((r) => ({ ...r, _val: r.Actual, _label: r.Worker.split(' ')[0] }));
      return {
        title: 'Labour Hours Utilisation',
        rows,
        kpiLabel: 'Total Actual Hours',
        kpiValue: `${formatNumber(rows.reduce((a, r) => a + r.Actual, 0))} h`,
        chartKey: '_val',
        chartName: 'Actual Hours',
      };
    }

    const rows = branchJobs
      .filter((j) => !['Handed Over', 'Cancelled'].includes(j.stage))
      .map((j) => {
        const d = daysUntil(j.dueDate);
        return {
          Ref: j.refId,
          Job: j.jobName,
          Client: clientMap[j.clientId]?.name ?? '—',
          Stage: j.stage,
          'Due Date': j.dueDate,
          'Days Left': d,
          _val: Math.max(0, d + 10),
          _label: j.refId,
        };
      })
      .sort((a, b) => a['Days Left'] - b['Days Left']);

    return {
      title: 'Delivery Deadlines Report',
      rows,
      kpiLabel: 'Overdue / Due ≤ 3d',
      kpiValue: String(rows.filter((r) => r['Days Left'] <= 3).length),
      chartKey: '_val',
      chartName: 'Horizon Index',
    };
  }, [tab, estimates, branchJobs, materials, fabricationTasks, jobMap, staffMap, clientMap, activeBranchId]);

  const cleanRows = reportData.rows.map((r) => {
    const copy: Record<string, string | number> = {};
    Object.entries(r).forEach(([k, v]) => {
      if (!k.startsWith('_')) copy[k] = v as string | number;
    });
    return copy;
  });

  const headers = cleanRows.length > 0 ? Object.keys(cleanRows[0]) : [];

  const tabs: { key: ReportTab; label: string }[] = [
    { key: 'quotes', label: 'Quotes Pending' },
    { key: 'stages', label: 'Jobs by Stage' },
    { key: 'metal', label: 'Metal Usage' },
    { key: 'labour', label: 'Labour Hours' },
    { key: 'deadlines', label: 'Delivery Deadlines' },
  ];

  return (
    <div className="space-y-4">
      <PrintHeader title={reportData.title} />
      <PageHeader
        title="Reports & Analytics"
        badge="Live Store"
        subtitle="Charts, tables, CSV, Excel & printouts share the exact same filtered dataset."
        actions={
          <>
            <button type="button" onClick={() => exportToCSV(`leo-weldpro-${tab}.csv`, cleanRows)} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-900">
              <Download className="h-3.5 w-3.5" /> CSV
            </button>
            <button type="button" onClick={() => exportToExcel(`leo-weldpro-${tab}.xlsx`, tab, cleanRows)} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-900">
              <FileSpreadsheet className="h-3.5 w-3.5" /> Excel
            </button>
            <button type="button" onClick={triggerPrint} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-900">
              <Printer className="h-3.5 w-3.5" /> Print
            </button>
          </>
        }
      />

      <div className="flex flex-wrap gap-2 no-print">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`px-3 py-1.5 text-xs font-bold rounded-md border ${
              tab === t.key ? 'bg-weld-500 text-white border-weld-500' : 'bg-white dark:bg-gunmetal-900 border-concrete-200 dark:border-gunmetal-800 hover:border-weld-400'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <StatCard label={reportData.kpiLabel} value={reportData.kpiValue} accent="weld" />
        <StatCard label="Rows Included" value={cleanRows.length} accent="gunmetal" />
        <StatCard label="Branch Scope" value={activeBranchId === 'ALL' ? 'All Yards' : activeBranchId} accent="sky" />
      </div>

      {reportData.rows.length > 0 && (
        <div className="bg-white dark:bg-gunmetal-900 border border-concrete-200 dark:border-gunmetal-800 rounded-md p-4 shadow-sm">
          <h3 className="text-xs font-bold uppercase tracking-wider text-gunmetal-500 mb-3">{reportData.title} — Chart</h3>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={reportData.rows} margin={{ top: 6, right: 8, left: -12, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#9ca3af33" />
                <XAxis dataKey="_label" tick={{ fontSize: 10 }} angle={-15} textAnchor="end" interval={0} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip contentStyle={{ fontSize: 12, borderRadius: 6 }} />
                <Bar dataKey={reportData.chartKey} name={reportData.chartName} fill="#f96810" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      <div className="bg-white dark:bg-gunmetal-900 border border-concrete-200 dark:border-gunmetal-800 rounded-md overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-concrete-50 dark:bg-gunmetal-950 border-b border-concrete-200 dark:border-gunmetal-800 text-[10px] uppercase tracking-wider text-gunmetal-500">
              <tr>
                {headers.map((h) => (
                  <th key={h} className="px-3 py-2.5 whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-concrete-100 dark:divide-gunmetal-800">
              {cleanRows.map((row, idx) => (
                <tr key={idx} className="hover:bg-concrete-50/70 dark:hover:bg-gunmetal-800/40">
                  {headers.map((h) => (
                    <td key={h} className="px-3 py-2 whitespace-nowrap font-mono text-[11px]">
                      {String(row[h] ?? '—')}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
