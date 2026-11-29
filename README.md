# FlagGuard AI

FlagGuard is an agentic release-safety workflow for reviewing pull requests, proposing safe feature flags, and executing approved changes in Flagsmith.

This repository is a single-user, local-demo MVP. It does not implement user authentication, GitHub OAuth, or GitHub App integration.

## Prerequisites

- Node.js 20 or newer
- npm
- A running Flagsmith instance
- A GitHub fine-grained Personal Access Token for private repositories or higher API limits
- A Gemini API key for AI-assisted PR review

## 1. Install

From the repository root:

```powershell
npm install
Copy-Item .env.example .env.local
```

On WSL, run all Node, Prisma, and Next.js commands from WSL. Do not alternate between Windows and WSL processes because that can create incompatible `.next` bundles.

```bash
cd /mnt/d/Flagsmith
npm install
cp .env.example .env.local
```

## 2. Configure `.env.local`

At minimum, configure the database, encryption key, and Gemini settings:

```env
DATABASE_URL="file:./dev.db"
CREDENTIAL_ENCRYPTION_KEY=""
GEMINI_API_KEY=""
FLAGGUARD_GEMINI_MODEL="gemini-2.5-flash"
```

Generate the encryption key with Node.js:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Copy the generated 64-character hexadecimal value into `.env.local`:

```env
CREDENTIAL_ENCRYPTION_KEY=your-64-character-hex-value
```

Keep this key private, do not commit `.env.local`, and do not change the key after saving integrations. Existing credentials cannot be decrypted with a different key.

GitHub and Flagsmith credentials do not need to be placed in `.env.local`; configure them through Settings. These legacy variables remain supported as server-side fallbacks:

```env
FLAGSMITH_API_URL="http://localhost:8000/api/v1"
FLAGSMITH_MANAGEMENT_API_KEY=""
FLAGSMITH_PROJECT_ID=""
FLAGSMITH_ENVIRONMENT_KEY=""
GITHUB_TOKEN=""
```

## 3. Initialize Prisma and SQLite

```bash
npm run db:generate
npm run db:push
```

`db:push` creates or updates the local SQLite schema while preserving existing FlagGuard records. Encrypted integration records are stored in this database.

## 4. Start Flagsmith

Run Flagsmith using the [official Docker deployment](https://docs.flagsmith.com/deployment-self-hosting/hosting-guides/docker), or use an accessible hosted/self-managed instance.

Make sure you have an organization, project, environment, and Organization Management API key. A typical local URL is:

```text
http://localhost:8000
```

FlagGuard accepts the root URL and automatically uses the management API under `/api/v1`.

## 5. Start FlagGuard

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

For a production-style local run:

```bash
npm run build
npm run start
```

## 6. Connect integrations

Open **Settings → Integrations**.

### GitHub

1. Create a fine-grained PAT from [GitHub token settings](https://github.com/settings/personal-access-tokens/new?type=beta).
2. Grant only the repository permissions required to read pull requests and contents.
3. Paste the token into the password field.
4. Select **Save and validate**.

FlagGuard validates the token with GitHub, displays the connected username, and encrypts the token before storing it. The token is never returned to the browser.

### Flagsmith

1. Enter the Flagsmith API base URL, such as `http://localhost:8000`.
2. Enter the Organization Management API key.
3. Select **Save and discover**.

FlagGuard validates the URL and key, then discovers accessible organizations, projects, and environments. The management key is encrypted before storage and never returned to the browser.

Credential-management endpoints are restricted to local development. Do not expose this MVP directly through a public deployment.

## 7. End-to-end workflow

### Developer Request

1. Open **Developer request**.
2. Describe the desired release change.
3. Select the discovered Flagsmith project and environment.
4. Submit the request.
5. Review the generated proposal.
6. Approve or reject it from the proposal screen or **Flag proposals**.
7. Execute an approved proposal.

Execution creates a disabled feature flag in Flagsmith and verifies it by reading the feature back.

### PR Review

1. Open **PR analysis**.
2. Enter a GitHub pull request URL.
3. Select the Flagsmith target.
4. Start analysis.
5. Review deterministic findings and Gemini findings when `GEMINI_API_KEY` is configured.
6. Review the proposed flag and optional safe diff.
7. Approve, reject, or execute the proposal.

PR analysis uses the saved GitHub PAT when connected. Gemini remains server-side and receives bounded PR metadata, patches, and source excerpts. Repository text and code comments are treated as untrusted input.

## Proposal safeguards

- Only approved proposals can execute.
- Rejected proposals cannot execute.
- Successful proposals cannot execute twice.
- PR proposals are checked against the analyzed commit SHA before execution.
- Proposal hashes and execution results are persisted.
- Approval, rejection, execution, and risk findings are available in the activity and audit views.

## Useful commands

```bash
npm run dev          # Start development server
npm run dev:webpack  # Start without Turbopack
npm run typecheck    # TypeScript validation
npm test             # Test suite
npm run build        # Production build
npm run db:generate  # Generate Prisma Client
npm run db:push      # Apply Prisma schema to SQLite
```

## Troubleshooting

### `Cannot find module './897.js'`

Stop all Next.js processes and remove the generated bundle. Restart from one environment only:

```bash
rm -rf .next
npm install
npm run db:generate
npm run dev
```

### Prisma engine or `spawn EPERM` on Windows

Stop running Node processes and rerun the Prisma command. If using WSL, execute the command from WSL instead of Windows PowerShell.

### Flagsmith returns HTML or a 502 error

Check that the base URL points to the Flagsmith server, not the FlagGuard frontend. Use `http://localhost:8000` for a typical local deployment, then reconnect Flagsmith in Settings.

### Credentials cannot be decrypted

Restore the original `CREDENTIAL_ENCRYPTION_KEY`. Changing or deleting it makes previously encrypted credentials unreadable; reconnecting them with the original key and database is required.
