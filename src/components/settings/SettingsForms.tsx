'use client';

import { useRef } from 'react';
import { BRAND_THEMES } from '@/data/brand-themes';
import { updateOrgSettings, addHoliday, loadDefaultPhHolidays } from '@/modules/payroll/actions/settings';

interface OrgProps {
  org: {
    address?: string | null;
    name: string;
    brandTheme?: string;
    regularHoursPerDay: string;
    defaultShiftHours: string;
    overtimeMultiplier: string;
    nightDiffMultiplier: string;
    gracePeriodMins: number;
    allowancesAreTaxable: boolean;
    adminFeeRate?: string;
    vatRate?: string;
    vatOnTotalContract?: boolean;
  };
}

export function OrgSettingsForm({ org, showBilling = true }: OrgProps & { showBilling?: boolean }) {
  return (
    <form action={updateOrgSettings} className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      <div className="sm:col-span-3">
        <label className="mb-1 block text-xs text-ink-muted">Agency / Company Name (Printed on Pay Slips)</label>
        <input
          name="name"
          required
          defaultValue={org.name}
          className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-xs"
        />
      </div>

      <div className="sm:col-span-3">
        <label className="mb-1 block text-xs text-ink-muted">Business Address (Printed on Pay Slips and SOA)</label>
        <input
          name="address"
          maxLength={255}
          defaultValue={org.address ?? ''}
          placeholder="Street, City, Province"
          className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-xs"
        />
      </div>

      <div className="sm:col-span-3">
        <label className="mb-1.5 block text-xs text-ink-muted">Workspace Brand Theme Color</label>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {BRAND_THEMES.map((t) => (
            <label
              key={t.id}
              className="flex cursor-pointer items-center gap-2 rounded-lg border border-line bg-surface px-3 py-2 text-xs font-medium hover:opacity-90"
            >
              <input
                type="radio"
                name="brandTheme"
                value={t.id}
                defaultChecked={(org.brandTheme || 'navy') === t.id}
              />
              <span className="h-3.5 w-3.5 shrink-0 rounded-full" style={{ backgroundColor: t.hex }} />
              <span>{t.label}</span>
            </label>
          ))}
        </div>
      </div>

      <div>
        <label className="mb-1 block text-xs text-ink-muted">Regular Base Hours / Day</label>
        <input
          name="regularHoursPerDay"
          type="number"
          step="0.5"
          defaultValue={org.regularHoursPerDay}
          className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-xs"
        />
      </div>

      <div>
        <label className="mb-1 block text-xs text-ink-muted">Default Shift Length (12=Guard, 8=Store)</label>
        <input
          name="defaultShiftHours"
          type="number"
          step="0.5"
          defaultValue={org.defaultShiftHours}
          className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-xs"
        />
      </div>

      <div>
        <label className="mb-1 block text-xs text-ink-muted">Grace Period (Minutes)</label>
        <input
          name="gracePeriodMins"
          type="number"
          min={0}
          max={60}
          step={1}
          defaultValue={org.gracePeriodMins ?? 0}
          className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-xs"
        />
        <p className="mt-1 text-[11px] text-ink-muted">
          0 = strict on-time (security posts); 5–15 = retail stores
        </p>
      </div>

      <div>
        <label className="mb-1 block text-xs text-ink-muted">Ordinary OT Multiplier (1.25 = 125%)</label>
        <input
          name="overtimeMultiplier"
          type="number"
          step="0.01"
          defaultValue={org.overtimeMultiplier}
          className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-xs"
        />
      </div>

      <div>
        <label className="mb-1 block text-xs text-ink-muted">Night Diff Rate (0.10 = +10%)</label>
        <input
          name="nightDiffMultiplier"
          type="number"
          step="0.01"
          defaultValue={org.nightDiffMultiplier}
          className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-xs"
        />
      </div>

      <div className="sm:col-span-3 rounded-lg border border-line bg-surface p-3">
        <label className="flex cursor-pointer items-start gap-2.5 text-xs">
          <input
            type="checkbox"
            name="allowancesAreTaxable"
            defaultChecked={org.allowancesAreTaxable}
            className="mt-0.5 h-4 w-4 rounded border-line"
          />
          <div>
            <span className="font-semibold text-ink">
              Include Allowances in SSS / Statutory &amp; Tax Base
            </span>
            <p className="mt-0.5 text-[11px] text-ink-muted">
              Default unchecked = Non-Taxable / De Minimis reimbursement (Load, Gas, Meal), added directly to Net Pay without inflating SSS, PhilHealth, or Pag-IBIG brackets.
            </p>
          </div>
        </label>
      </div>

      {/* DOLE DO 150-16 Client Billing & VAT Rules */}
      <div className={showBilling ? 'sm:col-span-3 rounded-lg border border-line bg-surface p-3 space-y-3' : 'hidden'}>
        <div>
          <span className="text-xs font-semibold text-ink">
            Client Billing (SOA) Margin &amp; BIR VAT Basis
          </span>
          <p className="text-[11px] text-ink-muted">
            Controls PADPAO / DOLE DO 150-16 administrative markup and VAT calculation on Statements of Account.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs text-ink-muted">
              Agency Admin Fee (%) — Min 10%
            </label>
            <input
              name="adminFeePercent"
              type="number"
              step="0.25"
              min="0"
              max="100"
              defaultValue={(Number(org.adminFeeRate ?? 0.15) * 100).toFixed(2).replace(/\.00$/, '')}
              className="w-full rounded-lg border border-line bg-card px-3 py-2 text-xs"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs text-ink-muted">
              VAT Rate (%)
            </label>
            <input
              name="vatPercent"
              type="number"
              step="0.5"
              min="0"
              max="100"
              defaultValue={(Number(org.vatRate ?? 0.12) * 100).toFixed(2).replace(/\.00$/, '')}
              className="w-full rounded-lg border border-line bg-card px-3 py-2 text-xs"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs text-ink-muted">
              BIR VAT Calculation Basis
            </label>
            <select
              name="vatOnTotalContract"
              defaultValue={org.vatOnTotalContract ? 'true' : 'false'}
              className="w-full rounded-lg border border-line bg-card px-3 py-2 text-xs"
            >
              <option value="false">Admin Fee Only (BIR RMC 39-2007)</option>
              <option value="true">Total Contract (Reimbursable + Fee)</option>
            </select>
          </div>
        </div>
      </div>


      <div className="flex items-end sm:col-span-3 sm:justify-end">
        <button
          type="submit"
          className="w-full rounded-lg bg-accent px-4 py-2 text-xs font-medium text-white transition hover:bg-accent-hover sm:w-auto"
        >
          Save Global Rules
        </button>
      </div>
    </form>
  );
}

