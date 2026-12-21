import { ApiError } from './errors.js';
import {
  verifyAlchemyWebhook,
  validateAlchemyEnvelope,
  type AlchemyEnvironment,
} from './alchemy-observation.js';

/**
 * Authenticated Alchemy ADDRESS_ACTIVITY intake. This is evidence-only: no
 * balance, deposit, subscription or ledger mutation is performed here.
 * GRAPHQL Notify events require their own documented adapter and are rejected.
 */
export function authenticateAlchemyAddressActivity(input: {
  rawBody: Buffer;
  signatureHeader: string | undefined;
  signingKey: string | undefined;
  webhookId: string | undefined;
  environment: AlchemyEnvironment;
}): { eventId: string; payload: Record<string, unknown> } {
  if (input.rawBody.length === 0 || input.rawBody.length > 1_048_576)
    throw new ApiError(413, 'invalid_webhook', 'Invalid Alchemy webhook body size');
  // Authenticate raw bytes before parsing untrusted JSON.
  verifyAlchemyWebhook(input);
  let payload: unknown;
  try {
    payload = JSON.parse(input.rawBody.toString('utf8'));
  } catch {
    throw new ApiError(422, 'invalid_webhook', 'Malformed Alchemy webhook JSON');
  }
  const event = validateAlchemyEnvelope(payload, {
    webhookId: input.webhookId,
    environment: input.environment,
  });
  // Bind the persisted event identity to the authenticated payload rather
  // than to a caller-controlled header. A repeated event ID is idempotent.
  return { eventId: event.id, payload: event };
}
