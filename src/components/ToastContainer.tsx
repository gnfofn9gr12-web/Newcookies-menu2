import { CheckCircle2, Info, XCircle } from 'lucide-react';

export interface ToastItem {
  id: number;
  message: string;
  type: 'success' | 'error' | 'info';
}

interface ToastContainerProps {
  toasts: ToastItem[];
}

export function ToastContainer({ toasts }: ToastContainerProps) {
  if (!toasts.length) return null;

  return (
    <div
      id="toast-container"
      className="fixed top-20 left-4 right-4 sm:right-5 sm:left-auto z-[70] flex flex-col gap-2 max-w-sm pointer-events-none"
    >
      {toasts.map((toast) => {
        const bg =
          toast.type === 'error'
            ? 'bg-red-700 border-red-400/50'
            : toast.type === 'info'
              ? 'bg-brandPurple-dark border-brandGold/50'
              : 'bg-brandPurple-deep border-brandGold/70';

        return (
          <div
            key={toast.id}
            className={`${bg} border text-white px-4 py-3 rounded-2xl shadow-2xl text-xs sm:text-sm font-bold flex items-center gap-2.5 pointer-events-auto`}
          >
            {toast.type === 'error' ? (
              <XCircle className="w-4 h-4 text-red-200 shrink-0" />
            ) : toast.type === 'info' ? (
              <Info className="w-4 h-4 text-brandGold shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-brandGold shrink-0" />
            )}
            <span className="leading-snug">{toast.message}</span>
          </div>
        );
      })}
    </div>
  );
}
