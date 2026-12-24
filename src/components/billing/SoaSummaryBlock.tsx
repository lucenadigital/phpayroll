'use client';

import Decimal from 'decimal.js';
import { ClientSoaSummary } from '@/modules/payroll/engine/billing';
import { fmtPct, fmtPhp } from './billing-format';

interface Props {
  agencyName: string;
  summary: ClientSoaSummary;
}

export function SoaSummaryBlock({ agencyName, summary }: Props) {
  const basicAndEcola = new Decimal(summary.totalBasicPay).plus(summary.totalEcolaPay).toFixed(2);
  const otAndNd = new Decimal(summary.totalOvertimePay).plus(summary.totalNightDiffPay).toFixed(2);
  const sssAndEc = new Decimal(summary.totalSssEr).plus(summary.totalEcEr).toFixed(2);

  return (
    <>
      <div className="mt-5 grid grid-cols-1 gap-6 md:grid-cols-2">
        {/* Section II: DOLE DO 150-16 Reimbursable Breakdown */}
        <div className="rounded-lg border border-slate-300 bg-slate-50 p-3 text-[11px]">
          <p className="font-bold uppercase tracking-wider text-slate-700">
            II. DOLE DO 150-16 Reimbursable Breakdown
          </p>
          <div className="mt-2 space-y-1">
            <Row label="Basic Pay + ECOLA:" value={fmtPhp(basicAndEcola)} />
            <Row label="Overtime & Night Differential:" value={fmtPhp(otAndNd)} />
            <Row label="A. Direct Labor Subtotal:" value={fmtPhp(summary.totalDirectLabor)} bold />

            <div className="my-1.5 border-t border-slate-200" />

            <Row label="SSS Employer Share (10%) + EC:" value={fmtPhp(sssAndEc)} />
            <Row label="PhilHealth Employer Share (2.5%):" value={fmtPhp(summary.totalPhilhealthEr)} />
            <Row label="Pag-IBIG Employer Share (2%):" value={fmtPhp(summary.totalPagibigEr)} />
            <Row label="Pro-rated 13th-Month Pay (1/12):" value={fmtPhp(summary.totalThirteenthMonth)} />
            <Row label="5-Day Service Incentive Leave (SIL):" value={fmtPhp(summary.totalSilAccrual)} />
            <Row label="Retirement Benefit Accrual (RA 7641):" value={fmtPhp(summary.totalRetirementAccrual)} />
            <Row label="B. Statutory & DOLE Accruals Subtotal:" value={fmtPhp(summary.totalAccrualsAndEr)} bold />
          </div>
        </div>

        {/* Section III: Contract Charges & Total Due */}
        <div className="flex flex-col justify-between rounded-lg border border-slate-300 p-3 text-xs">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
              III. Statement Summary
            </p>
            <div className="mt-2 space-y-1.5">
              <Row label="Total Reimbursable Cost (A + B):" value={fmtPhp(summary.totalReimbursableCost)} />
              <Row
                label={`Agency Administrative Fee (${fmtPct(summary.adminFeeRate)}):`}
                value={fmtPhp(summary.adminFeeAmount)}
              />
              <Row
                label={`${fmtPct(summary.vatRate)} VAT (${summary.vatOnTotalContract ? 'Total Contract' : 'Admin Fee'}):`}
                value={fmtPhp(summary.vatAmount)}
              />
            </div>

            <div className="mt-3 flex items-center justify-between border-t-2 border-slate-900 pt-2 text-sm font-extrabold">
              <span>TOTAL AMOUNT DUE:</span>
              <span className="font-mono">₱{fmtPhp(summary.totalAmountDue)}</span>
            </div>
          </div>

          <p className="mt-4 text-[10px] leading-relaxed text-slate-500">
            Please make check payable to <strong>{agencyName}</strong>. An Official Receipt /
            Sales Invoice shall be issued upon actual collection.
          </p>
        </div>
      </div>

      {/* Signatories */}
      <div className="mt-8 grid grid-cols-3 gap-6 pt-4 text-[11px]">
        <Signatory label="Prepared by:" role="Billing / Accounting Officer" />
        <Signatory label="Checked & Approved by:" role="Authorized Agency Signatory" />
        <Signatory label="Received & Acknowledged by:" role="Client Representative / Date" />
      </div>
    </>
  );
}

function Row({ label, value, bold = false }: { label: string; value: string; bold?: boolean }) {
  return (
    <div className={`flex justify-between ${bold ? 'border-t border-slate-300 pt-1 font-bold' : ''}`}>
      <span>{label}</span>
      <span className="font-mono">₱{value}</span>
    </div>
  );
}

function Signatory({ label, role }: { label: string; role: string }) {
  return (
    <div>
      <p className="text-slate-500">{label}</p>
      <div className="mt-7 border-b border-slate-400" />
      <p className="mt-1 font-semibold">{role}</p>
    </div>
  );
}
