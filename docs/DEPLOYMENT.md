# Deployment & GitHub handoff

**No public deployment has been performed. No cloud costs have been incurred.**

## Local

Install Node 24 LTS (minimum 24.13) from https://nodejs.org/ and Git from
https://git-scm.com/downloads. Then:

```sh
npm ci
cp .env.example .env
npm run dev
```

PowerShell: `Copy-Item .env.example .env`. The frontend is http://localhost:5173;
API health is http://localhost:4000/api/health.

For this build session, portable Node and MinGit were downloaded from their
official release sources into `%LOCALAPPDATA%\Temp\opencode`. They do not modify
your permanent PATH. To use them in PowerShell:

```powershell
$env:PATH = "$env:LOCALAPPDATA\Temp\opencode\node-v24.13.0-win-x64;$env:LOCALAPPDATA\Temp\opencode\mingit\cmd;$env:PATH"
npm.cmd run dev
```

## GitHub — authorized existing destination

The owner authorized connecting and pushing `main` to
https://github.com/reshmask123/qubit-health. The existing public repository was
verified empty before connecting it as `origin`; no duplicate was created.
Official GitHub CLI browser authentication completed as `reshmask123`, including
workflow permission. A normal, non-force push to `main` succeeded; the public
repository and matching commit were verified. Check the implementation report
and Actions page for CI verification status.
Local generated commits use the clearly identified build-agent identity, not an
invented owner identity. Do not force-push or replace history.

Install the official [GitHub CLI](https://cli.github.com/) if needed. Authenticate
in the official browser flow:

```sh
gh auth login --hostname github.com --git-protocol https --web
gh auth refresh --hostname github.com --scopes workflow
gh auth status
```

Never paste a password or token into chat, source or `.env` committed to Git.
This project's existing `origin` is already connected. For subsequent authorized
updates, inspect it and push normally:

```sh
git remote -v
git push origin main
```

Do not create a duplicate repository or rewrite history. Configure branch protection
to require the `verify` CI job. Local passing checks are not proof that hosted
GitHub Actions has run; verify the first workflow run after pushing.

## Render backend — persistent disk is a paid resource

**Current owner instruction: no paid hosting or storage. Do not apply the paid
blueprint below.** Free alternatives and their required adapter work are
documented in `FREE_DEPLOYMENT_OPTIONS.md`; deployment needs separate approval.

`render.yaml` prepares **Starter compute plus a 1 GB persistent disk**. Both can
incur recurring charges; obtain authorization and check current
[Render pricing](https://render.com/pricing) before creating the service.
The blueprint is configuration only and has not been provisioned.

The free ephemeral filesystem is unsuitable for persistent SQLite experiment
history. Do not deploy this SQLite configuration on a free ephemeral plan and
claim durability. Use the paid disk or separately implement a supported managed
database adapter. Disk-backed services are single-instance and may have
deployment downtime; keep independent backups.

- Connect the authorized GitHub repository in Render.
- Build: `npm ci && npm run build -w server`.
- Start: `node server/dist/index.js`.
- Node: 24.13.0; host: `0.0.0.0`; port: injected by Render.
- Health: `/api/health`.
- Database: `/var/data/qubithealth.sqlite`.
- Dataset cache: `/var/data/datasets`.
- `CORS_ORIGINS`: exact authorized Vercel URL, no trailing slash.
- `WORKSPACE_KEY`: generated secret; distribute privately to workspace users.
  The frontend prompts for it and keeps it only in sessionStorage. It is not
  embedded in public build assets. This is shared access, not per-user auth.

## Vercel frontend

- Import the same authorized repository, root = repository root.
- Build/output are supplied by `vercel.json`.
- Set `VITE_API_URL=https://YOUR-RENDER-SERVICE.onrender.com/api` **before build**.
- Use only HTTPS for the public backend and frontend.
- `vercel.json` rewrites frontend routes to the SPA; API calls use the absolute
  environment URL, not a nonexistent Vercel API backend.
- Rebuild when changing VITE environment values.
- Update backend CORS when assigning a production/custom domain. Unlisted
  preview deployments intentionally cannot access the API.
- Vercel plan eligibility and usage limits depend on the owner/account and use.
  Do not assume every use is covered by a free plan.

## Public verification checklist (not yet run)

- [ ] Public frontend opens over HTTPS; deep SPA routes refresh correctly.
- [ ] Public backend `/api/health` returns `status: ok`.
- [ ] Workspace-key access succeeds; missing key is denied.
- [ ] CORS allows the exact frontend origin, denies unlisted origins.
- [ ] All three datasets load with attribution and expected dimensions.
- [ ] Real-data benchmark completes and progress reaches actual completion.
- [ ] Quantum Bell circuit gives 0.5 for `00` and `11`.
- [ ] History survives a backend restart/redeployment.
- [ ] Held-out demonstration and explanation requests work.
- [ ] CSV and JSON exports download; print report is readable.
- [ ] Mobile navigation and responsive tables work.

Record verified URLs and the deployed commit in `docs/IMPLEMENTATION_REPORT.md`
only after all checks complete.
