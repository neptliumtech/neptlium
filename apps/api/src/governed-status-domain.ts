import { ApiError } from './errors.js';

export type IncidentSeverity = 'minor' | 'major' | 'critical';
export type IncidentState =
  | 'draft'
  | 'investigating'
  | 'identified'
  | 'monitoring'
  | 'resolved'
  | 'closed';
export type MaintenanceState =
  | 'scheduled'
  | 'in_progress'
  | 'completed'
  | 'cancelled';
export type PublicationState =
  | 'draft'
  | 'pending_review'
  | 'published'
  | 'rejected'
  | 'withdrawn';

export const PUBLIC_STATUS_SERVICES = [
  'website',
  'capital',
  'treasury',
  'api',
  'pay',
  'provider_ingress',
  'notifications',
  'documents',
] as const;

export type PublicStatusService = (typeof PUBLIC_STATUS_SERVICES)[number];
export type PublicIncidentState = Exclude<IncidentState, 'draft' | 'closed'>;

export interface PublicIncident {
  readonly id: string;
  readonly title: string;
  readonly summary: string;
  readonly severity: IncidentSeverity;
  readonly state: PublicIncidentState;
  readonly affected_services: readonly PublicStatusService[];
  readonly started_at: string | null;
  readonly updated_at: string;
  readonly resolved_at: string | null;
}

export interface PublicMaintenance {
  readonly id: string;
  readonly title: string;
  readonly summary: string;
  readonly state: MaintenanceState;
  readonly affected_services: readonly PublicStatusService[];
  readonly planned_start_at: string;
  readonly planned_end_at: string;
  readonly actual_start_at: string | null;
  readonly actual_end_at: string | null;
  readonly updated_at: string;
}

const incidentTransitions: Readonly<Record<IncidentState, readonly IncidentState[]>> = {
  draft: ['investigating'],
  investigating: ['identified'],
  identified: ['monitoring'],
  monitoring: ['resolved'],
  resolved: ['closed', 'investigating'],
  closed: ['investigating'],
};

const maintenanceTransitions: Readonly<Record<MaintenanceState, readonly MaintenanceState[]>> = {
  scheduled: ['in_progress', 'cancelled'],
  in_progress: ['completed', 'cancelled'],
  completed: [],
  cancelled: [],
};

const publicationTransitions: Readonly<Record<PublicationState, readonly PublicationState[]>> = {
  draft: ['pending_review'],
  pending_review: ['published', 'rejected'],
  published: ['withdrawn'],
  rejected: ['draft'],
  withdrawn: ['draft'],
};

function validationError(message: string): never {
  throw new ApiError(400, 'validation_failed', message);
}

function requireReopenReason(reason: string | undefined): void {
  if (!reason || reason.trim().length < 3 || reason.trim().length > 500) {
    validationError('Reopening an incident requires a reason between 3 and 500 characters');
  }
}

export function transitionIncident(
  from: IncidentState,
  to: IncidentState,
  options: { readonly reopenReason?: string } = {},
): IncidentState {
  if (!incidentTransitions[from].includes(to)) {
    validationError(`Incident cannot transition from ${from} to ${to}`);
  }
  if ((from === 'resolved' || from === 'closed') && to === 'investigating') {
    requireReopenReason(options.reopenReason);
  }
  return to;
}

export function transitionMaintenance(
  from: MaintenanceState,
  to: MaintenanceState,
): MaintenanceState {
  if (!maintenanceTransitions[from].includes(to)) {
    validationError(`Maintenance cannot transition from ${from} to ${to}`);
  }
  return to;
}

export function transitionPublication(
  from: PublicationState,
  to: PublicationState,
): PublicationState {
  if (!publicationTransitions[from].includes(to)) {
    validationError(`Publication cannot transition from ${from} to ${to}`);
  }
  return to;
}

/** Editing a previously reviewed/published item must create exactly the next version. */
export function assertNextPublicationVersion(currentVersion: number, nextVersion: number): void {
  if (
    !Number.isSafeInteger(currentVersion) ||
    currentVersion < 1 ||
    !Number.isSafeInteger(nextVersion) ||
    nextVersion !== currentVersion + 1
  ) {
    validationError('A publication revision must increment the record version by exactly one');
  }
}

