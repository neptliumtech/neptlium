const PAGE_SIZE = 25;
export const ACTIVITY_PATH = '/dashboard/activity';

export const activityStatuses = {
  pending: 'Pending',
  pending_review: 'Pending review',
  completed: 'Completed',
  failed: 'Failed',
  cancelled: 'Cancelled',
} as const;

type ActivityStatus = keyof typeof activityStatuses;
type SearchParams = Record<string, string | string[] | undefined>;

function read(params: SearchParams, key: string) {
  const value = params[key];
  return typeof value === 'string' ? value.trim().slice(0, 80) : '';
}

export function readActivityQuery(params: SearchParams) {
  const status = read(params, 'status');
  const rawOffset = typeof params.offset === 'string' ? params.offset.trim() : '';
  const offset = rawOffset.length <= 80 && /^\d+$/.test(rawOffset) ? Number(rawOffset) : 0;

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
  if (value === 'canceled') return activityStatuses.cancelled;
  return Object.hasOwn(activityStatuses, value)
    ? activityStatuses[value as ActivityStatus]
    : 'Status unavailable';
}
