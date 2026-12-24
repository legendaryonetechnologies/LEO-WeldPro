import React, { useMemo, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  Boxes,
  Calculator,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Hammer,
  LayoutDashboard,
  Menu,
  Moon,
  ReceiptIndianRupee,
  Ruler,
  Search,
  Settings,
  ShieldAlert,
  Sun,
  X,
} from 'lucide-react';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { BRAND } from '@/data/dictionaries';
import { USER_ROLES, hasPermission } from '@/data/permissions';
import { useWeldProStore } from '@/store/useWeldProStore';
import type { ModuleKey } from '@/types/models';
import { cn, daysUntil } from '@/utils/formatters';

interface NavGroup {
  id: string;
  label: string;
  items: {
    key: ModuleKey;
    label: string;
    to: string;
    icon: React.ReactNode;
  }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    id: 'overview',
    label: 'Workspace',
    items: [
      { key: 'dashboard', label: 'Dashboard', to: '/', icon: <LayoutDashboard className="h-4 w-4 shrink-0" /> },
    ],
  },
  {
    id: 'preprod',
    label: 'Jobs & Costing',
    items: [
      { key: 'jobs', label: 'Jobs & Measurements', to: '/jobs', icon: <Ruler className="h-4 w-4 shrink-0" /> },
      { key: 'estimates', label: 'Estimate Builder', to: '/estimates', icon: <Calculator className="h-4 w-4 shrink-0" /> },
    ],
  },
  {
    id: 'shopfloor',
    label: 'Shopfloor & Stock',
    items: [
      { key: 'materials', label: 'Material Stock', to: '/materials', icon: <Boxes className="h-4 w-4 shrink-0" /> },
      { key: 'fabrication', label: 'Fabrication Queue', to: '/fabrication', icon: <Hammer className="h-4 w-4 shrink-0" /> },
      { key: 'quality', label: 'Quality & Installation', to: '/quality', icon: <ClipboardCheck className="h-4 w-4 shrink-0" /> },
    ],
  },
  {
    id: 'finance',
    label: 'Commercial & Admin',
    items: [
      { key: 'billing', label: 'Purchases & Billing', to: '/billing', icon: <ReceiptIndianRupee className="h-4 w-4 shrink-0" /> },
      { key: 'reports', label: 'Reports & Analytics', to: '/reports', icon: <BarChart3 className="h-4 w-4 shrink-0" /> },
      { key: 'settings', label: 'Settings', to: '/settings', icon: <Settings className="h-4 w-4 shrink-0" /> },
    ],
  },
];

const ROUTE_TITLES: Record<string, string> = {
  '/': 'Dashboard',
  '/jobs': 'Jobs & Measurements',
  '/estimates': 'Estimate Builder',
  '/materials': 'Material Stock',
  '/fabrication': 'Fabrication Queue',
  '/quality': 'Quality & Installation',
  '/billing': 'Purchases & Billing',
  '/reports': 'Reports & Analytics',
  '/settings': 'Settings',
};

