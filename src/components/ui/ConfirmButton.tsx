'use client';

import { askConfirm } from './Dialog';

// Drop-in replacement for a submit button: asks first, then submits its form
export function ConfirmButton({
  message,
  confirmLabel,
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { message: string; confirmLabel?: string }) {
  return (
    <button
      {...props}
      type="button"
      onClick={async (e) => {
        const form = e.currentTarget.form;
        if (await askConfirm(message, confirmLabel)) form?.requestSubmit();
      }}
    >
      {children}
    </button>
  );
}
