import test from 'node:test';
import assert from 'node:assert/strict';
import {
  transitionIncident,
  transitionMaintenance,
  transitionPublication,
  assertNextPublicationVersion,
  validateMaintenanceWindow,
  sanitizePublicIncident,
  sanitizePublicMaintenance,
} from '../dist/governed-status-domain.js';

const incident = (overrides = {}) => ({
  public_id: 'pub_inc_01HZX4',
  title: 'API latency',
  summary: 'Some API requests are taking longer than expected.',
  severity: 'major',
  state: 'investigating',
  affected_services: ['api', 'capital'],
  started_at: '2026-12-28T08:00:00Z',
  updated_at: '2026-12-28T08:10:00Z',
  resolved_at: null,
  internal_notes: 'Never expose this private field.',
  actor_id: 'private-operator-id',
  ...overrides,
});

const maintenance = (overrides = {}) => ({
  public_id: 'pub_mnt_01HZX4',
  title: 'Database maintenance',
  summary: 'A planned maintenance window for the API.',
  state: 'scheduled',
  affected_services: ['api'],
  planned_start_at: '2026-12-29T01:00:00+01:00',
  planned_end_at: '2026-12-29T02:00:00+01:00',
  actual_start_at: null,
  actual_end_at: null,
  updated_at: '2026-12-28T08:10:00Z',
  private_runbook: 'Never expose this field.',
  ...overrides,
});

test('incident lifecycle follows the governed sequence and rejects skipped states', () => {
  assert.equal(transitionIncident('draft', 'investigating'), 'investigating');
  assert.equal(transitionIncident('investigating', 'identified'), 'identified');
  assert.equal(transitionIncident('identified', 'monitoring'), 'monitoring');
  assert.equal(transitionIncident('monitoring', 'resolved'), 'resolved');
  assert.equal(transitionIncident('resolved', 'closed'), 'closed');
  assert.throws(() => transitionIncident('draft', 'published'));
  assert.throws(() => transitionIncident('investigating', 'resolved'));
  assert.throws(() => transitionIncident('closed', 'monitoring'));
});

test('reopening a resolved or closed incident requires an explicit reason', () => {
  assert.throws(() => transitionIncident('resolved', 'investigating'));
  assert.throws(() => transitionIncident('closed', 'investigating', { reopenReason: ' ' }));
  assert.equal(
    transitionIncident('resolved', 'investigating', { reopenReason: 'New evidence received' }),
    'investigating',
  );
  assert.equal(
    transitionIncident('closed', 'investigating', { reopenReason: 'Impact has recurred' }),
    'investigating',
  );
});

test('maintenance lifecycle is terminal after completion or cancellation', () => {
  assert.equal(transitionMaintenance('scheduled', 'in_progress'), 'in_progress');
  assert.equal(transitionMaintenance('scheduled', 'cancelled'), 'cancelled');
  assert.equal(transitionMaintenance('in_progress', 'completed'), 'completed');
  assert.equal(transitionMaintenance('in_progress', 'cancelled'), 'cancelled');
  assert.throws(() => transitionMaintenance('scheduled', 'completed'));
  assert.throws(() => transitionMaintenance('completed', 'in_progress'));
  assert.throws(() => transitionMaintenance('cancelled', 'scheduled'));
});

test('publication requires review, and published content can only be withdrawn', () => {
  assert.equal(transitionPublication('draft', 'pending_review'), 'pending_review');
  assert.equal(transitionPublication('pending_review', 'published'), 'published');
  assert.equal(transitionPublication('pending_review', 'rejected'), 'rejected');
  assert.equal(transitionPublication('published', 'withdrawn'), 'withdrawn');
  assert.throws(() => transitionPublication('draft', 'published'));
  assert.throws(() => transitionPublication('published', 'draft'));
  assert.equal(transitionPublication('withdrawn', 'draft'), 'draft');
  assert.equal(transitionPublication('rejected', 'draft'), 'draft');
});

test('publication revisions must increment the version exactly once', () => {
  assert.doesNotThrow(() => assertNextPublicationVersion(4, 5));
  assert.throws(() => assertNextPublicationVersion(4, 4));
  assert.throws(() => assertNextPublicationVersion(4, 6));
  assert.throws(() => assertNextPublicationVersion(0, 1));
});

test('maintenance window requires ordered offset-aware instants and an IANA zone', () => {
  assert.deepEqual(
    validateMaintenanceWindow({
      plannedStartAt: '2026-12-29T01:00:00+01:00',
      plannedEndAt: '2026-12-29T02:00:00+01:00',
      timeZone: 'Africa/Lagos',
    }),
    {
      plannedStartAt: '2026-12-29T00:00:00.000Z',
      plannedEndAt: '2026-12-29T01:00:00.000Z',
      timeZone: 'Africa/Lagos',
    },
  );
  assert.throws(() =>
    validateMaintenanceWindow({
      plannedStartAt: '2026-12-29T02:00:00Z',
      plannedEndAt: '2026-12-29T01:00:00Z',
      timeZone: 'Africa/Lagos',
    }),
  );
  assert.throws(() =>
    validateMaintenanceWindow({
      plannedStartAt: '2026-12-29T01:00:00',
      plannedEndAt: '2026-12-29T02:00:00Z',
      timeZone: 'Africa/Lagos',
    }),
  );
  assert.throws(() =>
    validateMaintenanceWindow({
      plannedStartAt: '2026-12-29T01:00:00Z',
      plannedEndAt: '2026-12-29T02:00:00Z',
      timeZone: 'Mars/Olympus',
    }),
  );
});

