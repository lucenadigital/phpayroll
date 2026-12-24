'use client';

import { useRef } from 'react';
import { createClientCompany, createClientSiteWithRate, addSiteRateCard } from '@/modules/payroll/actions/sites';

export function AddCompanyForm() {
  const ref = useRef<HTMLFormElement>(null);

  return (
    <form
      ref={ref}
      action={async (fd) => {
        await createClientCompany(fd);
        ref.current?.reset();
      }}
      className="grid grid-cols-1 gap-3 sm:grid-cols-4"
    >
      <input
        name="name"
        required
        placeholder="Client Company (e.g., ABC Retail Corp)"
        className="rounded-lg border border-line bg-surface px-3 py-2 text-xs sm:col-span-2"
      />
      <input
        name="address"
        placeholder="Address / City"
        className="rounded-lg border border-line bg-surface px-3 py-2 text-xs"
      />
      <button
        type="submit"
        className="rounded-lg bg-accent px-4 py-2 text-xs font-medium text-white transition hover:bg-accent-hover"
      >
        + Add Company
      </button>
    </form>
  );
}

export function AddSiteForm({
  companies,
  isBusiness = false,
}: {
  companies: { id: string; name: string }[];
  isBusiness?: boolean;
}) {
  const ref = useRef<HTMLFormElement>(null);
  const today = new Date().toISOString().slice(0, 10);

  return (
    <form
      ref={ref}
      action={async (fd) => {
        await createClientSiteWithRate(fd);
        ref.current?.reset();
      }}
      className="grid grid-cols-1 gap-3 sm:grid-cols-6"
    >
      {!isBusiness && (
      <select
        name="companyId"
        required
        className="rounded-lg border border-line bg-surface px-3 py-2 text-xs sm:col-span-2"
      >
        <option value="">Select Client Company...</option>
        {companies.map((c) => (
          <option key={c.id} value={c.id}>{c.name}</option>
        ))}
      </select>
      )}

      <input
        name="siteName"
        required
        placeholder={isBusiness ? 'Branch name (e.g., Main Branch)' : 'Site / Post (e.g., Store A - Lucena)'}
        className={`rounded-lg border border-line bg-surface px-3 py-2 text-xs ${isBusiness ? 'sm:col-span-4' : 'sm:col-span-2'}`}
      />

      <input
        name="dailyRate"
        required
        type="number"
        step="0.01"
        placeholder="Daily Rate (e.g., 645.00)"
        className="rounded-lg border border-line bg-surface px-3 py-2 text-xs"
      />

      <input
        name="effectiveDate"
        required
        type="date"
        defaultValue={today}
        className="rounded-lg border border-line bg-surface px-3 py-2 text-xs"
      />

      <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-6">
        <div className="flex items-center gap-4 text-xs text-ink-muted">
          <label className="flex items-center gap-1.5">
            <span>Staff/Shift:</span>
            <input
              name="requiredStaffPerShift"
              type="number"
              min={1}
              defaultValue={2}
              className="w-14 rounded border border-line bg-surface px-2 py-1 text-ink"
            />
          </label>
          {!isBusiness && (
            <label className="flex items-center gap-1.5">
              <input name="requiresReliever" type="checkbox" defaultChecked />
              <span>24/7 Post (Requires Reliever)</span>
            </label>
          )}
          <label className="flex items-center gap-1.5">
            <input name="isMinimumWage" type="checkbox" defaultChecked />
            <span>Minimum Wage (BIR Tax Exempt)</span>
          </label>
        </div>

        <button
          type="submit"
          className="rounded-lg bg-accent px-4 py-2 text-xs font-medium text-white transition hover:bg-accent-hover"
        >
          {isBusiness ? '+ Add Branch & Rate Card' : '+ Add Site & Rate Card'}
        </button>
      </div>
    </form>
  );
}

export function UpdateRateForm({ siteId }: { siteId: string }) {
  const ref = useRef<HTMLFormElement>(null);
  const today = new Date().toISOString().slice(0, 10);

  return (
    <form
      ref={ref}
      action={async (fd) => {
        await addSiteRateCard(fd);
        ref.current?.reset();
      }}
      className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3 text-xs"
    >
      <input type="hidden" name="siteId" value={siteId} />
      <input
        name="dailyRate"
        required
        type="number"
        step="0.01"
        placeholder="New Daily Rate (₱)"
        className="w-36 rounded-lg border border-line bg-surface px-2.5 py-1.5"
      />
      <input
        name="effectiveDate"
        required
        type="date"
        defaultValue={today}
        className="rounded-lg border border-line bg-surface px-2.5 py-1.5"
      />
      <label className="flex items-center gap-1 text-ink-muted">
        <input name="isMinimumWage" type="checkbox" defaultChecked />
        <span>MWE</span>
      </label>
      <button
        type="submit"
        className="rounded-lg border border-line bg-surface px-3 py-1.5 font-medium hover:opacity-80"
      >
        + Schedule Rate Change
      </button>
    </form>
  );
}
