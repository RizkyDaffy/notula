import type { ToastMessage } from '../../types/notula';

interface ToastProps {
  toast: ToastMessage | null;
  visible: boolean;
  onDismiss: () => void;
}

export function Toast({ toast, visible, onDismiss }: ToastProps) {
  return (
    <div
      id="toast"
      className={visible && toast ? 'show' : undefined}
      role="status"
      aria-live="polite"
    >
      {toast ? (
        <>
          <span className="toast-text">{toast.text}</span>
          {toast.actionLabel && toast.onAction ? (
            <button
              type="button"
              className="toast-action"
              onClick={() => {
                const action = toast.onAction;
                onDismiss();
                action?.();
              }}
            >
              {toast.actionLabel}
            </button>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
