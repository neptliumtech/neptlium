const PAGE_SIZE = 25;
export const ACTIVITY_PATH = '/dashboard/activity';

export const activityStatuses = {
  pending: 'Pending',
  completed: 'Completed',
  failed: 'Failed',
} as const;

type ActivityStatus = keyof typeof activityStatuses;
type SearchParams = Record<string, string | string[] | undefined>;

function read(params: SearchParams, key: string) {
  const value = params[key];
  return typeof value === 'string' ? value.trim().slice(0, 80) : '';
}

export function readActivityQuery(params: SearchParams) {
  const status = read(params, 'status');
  const rawOffset = read(params, 'offset');
  const offset = /^\d+$/.test(rawOffset) ? Number(rawOffset) : 0;

  return {
    q: read(params, 'q'),
    status: Object.hasOwn(activityStatuses, status) ? (status as ActivityStatus) : '',
    asset: read(params, 'asset'),
    network: read(params, 'network'),
    offset: Number.isSafeInteger(offset) && offset <= 2_147_483_647 ? offset : 0,
    limit: PAGE_SIZE,
  };
}

export function activityHref(query: ReturnType<typeof readActivityQuery>, offset: number) {
  const search = new URLSearchParams({ view: 'history' });
  for (const [key, value] of Object.entries({
    q: query.q,
    status: query.status,
    asset: query.asset,
    network: query.network,
  })) {
    if (value) search.set(key, value);
  }
  if (offset > 0) search.set('offset', String(offset));
  return `${ACTIVITY_PATH}?${search}`;
}

export function activityStatusLabel(value: string) {
  if (value === 'pending_review') return 'Pending review';
  if (value === 'cancelled' || value === 'canceled') return 'Cancelled';
  return Object.hasOwn(activityStatuses, value)
    ? activityStatuses[value as ActivityStatus]
    : 'Status unavailable';
}
