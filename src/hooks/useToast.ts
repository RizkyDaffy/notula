import { useCallback, useEffect, useRef, useState } from 'react';
import type { ToastMessage } from '../types/notula';

export function useToast() {
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [visible, setVisible] = useState(false);
  const timerRef = useRef<number | null>(null);
  const counterRef = useRef(0);

  const dismissToast = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setVisible(false);
  }, []);

  const showToast = useCallback(
    (text: string, actionLabel?: string, onAction?: () => void) => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      counterRef.current += 1;
      setToast({ id: counterRef.current, text, actionLabel, onAction });
      setVisible(true);
      timerRef.current = window.setTimeout(() => {
        setVisible(false);
        timerRef.current = null;
      }, actionLabel ? 4000 : 2400);
    },
    []
  );

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  return { toast, visible, showToast, dismissToast };
}
