# AI & Analytics Team Health

React dashboard source exported from the reviewed local Data app on November 30, 2026.

## Included

- Authored dashboard components and styles in `src/content` and `src/theme.css`.
- Shared application runtime, build configuration, protected integrity inventory, scripts, and documentation.
- A clean Git history for future code review and changes.

Live Linear records (`src/data.json`), generated dashboards, refresh evidence, dependencies, environment files, and inherited Git histories are excluded. The non-secret `.openai/hosting.json` runtime binding is retained unchanged because it is covered by the protected inventory; it grants no hosting access.

## Build requirements

This export requires an authorized `src/data.json` snapshot, intentionally ignored by Git. Obtain it through the approved original dashboard refresh workflow. Do not commit operational data or credentials.

The current build depends on the installed OpenAI Data plugin source-build helper and its supported Node toolchain. A clone alone is not runnable: no development fixture or standalone build migration is supplied. Install declared dependencies using the applicable lockfile, then use the Data source-build helper with `--source` against this folder. Preserve protected runtime files and verify them with `node scripts/verify-protected-runtime.mjs`.

Keep the original authoring app for data refresh and deployment until a portable build and authorized data integration are configured. This source repository does not automatically deploy a dashboard or enable GitHub Pages.

## Making changes

1. Branch from `main` using `feature/<description>` or `fix/<description>`.
2. Update authored components and styles; follow `AGENTS.md`.
3. Validate using authorized local data and review the resulting dashboard.
4. Commit source changes, open a pull request, and merge reviewed work.

Example commit: `feat: improve team delivery summary`.

Repository visibility is private. Invite approved collaborators through GitHub repository settings. No license has been assigned; apply the organization-approved policy before broader distribution.
