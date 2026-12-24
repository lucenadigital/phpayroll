'use client';

import Decimal from 'decimal.js';
import { Printer, Download } from 'lucide-react';
import { ClientSoaSummary } from '@/modules/payroll/engine/billing';
import { SoaHeaderInfo, fmtPhp } from './billing-format';
import { SoaSummaryBlock } from './SoaSummaryBlock';
import { downloadSoaCsv } from '../payroll/export-soa-csv';

interface Props {
  header: SoaHeaderInfo;
  summary: ClientSoaSummary;
}

export function SoaPrint({ header, summary }: Props) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-card px-4 py-3 print:hidden">
        <div>
          <p className="text-xs font-bold">
            Statement of Account Ready • {summary.lines.length} Personnel ({summary.totalShifts} Shifts)
          </p>
          <p className="text-[11px] text-ink-muted">
            BIR-safe non-OR billing document compliant with DOLE DO 150-16 cost-plus breakdown
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={summary.lines.length === 0}
            onClick={() => downloadSoaCsv(header, summary)}
            className="inline-flex items-center gap-2 rounded-lg border border-line bg-surface px-3.5 py-2 text-xs font-medium text-ink transition hover:bg-card disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            Download SOA CSV
          </button>

          <button
            type="button"
            disabled={summary.lines.length === 0}
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-xs font-medium text-accent-ink transition hover:bg-accent-hover disabled:opacity-50"
          >
            <Printer className="h-4 w-4" />
            Print Statement of Account
          </button>
        </div>

      </div>

      <div
        id="printable-soa-sheet"
        className="rounded-xl border border-line bg-white p-6 text-slate-900 shadow-xs print:rounded-none print:border-0 print:p-0 print:shadow-none"
      >
        {/* Letterhead */}
        <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-slate-900 pb-4">
          <div>
            <h2 className="text-lg font-extrabold uppercase tracking-tight">{header.agencyName}</h2>
            <p className="text-xs text-slate-600">{header.agencyAddress}</p>
            {header.agencyTin && (
              <p className="mt-0.5 font-mono text-[11px] text-slate-600">VAT Reg. TIN: {header.agencyTin}</p>
            )}
          </div>
          <div className="text-right">
            <span className="inline-block rounded bg-slate-900 px-3 py-1 text-xs font-bold tracking-wider text-white">
              STATEMENT OF ACCOUNT
            </span>
            <p className="mt-1.5 font-mono text-xs font-bold">No. {header.soaNumber}</p>
            <p className="text-[11px] text-slate-600">Billing Date: {header.billingDate}</p>
            <p className="text-[11px] text-slate-600">Due Date: {header.dueDate}</p>
          </div>
        </div>

        {/* Client & Coverage */}
        <div className="mt-4 grid grid-cols-1 gap-4 border-b border-slate-300 pb-4 text-xs sm:grid-cols-2">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Billed To</p>
            <p className="mt-0.5 text-sm font-bold">{header.clientName}</p>
            {header.clientAddress && <p className="text-slate-600">{header.clientAddress}</p>}
            {header.clientTin && <p className="mt-0.5 font-mono text-[11px] text-slate-600">TIN: {header.clientTin}</p>}
          </div>
          <div className="sm:text-right">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Service Coverage</p>
            <p className="mt-0.5 font-semibold">Period: {header.cutoffStart} to {header.cutoffEnd}</p>
            <p className="text-slate-600">Site / Post Scope: {header.siteFilterLabel}</p>
            <p className="text-slate-600">
              Rendered: {summary.totalShifts} shifts ({summary.totalRegularHours} reg / {summary.totalOvertimeHours} OT hrs)
            </p>
          </div>
        </div>

        {/* Section I: Personnel Table */}
        <div className="mt-4">
          <h3 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-700">
            I. Itemized Personnel Deployment &amp; Reimbursable Payroll Cost
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse border border-slate-300 text-[11px]">
              <thead className="bg-slate-100 text-slate-800">
                <tr>
                  <th className="border border-slate-300 px-2 py-1.5 text-left">Personnel / Post</th>
                  <th className="border border-slate-300 px-2 py-1.5 text-center">Shifts</th>
                  <th className="border border-slate-300 px-2 py-1.5 text-right">Reg / OT Hrs</th>
                  <th className="border border-slate-300 px-2 py-1.5 text-right">Basic + ECOLA</th>
                  <th className="border border-slate-300 px-2 py-1.5 text-right">OT + ND</th>
                  <th className="border border-slate-300 px-2 py-1.5 text-right">ER Gov</th>
                  <th className="border border-slate-300 px-2 py-1.5 text-right">13th/SIL/Ret</th>
                  <th className="border border-slate-300 px-2 py-1.5 text-right font-bold">Subtotal</th>
                </tr>
              </thead>
              <tbody>
                {summary.lines.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="border border-slate-300 px-3 py-6 text-center text-slate-500">
                      No approved DTR records found for this client and cutoff range.
                    </td>
                  </tr>
                ) : (
                  summary.lines.map((line) => {
                    const basicEcola = new Decimal(line.basicPay).plus(line.ecolaPay).toFixed(2);
                    const otNd = new Decimal(line.overtimePay).plus(line.nightDiffPay).toFixed(2);
                    const erGov = new Decimal(line.sssEr).plus(line.ecEr).plus(line.philhealthEr).plus(line.pagibigEr).toFixed(2);
                    const accruals = new Decimal(line.thirteenthMonthAccrual).plus(line.silAccrual).plus(line.retirementAccrual).toFixed(2);

                    return (
                      <tr key={line.employeeId}>
                        <td className="border border-slate-300 px-2 py-1.5">
                          <div className="font-semibold">
                            {line.employeeName} <span className="font-mono text-[10px] text-slate-500">({line.employeeCode})</span>
                          </div>
                          <div className="text-[10px] text-slate-600">{line.siteNames.join(', ')}</div>
                        </td>
                        <td className="border border-slate-300 px-2 py-1.5 text-center">{line.shiftsCount}</td>
                        <td className="border border-slate-300 px-2 py-1.5 text-right font-mono">
                          {line.regularHours} / {line.overtimeHours}
                        </td>
                        <td className="border border-slate-300 px-2 py-1.5 text-right font-mono">₱{fmtPhp(basicEcola)}</td>
                        <td className="border border-slate-300 px-2 py-1.5 text-right font-mono">₱{fmtPhp(otNd)}</td>
                        <td className="border border-slate-300 px-2 py-1.5 text-right font-mono">₱{fmtPhp(erGov)}</td>
                        <td className="border border-slate-300 px-2 py-1.5 text-right font-mono">₱{fmtPhp(accruals)}</td>
                        <td className="border border-slate-300 px-2 py-1.5 text-right font-mono font-bold">
                          ₱{fmtPhp(line.totalGuardCost)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        <SoaSummaryBlock agencyName={header.agencyName} summary={summary} />
      </div>
    </div>
  );
}
