'use client';

import { useEffect, useRef, useState } from 'react';

type Popup = { message: string; confirmLabel?: string; cancelLabel?: string; resolve: (ok: boolean) => void };

let openPopup: ((p: Popup) => void) | null = null;
let openToast: ((message: string) => void) | null = null;

export function showAlert(message: string): Promise<boolean> {
  return new Promise((resolve) => openPopup?.({ message, resolve }));
}

export function askConfirm(message: string, confirmLabel = 'Delete', cancelLabel = 'Cancel'): Promise<boolean> {
  return new Promise((resolve) => openPopup?.({ message, confirmLabel, cancelLabel, resolve }));
}

export function showToast(message: string) {
  openToast?.(message);
}

export function DialogHost() {
  const [popup, setPopup] = useState<Popup | null>(null);
  const [toast, setToast] = useState('');
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    openPopup = setPopup;
    openToast = setToast;
    return () => {
      openPopup = null;
      openToast = null;
    };
  }, []);

  useEffect(() => {
    if (popup && !ref.current?.open) ref.current?.showModal();
  }, [popup]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(''), 3000);
    return () => clearTimeout(timer);
  }, [toast]);

  function close(ok: boolean) {
    popup?.resolve(ok);
    ref.current?.close();
    setPopup(null);
  }

  return (
    <>
      {popup && (
        <dialog
          ref={ref}
          onCancel={(e) => {
            e.preventDefault(); // Escape key = Cancel
            close(false);
          }}
          className="ui-animate-in m-auto w-[min(24rem,90vw)] rounded-2xl border border-line bg-card p-5 text-ink shadow-xl backdrop:bg-black/50"
        >
          <p className="text-sm">{popup.message}</p>
          <div className="mt-5 flex justify-end gap-2 text-xs font-medium">
            {popup.confirmLabel && (
              <button type="button" autoFocus onClick={() => close(false)} className="rounded-lg border border-line px-4 py-2">
                {popup.cancelLabel}
              </button>
            )}
            <button type="button" onClick={() => close(true)} className="rounded-lg bg-accent px-4 py-2 text-accent-ink">
              {popup.confirmLabel ?? 'OK'}
            </button>
          </div>
        </dialog>
      )}
      {toast && (
        <div role="status" className="ui-animate-in fixed bottom-4 right-4 z-50 rounded-lg border border-line bg-card px-4 py-3 text-xs font-medium text-ink shadow-lg">
          {toast}
        </div>
      )}
    </>
  );
}
