'use client';

import { Printer, ShieldCheck } from 'lucide-react';
import { AllowanceResult, ShiftPayResult } from '@/modules/payroll/engine/types';
import { Tooltip } from './Tooltip';

export interface PaySlipViewData {
  agencyName: string;
  agencyAddress: string;
  cutoffLabel: string;
  payDateLabel: string;
  employeeCode: string;
  employeeName: string;
  sssNo?: string;
  philhealthNo?: string;
  pagibigNo?: string;
  shifts: ShiftPayResult[];
  allowances?: AllowanceResult[];
  totalAllowances?: string;
  grossPay: string;
  sssEe: string;
  philhealthEe: string;
  pagibigEe: string;
  withholdingTax: string;
  customDeductions: string;
  netPay: string;
  integrityHash: string;
}

export function PaySlipPrint({ data }: { data: PaySlipViewData }) {
  const allowances = data.allowances ?? [];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <ShieldCheck className="h-4 w-4 text-emerald-600" />
          <span>DOLE DO 150-16 Format • SHA-256 Verified</span>
        </div>
        <Tooltip label="Prints formatted A4 Half-Page Pay Slip">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-lg bg-accent px-3.5 py-2 text-xs font-medium text-white transition hover:bg-accent-hover"
          >
            <Printer className="h-4 w-4" />
            Print Pay Slip
          </button>
        </Tooltip>
      </div>

      {/* Printable A4 Half-Page Container */}
      <div
        id="printable-payslip-area"
        className="ui-animate-in rounded-xl border border-slate-300 bg-white p-6 text-slate-900 shadow-xs"
      >
        {/* Header */}
        <div className="flex items-start justify-between border-b border-slate-300 pb-3">
          <div>
            <h2 className="text-base font-bold uppercase tracking-wide">{data.agencyName}</h2>
            <p className="text-xs text-slate-600">{data.agencyAddress}</p>
          </div>
          <div className="text-right">
            <span className="inline-block rounded bg-accent px-2.5 py-0.5 text-xs font-bold tracking-wider text-white">
              PAY SLIP
            </span>
            <p className="mt-1 text-xs text-slate-600">Cutoff: {data.cutoffLabel}</p>
            <p className="text-xs text-slate-600">Pay Date: {data.payDateLabel}</p>
          </div>
        </div>

        {/* Employee Info */}
        <div className="grid grid-cols-2 gap-2 border-b border-slate-200 py-2.5 text-xs sm:grid-cols-4">
          <div>
            <span className="text-slate-500">Employee:</span>
            <p className="font-semibold">{data.employeeName}</p>
          </div>
          <div>
            <span className="text-slate-500">ID Code:</span>
            <p className="font-semibold">{data.employeeCode}</p>
          </div>
          <div>
            <span className="text-slate-500">SSS / PhilHealth:</span>
            <p className="font-medium">{data.sssNo || '—'} / {data.philhealthNo || '—'}</p>
          </div>
          <div>
            <span className="text-slate-500">Pag-IBIG:</span>
            <p className="font-medium">{data.pagibigNo || '—'}</p>
          </div>
        </div>

        {/* Site-by-Site Earnings Breakdown */}
        <div className="mt-3">
          <p className="mb-1.5 text-xs font-bold uppercase text-slate-700">
            Earnings Breakdown (By Assigned Post)
          </p>
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-300 bg-slate-50 text-left text-slate-600">
                <th className="py-1.5 pl-2">Post / Site</th>
                <th className="py-1.5">Date</th>
                <th className="py-1.5 text-right">Reg Hrs</th>
                <th className="py-1.5 text-right">OT Hrs</th>
                <th className="py-1.5 text-right">ND Hrs</th>
                <th className="py-1.5 pr-2 text-right">Total (₱)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.shifts.map((s) => (
                <tr key={s.dtrId}>
                  <td className="py-1.5 pl-2 font-medium">{s.siteName}</td>
                  <td className="py-1.5 text-slate-600">{s.dateLabel}</td>
                  <td className="py-1.5 text-right">{s.regularHours}</td>
                  <td className="py-1.5 text-right">{s.overtimeHours}</td>
                  <td className="py-1.5 text-right">{s.nightDiffHours}</td>
                  <td className="py-1.5 pr-2 text-right font-semibold">₱{s.totalShiftPay}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Itemized Allowances */}
        {allowances.length > 0 && (
          <div className="mt-3">
            <p className="mb-1.5 text-xs font-bold uppercase text-slate-700">
              Allowances &amp; Reimbursements
            </p>
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-300 bg-slate-50 text-left text-slate-600">
                  <th className="py-1.5 pl-2">Allowance Type</th>
                  <th className="py-1.5">Basis</th>
                  <th className="py-1.5 text-right">Rate (₱)</th>
                  <th className="py-1.5 pr-2 text-right">Amount (₱)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {allowances.map((a) => (
                  <tr key={a.id}>
                    <td className="py-1.5 pl-2 font-medium">{a.label}</td>
                    <td className="py-1.5 text-slate-600">
                      {a.frequency === 'PER_SHIFT'
                        ? `${a.multiplier} shift${a.multiplier === 1 ? '' : 's'} × ₱${a.unitAmount}`
                        : 'Fixed per Cutoff'}
                    </td>
                    <td className="py-1.5 text-right">₱{a.unitAmount}</td>
                    <td className="py-1.5 pr-2 text-right font-semibold text-emerald-700">
                      +₱{a.totalAmount}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Totals & Deductions Grid */}
        <div className="mt-4 grid grid-cols-1 gap-4 border-t border-slate-300 pt-3 text-xs sm:grid-cols-2">
          <div className="space-y-1 rounded-lg bg-slate-50 p-3">
            <p className="font-bold uppercase text-slate-700">Deductions</p>
            <div className="flex justify-between"><span>SSS (Employee Share):</span><span>₱{data.sssEe}</span></div>
            <div className="flex justify-between"><span>PhilHealth (Employee Share):</span><span>₱{data.philhealthEe}</span></div>
            <div className="flex justify-between"><span>Pag-IBIG (Employee Share):</span><span>₱{data.pagibigEe}</span></div>
            <div className="flex justify-between"><span>Withholding Tax:</span><span>₱{data.withholdingTax}</span></div>
            <div className="flex justify-between"><span>Vale / Agency Deductions:</span><span>₱{data.customDeductions}</span></div>
          </div>

          <div className="flex flex-col justify-between rounded-lg border border-slate-200 p-3">
            <div className="space-y-1">
              {Number(data.totalAllowances ?? 0) > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Total Allowances:</span>
                  <span>+₱{data.totalAllowances}</span>
                </div>
              )}
              <div className="flex justify-between font-medium">
                <span>Gross Earnings (incl. Allowances):</span>
                <span>₱{data.grossPay}</span>
              </div>
              <div className="flex justify-between text-emerald-700">
                <span className="text-base font-bold">NET PAY:</span>
                <span className="text-base font-bold">₱{data.netPay}</span>
              </div>
            </div>

            <div className="mt-4 border-t border-dashed border-slate-300 pt-2">
              <p className="text-[11px] text-slate-500">Received by (Signature over Printed Name / Date):</p>
              <div className="mt-5 border-b border-slate-400" />
            </div>
          </div>
        </div>

        {/* Tamper-Evident SHA-256 Footer */}
        <div className="mt-3 flex items-center justify-between text-[10px] text-slate-400">
          <span>Statement of Earnings &amp; Deductions • Generated by PHPayroll</span>
          <span className="font-mono">SHA-256: {data.integrityHash.slice(0, 20)}...</span>
        </div>
      </div>
    </div>
  );
}
