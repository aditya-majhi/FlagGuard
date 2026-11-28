# FlagGuard AI

FlagGuard is an agentic release-safety workflow for proposing and safely creating Flagsmith feature flags.

## Run locally

```powershell
npm install
Copy-Item .env.example .env.local
npm run db:generate
npm run db:push
npm run dev
```

Set `DATABASE_URL` in `.env.local`. For the Phase 2 workflow, also set `FLAGSMITH_API_URL`, `FLAGSMITH_MANAGEMENT_API_KEY`, `FLAGSMITH_PROJECT_ID`, and optionally `FLAGSMITH_ENVIRONMENT_KEY`.

When Flagsmith credentials are configured, Developer Request and PR Review discover accessible projects and environments server-side. Select names in the UI; numeric project IDs and secret keys stay on the server. PR analysis persists a repository mapping so later analyses can resolve the target automatically.

Open `http://localhost:3000`, choose **Developer request**, submit a natural-language request, review the generated operation, approve it, and execute it. Execution is server-side only and verifies the created feature by reading it back from Flagsmith.

## Phase 2 API

- `POST /api/proposals` creates a validated, deterministic proposal.
- `POST /api/proposals/:id/decision` records explicit approval or rejection.
- `POST /api/proposals/:id/execute` executes only an approved proposal and prevents duplicate success.
- `GET /api/proposals` lists persisted proposals and recent execution state.
- `POST /api/pr-analysis` retrieves a GitHub PR, inspects changed TypeScript/TSX files at the head SHA, persists risk findings, and creates the same approval-ready proposal shape.

When the PR matches a conservative supported pattern, the proposal also contains a reviewable unified diff generated from the base and head source. The diff is never executed or applied automatically; it is kept separate from the Flagsmith operation.

Management API credentials are never sent to the browser. Flagsmith should be started using its [official Docker deployment](https://docs.flagsmith.com/deployment-self-hosting/hosting-guides/docker); create the local project, environment, and organisation API key in the Flagsmith dashboard before enabling execution.

For PR analysis, provide `GITHUB_TOKEN` in `.env.local` when analyzing private repositories or when unauthenticated GitHub rate limits are insufficient. The analyzer reads PR metadata, changed files, and source content only; code comments and repository text are treated as untrusted input.

To enable AI review, set `OPENAI_API_KEY` (or the existing `LLM_API_KEY`) and optionally `FLAGGUARD_LLM_MODEL`. The PR route sends only bounded PR metadata, patches, and source excerpts to the OpenAI Responses API, requests a strict JSON schema, and validates the returned object with Zod. If no key is configured, the response explicitly reports AI as unconfigured and uses deterministic analysis only.
