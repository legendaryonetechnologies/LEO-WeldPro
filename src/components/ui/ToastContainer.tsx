import { AlertCircle, CheckCircle2, Info, X, AlertTriangle } from 'lucide-react';
import { useToastStore } from '@/store/useToastStore';
import { cn } from '@/utils/formatters';

export function ToastContainer() {
  const toasts = useToastStore((s) => s.toasts);
  const dismiss = useToastStore((s) => s.dismiss);

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2 w-80 max-w-[calc(100vw-2rem)] no-print">
      {toasts.map((t) => {
        const iconMap = {
          success: <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />,
          error: <AlertCircle className="h-4 w-4 text-rose-500 shrink-0 mt-0.5" />,
          warning: <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />,
          info: <Info className="h-4 w-4 text-sky-500 shrink-0 mt-0.5" />,
        };
        const borderMap = {
          success: 'border-l-emerald-500',
          error: 'border-l-rose-500',
          warning: 'border-l-amber-500',
          info: 'border-l-sky-500',
        };
        return (
          <div
            key={t.id}
            role="status"
            className={cn(
              'flex items-start gap-2.5 p-3 rounded-md bg-white dark:bg-gunmetal-900 border border-concrete-200 dark:border-gunmetal-700 border-l-4 shadow-lg',
              borderMap[t.variant]
            )}
          >
            {iconMap[t.variant]}
            <div className="flex-1 min-w-0">
              <div className="text-xs font-bold text-gunmetal-900 dark:text-white">{t.title}</div>
              {t.message && <div className="text-[11px] text-gunmetal-600 dark:text-gunmetal-400 mt-0.5">{t.message}</div>}
            </div>
            <button
              type="button"
              onClick={() => dismiss(t.id)}
              aria-label="Dismiss notification"
              className="text-gunmetal-400 hover:text-gunmetal-700 dark:hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
