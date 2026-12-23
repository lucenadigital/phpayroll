export const BRAND_THEMES = [
  { id: 'navy', label: 'Navy Blue', hex: '#1e3a8a', hover: '#172554', soft: '#dbeafe' },
  { id: 'army', label: 'Army Green', hex: '#365314', hover: '#1a2e05', soft: '#ecfccb' },
  { id: 'charcoal', label: 'Charcoal Black', hex: '#0f172a', hover: '#1e293b', soft: '#f1f5f9' },
  { id: 'orange', label: 'Safety Orange', hex: '#c2410c', hover: '#9a3412', soft: '#ffedd5' },
  { id: 'skyblue', label: 'Light Blue', hex: '#0284c7', hover: '#0369a1', soft: '#e0f2fe' },
  { id: 'maroon', label: 'Deep Maroon', hex: '#68150A', hover: '#4c0f07', soft: '#fee2e2' },
  { id: 'pink', label: 'Rose Pink', hex: '#be185d', hover: '#9d174d', soft: '#fce7f3' },
  { id: 'gold', label: 'Royal Amber', hex: '#92400e', hover: '#78350f', soft: '#fef3c7' },
] as const;

export type BrandThemeId = (typeof BRAND_THEMES)[number]['id'];
