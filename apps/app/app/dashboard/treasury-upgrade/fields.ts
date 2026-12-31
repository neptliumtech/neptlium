export const businessFields = [
  { key: 'legalName', label: 'Legal business name', maxLength: 160 },
  { key: 'businessType', label: 'Business type', maxLength: 64 },
  { key: 'registrationNumber', label: 'Registration number', maxLength: 96 },
  {
    key: 'jurisdiction',
    label: 'Operating country code',
    maxLength: 2,
    hint: 'Use the two-letter code, such as US or GB.',
  },
  { key: 'addressLine', label: 'Registered street address', maxLength: 200 },
  { key: 'city', label: 'City or locality', maxLength: 100 },
  { key: 'postalCode', label: 'Postal code', maxLength: 24 },
  { key: 'activities', label: 'Business activities', maxLength: 1200 },
  { key: 'controlRole', label: 'Your role and authority to apply', maxLength: 200 },
] as const;

export type BusinessSetupData = Partial<Record<(typeof businessFields)[number]['key'], string>>;

export interface BusinessDraft {
  readonly revision: number;
  readonly data: BusinessSetupData;
}

export const businessSetupPath = '/dashboard/treasury-upgrade';
