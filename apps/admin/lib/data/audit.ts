import { adminApiRequest } from "@/lib/api";

export interface PlatformAuditEvent {
  id: string;
  actor_user_id: string | null;
  event_type: string;
  resource_type: string;
  resource_id: string;
  request_id: string;
  created_at: string;
}

export interface PlatformAuditPage {
  rows: PlatformAuditEvent[];
  total: number;
}

export async function getPlatformAuditEvents(params: {
  page?: number;
  eventType?: string;
  resourceType?: string;
  asOf?: string;
} = {}) {
  const query = new URLSearchParams({ page: String(params.page ?? 0) });
  if (params.eventType) query.set("event_type", params.eventType);
  if (params.resourceType) query.set("resource_type", params.resourceType);
  if (params.asOf) query.set("as_of", params.asOf);
  return adminApiRequest<PlatformAuditPage>(`/v1/admin/audit/events?${query.toString()}`);
}
