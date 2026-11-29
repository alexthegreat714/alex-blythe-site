# CloudOS public source snapshot

These archives accompany the public CloudOS build write-up. They contain the application source, configuration templates, implementation notes, lockfiles and tests for the two standalone projects. The v1 archive also includes the CloudOS-specific Aegis bridge and viewer source. That adapter expects an existing authenticated Aegis host and is not required for a local CloudOS run.

Start with `README.md` in each version. The root `wrangler.jsonc` deploys the Worker, and v1 has a separate Pages configuration in `pages/`. Start with local tests. Replace example names and origins before deploying, create your own provider resources, and set your own generated secrets through the providers. Leave the v1 owner access default enabled. Keep production proof and deployment scripts pointed at a disposable environment during verification. Do not reuse fixture keys on a deployed copy.

## v1 local verification

Use Node.js 22 and Python 3.11 or newer. From the extracted v1 directory:

```sh
npm ci
npm run assets
npm run typecheck
npm run build
npm test
npx playwright install chromium
npm run proof
```

The assets command fetches the pinned v86 and guest dependencies described by the asset lockfiles. The proof boots a disposable Linux guest, tests checkpoint/restore and ownership, and runs a bounded background task. It does not require Google billing, a production R2 account, or a live VM. The v1 guest egress unit and Linux namespace proof are in `infra/gcp/`. Run the latter only on a disposable Linux host or namespace with the listed tools.

## v2 local verification

From the extracted v2 directory:

```sh
npm ci
npm run build
npm test
```

The suite verifies numerical reducers, persistence, access checks, lease fencing and native graph dependencies using local fixtures. Production browser and connector proofs in `scripts/` require your own disposable deployment and private operator configuration. Native workers additionally require Docker. Deno and GitHub runners are optional adapters with separate provider requirements.

`proof/handoff/` and `proof/benchmark/` contain the isolated two-provider proof and timing harness. Read their setup guides before starting a new account-bound deployment. The website publishes all 60 benchmark trials as CSV and timing, methodology, and usage summaries as JSON.

`verification.json` beside the website downloads contains the selected observed results from the original live runs. The source bundles use example hostnames, account and project identifiers, an empty identity registry, and no saved sessions, billing records, production credentials, VM images or checkpoints. Original unpublished proof records and runtime state are separate from the public package. Provider service definitions and source notices are preserved. See v1 `LICENSE` and the third-party notices included with v1.
