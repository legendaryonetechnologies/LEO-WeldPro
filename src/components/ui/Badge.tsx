import { STAGE_BADGE_CLASSES } from '@/data/dictionaries';
import { cn } from '@/utils/formatters';

interface BadgeProps {
  label: string;
  className?: string;
}

export function StatusBadge({ label, className }: BadgeProps) {
  const style =
    STAGE_BADGE_CLASSES[label] ??
    'bg-concrete-200 text-gunmetal-700 dark:bg-gunmetal-800 dark:text-gunmetal-300';
  return (
    <span
      className={cn(
        'inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold tracking-wide whitespace-nowrap',
        style,
        className
      )}
    >
      {label}
    </span>
  );
}

export function PriorityBadge({ priority }: { priority: 'Low' | 'Normal' | 'High' | 'Urgent' }) {
  const map = {
    Low: 'bg-concrete-200 text-gunmetal-700 dark:bg-gunmetal-800 dark:text-gunmetal-300',
    Normal: 'bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300',
    High: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
    Urgent: 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300',
  };
  return (
    <span className={cn('inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider', map[priority])}>
      {priority}
    </span>
  );
}
