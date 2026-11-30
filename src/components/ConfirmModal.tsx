import { AlertTriangle } from 'lucide-react';

interface ConfirmModalProps {
  open: boolean;
  title: string;
  message: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmModal({ open, title, message, onConfirm, onCancel }: ConfirmModalProps) {
  if (!open) return null;

  return (
    <div
      id="confirm-modal"
      role="dialog"
      aria-modal="true"
      aria-label="تأكيد الإجراء"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 text-plumText"
    >
      <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl border-2 border-brandGold/40 text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center mx-auto">
          <AlertTriangle className="w-7 h-7" />
        </div>
        <h4 className="font-heading text-xl font-bold text-brandPurple">{title}</h4>
        <p className="text-sm text-plumText/80 leading-relaxed">{message}</p>
        <div className="flex items-center gap-2.5 pt-2">
          <button
            type="button"
            onClick={onConfirm}
            className="flex-1 bg-red-600 hover:bg-red-700 text-white font-bold py-2.5 rounded-xl text-sm transition-colors cursor-pointer"
          >
            تأكيد
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 bg-cream hover:bg-creamDark text-brandPurple font-bold py-2.5 rounded-xl text-sm border border-brandGold/30 transition-colors cursor-pointer"
          >
            إلغاء
          </button>
        </div>
      </div>
    </div>
  );
}
