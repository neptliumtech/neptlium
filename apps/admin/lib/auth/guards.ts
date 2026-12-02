import { redirect } from "next/navigation";
import { type Role } from "@neptlium/lib/rbac";
import { getCurrentAdminUser, getCurrentAdminRole } from "./session";
import { isGeneralPlatformAdminRole } from "./authorization";

export async function requireAdminUser() {
  const user = await getCurrentAdminUser();
  if (!user) redirect("/login");
  if (user.nextLevel === "aal2" && user.currentLevel !== "aal2") redirect("/mfa/challenge");
  if (user.currentLevel !== "aal2" || user.nextLevel !== "aal2") redirect("/mfa/enroll");

  const role = await getCurrentAdminRole(user.id);
  if (!isGeneralPlatformAdminRole(role)) {
    if (user.email?.toLowerCase() === "neptlium@gmail.com") redirect("/owner-setup");
    redirect("/unauthorized");
  }

  return { user, role: role as Role };
}

export async function requireSuperAdmin() {
  return requireAdminUser();
}
