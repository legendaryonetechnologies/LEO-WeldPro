import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { cn } from '@/utils/formatters';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export function Modal({ open, onClose, title, subtitle, size = 'lg', children, footer }: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const widths = {
    sm: 'max-w-md',
    md: 'max-w-xl',
    lg: 'max-w-2xl',
    xl: 'max-w-4xl',
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 no-print" role="dialog" aria-modal="true" aria-label={title}>
      <div className="fixed inset-0 bg-gunmetal-950/60 backdrop-blur-[1px]" onClick={onClose} />
      <div
        className={cn(
          'relative w-full bg-white dark:bg-gunmetal-900 border border-concrete-300 dark:border-gunmetal-700 rounded-lg shadow-2xl flex flex-col max-h-[90vh]',
          widths[size]
        )}
      >
        <div className="flex items-start justify-between px-5 py-4 border-b border-concrete-200 dark:border-gunmetal-800">
          <div>
            <h2 className="text-base font-bold text-gunmetal-900 dark:text-white">{title}</h2>
            {subtitle && <p className="text-xs text-gunmetal-500 dark:text-gunmetal-400 mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="p-1.5 rounded hover:bg-concrete-100 dark:hover:bg-gunmetal-800 text-gunmetal-500 hover:text-gunmetal-900 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="px-5 py-4 overflow-y-auto flex-1">{children}</div>
        {footer && (
          <div className="px-5 py-3 border-t border-concrete-200 dark:border-gunmetal-800 bg-concrete-50 dark:bg-gunmetal-950/50 rounded-b-lg flex items-center justify-end gap-2">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

interface DrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  headerActions?: React.ReactNode;
}

export function Drawer({ open, onClose, title, subtitle, children, headerActions }: DrawerProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end no-print" role="dialog" aria-modal="true" aria-label={title}>
      <div className="fixed inset-0 bg-gunmetal-950/50" onClick={onClose} />
      <div className="relative w-full max-w-2xl bg-white dark:bg-gunmetal-900 border-l border-concrete-300 dark:border-gunmetal-700 h-full shadow-2xl flex flex-col">
        <div className="flex items-start justify-between px-5 py-4 border-b border-concrete-200 dark:border-gunmetal-800 bg-concrete-50 dark:bg-gunmetal-950/60">
          <div className="min-w-0 pr-3">
            <h2 className="text-base font-bold text-gunmetal-900 dark:text-white truncate">{title}</h2>
            {subtitle && <p className="text-xs text-gunmetal-500 dark:text-gunmetal-400 mt-0.5 truncate">{subtitle}</p>}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {headerActions}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close drawer"
              className="p-1.5 rounded hover:bg-concrete-200 dark:hover:bg-gunmetal-800 text-gunmetal-500 hover:text-gunmetal-900 dark:hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
      </div>
    </div>
  );
}
