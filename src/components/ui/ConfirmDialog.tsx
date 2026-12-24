import { Modal } from '@/components/ui/Modal';

interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmLabel?: string;
  danger?: boolean;
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirm',
  danger = false,
}: ConfirmDialogProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 text-xs font-semibold rounded border border-concrete-300 dark:border-gunmetal-700 hover:bg-concrete-100 dark:hover:bg-gunmetal-800"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onConfirm();
              onClose();
            }}
            className={
              danger
                ? 'px-3.5 py-1.5 text-xs font-semibold rounded bg-rose-600 text-white hover:bg-rose-700'
                : 'px-3.5 py-1.5 text-xs font-semibold rounded bg-weld-500 text-white hover:bg-weld-600'
            }
          >
            {confirmLabel}
          </button>
        </>
      }
    >
      <p className="text-sm text-gunmetal-700 dark:text-gunmetal-300 leading-relaxed">{description}</p>
    </Modal>
  );
}
