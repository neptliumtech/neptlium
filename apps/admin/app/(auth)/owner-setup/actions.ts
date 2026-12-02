"use server";

import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { adminApiRequest } from "@/lib/api";

export async function provisionPrimaryOwner(formData: FormData) {
  if (formData.get("confirmOwner") !== "on") {
    throw new Error("Primary owner confirmation is required.");
  }
  await adminApiRequest<{ status: string }>("/v1/admin/bootstrap/primary-owner", {
    method: "POST",
    headers: { "Idempotency-Key": randomUUID() },
    body: JSON.stringify({ confirmOwner: true }),
  });
  redirect("/dashboard");
}
