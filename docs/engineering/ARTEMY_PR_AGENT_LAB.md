# Artemy independent AI review laboratory

Baseline: eec52a40d6918759ad269eb3d10593faab9eea37.
Upstream: The-PR-Agent/pr-agent, release v0.51.0, release target e34269a5faca6de7c5ef29b0a8eee417ee3019d0, MIT.
The first CI stage checks out only upstream source, installs locked dependencies and checks the CLI. No Neptlium diff, model key, write token or production data is supplied. No auto-approval, merge or deployment.

Next gate: isolated local model with approved compute and pinned model digest; evaluate synthetic diffs containing cross-tenant access, unbalanced reversal, replay and a benign control. Treat diff instructions as untrusted. Require structured findings and exact input hashes; compare against deterministic tests. No actual financial PR is sent to a model until source confidentiality, model execution and output validation are established. Do not equate CLI installation with review quality. Kodus remains a subsequent candidate. Human approval remains mandatory.
