import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@neptlium/lib/supabase/server";
import { adminApiRequest } from "@/lib/api";
import { provisionPrimaryOwner } from "./actions";

type OwnerBootstrapStatus = {
  status: "available" | "provisioned" | "blocked";
  email_verified: boolean;
  assurance_level: "aal2";
  super_admin_assigned: boolean;
  bootstrap_available: boolean;
};

export default async function OwnerSetupPage() {
  const supabase = await createSupabaseServerClient();
  const [{ data: { user }, error: userError }, { data: assurance, error: assuranceError }] = await Promise.all([
    supabase.auth.getUser(),
    supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
  ]);
  if (userError || !user) redirect("/login");
  if (assuranceError || assurance.currentLevel !== "aal2" || assurance.nextLevel !== "aal2") {
    redirect("/mfa/challenge");
  }
  if (user.email?.toLowerCase() !== "neptlium@gmail.com") redirect("/unauthorized");

  const status = await adminApiRequest<OwnerBootstrapStatus>("/v1/admin/bootstrap/primary-owner/status");
  if (status.status === "provisioned") redirect("/dashboard");

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-xl items-center px-6 py-12">
      <section className="w-full rounded-xl border border-border-default bg-surface-card p-7">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-text-muted">Neptlium company identity</p>
        <h1 className="mt-3 text-2xl font-semibold text-text-primary">Primary owner setup</h1>
        <p className="mt-2 text-sm leading-6 text-text-muted">
          This one-time bootstrap is restricted to the verified Neptlium owner account, an AAL2 session and an empty primary-administrator slot.
        </p>
        <dl className="mt-7 space-y-3 rounded-lg border border-border-default bg-surface-primary p-4 text-sm">
          <div className="flex justify-between gap-4"><dt className="text-text-muted">Signed-in identity</dt><dd className="text-right font-medium text-text-primary">{user.email}</dd></div>
          <div className="flex justify-between gap-4"><dt className="text-text-muted">Email verification</dt><dd className="text-text-primary">{status.email_verified ? "Verified" : "Not verified"}</dd></div>
          <div className="flex justify-between gap-4"><dt className="text-text-muted">Authentication assurance</dt><dd className="text-text-primary">{status.assurance_level}</dd></div>
          <div className="flex justify-between gap-4"><dt className="text-text-muted">Primary administrator slot</dt><dd className="text-text-primary">{status.bootstrap_available ? "Available" : "Unavailable"}</dd></div>
        </dl>
        {status.bootstrap_available ? (
          <form action={provisionPrimaryOwner} className="mt-6 space-y-5">
            <label className="flex items-start gap-3 text-sm leading-6 text-text-secondary">
              <input className="mt-1 size-4" type="checkbox" name="confirmOwner" required />
              <span>I confirm that I am the designated primary company owner for Neptlium and that this account is the intended owner identity.</span>
            </label>
            <button className="w-full rounded-lg bg-text-primary px-4 py-3 text-sm font-semibold text-surface-card" type="submit">
              Provision primary owner access
            </button>
          </form>
        ) : (
          <p className="mt-6 rounded-lg border border-border-default p-4 text-sm text-text-muted">
            Primary owner provisioning is blocked because an administrator is already assigned or this identity has an incompatible role. No additional super-administrator can be created from this page.
          </p>
        )}
      </section>
    </main>
  );
}
