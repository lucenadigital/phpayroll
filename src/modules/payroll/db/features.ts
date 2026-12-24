// One shared rule for client billing. A per-company on/off switch can be added here later.
export function hasClientBilling(org: { businessType: 'AGENCY' | 'BUSINESS' }): boolean {
  return org.businessType === 'AGENCY';
}
