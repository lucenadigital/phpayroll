import type { ShiftTemplate } from '@/modules/offline/shifts';

interface Props {
  shifts: ShiftTemplate[];
  value: string;
  disabled?: boolean;
  onChange: (id: string) => void;
}

export function ShiftSelect({ shifts, value, disabled, onChange }: Props) {
  return (
    <div>
      <label className="text-xs font-medium text-ink-muted">Scheduled Shift</label>
      <select
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none disabled:opacity-60"
      >
        {shifts.map((s) => (
          <option key={s.id} value={s.id}>{s.label}</option>
        ))}
      </select>
    </div>
  );
}
