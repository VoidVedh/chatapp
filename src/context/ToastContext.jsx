import { createContext, useCallback, useContext, useRef, useState } from 'react';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const idCounter = useRef(0);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const addToast = useCallback(
    ({ message, type = 'info', duration = 4500 }) => {
      idCounter.current += 1;
      const id = `toast-${idCounter.current}`;
      setToasts((prev) => [...prev.slice(-4), { id, message, type, duration }]);

      if (typeof document !== 'undefined' && typeof document.ariaNotify === 'function') {
        try {
          document.ariaNotify(message);
        } catch {
          // Ignore if ariaNotify is unsupported
        }
      }

      return id;
    },
    []
  );

  return (
    <ToastContext.Provider value={{ toasts, addToast, dismissToast }}>
      {children}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used inside ToastProvider');
  }
  return context;
}