export function AppShell({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({
    overview: true,
    preprod: true,
    shopfloor: true,
    finance: true,
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const location = useLocation();
  const navigate = useNavigate();

  const {
    activeRole,
    activeBranchId,
    branches,
    settings,
    jobs,
    estimates,
    materials,
    fabricationTasks,
    billingRecords,
    setActiveRole,
    setActiveBranch,
    toggleTheme,
  } = useWeldProStore();

  const notifications = useMemo(() => {
    const alerts: { id: string; title: string; detail: string; route: string; tone: 'amber' | 'rose' | 'sky' }[] = [];
    if (settings.notifications.lowStockAlerts) {
      materials
        .filter((m) => !m.archived && (m.status === 'Low Stock' || m.status === 'Depleted'))
        .forEach((m) =>
          alerts.push({
            id: `ls_${m.id}`,
            title: `${m.status}: ${m.metalSku}`,
            detail: `${m.available} ${m.unit} available (reorder at ${m.minReorder})`,
            route: '/materials',
            tone: m.status === 'Depleted' ? 'rose' : 'amber',
          })
        );
    }
    if (settings.notifications.reworkAlerts) {
      fabricationTasks
        .filter((t) => !t.archived && t.stage === 'Rework')
        .forEach((t) =>
          alerts.push({
            id: `rw_${t.id}`,
            title: `Rework Active: ${t.refId}`,
            detail: t.notes || 'Check rework bay assignment',
            route: '/fabrication',
            tone: 'rose',
          })
        );
    }
    jobs
      .filter((j) => !j.archived && !['Handed Over', 'Cancelled'].includes(j.stage))
      .forEach((j) => {
        const diff = daysUntil(j.dueDate);
        if (diff <= settings.notifications.dueSoonDays) {
          alerts.push({
            id: `due_${j.id}`,
            title: diff < 0 ? `Overdue: ${j.refId}` : `Due in ${diff}d: ${j.refId}`,
            detail: j.jobName,
            route: '/jobs',
            tone: diff < 0 ? 'rose' : 'amber',
          });
        }
      });
    if (settings.notifications.overdueBillingAlerts) {
      billingRecords
        .filter((b) => !b.archived && b.status === 'Overdue')
        .forEach((b) =>
          alerts.push({
            id: `ov_${b.id}`,
            title: `Overdue Billing: ${b.refId}`,
            detail: b.materials,
            route: '/billing',
            tone: 'rose',
          })
        );
    }
    return alerts;
  }, [materials, fabricationTasks, jobs, billingRecords, settings.notifications]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const hits: { label: string; sub: string; route: string; type: string }[] = [];
    jobs.forEach((j) => {
      if (`${j.refId} ${j.jobName} ${j.itemType} ${j.installationSite}`.toLowerCase().includes(q)) {
        hits.push({ label: `${j.refId} — ${j.jobName}`, sub: j.stage, route: '/jobs', type: 'Job' });
      }
    });
    estimates.forEach((e) => {
      if (`${e.refId} ${e.finish} ${e.status}`.toLowerCase().includes(q)) {
        hits.push({ label: `${e.refId} (${e.finish})`, sub: e.status, route: '/estimates', type: 'Estimate' });
      }
    });
    materials.forEach((m) => {
      if (`${m.refId} ${m.metalSku} ${m.gradeLabel} ${m.profile}`.toLowerCase().includes(q)) {
        hits.push({ label: `${m.metalSku} (${m.gradeLabel})`, sub: `${m.available} ${m.unit} avail`, route: '/materials', type: 'Material' });
      }
    });
    billingRecords.forEach((b) => {
      if (`${b.refId} ${b.materials} ${b.clientInvoiceRef}`.toLowerCase().includes(q)) {
        hits.push({ label: `${b.refId} — ${b.recordType}`, sub: b.status, route: '/billing', type: 'Billing' });
      }
    });
    return hits.slice(0, 8);
  }, [searchQuery, jobs, estimates, materials, billingRecords]);

  const pageTitle = ROUTE_TITLES[location.pathname] ?? 'LEO WeldPro';

  const sidebarContent = (isMobile = false) => (
    <div className="flex flex-col h-full bg-gunmetal-950 text-gunmetal-200 border-r border-gunmetal-800">
      {/* Brand header */}
      <div className="h-14 px-3.5 flex items-center justify-between border-b border-gunmetal-800 shrink-0">
        <BrandLogo compact={collapsed && !isMobile} />
        {isMobile ? (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation menu"
            className="p-1.5 rounded text-gunmetal-400 hover:text-white hover:bg-gunmetal-800"
          >
            <X className="h-4 w-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="p-1 rounded text-gunmetal-400 hover:text-white hover:bg-gunmetal-800 hidden lg:flex"
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        )}
      </div>

      {/* Navigation groups */}
      <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-4" aria-label="Main navigation">
        {NAV_GROUPS.map((group) => {
          const visibleItems = group.items.filter((item) =>
            hasPermission(settings.permissions, activeRole, item.key, 'view')
          );
          if (visibleItems.length === 0) return null;
          const isOpen = expandedGroups[group.id] ?? true;

          return (
            <div key={group.id}>
              {(!collapsed || isMobile) && (
                <button
                  type="button"
                  onClick={() => setExpandedGroups((g) => ({ ...g, [group.id]: !isOpen }))}
                  className="w-full flex items-center justify-between px-2 pb-1 text-[10px] font-bold uppercase tracking-widest text-gunmetal-400 hover:text-gunmetal-200"
                >
                  <span>{group.label}</span>
                  <ChevronDown className={cn('h-3 w-3 transition-transform', !isOpen && '-rotate-90')} />
                </button>
              )}
              {(isOpen || (collapsed && !isMobile)) && (
                <ul className="space-y-0.5">
                  {visibleItems.map((item) => (
                    <li key={item.key}>
                      <NavLink
                        to={item.to}
                        end={item.to === '/'}
                        onClick={() => isMobile && setMobileOpen(false)}
                        title={collapsed && !isMobile ? item.label : undefined}
                        className={({ isActive }) =>
                          cn(
                            'flex items-center gap-2.5 px-2.5 py-2 rounded-md text-xs font-semibold transition border-l-2',
                            isActive
                              ? 'bg-weld-500/15 text-weld-400 border-weld-500'
                              : 'text-gunmetal-300 border-transparent hover:bg-gunmetal-800/80 hover:text-white'
                          )
                        }
                      >
                        {item.icon}
                        {(!collapsed || isMobile) && <span className="truncate">{item.label}</span>}
                      </NavLink>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </nav>

      {/* Footer note */}
      {(!collapsed || isMobile) && (
        <div className="p-3 border-t border-gunmetal-800 text-[10px] text-gunmetal-400 space-y-1">
          <div className="flex items-center gap-1.5 text-weld-400 font-semibold">
            <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
            <span>Local Demo Session</span>
          </div>
          <p className="leading-snug text-gunmetal-500">
            Fictional data stored in browser only. No backend or real certifications.
          </p>
          <a
            href={BRAND.website}
            target="_blank"
            rel="noreferrer"
            className="inline-block text-gunmetal-400 hover:text-weld-400 underline underline-offset-2"
          >
            {BRAND.tagline}
          </a>
        </div>
      )}
    </div>
  );

  return (
    <div className={cn('min-h-screen flex bg-concrete-100 dark:bg-gunmetal-950 text-gunmetal-900 dark:text-gunmetal-100')}>
      {/* Desktop sidebar */}
      <aside
        className={cn(
          'hidden lg:block shrink-0 transition-all duration-200 no-print',
          collapsed ? 'w-16' : 'w-60'
        )}
      >
        <div className="sticky top-0 h-screen">{sidebarContent(false)}</div>
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div className="fixed inset-0 bg-gunmetal-950/60" onClick={() => setMobileOpen(false)} />
          <aside className="relative w-64 max-w-[85vw] h-full z-10">{sidebarContent(true)}</aside>
        </div>
      )}

      {/* Main area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Header */}
        <header className="sticky top-0 z-30 h-14 bg-white dark:bg-gunmetal-900 border-b border-concrete-200 dark:border-gunmetal-800 px-3 sm:px-5 flex items-center justify-between gap-3 no-print">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-1.5 rounded hover:bg-concrete-100 dark:hover:bg-gunmetal-800"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] text-gunmetal-500 dark:text-gunmetal-400">
                <span className="font-semibold text-weld-600 dark:text-weld-400">{BRAND.product}</span>
                <span>/</span>
                <span className="truncate font-medium text-gunmetal-800 dark:text-gunmetal-200">{pageTitle}</span>
              </div>
            </div>
          </div>

          {/* Global search */}
          <div className="relative hidden md:block flex-1 max-w-md">
            <Search className="h-3.5 w-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-gunmetal-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
              placeholder="Search jobs, SKUs, estimates, invoices..."
              aria-label="Global search"
              className="w-full h-8 pl-8 pr-3 text-xs rounded-md bg-concrete-100 dark:bg-gunmetal-950 border border-concrete-200 dark:border-gunmetal-800 focus:outline-none focus:border-weld-500"
            />
            {searchFocused && searchQuery.trim().length > 0 && (
              <div className="absolute left-0 right-0 top-9 bg-white dark:bg-gunmetal-900 border border-concrete-300 dark:border-gunmetal-700 rounded-md shadow-xl z-40 overflow-hidden">
                {searchResults.length === 0 ? (
                  <div className="px-3 py-3 text-xs text-gunmetal-500">No matching records found.</div>
                ) : (
                  <ul>
                    {searchResults.map((hit, idx) => (
                      <li key={idx}>
                        <button
                          type="button"
                          onMouseDown={() => {
                            navigate(hit.route);
                            setSearchQuery('');
                          }}
                          className="w-full text-left px-3 py-2 hover:bg-concrete-100 dark:hover:bg-gunmetal-800 flex items-center justify-between gap-2 border-b last:border-b-0 border-concrete-100 dark:border-gunmetal-800"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-semibold truncate">{hit.label}</div>
                            <div className="text-[10px] text-gunmetal-500">{hit.sub}</div>
                          </div>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-gunmetal-100 dark:bg-gunmetal-800 font-semibold shrink-0">
                            {hit.type}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          {/* Right controls */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Branch selector */}
            <select
              value={activeBranchId}
              onChange={(e) => setActiveBranch(e.target.value)}
              aria-label="Filter by branch"
              className="hidden xl:block h-8 px-2 text-[11px] font-medium rounded-md border border-concrete-200 dark:border-gunmetal-700 bg-concrete-50 dark:bg-gunmetal-950 focus:outline-none focus:border-weld-500"
            >
              <option value="ALL">All Yards ({branches.length})</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>

            {/* Role switcher */}
            <select
              value={activeRole}
              onChange={(e) => setActiveRole(e.target.value as typeof activeRole)}
              aria-label="Switch demo role"
              title="Simulated frontend demo role switcher"
              className="h-8 px-2 text-[11px] font-semibold rounded-md border border-weld-300 dark:border-weld-700/70 bg-weld-50 dark:bg-weld-950/40 text-weld-800 dark:text-weld-300 focus:outline-none focus:border-weld-500"
            >
              {USER_ROLES.map((r) => (
                <option key={r} value={r}>
                  Demo: {r}
                </option>
              ))}
            </select>

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                aria-label="Open notifications"
                className="relative p-1.5 rounded-md hover:bg-concrete-100 dark:hover:bg-gunmetal-800 text-gunmetal-600 dark:text-gunmetal-300"
              >
                <Bell className="h-4 w-4" />
                {notifications.length > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-weld-500 text-white text-[10px] font-bold flex items-center justify-center">
                    {notifications.length > 9 ? '9+' : notifications.length}
                  </span>
                )}
              </button>
              {notifOpen && (
                <>
                  <div className="fixed inset-0 z-30" onClick={() => setNotifOpen(false)} />
                  <div className="absolute right-0 top-10 w-80 max-w-[90vw] bg-white dark:bg-gunmetal-900 border border-concrete-300 dark:border-gunmetal-700 rounded-lg shadow-xl z-40 overflow-hidden">
                    <div className="px-3.5 py-2.5 border-b border-concrete-200 dark:border-gunmetal-800 flex items-center justify-between">
                      <span className="text-xs font-bold">Operational Alerts ({notifications.length})</span>
                      <button
                        type="button"
                        onClick={() => setNotifOpen(false)}
                        className="text-[11px] text-gunmetal-500 hover:text-gunmetal-900 dark:hover:text-white"
                      >
                        Close
                      </button>
                    </div>
                    <div className="max-h-72 overflow-y-auto">
                      {notifications.length === 0 ? (
                        <div className="p-4 text-xs text-gunmetal-500 text-center">No active alerts.</div>
                      ) : (
                        notifications.map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => {
                              navigate(n.route);
                              setNotifOpen(false);
                            }}
                            className="w-full text-left px-3.5 py-2.5 hover:bg-concrete-50 dark:hover:bg-gunmetal-800 border-b last:border-b-0 border-concrete-100 dark:border-gunmetal-800"
                          >
                            <div className="flex items-center gap-2">
                              <span
                                className={cn(
                                  'h-2 w-2 rounded-full shrink-0',
                                  n.tone === 'rose' ? 'bg-rose-500' : n.tone === 'amber' ? 'bg-amber-500' : 'bg-sky-500'
                                )}
                              />
                              <span className="text-xs font-semibold truncate">{n.title}</span>
                            </div>
                            <p className="text-[11px] text-gunmetal-500 dark:text-gunmetal-400 pl-4 mt-0.5 truncate">
                              {n.detail}
                            </p>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Theme toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="p-1.5 rounded-md hover:bg-concrete-100 dark:hover:bg-gunmetal-800 text-gunmetal-600 dark:text-gunmetal-300"
            >
              {settings.theme === 'dark' ? <Sun className="h-4 w-4 text-weld-400" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        {/* Page Content */}
        <main className={cn('flex-1 p-4 sm:p-5 lg:p-6 max-w-[1600px] w-full mx-auto', settings.compactMode && 'text-[13px]')}>
          {children}
        </main>
      </div>
    </div>
  );
}
