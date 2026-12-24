'use client';

import { useRef, useState } from 'react';
import { Link2, Pencil, Check, X } from 'lucide-react';
import { updateStaffUserAction } from '@/modules/payroll/actions/auth';
import type { AppRole } from '@/modules/payroll/auth/session';
import type { WorkspaceUserItem, UnlinkedEmployeeItem } from './UserManager';

export function UserTableRow({
  user,
  unlinkedEmployees,
  isPending,
  startTransition,
  onFeedback,
}: {
  user: WorkspaceUserItem;
  unlinkedEmployees: UnlinkedEmployeeItem[];
  isPending: boolean;
  startTransition: (cb: () => Promise<void>) => void;
  onFeedback: (msg: { type: 'ok' | 'err'; text: string } | null) => void;
}) {
  const rowRef = useRef<HTMLTableRowElement>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editRole, setEditRole] = useState<AppRole>(user.role);

  function handleSave() {
    if (!rowRef.current) return;
    onFeedback(null);
    const fd = new FormData();
    fd.set('userId', user.id);
    rowRef.current.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[data-field]').forEach((el) => {
      fd.set(el.dataset.field!, el.value);
    });

    startTransition(async () => {
      try {
        await updateStaffUserAction(fd);
        setIsEditing(false);
        onFeedback({ type: 'ok', text: 'Account updated.' });
      } catch (err) {
        onFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Failed to update account.' });
      }
    });
  }

  if (isEditing) {
    return (
      <tr ref={rowRef}>
        <td className="py-2 pr-2">
          <input data-field="fullName" defaultValue={user.fullName} className="w-full rounded border border-line bg-surface px-2 py-1 text-xs text-ink" />
        </td>
        <td className="py-2 pr-2">
          <input data-field="email" type="email" defaultValue={user.email} className="w-full rounded border border-line bg-surface px-2 py-1 text-xs text-ink" />
        </td>
        <td className="py-2 pr-2">
          <select data-field="role" value={editRole} onChange={(e) => setEditRole(e.target.value as AppRole)} className="rounded border border-line bg-surface px-2 py-1 text-xs text-ink">
            <option value="EMPLOYEE">EMPLOYEE</option>
            <option value="TIMEKEEPER">TIMEKEEPER</option>
            <option value="ACCOUNTANT">ACCOUNTANT</option>
            <option value="ADMIN">ADMIN</option>
          </select>
        </td>
        <td className="py-2 pr-2">
          {editRole === 'EMPLOYEE' ? (
            <select data-field="employeeId" defaultValue={user.linkedEmployeeId ?? ''} className="rounded border border-line bg-surface px-2 py-1 text-xs text-ink">
              <option value="">-- Unlinked --</option>
              {user.linkedEmployeeId && user.linkedEmployeeName && (
                <option value={user.linkedEmployeeId}>{user.linkedEmployeeName}</option>
              )}
              {unlinkedEmployees.map((emp) => (
                <option key={emp.id} value={emp.id}>{emp.employeeCode} · {emp.fullName}</option>
              ))}
            </select>
          ) : (
            <span className="text-ink-muted">—</span>
          )}
        </td>
        <td className="whitespace-nowrap py-2 text-right">
          <button type="button" disabled={isPending} onClick={handleSave} className="mr-1 inline-flex items-center gap-1 rounded bg-accent px-2 py-1 text-[11px] font-medium text-accent-ink">
            <Check className="h-3 w-3" /> Save
          </button>
          <button type="button" onClick={() => setIsEditing(false)} className="inline-flex items-center rounded border border-line px-2 py-1 text-[11px] text-ink-muted hover:text-ink">
            <X className="h-3 w-3" />
          </button>
        </td>
      </tr>
    );
  }

  return (
    <tr>
      <td className="py-2.5 pr-3 font-medium text-ink">{user.fullName}</td>
      <td className="py-2.5 pr-3 text-ink-muted">{user.email}</td>
      <td className="py-2.5 pr-3">
        <span className="rounded bg-surface px-2 py-0.5 text-[11px] font-semibold text-ink">{user.role}</span>
      </td>
      <td className="py-2.5 pr-3 text-ink-muted">
        {user.linkedEmployeeName ? (
          <span className="inline-flex items-center gap-1 text-emerald-600">
            <Link2 className="h-3 w-3" /> {user.linkedEmployeeName}
          </span>
        ) : (
          '—'
        )}
      </td>
      <td className="py-2.5 text-right">
        <button
          type="button"
          onClick={() => { setEditRole(user.role); setIsEditing(true); }}
          className="inline-flex items-center gap-1 rounded border border-line bg-surface px-2 py-1 text-[11px] font-medium text-ink-muted hover:border-accent hover:text-ink"
        >
          <Pencil className="h-3 w-3" /> Edit
        </button>
      </td>
    </tr>
  );
}
