'use client';

import { useState } from 'react';

// No look-alike characters (0/O, 1/l/I), so it can be typed from paper
const CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%*?';

function generate(length = 16) {
  const limit = 256 - (256 % CHARS.length); // skip bytes that would favor some characters
  let out = '';
  while (out.length < length) {
    for (const b of crypto.getRandomValues(new Uint8Array(length))) {
      if (b < limit && out.length < length) out += CHARS[b % CHARS.length];
    }
  }
  return out;
}

/** Put inside a form: fills its "password" field and shows the result so it can be saved. */
export function SuggestPassword() {
  const [password, setPassword] = useState('');

  function fill(button: HTMLButtonElement) {
    const input = button.form?.elements.namedItem('password') as HTMLInputElement | null;
    if (!input) return;
    const next = generate();
    input.removeAttribute('readonly');
    // The native setter lets React forms notice the new value
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(input, next);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    setPassword(next);
  }

  return (
    <div className="text-left text-xs">
      <button type="button" onClick={(e) => fill(e.currentTarget)} className="font-normal text-orange-700 underline hover:text-orange-800">
        Generate strong password
      </button>
      {password && (
        <p role="status" className="mt-1 text-ink-muted">
          <code className="select-all break-all font-bold text-ink">{password}</code>
          <br />
          Save it now, in your password manager or somewhere safe.
        </p>
      )}
    </div>
  );
}
