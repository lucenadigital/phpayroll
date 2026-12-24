'use client';

import { useMemo } from 'react';
import Decimal from 'decimal.js';
import { Printer, Download, ExternalLink } from 'lucide-react';
import Link from 'next/link';
import { PaySlipViewData } from '@/components/ui/PaySlipPrint';
import { downloadPayrollRegisterCsv } from './export-payroll-csv';

export interface BatchPayRow extends PaySlipViewData {
  employeeId: string;
  sssEr: string;
  ecEr: string;
  philhealthEr: string;
  pagibigEr: string;
  totalEmployerShare: string;
}

interface Props {
  rows: BatchPayRow[];
  cutoffStart: string;
  cutoffEnd: string;
}

export function BatchPayrollView({ rows, cutoffStart, cutoffEnd }: Props) {
  const totals = useMemo(() => {
    return rows.reduce(
      (acc, r) => ({
        allowances: acc.allowances.plus(r.totalAllowances ?? '0'),
        gross: acc.gross.plus(r.grossPay),
        statEe: acc.statEe.plus(r.sssEe).plus(r.philhealthEe).plus(r.pagibigEe),
        customDed: acc.customDed.plus(r.customDeductions),
        net: acc.net.plus(r.netPay),
        erShare: acc.erShare.plus(r.totalEmployerShare),
      }),
      {
        allowances: new Decimal(0),
        gross: new Decimal(0),
        statEe: new Decimal(0),
        customDed: new Decimal(0),
        net: new Decimal(0),
        erShare: new Decimal(0),
      }
    );
  }, [rows]);

  return (
    <div className="space-y-6">
      {/* Summary Register Card */}
      <section className="overflow-hidden rounded-xl border border-line bg-card shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
          <div>
            <h2 className="text-sm font-bold">
              Cutoff Payroll Register ({rows.length} Employee{rows.length === 1 ? '' : 's'} with Shifts)
            </h2>
            <p className="text-xs text-ink-muted">
              Period: {cutoffStart} to {cutoffEnd} • Click Print All to output 2 Pay Slips per A4 sheet
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={rows.length === 0}
              onClick={() => downloadPayrollRegisterCsv(rows, cutoffStart, cutoffEnd)}
              className="inline-flex items-center gap-2 rounded-lg border border-line bg-surface px-3.5 py-2 text-xs font-medium text-ink transition hover:bg-card disabled:opacity-50"
            >
              <Download className="h-4 w-4" />
              Download CSV
            </button>

            <button
              type="button"
              disabled={rows.length === 0}
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-xs font-medium text-accent-ink transition hover:bg-accent-hover disabled:opacity-50"
            >
              <Printer className="h-4 w-4" />
              Print All Pay Slips ({rows.length})
            </button>
          </div>

        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-line bg-surface text-ink-muted">
              <tr>
                <th className="px-4 py-2.5">ID</th>
                <th className="px-4 py-2.5">Employee Name</th>
                <th className="px-4 py-2.5 text-center">Shifts</th>
                <th className="px-4 py-2.5 text-right">Allowances</th>
                <th className="px-4 py-2.5 text-right">Gross Pay</th>
                <th className="px-4 py-2.5 text-right">Gov Ded (EE)</th>
                <th className="px-4 py-2.5 text-right">Vale / Other</th>
                <th className="px-4 py-2.5 text-right">Net Pay</th>
                <th className="px-4 py-2.5 text-right">Client ER Share</th>
                <th className="px-4 py-2.5 text-right">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-6 text-center text-ink-muted">
                    No approved shifts found for this cutoff period.
                  </td>
                </tr>
              ) : (
                rows.map((r) => {
                  const govEe = new Decimal(r.sssEe).plus(r.philhealthEe).plus(r.pagibigEe).toFixed(2);
                  return (
                    <tr key={r.employeeId} className="hover:bg-surface/60">
                      <td className="px-4 py-2.5 font-mono text-[11px]">{r.employeeCode}</td>
                      <td className="px-4 py-2.5 font-medium">{r.employeeName}</td>
                      <td className="px-4 py-2.5 text-center">{r.shifts.length}</td>
                      <td className="px-4 py-2.5 text-right text-emerald-700">
                        {Number(r.totalAllowances ?? 0) > 0 ? `+₱${r.totalAllowances}` : '₱0.00'}
                      </td>
                      <td className="px-4 py-2.5 text-right">₱{r.grossPay}</td>
                      <td className="px-4 py-2.5 text-right text-ink-muted">₱{govEe}</td>
                      <td className="px-4 py-2.5 text-right text-ink-muted">₱{r.customDeductions}</td>
                      <td className="px-4 py-2.5 text-right font-bold text-emerald-700">₱{r.netPay}</td>
                      <td className="px-4 py-2.5 text-right text-amber-700">₱{r.totalEmployerShare}</td>
                      <td className="px-4 py-2.5 text-right">
                        <Link
                          href={`/payroll?employeeId=${r.employeeId}&start=${cutoffStart}&end=${cutoffEnd}&view=single`}
                          className="inline-flex items-center gap-1 text-accent hover:underline"
                        >
                          Slip <ExternalLink className="h-3 w-3" />
                        </Link>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            {rows.length > 0 && (
              <tfoot className="border-t-2 border-line bg-surface font-bold">
                <tr>
                  <td colSpan={3} className="px-4 py-3 text-right uppercase">Cutoff Grand Totals:</td>
                  <td className="px-4 py-3 text-right text-emerald-700">₱{totals.allowances.toFixed(2)}</td>
                  <td className="px-4 py-3 text-right">₱{totals.gross.toFixed(2)}</td>
                  <td className="px-4 py-3 text-right">₱{totals.statEe.toFixed(2)}</td>
                  <td className="px-4 py-3 text-right">₱{totals.customDed.toFixed(2)}</td>
                  <td className="px-4 py-3 text-right text-emerald-700">₱{totals.net.toFixed(2)}</td>
                  <td className="px-4 py-3 text-right text-amber-700">₱{totals.erShare.toFixed(2)}</td>
                  <td />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </section>
      {/* Hidden-on-Screen / Visible-on-Print Batch A4 Half-Page Stack */}
      <div id="printable-batch-area" className="hidden print:block">
        {rows.map((data) => {
          const allowances = data.allowances ?? [];
          return (
            <div
              key={data.employeeId}
              className="payslip-print-card rounded-lg border border-slate-400 p-4 text-xs text-slate-900"
            >
              <div className="flex justify-between border-b border-slate-300 pb-2">
                <div>
                  <p className="font-bold uppercase">{data.agencyName}</p>
                  <p className="text-[11px] text-slate-600">{data.agencyAddress}</p>
                </div>
                <div className="text-right">
                  <span className="rounded bg-slate-900 px-2 py-0.5 text-[10px] font-bold text-white">
                    PAY SLIP
                  </span>
                  <p className="mt-0.5 text-[11px]">
                    Cutoff: {data.cutoffLabel} • Pay: {data.payDateLabel}
                  </p>
                </div>
              </div>

              <div className="mt-2 flex justify-between border-b border-slate-200 pb-2">
                <span>
                  <strong>{data.employeeName}</strong> ({data.employeeCode})
                </span>
                <span>
                  SSS: {data.sssNo || '—'} | PHIC: {data.philhealthNo || '—'} | HDMF: {data.pagibigNo || '—'}
                </span>
              </div>

              <div className="mt-2 grid grid-cols-3 gap-3">
                <div className="col-span-2 space-y-2">
                  <div>
                    <p className="font-bold uppercase text-slate-700">
                      Site Shifts ({data.shifts.length})
                    </p>
                    <div className="mt-1 space-y-0.5">
                      {data.shifts.map((s) => (
                        <div key={s.dtrId} className="flex justify-between">
                          <span>
                            {s.siteName} ({s.dateLabel})
                          </span>
                          <span>₱{s.totalShiftPay}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {allowances.length > 0 && (
                    <div className="border-t border-slate-200 pt-1">
                      <p className="font-bold uppercase text-slate-700">Allowances</p>
                      <div className="mt-0.5 space-y-0.5">
                        {allowances.map((a) => (
                          <div key={a.id} className="flex justify-between">
                            <span>
                              {a.label}
                              {a.frequency === 'PER_SHIFT'
                                ? ` (${a.multiplier}×₱${a.unitAmount})`
                                : ''}
                            </span>
                            <span>+₱{a.totalAmount}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div className="space-y-0.5 border-l border-slate-200 pl-3">
                  {Number(data.totalAllowances ?? 0) > 0 && (
                    <div className="flex justify-between">
                      <span>Allowances:</span>
                      <span>+₱{data.totalAllowances}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span>Gross:</span>
                    <span>₱{data.grossPay}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>SSS/PH/PI:</span>
                    <span>
                      ₱
                      {new Decimal(data.sssEe)
                        .plus(data.philhealthEe)
                        .plus(data.pagibigEe)
                        .toFixed(2)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Other Ded:</span>
                    <span>₱{data.customDeductions}</span>
                  </div>
                  <div className="mt-1 flex justify-between border-t border-slate-300 pt-1 text-sm font-bold">
                    <span>NET PAY:</span>
                    <span>₱{data.netPay}</span>
                  </div>
                </div>
              </div>

              <div className="mt-3 flex items-end justify-between text-[10px] text-slate-500">
                <span className="font-mono">SHA-256: {data.integrityHash.slice(0, 20)}...</span>
                <span>Received by: ___________________________</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
