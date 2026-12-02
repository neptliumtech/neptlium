import { adminApiRequest } from "@/lib/api";

export interface ProductSurfaceProbe {
  id: string;
  name: string;
  domain: string;
  state: "REACHABLE" | "UNREACHABLE";
  http_status: number | null;
  latency_ms: number;
  checked_at: string;
  failure_code: "timeout" | "network_error" | null;
}

export async function getProductSurfaceHealth() {
  return adminApiRequest<ProductSurfaceProbe[]>("/v1/admin/one/product-health");
}
