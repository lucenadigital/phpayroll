'use client';

import { useState } from 'react';
import { useActionState } from 'react';
import { PasswordField } from '@/components/auth/PasswordField';
import { Turnstile } from '@/components/security/Turnstile';
import { registerTrial } from '@/modules/demo/register-action';

const CHOICES = [
  ['mine', 'Keep my data, remove samples', 'What you added or edited stays.'],
  ['all', 'Keep everything', 'Sample records stay too.'],
  ['empty', 'Start empty', 'Deletes all employees, branches and records, including yours.'],
];

export function RegisterTrialForm() {
  const [error, action, pending] = useActionState(registerTrial, '');
  const [data, setData] = useState('mine');
  const [fields, setFields] = useState({ companyName: '', fullName: '', email: '', password: '' });
  const field = 'w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm';

  return (
    <form action={action} className="space-y-3">
      {([['companyName', 'Company name', 'text'], ['fullName', 'Your name', 'text'], ['email', 'Email', 'email']] as const)
        .map(([name, label, type]) => (
          <input key={name} name={name} type={type} placeholder={label} aria-label={label} required className={field}
            value={fields[name]} onChange={(e) => setFields({ ...fields, [name]: e.target.value })} />
        ))}
      <PasswordField canGenerate name="password" placeholder="Password (10+ characters)" aria-label="Password" required minLength={10}
        autoComplete="new-password" className={field} value={fields.password} onChange={(e) => setFields({ ...fields, password: e.target.value })} />
      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold">What should we do with your trial data?</legend>
        {CHOICES.map(([value, label, hint]) => (
          <label key={value} className="flex cursor-pointer gap-2 rounded-lg border border-line p-3 text-sm">
            <input type="radio" name="data" value={value} checked={data === value} onChange={() => setData(value)} />
            <span>{label}<span className="block text-xs text-ink-muted">{hint}</span></span>
          </label>
        ))}
      </fieldset>
      {data === 'empty' && <input name="confirm" required pattern="DELETE" placeholder="Type DELETE to confirm" className={field} />}
      {error && <p role="alert" className="text-sm text-red-600 dark:text-red-300">{error}</p>}
      <Turnstile busy={pending} />
      <button disabled={pending} className="w-full rounded-xl bg-accent py-3 text-sm font-bold text-accent-ink disabled:opacity-60">
        {pending ? 'Creating your account...' : 'Create my account'}
      </button>
    </form>
  );
}
