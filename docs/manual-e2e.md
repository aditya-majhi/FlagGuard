# Manual end-to-end test

This test requires Docker Desktop, a running upstream Flagsmith deployment, and a local organisation API key.

1. Start the official Flagsmith Compose stack and open `http://localhost:8000`.
2. Create the first admin account, organisation, project, and development environment.
3. Create an organisation API key under the organisation API access settings.
4. Copy `.env.example` to `.env.local` and set `DATABASE_URL`, `FLAGSMITH_API_URL`, `FLAGSMITH_MANAGEMENT_API_KEY`, `FLAGSMITH_PROJECT_ID`, and `FLAGSMITH_ENVIRONMENT_KEY`.
5. Initialize the database with `npm run db:push` and start FlagGuard with `npm run dev`.
6. In **Developer request**, submit: `Create a disabled feature flag named holiday_banner in development.`
7. Confirm the proposal is persisted with `PENDING_APPROVAL` and no feature exists yet in Flagsmith.
8. Approve the proposal, then execute it. Confirm the execution report says the feature was read back successfully.
9. In Flagsmith, enable `holiday_banner` only in development, then verify the environment state changes.
10. For the demo SDK flow, run `npm --prefix apps/demo-app start`. Create `checkout_v2_enabled` in Flagsmith and toggle it off/on; the printed `activeCheckout` value must change.

The browser must never receive the Management API key. The demo only uses the public/server-side environment key for flag evaluation, as supported by the Flagsmith SDK.
