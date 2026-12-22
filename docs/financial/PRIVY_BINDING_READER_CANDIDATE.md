# Privy binding reader implementation candidate

The Dev-only wallet ownership proof schema is not a Privy quorum binding registry. Do not infer a wallet/quorum binding from its rows. A future separately reviewed service-role-only RPC must return exactly one current verified binding, scoped to principal, Supabase subject and Privy app, with revocation semantics and a fresh policy check. The RPC `read_verified_privy_development_bindings` is **not implemented** by the existing Dev migration. Until then, any reader must fail closed; no HTTP route, signing or funding authority is permitted.

This candidate is deliberately an architecture checkpoint, not a deployment or claim of provider readiness.
