export const COMPANY_INTELLIGENCE_PATH = '/dashboard/company-intelligence';

export function readResearchQuery(value: string | string[] | undefined) {
  return typeof value === 'string' ? value.trim().slice(0, 100) : '';
}

export function researchHref(query: string) {
  return query
    ? `${COMPANY_INTELLIGENCE_PATH}?${new URLSearchParams({ q: query })}`
    : COMPANY_INTELLIGENCE_PATH;
}

export function companyHref(ticker: string, compare = '') {
  const path = `${COMPANY_INTELLIGENCE_PATH}/company/${encodeURIComponent(ticker)}`;
  return compare ? `${path}?${new URLSearchParams({ compare })}` : path;
}

export function comparableTickers(query: string, subject: string) {
  const tickers = query
    .split(',')
    .map((item) => item.trim().toUpperCase())
    .filter((item) => /^[A-Z0-9.-]{1,20}$/.test(item) && item !== subject.toUpperCase());
  return Array.from(new Set(tickers)).slice(0, 4);
}
