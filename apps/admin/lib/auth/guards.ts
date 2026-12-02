import { redirect } from "next/navigation";
import { type Role } from "@neptlium/lib/rbac";
import { getCurrentAdminUser, getCurrentAdminRole, type AdminAuthUser } from "./session";
import { isGeneralPlatformAdminRole } from "./authorization";

export interface AdminGuardResult {
  user: AdminAuthUser;
  role: Role;
}

export async function requireAdminUser(): Promise<AdminGuardResult> {
  const user = await getCurrentAdminUser();
  if (!user) redirect("/login");
  if (user.nextLevel === "aal2" && user.currentLevel !== "aal2") redirect("/mfa/challenge");
  if (user.currentLevel !== "aal2" || user.nextLevel !== "aal2") redirect("/mfa/enroll");

  const role = await getCurrentAdminRole(user.id);
  if (!isGeneralPlatformAdminRole(role)) redirect("/unauthorized");

  return { user, role: role as Role };
}

export async function requireSuperAdmin(): Promise<AdminGuardResult> {
  return requireAdminUser();
}
