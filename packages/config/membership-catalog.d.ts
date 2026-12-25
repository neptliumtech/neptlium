export declare const membershipCatalog: {
  readonly version: 'NXN-COM-002';
  readonly currency: 'USD';
  readonly availability: 'not_available';
  readonly plans: readonly {
    readonly id: 'essential' | 'plus' | 'pro' | 'institutional';
    readonly name: string;
    readonly monthlyPriceMinor: number | null;
    readonly annualPriceMinor: number | null;
    readonly purchaseEnabled: false;
    readonly description: string;
  }[];
};
export declare function membershipPriceLabel(monthlyMinor: number | null, annualMinor: number | null): string;
