# AI & Analytics Team Health

React dashboard source exported from the reviewed local Data app on November 30, 2026.

## Included

- Authored dashboard components and styles in `src/content` and `src/theme.css`.
- Shared application runtime, build configuration, protected integrity inventory, scripts, and documentation.
- A clean Git history for future code review and changes.

Live Linear records (`src/data.json`), generated dashboards, refresh evidence, dependencies, environment files, and inherited Git histories are excluded. The non-secret `.openai/hosting.json` runtime binding is retained unchanged because it is covered by the protected inventory; it grants no hosting access.

## Refresh from a clean checkout

Open this repository in Codex with the authorized Stellarus Linear connector and the OpenAI Data plugin available. Ask Codex to **refresh AI & Analytics Team Health from Linear using the workflow in README.md**. This refresh runs on demand through Codex's authenticated Linear MCP tools. It requires no Linear token in the repository and no files from the previous laptop.

1. Read the exact requests exported by [the snapshot builder](src/content/server/linear-snapshot.mjs). Verify the label ID still resolves to `Category: AI & Analytics`. Read `list_issues` across teams for that ID and follow each returned cursor until the final page.
2. For each issue where `isActive` is true, call `get_issue` by UUID with `requests.issueDetails`. Collect state history and `blockedBy` relations. Resolve any prerequisite absent from the scoped issue results by its relation ID with `requests.prerequisites`. A failed tool call requires a retry before replacing the snapshot.
3. Read all pages of `list_projects` and `list_initiatives` using the recorded field selections. Keep projects attached to active scoped issues and initiative records linked to those projects. Project IDs in issues use UUIDs. Resolve links against both the returned ID and UUID.
4. In a temporary file accessible only to the current user, store `generatedAt` (ISO UTC time when the capture finished) and the response arrays `issues`, `issueDetails`, `projects`, `initiatives`, and `prerequisites`. Build the local snapshot with `node src/content/server/linear-snapshot.mjs <capture.json>`, then remove the temporary capture after validation. The builder writes `src/data.json` atomically and preserves the identity and metadata of an existing local snapshot. A fresh checkout uses the repository's stable local preview ID. If recovering an existing published dashboard, obtain its verified snapshot identity and presentation before publishing.
5. Follow [AGENTS.md](AGENTS.md) for the installed Data plugin's prebuilt `build --separate-data` path. Serve `dist/` on loopback and reconcile the snapshot totals, KPI cards, and source rows. Check Team and Project filters, the local-only Owner filter, and the Dependency view. Set `buildStatus` to `complete` and rebuild for delivery.

The GitHub repository contains source code and the refresh recipe. Operational records in `src/data.json`, temporary captures, and build bundles stay local. This workflow refreshes the local dashboard. Hosting and scheduled refresh use separate configuration.

## Making changes

1. Branch from `main` using `feature/<description>` or `fix/<description>`.
2. Update authored components and styles; follow `AGENTS.md`.
3. Validate using authorized local data and review the resulting dashboard.
4. Commit source changes, open a pull request, and merge reviewed work.

Example commit: `feat: improve team delivery summary`.

Repository visibility is private. Invite approved collaborators through GitHub repository settings. No license has been assigned; apply the organization-approved policy before broader distribution.