export interface MaintenanceWindow {
  readonly plannedStartAt: string;
  readonly plannedEndAt: string;
  readonly timeZone: string;
}

export function validateMaintenanceWindow(window: MaintenanceWindow): {
  readonly plannedStartAt: string;
  readonly plannedEndAt: string;
  readonly timeZone: string;
} {
  const start = parseInstant(window.plannedStartAt, 'planned_start_at');
  const end = parseInstant(window.plannedEndAt, 'planned_end_at');
  if (end.getTime() <= start.getTime()) {
    validationError('Maintenance planned end must be after planned start');
  }
  if (!isValidTimeZone(window.timeZone)) {
    validationError('Maintenance time zone must be a valid IANA time zone');
  }
  return {
    plannedStartAt: start.toISOString(),
    plannedEndAt: end.toISOString(),
    timeZone: window.timeZone,
  };
}

function isValidTimeZone(value: string): boolean {
  if (typeof value !== 'string' || value.length === 0 || value.length > 100) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

function parseInstant(value: unknown, field: string): Date {
  if (typeof value !== 'string' || value.length > 64) {
    validationError(`${field} must be a timezone-aware ISO timestamp`);
  }
  // Accept only unambiguous extended ISO timestamps; Date.parse alone normalizes
  // impossible calendar dates and accepts non-ISO strings in some runtimes.
  const match = /^(\d{4})-(\d{2})-(\d{2})T([01]\d|2[0-3]):([0-5]\d):([0-5]\d)(?:\.(\d{1,3}))?(Z|[+-](?:(?:0\d|1[0-3]):[0-5]\d|14:00))$/i.exec(value);
  if (!match) {
    validationError(`${field} must be a valid extended ISO timestamp with an explicit UTC offset`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const leapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const daysInMonth = [31, leapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  const maximumDay = daysInMonth[month - 1] ?? 0;
  if (month < 1 || month > 12 || day < 1 || day > maximumDay) {
    validationError(`${field} must contain a real calendar date`);
  }
  const parsed = new Date(value);
  if (!Number.isFinite(parsed.getTime())) {
    validationError(`${field} must be a valid timestamp`);
  }
  return parsed;
}
type UnknownRecord = Record<string, unknown>;

function asRecord(value: unknown, label: string): UnknownRecord {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    validationError(`${label} must be an object`);
  }
  return value as UnknownRecord;
}

function safeText(value: unknown, field: string, maxLength: number): string {
  if (typeof value !== 'string') validationError(`${field} must be text`);
  const normalized = value.trim();
  if (
    normalized.length === 0 ||
    normalized.length > maxLength ||
    /[\u0000-\u001f\u007f]/u.test(normalized) ||
    /<\/?[a-z][^>]*>/iu.test(normalized) ||
    normalized.toLowerCase().includes('http://') ||
    normalized.toLowerCase().includes('https://') ||
    normalized.toLowerCase().includes('www.') || normalized.includes('](')
  ) {
    validationError(`${field} must be bounded plain text without markup, control characters, or URLs`);
  }
  return normalized;
}

function safeIdentifier(value: unknown, field: string): string {
  if (
    typeof value !== 'string' ||
    value.length > 80 ||
    !/^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/.test(value)
  ) {
    validationError(`${field} must be an opaque, bounded identifier`);
  }
  return value;
}

function enumValue<const T extends readonly string[]>(
  value: unknown,
  allowed: T,
  field: string,
): T[number] {
  if (typeof value !== 'string' || !allowed.some((candidate) => candidate === value)) {
    validationError(`${field} is not an allowed value`);
  }
  return value as T[number];
}

function nullableInstant(value: unknown, field: string): string | null {
  return value === null ? null : parseInstant(value, field).toISOString();
}

function affectedServices(value: unknown): readonly PublicStatusService[] {
  if (!Array.isArray(value) || value.length === 0 || value.length > PUBLIC_STATUS_SERVICES.length) {
    validationError('affected_services must contain one or more approved services');
  }
  const services = value.map((item) =>
    enumValue(item, PUBLIC_STATUS_SERVICES, 'affected_services item'),
  );
  if (new Set(services).size !== services.length) {
    validationError('affected_services cannot contain duplicates');
  }
  return Object.freeze(services);
}

/**
 * Build a new allowlisted object from untrusted input. Unknown fields are never copied.
 * Invalid content fails closed; callers must not fall back to source records.
 */
export function sanitizePublicIncident(input: unknown): PublicIncident {
  const record = asRecord(input, 'public incident');
  const state = enumValue(
    record.state,
    ['investigating', 'identified', 'monitoring', 'resolved'] as const,
    'state',
  );
  const startedAt = nullableInstant(record.started_at, 'started_at');
  const updatedAt = parseInstant(record.updated_at, 'updated_at').toISOString();
  const resolvedAt = nullableInstant(record.resolved_at, 'resolved_at');
  if (state === 'resolved' && resolvedAt === null) {
    validationError('A resolved public incident requires resolved_at');
  }
  if (state !== 'resolved' && resolvedAt !== null) {
    validationError('Only a resolved public incident may expose resolved_at');
  }
  return Object.freeze({
    id: safeIdentifier(record.public_id, 'public_id'),
    title: safeText(record.title, 'title', 120),
    summary: safeText(record.summary, 'summary', 500),
    severity: enumValue(record.severity, ['minor', 'major', 'critical'] as const, 'severity'),
    state,
    affected_services: affectedServices(record.affected_services),
    started_at: startedAt,
    updated_at: updatedAt,
    resolved_at: resolvedAt,
  });
}

export function sanitizePublicMaintenance(input: unknown): PublicMaintenance {
  const record = asRecord(input, 'public maintenance');
  const plannedStartAt = parseInstant(record.planned_start_at, 'planned_start_at');
  const plannedEndAt = parseInstant(record.planned_end_at, 'planned_end_at');
  if (plannedEndAt.getTime() <= plannedStartAt.getTime()) {
    validationError('Maintenance planned end must be after planned start');
  }
  const actualStartAt = nullableInstant(record.actual_start_at, 'actual_start_at');
  const actualEndAt = nullableInstant(record.actual_end_at, 'actual_end_at');
  const state = enumValue(
    record.state,
    ['scheduled', 'in_progress', 'completed', 'cancelled'] as const,
    'state',
  );
  if (actualEndAt !== null && actualStartAt === null) {
    validationError('Maintenance actual_end_at requires actual_start_at');
  }
  if (
    actualEndAt !== null &&
    new Date(actualEndAt).getTime() <= new Date(actualStartAt as string).getTime()
  ) {
    validationError('Maintenance actual end must be after actual start');
  }
  const hasActualStart = actualStartAt !== null;
  const hasActualEnd = actualEndAt !== null;
  if (
    (state === 'scheduled' && (hasActualStart || hasActualEnd)) ||
    (state === 'in_progress' && (!hasActualStart || hasActualEnd)) ||
    (state === 'completed' && (!hasActualStart || !hasActualEnd)) ||
    (state === 'cancelled' && hasActualStart !== hasActualEnd)
  ) {
    validationError('Maintenance actual timestamps must be consistent with its lifecycle state');
  }
  return Object.freeze({
    id: safeIdentifier(record.public_id, 'public_id'),
    title: safeText(record.title, 'title', 120),
    summary: safeText(record.summary, 'summary', 500),
    state: enumValue(
      record.state,
      ['scheduled', 'in_progress', 'completed', 'cancelled'] as const,
      'state',
    ),
    affected_services: affectedServices(record.affected_services),
    planned_start_at: plannedStartAt.toISOString(),
    planned_end_at: plannedEndAt.toISOString(),
    actual_start_at: actualStartAt,
    actual_end_at: actualEndAt,
    updated_at: parseInstant(record.updated_at, 'updated_at').toISOString(),
  });
}
