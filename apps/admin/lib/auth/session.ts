import { createSupabaseServerClient } from '@neptlium/lib/supabase/server';
import { type Role } from "@neptlium/lib/rbac";
import { adminApiRequest } from "@/lib/api";

const KNOWN_ROLES: readonly Role[] = ["user", "operator", "analyst", "manager", "admin", "super_admin"];

export interface AdminSessionContext {
  id: string;
  email: string | null;
  fullName: string | null;
  displayName: string | null;
  role: Role;
}

// Supabase types assurance levels as "aal1" | "aal2" | (string & {}); guards
// compare against the exact "aal2" literal so unknown levels fail closed.
export type AdminAssuranceLevel = "aal1" | "aal2" | (string & {});

export interface AdminAuthUser {
  id: string;
  email: string | null;
  currentLevel: AdminAssuranceLevel | null;
  nextLevel: AdminAssuranceLevel | null;
}

export async function getCurrentAdminUser(): Promise<AdminAuthUser | null> {
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return null;
  // Assurance level steers the operator to enrollment/challenge only; apps/api
  // independently enforces AAL2 on every /v1/admin/* route.
  const { data: assurance, error: assuranceError } =
    await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (assuranceError || !assurance) return null;
  return {
    id: user.id,
    email: user.email ?? null,
    currentLevel: assurance.currentLevel,
    nextLevel: assurance.nextLevel,
  };
}

export async function getCurrentAdminContext(): Promise<AdminSessionContext | null> {
  try {
    const context = await adminApiRequest<AdminSessionContext>("/v1/admin/session");
    return typeof context.role === "string" && (KNOWN_ROLES as readonly string[]).includes(context.role)
      ? context
      : null;
  } catch {
    return null;
  }
}

export async function getCurrentAdminRole(_userId?: string): Promise<Role | null> {
  return (await getCurrentAdminContext())?.role ?? null;
}
