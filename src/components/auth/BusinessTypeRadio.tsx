// src/components/auth/BusinessTypeRadio.tsx
'use client';

export type BusinessType = 'AGENCY' | 'BUSINESS';

interface BusinessTypeRadioProps {
  name?: string;
  value?: BusinessType;
  onChange?: (value: BusinessType) => void;
  required?: boolean;
  legend?: string;
}

export function BusinessTypeRadio({
  name = 'businessType',
  value,
  onChange,
  required = false,
  legend = 'Do you deploy your staff to client companies?',
}: BusinessTypeRadioProps) {
  return (
    <fieldset className="space-y-1.5 text-xs text-ink">
      <legend className="mb-1 font-medium">{legend}</legend>

      <label className="flex cursor-pointer items-center gap-2">
        <input
          type="radio"
          name={name}
          value="AGENCY"
          required={required}
          {...(value !== undefined ? { checked: value === 'AGENCY' } : {})}
          onChange={() => onChange?.('AGENCY')}
        />
        <span>Yes, we are an agency (security, janitorial, manpower)</span>
      </label>

      <label className="flex cursor-pointer items-center gap-2">
        <input
          type="radio"
          name={name}
          value="BUSINESS"
          {...(value !== undefined ? { checked: value === 'BUSINESS' } : {})}
          onChange={() => onChange?.('BUSINESS')}
        />
        <span>No, we are a store or company with our own staff</span>
      </label>
    </fieldset>
  );
}
