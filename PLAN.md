# FlagGuard AI implementation plan

## Current phase: Phase 5 — polish and verification

## FlagGuard v2 addendum — P0 onboarding and dynamic workspace

- [x] Add server-side Flagsmith organisation/project/environment discovery
- [x] Remove manual project-ID entry from Developer Request and PR Review UI
- [x] Resolve selected project/environment names to internal IDs on the server
- [x] Persist PR repository-to-Flagsmith project/environment mappings
- [x] Reuse saved repository mappings during future PR analysis
- [x] Add database-backed overview aggregation endpoint and metrics
- [x] Add real LLM structured risk analysis with bounded, read-only evidence input
- [x] Add stale PR head SHA revalidation before execution
- [ ] Complete live self-hosted Flagsmith end-to-end verification

- [x] Inspect workspace and runtime
- [x] Verify official Flagsmith integration approach
- [x] Create Next.js/TypeScript application shell
- [x] Add Prisma data model for analyses, proposals, approvals, and executions
- [x] Add a server-side Flagsmith Management API adapter boundary
- [x] Add a dark developer-tool dashboard shell with real empty/loading/error states
- [ ] Install dependencies and run typecheck/tests
- [ ] Start the official Flagsmith Docker Compose stack and verify credentials

## Phase 2 — developer-initiated workflow

- [x] Add validated instruction intake
- [x] Add deterministic proposal generation for simple flag requests
- [x] Persist proposals and approval state
- [x] Execute approved feature creation idempotently
- [x] Read back and verify created features

### Phase 2 verification notes

- `npm run typecheck` passes.
- `npm run build` passes and includes `/api/proposals`, decision, and execution routes.
- Prisma schema validation is part of the build, but `prisma db push` currently returns a blank local schema-engine error on this Windows environment. The next setup step is to resolve that local Prisma engine issue or run the same command in the supported Node/Docker development environment.
- No Flagsmith write has been performed because this workspace has no configured Management API key.

## Phase 3 — PR analysis

- [x] Add GitHub URL parsing and Octokit adapter
- [x] Add changed-file retrieval and repository inspection
- [x] Add TypeScript flag-reference analysis
- [x] Reuse the proposal and approval pipeline

### Phase 3 verification notes

- `npm run typecheck` passes.
- `npm run build` passes and includes `/api/pr-analysis`.
- Public PR reads use Octokit without a token; `GITHUB_TOKEN` is supported server-side for private repositories and higher rate limits.
- The analyzer is intentionally bounded and heuristic: it detects supported TypeScript patterns and reports evidence; it does not claim perfect semantic safety.
- No GitHub write operation is implemented in this phase.

## Phase 4 — patch generation

- [x] Support safe TypeScript checkout/recommendation guard patches
- [x] Generate reviewable unified diff artifacts without arbitrary code execution
- [ ] Add optional draft PR creation behind explicit approval

### Phase 4 verification notes

- `generateSafeTypeScriptPatches` only handles a conservative same-function/different-return-call pattern with both base and head source available.
- Generated patches are persisted on the proposal and displayed as review-only artifacts.
- Flag creation and code patch artifacts remain separate operations; FlagGuard never executes or applies generated code.

## Phase 5 — polish and verification

- [x] Add execution history, settings, and audit views
- [x] Add Vitest coverage for approval and integration safeguards
- [x] Document a manual end-to-end test against self-hosted Flagsmith
- [ ] Verify build, tests, and local demo behavior against a running Flagsmith instance

## Remaining phases

Phase 5 is now in verification. The remaining work is a live end-to-end run against self-hosted Flagsmith and the optional draft GitHub PR operation. Docker is not installed in this workspace, so live verification could not be performed here.

## External setup needed

1. Install Docker Desktop and start the upstream Flagsmith Compose stack.
2. Create the first local Flagsmith admin account, project, and environment.
3. Provide local-only values in `.env.local` for the Flagsmith Management API key and SDK environment key.
4. Optionally provide `GITHUB_TOKEN` and an LLM provider key for later phases.

## Integration notes

- Flagsmith writes will only happen in the server-side execution engine after explicit approval.
- Management credentials and GitHub credentials will never be sent to browser code.
- The current dashboard is intentionally backed by typed local data until the Phase 2 persistence/API slice is complete.
- Docker availability could not be verified on this machine (`docker` is not currently on PATH).
