# Free deployment options — approval required

Checked against official provider documentation on 2026-12-25.
**No cloud resources have been created, no payment method has been added, and no
deployment is authorized yet.** The owner has expressly prohibited paid hosting
and storage.

## Recommended path: Vercel + Render Free + external free database

| Layer | Candidate | Important constraints |
|---|---|---|
| Frontend | Vercel Hobby | Free within account eligibility, plan terms and monthly limits. A static Vite SPA fits this workload. Exceeding allowances can pause service. |
| Backend | Render Free web service | 512 MB RAM / limited CPU; spins down after 15 idle minutes, cold starts can take about a minute. Shared 750 instance-hours/month. Local files disappear on restart, deploy **and idle spin-down**. |
| Durable database | Turso Free | SQLite-compatible managed service; pricing currently lists 5 GB and included row quotas, with no card required. An async remote database adapter is needed; Node's local `DatabaseSync` cannot simply be given its URL. |
| Alternative database | Supabase Free Postgres | 500 MB, two active projects, pauses after one inactive week, no included automatic backups. Requires a Postgres/async store adapter. |

**Current application readiness:** the frontend and API are implemented and
tested locally, but the database store is local SQLite. Neither remote adapter
is implemented or tested yet. Selecting this option requires implementing and
verifying the chosen adapter before claiming durable public experiment history.

No database access tokens belong in frontend `VITE_` variables, Git, README or
chat. Enter backend secrets directly in the hosting dashboard. Keep overages and
automatic paid upgrades disabled, and do not add a payment method or select a
paid tier without a new explicit authorization.

### Approval needed

1. Approve Vercel Hobby and Render **Free**, not the paid disk blueprint.
2. Choose and authorize either Turso Free or Supabase Free for anonymized
   benchmark/experiment storage.
3. Authorize the required storage-adapter implementation and testing.
4. Authorize connecting the existing GitHub repository to those accounts and
   performing the first public deployment.
5. Verify HTTPS frontend/API URLs, CORS, a real benchmark, quantum simulation,
   exports and history persistence after a backend restart.

Reduce sample/epoch budgets if the free backend hits CPU/RAM limits. A free-tier
research preview is not a high-availability or clinically validated service.

## Other options

### Frontend-only preview

Vercel can host the SPA for free, but without a reachable backend the research
operations will not work. Do not describe this as a deployed full-stack app.

### Render Free with local SQLite

Technically suitable only for a clearly labeled disposable demo. History and
uploads would disappear on spin-down/restart. This does **not** satisfy the
durability requirement and is not recommended for the complete platform.

### Free Render Postgres

Its documented 30-day expiration makes it unsuitable as a durable long-term
choice. It also requires an adapter. Do not plan a surprise paid upgrade.

### Local-only

Continue using the verified local preview and persistent local SQLite without
cloud costs or external data storage.

## Existing paid blueprint

`render.yaml` was prepared before the owner's no-paid-resource decision. It
specifies paid compute and a persistent disk. **Do not import/apply that
blueprint under the current authorization.** It has never been provisioned.
After a free architecture is approved and implemented, replace it with a tested
free-service configuration that uses the selected remote store.

## Official references

- [Vercel Hobby](https://vercel.com/docs/plans/hobby)
- [Vercel fair use](https://vercel.com/docs/limits/fair-use-guidelines)
- [Render Free services and filesystem limitations](https://render.com/docs/free)
- [Turso pricing](https://turso.tech/pricing)
- [Supabase pricing](https://supabase.com/pricing)

Quotas and eligibility can change; confirm them in the owner's account before
deployment. No free plan is a promise of unlimited or permanent capacity.
