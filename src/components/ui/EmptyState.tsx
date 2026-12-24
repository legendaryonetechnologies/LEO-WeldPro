import React from 'react';
import { FolderOpen } from 'lucide-react';

interface EmptyStateProps {
  title: string;
  description: string;
  action?: React.ReactNode;
}

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-12 px-4 text-center border border-dashed border-concrete-300 dark:border-gunmetal-700 rounded-lg bg-concrete-50/70 dark:bg-gunmetal-900/40">
      <FolderOpen className="h-8 w-8 text-concrete-400 dark:text-gunmetal-500 mb-2" />
      <h3 className="text-sm font-bold text-gunmetal-800 dark:text-gunmetal-200">{title}</h3>
      <p className="text-xs text-gunmetal-500 dark:text-gunmetal-400 mt-1 max-w-sm">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

interface StatCardProps {
  label: string;
  value: string | number;
  subtext?: string;
  accent?: 'weld' | 'gunmetal' | 'emerald' | 'amber' | 'rose' | 'sky';
  icon?: React.ReactNode;
  onClick?: () => void;
}

export function StatCard({ label, value, subtext, accent = 'gunmetal', icon, onClick }: StatCardProps) {
  const barColors = {
    weld: 'border-t-weld-500',
    gunmetal: 'border-t-gunmetal-700 dark:border-t-gunmetal-400',
    emerald: 'border-t-emerald-500',
    amber: 'border-t-amber-500',
    rose: 'border-t-rose-500',
    sky: 'border-t-sky-500',
  };
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`text-left w-full bg-white dark:bg-gunmetal-900 border border-concrete-200 dark:border-gunmetal-800 border-t-2 ${barColors[accent]} rounded-md px-4 py-3 shadow-sm transition ${
        onClick ? 'hover:border-weld-400 dark:hover:border-weld-500 hover:shadow cursor-pointer' : ''
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-gunmetal-500 dark:text-gunmetal-400">
          {label}
        </span>
        {icon && <span className="text-gunmetal-400 dark:text-gunmetal-500">{icon}</span>}
      </div>
      <div className="text-2xl font-extrabold font-mono text-gunmetal-900 dark:text-white mt-1 tracking-tight">
        {value}
      </div>
      {subtext && <div className="text-[11px] text-gunmetal-500 dark:text-gunmetal-400 mt-1">{subtext}</div>}
    </Tag>
  );
}

interface PageHeaderProps {
  title: string;
  subtitle: string;
  badge?: string;
  actions?: React.ReactNode;
}

export function PageHeader({ title, subtitle, badge, actions }: PageHeaderProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-5">
      <div>
        <div className="flex items-center gap-2">
          <h1 className="text-xl font-extrabold tracking-tight text-gunmetal-900 dark:text-white">{title}</h1>
          {badge && (
            <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded bg-gunmetal-800 text-weld-400">
              {badge}
            </span>
          )}
        </div>
        <p className="text-xs text-gunmetal-500 dark:text-gunmetal-400 mt-0.5">{subtitle}</p>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 no-print">{actions}</div>}
    </div>
  );
}
