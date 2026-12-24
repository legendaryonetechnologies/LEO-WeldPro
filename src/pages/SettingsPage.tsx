import { useState } from 'react';
import { Download, RotateCcw, Save, ShieldCheck, Upload } from 'lucide-react';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { PageHeader } from '@/components/ui/EmptyState';
import { USER_ROLES } from '@/data/permissions';
import { useToastStore } from '@/store/useToastStore';
import { useWeldProStore } from '@/store/useWeldProStore';
import type { WeldProState } from '@/types/models';
import { exportJSONBackup } from '@/utils/exportUtils';
import { formatDateTimeDisplay } from '@/utils/formatters';

export function SettingsPage() {
  const toast = useToastStore((s) => s.push);
  const store = useWeldProStore();
  const { settings, updateSettings, branches, activityLog, restoreFromBackup, resetDemoData } = store;

  const [businessName, setBusinessName] = useState(settings.businessName);
  const [phone, setPhone] = useState(settings.phone);
  const [address, setAddress] = useState(settings.address);
  const [city, setCity] = useState(settings.city);
  const [defaultTaxRate, setDefaultTaxRate] = useState(String(settings.defaultTaxRate));
  const [defaultLabourRate, setDefaultLabourRate] = useState(String(settings.defaultLabourRate));
  const [defaultReorderThreshold, setDefaultReorderThreshold] = useState(String(settings.defaultReorderThreshold));
  const [operatingHours, setOperatingHours] = useState(settings.operatingHours);
  const [dateFormat, setDateFormat] = useState(settings.dateFormat);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings({
      businessName: businessName.trim() || settings.businessName,
      phone: phone.trim(),
      address: address.trim(),
      city: city.trim(),
      defaultTaxRate: Math.max(0, Math.min(100, Number(defaultTaxRate) || 0)),
      defaultLabourRate: Math.max(0, Number(defaultLabourRate) || 0),
      defaultReorderThreshold: Math.max(0, Number(defaultReorderThreshold) || 0),
      operatingHours: operatingHours.trim(),
      dateFormat,
    });
    toast({ variant: 'success', title: 'Settings saved', message: 'Changes applied to forms, print headers & calculations.' });
  };

  const handleRestoreFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const candidate = (parsed.data ?? parsed) as WeldProState;
        const res = restoreFromBackup(candidate);
        if (res.ok) {
          toast({ variant: 'success', title: 'Backup restored', message: 'Local demo state restored from JSON.' });
        } else {
          toast({ variant: 'error', title: 'Invalid backup', message: res.error });
        }
      } catch {
        toast({ variant: 'error', title: 'Parse error', message: 'Could not parse JSON backup file.' });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Settings & Data Management"
        badge="Demo Config"
        subtitle="Business profile, default rates, demo role permissions matrix, JSON backup/restore & reset."
      />

      <form onSubmit={handleSave} className="bg-white dark:bg-gunmetal-900 border border-concrete-200 dark:border-gunmetal-800 rounded-md p-5 shadow-sm space-y-4">
        <h2 className="text-sm font-bold border-b border-concrete-200 dark:border-gunmetal-800 pb-2">
          Workshop Profile & Default Policies
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 text-xs">
          <div className="sm:col-span-2">
            <label className="block text-[11px] font-semibold mb-1">Business Name (shown on printouts)</label>
            <input type="text" value={businessName} onChange={(e) => setBusinessName(e.target.value)} className="w-full h-9 px-3 rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950" />
          </div>
          <div>
            <label className="block text-[11px] font-semibold mb-1">Phone</label>
            <input type="text" value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full h-9 px-3 rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950" />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-[11px] font-semibold mb-1">Address</label>
            <input type="text" value={address} onChange={(e) => setAddress(e.target.value)} className="w-full h-9 px-3 rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950" />
          </div>
          <div>
            <label className="block text-[11px] font-semibold mb-1">City</label>
            <input type="text" value={city} onChange={(e) => setCity(e.target.value)} className="w-full h-9 px-3 rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950" />
          </div>
          <div>
            <label className="block text-[11px] font-semibold mb-1">Default Demo Tax %</label>
            <input type="number" step="any" min="0" max="100" value={defaultTaxRate} onChange={(e) => setDefaultTaxRate(e.target.value)} className="w-full h-9 px-3 font-mono rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950" />
          </div>
          <div>
            <label className="block text-[11px] font-semibold mb-1">Default Labour Rate (₹/hr)</label>
            <input type="number" step="any" min="0" value={defaultLabourRate} onChange={(e) => setDefaultLabourRate(e.target.value)} className="w-full h-9 px-3 font-mono rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950" />
          </div>
          <div>
            <label className="block text-[11px] font-semibold mb-1">Default Stock Reorder Threshold</label>
            <input type="number" step="any" min="0" value={defaultReorderThreshold} onChange={(e) => setDefaultReorderThreshold(e.target.value)} className="w-full h-9 px-3 font-mono rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950" />
          </div>
          <div>
            <label className="block text-[11px] font-semibold mb-1">Operating Hours</label>
            <input type="text" value={operatingHours} onChange={(e) => setOperatingHours(e.target.value)} className="w-full h-9 px-3 rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950" />
          </div>
          <div>
            <label className="block text-[11px] font-semibold mb-1">Date Format</label>
            <select value={dateFormat} onChange={(e) => setDateFormat(e.target.value as typeof dateFormat)} className="w-full h-9 px-2.5 rounded border border-concrete-300 dark:border-gunmetal-700 bg-white dark:bg-gunmetal-950">
              <option value="dd MMM yyyy">24 Dec 2026</option>
              <option value="dd/MM/yyyy">24/12/2026</option>
              <option value="yyyy-MM-dd">2026-12-24</option>
            </select>
          </div>
          <div className="flex items-end gap-4 pb-1">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.theme === 'dark'}
                onChange={(e) => updateSettings({ theme: e.target.checked ? 'dark' : 'light' })}
                className="accent-weld-500"
              />
              <span className="font-semibold">Dark Mode</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.compactMode}
                onChange={(e) => updateSettings({ compactMode: e.target.checked })}
                className="accent-weld-500"
              />
              <span className="font-semibold">Compact UI</span>
            </label>
          </div>
        </div>
        <div className="pt-2">
          <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-md bg-weld-500 text-white hover:bg-weld-600">
            <Save className="h-3.5 w-3.5" /> Save Settings
          </button>
        </div>
      </form>

      {/* Branches + Backup */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white dark:bg-gunmetal-900 border border-concrete-200 dark:border-gunmetal-800 rounded-md p-4 shadow-sm">
          <h2 className="text-sm font-bold mb-3">Workshop Yards / Branches</h2>
          <div className="space-y-2 text-xs">
            {branches.map((b) => (
              <div key={b.id} className="p-2.5 rounded border border-concrete-200 dark:border-gunmetal-800 bg-concrete-50 dark:bg-gunmetal-950">
                <div className="font-bold">{b.name} <span className="font-mono text-[10px] text-weld-600 ml-1">{b.code}</span></div>
                <div className="text-[11px] text-gunmetal-500">{b.address}, {b.city} · {b.phone}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white dark:bg-gunmetal-900 border border-concrete-200 dark:border-gunmetal-800 rounded-md p-4 shadow-sm space-y-3">
          <h2 className="text-sm font-bold">JSON Backup, Restore & Demo Reset</h2>
          <p className="text-xs text-gunmetal-500">All data lives locally in your browser. Export a snapshot or reset to the realistic Tamil Nadu seed dataset.</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                exportJSONBackup(store);
                toast({ variant: 'success', title: 'Backup downloaded', message: 'Saved JSON snapshot locally.' });
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded border border-concrete-300 dark:border-gunmetal-700 hover:bg-concrete-100 dark:hover:bg-gunmetal-800"
            >
              <Download className="h-3.5 w-3.5" /> Export JSON Backup
            </button>
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded border border-concrete-300 dark:border-gunmetal-700 hover:bg-concrete-100 dark:hover:bg-gunmetal-800 cursor-pointer">
              <Upload className="h-3.5 w-3.5" /> Restore JSON Backup
              <input type="file" accept="application/json" onChange={handleRestoreFile} className="hidden" />
            </label>
            <button
              type="button"
              onClick={() => setResetConfirmOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded bg-rose-600 text-white hover:bg-rose-700"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reset Demo Data
            </button>
          </div>
        </div>
      </div>

      {/* Role Permissions Matrix */}
      <div className="bg-white dark:bg-gunmetal-900 border border-concrete-200 dark:border-gunmetal-800 rounded-md p-4 shadow-sm">
        <div className="flex items-center gap-2 mb-2">
          <ShieldCheck className="h-4 w-4 text-weld-500" />
          <h2 className="text-sm font-bold">Simulated Role Permissions Matrix (Frontend Demo Only)</h2>
        </div>
        <p className="text-[11px] text-gunmetal-500 mb-3">
          These controls simulate persona-based visibility in the browser and are NOT production-grade authentication or security.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[11px]">
            <thead className="bg-concrete-50 dark:bg-gunmetal-950 border-b border-concrete-200 dark:border-gunmetal-800">
              <tr>
                <th className="px-2.5 py-2">Persona</th>
                <th className="px-2.5 py-2">Jobs</th>
                <th className="px-2.5 py-2">Estimates</th>
                <th className="px-2.5 py-2">Materials</th>
                <th className="px-2.5 py-2">Fabrication</th>
                <th className="px-2.5 py-2">Quality</th>
                <th className="px-2.5 py-2">Billing</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-concrete-100 dark:divide-gunmetal-800">
              {USER_ROLES.map((role) => (
                <tr key={role}>
                  <td className="px-2.5 py-2 font-bold whitespace-nowrap">{role}</td>
                  {(['jobs', 'estimates', 'materials', 'fabrication', 'quality', 'billing'] as const).map((mod) => (
                    <td key={mod} className="px-2.5 py-2 text-gunmetal-600 dark:text-gunmetal-400">
                      {settings.permissions[role]?.[mod]?.join(', ') || 'No access'}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Activity Log */}
      <div className="bg-white dark:bg-gunmetal-900 border border-concrete-200 dark:border-gunmetal-800 rounded-md p-4 shadow-sm">
        <h2 className="text-sm font-bold mb-3">Recent Activity Log ({activityLog.length})</h2>
        <div className="max-h-56 overflow-y-auto divide-y divide-concrete-100 dark:divide-gunmetal-800 text-xs">
          {activityLog.slice(0, 20).map((a) => (
            <div key={a.id} className="py-1.5 flex items-center justify-between gap-2">
              <div className="min-w-0 truncate">
                <span className="font-mono font-bold text-weld-600 dark:text-weld-400 mr-2">{a.refId}</span>
                <span>{a.summary}</span>
              </div>
              <span className="text-[10px] text-gunmetal-400 whitespace-nowrap">{a.actorRole} · {formatDateTimeDisplay(a.timestamp)}</span>
            </div>
          ))}
        </div>
      </div>

      <ConfirmDialog
        open={resetConfirmOpen}
        onClose={() => setResetConfirmOpen(false)}
        onConfirm={() => {
          resetDemoData();
          toast({ variant: 'info', title: 'Demo data reset', message: 'Restored fresh initial Tamil Nadu seed dataset.' });
        }}
        title="Reset all demo data?"
        description="This will overwrite your local browser edits and restore the initial fictional seed records for LEO WeldPro."
        confirmLabel="Reset Data"
        danger
      />
    </div>
  );
}