export function AddHolidayForm() {
  const ref = useRef<HTMLFormElement>(null);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-surface p-2.5 text-xs">
        <span className="text-ink-muted">
          Quick-populate official Philippine Regular (200%) &amp; Special Non-Working (130%) holidays:
        </span>
        <form action={loadDefaultPhHolidays}>
          <button
            type="submit"
            className="rounded-lg border border-line bg-card px-3 py-1.5 font-medium text-ink transition hover:opacity-80"
          >
            + Load 2026 &amp; 2027 PH Holidays
          </button>
        </form>
      </div>

      <form
        ref={ref}
        action={async (fd) => {
          await addHoliday(fd);
          ref.current?.reset();
        }}
        className="grid grid-cols-1 gap-3 sm:grid-cols-4"
      >
        <input
          name="holidayDate"
          type="date"
          required
          className="rounded-lg border border-line bg-surface px-3 py-2 text-xs"
        />
        <input
          name="name"
          required
          placeholder="Holiday Name (e.g., Lucena City Day)"
          className="rounded-lg border border-line bg-surface px-3 py-2 text-xs"
        />
        <select
          name="holidayType"
          className="rounded-lg border border-line bg-surface px-3 py-2 text-xs"
        >
          <option value="REGULAR">Regular Holiday (200%)</option>
          <option value="SPECIAL_NON_WORKING">Special Non-Working (130%)</option>
          <option value="SPECIAL_WORKING">Special Working (100%)</option>
        </select>
        <button
          type="submit"
          className="rounded-lg bg-accent px-4 py-2 text-xs font-medium text-white transition hover:bg-accent-hover"
        >
          + Add Holiday
        </button>
      </form>
    </div>
  );
}
