'use client';

import { useRef, useState } from 'react';
import { Check, Copy, Eye, EyeOff } from 'lucide-react';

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

type Props = React.InputHTMLAttributes<HTMLInputElement> & {
  canGenerate?: boolean; // for new passwords: adds copy and generate
  icon?: React.ReactNode; // shown at the left, inside the field
};

export function PasswordField({ canGenerate, icon, className = '', ...props }: Props) {
  const ref = useRef<HTMLInputElement>(null);
  const [show, setShow] = useState(false);
  const [note, setNote] = useState('');
  const [copied, setCopied] = useState(false);

  async function copy() {
    const value = ref.current?.value;
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setShow(true);
      setNote('Could not copy. Select the password and copy it yourself.');
    }
  }

  function fill() {
    const input = ref.current;
    if (!input) return;
    // The native setter lets React forms notice the new value
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(input, generate());
    input.dispatchEvent(new Event('input', { bubbles: true }));
    setShow(true);
    setNote('Save it now, in your password manager or somewhere safe.');
  }

  return (
    <div className="text-left">
      <div className="relative">
        {icon}
        <input {...props} ref={ref} type={show ? 'text' : 'password'} className={`${className} ${canGenerate ? '!pr-16' : '!pr-9'}`} />
        <div className="absolute inset-y-0 right-3 flex items-center gap-2 text-ink-muted">
          <button type="button" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'} className="hover:text-ink">
            {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
          {canGenerate && (
            <button type="button" onClick={copy} aria-label="Copy password" title={copied ? 'Copied' : 'Copy password'} className="hover:text-ink">
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            </button>
          )}
        </div>
      </div>
      {canGenerate && (
        <div className="mt-1 text-xs">
          <button type="button" onClick={fill} className="font-normal text-orange-700 underline hover:text-orange-800">Generate strong password</button>
          {note && <p role="status" className="mt-1 text-ink-muted">{note}</p>}
        </div>
      )}
    </div>
  );
}
