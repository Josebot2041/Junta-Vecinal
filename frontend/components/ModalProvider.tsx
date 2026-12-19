"use client";

import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from "react";

export type AlertType = "info" | "success" | "warning" | "error" | "permission";

export interface AlertOptions {
  title?: string;
  message: string;
  type?: AlertType;
  confirmText?: string;
}

export interface ConfirmOptions {
  title?: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  danger?: boolean;
}

interface ModalState {
  open: boolean;
  mode: "alert" | "confirm";
  type: AlertType;
  title: string;
  message: string;
  confirmText: string;
  cancelText: string;
  danger: boolean;
}

interface ModalContextValue {
  showAlert: (opts: AlertOptions | string) => Promise<void>;
  showConfirm: (opts: ConfirmOptions | string) => Promise<boolean>;
}

const ModalContext = createContext<ModalContextValue | null>(null);

declare global {
  interface Window {
    __showAlertModal?: (opts: AlertOptions | string) => void;
  }
}

export function useModal(): ModalContextValue {
  const ctx = useContext(ModalContext);
  if (!ctx) {
    throw new Error("useModal debe usarse dentro de ModalProvider");
  }
  return ctx;
}

const TYPE_STYLES: Record<
  AlertType,
  { icon: string; bg: string; text: string; defaultTitle: string }
> = {
  info: {
    icon: "info",
    bg: "bg-[#dde1ff]",
    text: "text-[#00288e]",
    defaultTitle: "Aviso",
  },
  success: {
    icon: "check_circle",
    bg: "bg-[#6cf8bb]/60",
    text: "text-[#005236]",
    defaultTitle: "Operación exitosa",
  },
  warning: {
    icon: "warning",
    bg: "bg-amber-100",
    text: "text-amber-800",
    defaultTitle: "Atención",
  },
  error: {
    icon: "error",
    bg: "bg-[#ffdad6]",
    text: "text-[#93000a]",
    defaultTitle: "Ocurrió un error",
  },
  permission: {
    icon: "lock",
    bg: "bg-[#ffdad6]",
    text: "text-[#93000a]",
    defaultTitle: "Sin permiso",
  },
};

export default function ModalProvider({ children }: { children: React.ReactNode }) {
  const [modal, setModal] = useState<ModalState>({
    open: false,
    mode: "alert",
    type: "info",
    title: "Aviso",
    message: "",
    confirmText: "Aceptar",
    cancelText: "Cancelar",
    danger: false,
  });

  const resolverRef = useRef<((val: boolean) => void) | null>(null);
  const lastPermissionAtRef = useRef<number>(0);

  const showAlert = useCallback((opts: AlertOptions | string): Promise<void> => {
    const normalized: AlertOptions =
      typeof opts === "string" ? { message: opts } : opts;
    const type: AlertType = normalized.type || "info";

    // Si acaba de abrirse un modal de "Sin permiso" (403), evitar que un alert genérico lo sobrescriba
    if (type !== "permission" && Date.now() - lastPermissionAtRef.current < 400) {
      return Promise.resolve();
    }
    if (type === "permission") {
      lastPermissionAtRef.current = Date.now();
    }

    return new Promise((resolve) => {
      resolverRef.current = () => resolve();
      setModal({
        open: true,
        mode: "alert",
        type,
        title: normalized.title || TYPE_STYLES[type].defaultTitle,
        message: normalized.message,
        confirmText: normalized.confirmText || "Aceptar",
        cancelText: "Cancelar",
        danger: type === "error" || type === "permission",
      });
    });
  }, []);

  const showConfirm = useCallback((opts: ConfirmOptions | string): Promise<boolean> => {
    const normalized: ConfirmOptions =
      typeof opts === "string" ? { message: opts } : opts;

    return new Promise((resolve) => {
      resolverRef.current = resolve;
      setModal({
        open: true,
        mode: "confirm",
        type: normalized.danger ? "warning" : "info",
        title: normalized.title || "Confirmar acción",
        message: normalized.message,
        confirmText: normalized.confirmText || "Aceptar",
        cancelText: normalized.cancelText || "Cancelar",
        danger: Boolean(normalized.danger),
      });
    });
  }, []);

  const closeWith = (result: boolean) => {
    setModal((prev) => ({ ...prev, open: false }));
    if (resolverRef.current) {
      const fn = resolverRef.current;
      resolverRef.current = null;
      fn(result);
    }
  };

  useEffect(() => {
    window.__showAlertModal = (opts: AlertOptions | string) => {
      void showAlert(opts);
    };

    const originalAlert = window.alert;
    window.alert = (message?: unknown) => {
      void showAlert({ message: String(message ?? "") });
    };

    return () => {
      window.alert = originalAlert;
      delete window.__showAlertModal;
    };
  }, [showAlert]);

  const style = TYPE_STYLES[modal.type];

  return (
    <ModalContext.Provider value={{ showAlert, showConfirm }}>
      {children}

      {modal.open && (
        <div
          className="fixed inset-0 z-[200] flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-[#c4c5d5] rounded-2xl shadow-2xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="px-6 py-4 border-b border-[#e0e3e5] flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${style.bg} ${style.text}`}
                >
                  <span className="material-symbols-outlined text-[22px]">{style.icon}</span>
                </div>
                <h3 className="text-lg font-bold text-[#191c1e]">{modal.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => closeWith(false)}
                className="p-1.5 rounded-lg text-[#444653] hover:bg-[#f2f4f6] cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            <div className="p-6">
              <p className="text-sm text-[#444653] whitespace-pre-line leading-relaxed">
                {modal.message}
              </p>
            </div>

            <div className="px-6 py-4 bg-[#f7f9fb] border-t border-[#e0e3e5] flex justify-end gap-3">
              {modal.mode === "confirm" && (
                <button
                  type="button"
                  onClick={() => closeWith(false)}
                  className="px-4 py-2 border border-[#c4c5d5] text-[#444653] bg-white rounded-xl text-sm font-semibold hover:bg-[#f2f4f6] cursor-pointer"
                >
                  {modal.cancelText}
                </button>
              )}
              <button
                type="button"
                autoFocus
                onClick={() => closeWith(true)}
                className={`px-5 py-2 text-white rounded-xl text-sm font-semibold shadow-sm cursor-pointer transition-colors ${
                  modal.danger
                    ? "bg-[#ba1a1a] hover:bg-[#93000a]"
                    : "bg-[#1e40af] hover:bg-[#00288e]"
                }`}
              >
                {modal.confirmText}
              </button>
            </div>
          </div>
        </div>
      )}
    </ModalContext.Provider>
  );
}