test('public incident projection copies only allowlisted fields and normalizes timestamps', () => {
  const result = sanitizePublicIncident(incident());
  assert.deepEqual(Object.keys(result), [
    'id',
    'title',
    'summary',
    'severity',
    'state',
    'affected_services',
    'started_at',
    'updated_at',
    'resolved_at',
  ]);
  assert.equal(result.updated_at, '2026-12-28T08:10:00.000Z');
  assert.deepEqual(result.affected_services, ['api', 'capital']);
  assert.equal(Object.isFrozen(result), true);
  assert.equal(Object.isFrozen(result.affected_services), true);
});

test('public incident projection rejects unsafe text, unknown services and invalid lifecycle fields', () => {
  assert.throws(() => sanitizePublicIncident(incident({ title: '<script>alert(1)</script>' })));
  assert.throws(() => sanitizePublicIncident(incident({ summary: 'Visit https://example.com' })));
  assert.throws(() => sanitizePublicIncident(incident({ summary: '[status](javascript:alert(1))' })));
  assert.throws(() => sanitizePublicIncident(incident({ title: 'bad\nline' })));
  assert.throws(() => sanitizePublicIncident(incident({ affected_services: ['api', 'internal_admin'] })));
  assert.throws(() => sanitizePublicIncident(incident({ state: 'draft' })));
  assert.throws(() => sanitizePublicIncident(incident({ public_id: 'private id with spaces' })));
  assert.throws(() => sanitizePublicIncident(incident({ resolved_at: '2026-12-28T08:00:00Z' })));
});

test('resolved incident requires a resolution timestamp', () => {
  assert.throws(() => sanitizePublicIncident(incident({ state: 'resolved', resolved_at: null })));
  const result = sanitizePublicIncident(
    incident({ state: 'resolved', resolved_at: '2026-12-28T08:20:00Z' }),
  );
  assert.equal(result.resolved_at, '2026-12-28T08:20:00.000Z');
});

test('public maintenance projection enforces time ordering and strips private fields', () => {
  const result = sanitizePublicMaintenance(maintenance());
  assert.deepEqual(Object.keys(result), [
    'id',
    'title',
    'summary',
    'state',
    'affected_services',
    'planned_start_at',
    'planned_end_at',
    'actual_start_at',
    'actual_end_at',
    'updated_at',
  ]);
  assert.equal(result.planned_start_at, '2026-12-29T00:00:00.000Z');
  assert.equal(result.planned_end_at, '2026-12-29T01:00:00.000Z');
  assert.equal(result.actual_start_at, null);
  assert.throws(() =>
    sanitizePublicMaintenance(
      maintenance({
        planned_start_at: '2026-12-29T02:00:00Z',
        planned_end_at: '2026-12-29T01:00:00Z',
      }),
    ),
  );
  assert.throws(() =>
    sanitizePublicMaintenance(
      maintenance({
        actual_end_at: '2026-12-29T03:00:00Z',
        actual_start_at: null,
      }),
    ),
  );
  assert.throws(() => sanitizePublicMaintenance(maintenance({
    state: 'scheduled',
    actual_start_at: '2026-12-29T01:00:00Z',
  })));
  assert.throws(() => sanitizePublicMaintenance(maintenance({
    state: 'in_progress',
    actual_start_at: null,
  })));
  assert.throws(() => sanitizePublicMaintenance(maintenance({
    state: 'completed',
    actual_start_at: '2026-12-29T01:00:00Z',
    actual_end_at: null,
  })));
  assert.doesNotThrow(() => sanitizePublicMaintenance(maintenance({
    state: 'in_progress',
    actual_start_at: '2026-12-29T01:05:00Z',
  })));
  assert.doesNotThrow(() => sanitizePublicMaintenance(maintenance({
    state: 'completed',
    actual_start_at: '2026-12-29T01:05:00Z',
    actual_end_at: '2026-12-29T01:55:00Z',
  })));
  assert.doesNotThrow(() => sanitizePublicMaintenance(maintenance({
    state: 'cancelled',
  })));
  assert.doesNotThrow(() => sanitizePublicMaintenance(maintenance({
    state: 'cancelled',
    actual_start_at: '2026-12-29T01:05:00Z',
    actual_end_at: '2026-12-29T01:55:00Z',
  })));
});

test('strict ISO timestamp parsing rejects normalized calendar dates and invalid components', () => {
  const invalidTimestamps = [
    '2026-02-30T08:00:00Z',
    '2026-13-01T08:00:00Z',
    '2026-12-01T24:00:00Z',
    '2026-12-01T08:60:00Z',
    '2026-12-01T08:00:60Z',
    '2026-12-01 08:00:00Z',
    '2026-12-01T08:00:00+14:01',
    '2026-12-01T08:00:00',
  ];
  for (const timestamp of invalidTimestamps) {
    assert.throws(() => sanitizePublicIncident(incident({ updated_at: timestamp })), timestamp);
  }
  assert.doesNotThrow(() =>
    sanitizePublicIncident(incident({ updated_at: '2024-02-29T08:00:00.123+01:00' })),
  );
});
