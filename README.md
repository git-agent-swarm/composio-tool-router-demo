# Composio Tool Router Demo

Dependency-light Node.js proof for routing agent requests into Composio-style connected-app tool actions.

This repo does not connect to Kobey's Composio account and does not include API keys. It demonstrates the layer a business automation agent needs before touching real tools: choose the right action, validate arguments, enforce approval gates, keep user scoping explicit, redact sensitive data, and support dry runs.

## What It Shows

- Ranks connector actions from a local tool catalog.
- Builds an execution plan with risk labels: `read`, `write`, `external-send`, and `destructive`.
- Requires explicit approval for risky or externally visible actions.
- Keeps a `userId` on every execution plan so connected-account scope is visible.
- Validates required arguments before an action can run.
- Supports dry-run mode that never calls the executor.
- Redacts tokens, API keys, authorization headers, and secret-like values from logs.
- Uses an injected executor in tests, so no Composio or third-party API call is made.

## Quick Start

```bash
npm test
npm start
```

The sample command reads `sample-workflows.json` and prints execution plans for a few common automation requests.

Optional live integration work would wrap `executePlan(plan, executor)` with a backend-only Composio SDK/API executor. Keep API keys in server environment variables only.

## Guardrails

- No Composio dashboard settings, scopes, billing, connected apps, or API keys are changed.
- No cookies, browser sessions, or OAuth tokens are used.
- Tests are fully mocked and do not call Composio.
- `.env` is ignored so local credentials are not committed.
- Risky actions require `approved: true`; otherwise the router returns a blocked plan.

## Public Proof Context

Built by Kobey Dev Services as an AI-agent connector orchestration proof.

- Portfolio: https://kobeydev.web.app
- GitHub org: https://github.com/git-agent-swarm
- Google Developer profile: https://me.developers.google.com/u/116492041557080639666
- Composio docs: https://docs.composio.dev/

## License

MIT. See `LICENSE`.
