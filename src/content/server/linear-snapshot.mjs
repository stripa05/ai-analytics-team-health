import { mkdirSync, mkdtempSync, readFileSync, renameSync, rmdirSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const requests = {
  issues: {
    label: "83b7dca7-a8f4-42eb-9283-fb26fd46d0ee",
    limit: 100,
    fields: ["id", "uuid", "title", "url", "createdAt", "archivedAt", "completedAt", "startedAt",
      "canceledAt", "dueDate", "status", "statusType", "assignee", "project", "projectId", "team"],
  },
  issueDetails: { fields: ["id", "stateHistory", "relations"] },
  projects: { includeArchived: true, limit: 50, fields: ["id", "uuid", "name", "url", "lead", "initiatives"] },
  initiatives: { includeArchived: true, limit: 50, fields: ["id", "uuid", "name", "url", "owner", "status"] },
  prerequisites: { fields: ["id", "uuid", "title", "url", "archivedAt", "status", "statusType", "assignee", "team"] },
};

const dayInMs = 86_400_000;
const terminalStates = new Set(["completed", "canceled", "duplicate"]);
export const isActive = issue => !issue.archivedAt && !terminalStates.has(issue.statusType);
const name = value => typeof value === "string" ? value : value?.name;

function keyById(rows) {
  const index = new Map();
  for (const row of rows) {
    for (const key of new Set([row.id, row.uuid].filter(Boolean))) {
      if (index.has(key)) throw new Error("Source contains a duplicate record ID");
      index.set(key, row);
    }
  }
  return index;
}

function elapsedInCurrentState(issue, history, asOf) {
  const state = history.find(entry =>
    entry.endedAt === null && entry.state?.name === issue.status && entry.state?.type === issue.statusType);
  const elapsed = asOf - Date.parse(state?.startedAt);
  return Number.isFinite(elapsed) && elapsed >= 0 ? Math.floor(elapsed / dayInMs) : null;
}

const listStep = (name, args) => ({
  title: `Linear MCP · ${name}`,
  detail: `${JSON.stringify(args)}. Continue with the returned cursor until hasNextPage is false.`,
});

const detailStep = (name, args, scope) => ({
  title: `Linear MCP · ${name}`,
  detail: `${JSON.stringify(args)}. ${scope}`,
});

function query(rows, label, generatedAt, evidenceFlow, method, metricDefinitions = []) {
  return {
    rows,
    source: { label, provider: "Linear", executedAt: generatedAt, evidenceFlow, metricDefinitions },
    methods: [{ language: "text", code: method }],
  };
}

export function createSnapshot(input, previous = null, buildStatus = "updating") {
  const { generatedAt, issues, issueDetails, projects, initiatives, prerequisites } = input;
  const asOf = Date.parse(generatedAt);
  if (!Number.isFinite(asOf) || !Array.isArray(issues) || !issues.length ||
    ![issueDetails, projects, initiatives, prerequisites].every(Array.isArray)) {
    throw new Error("Expected a complete Linear capture with a valid timestamp and scoped issue records");
  }

  const projectIndex = keyById(projects);
  const initiativeIndex = keyById(initiatives);
  const upstreamIndex = keyById([...issues, ...prerequisites]);
  const detailIndex = keyById(issueDetails);
  const dependencyRows = [];
  const issueRows = issues.map(issue => {
    if (!issue.id || !issue.statusType) throw new Error("A scoped Linear issue is missing its ID or workflow type");
    const active = isActive(issue);
    const details = detailIndex.get(issue.id);
    if (active && (!Array.isArray(details?.stateHistory) || !Array.isArray(details?.relations?.blockedBy))) {
      throw new Error("Linear issue detail is incomplete; keep the previous snapshot and retry the read");
    }
    const stateDays = active ? elapsedInCurrentState(issue, details.stateHistory, asOf) : null;
    const project = projectIndex.get(issue.projectId);
    const row = {
      id: issue.id, title: issue.title, url: issue.url, team: issue.team, status: issue.status,
      statusType: issue.statusType, active, assignee: name(issue.assignee) || "Unassigned",
      project: project?.name ?? name(issue.project) ?? (issue.projectId ? "Project unavailable" : "Unprojected"),
      projectId: project?.uuid ?? issue.projectId ?? null, dueDate: issue.dueDate ?? null,
      startedAt: issue.startedAt ?? null, completedAt: issue.completedAt ?? null,
      stateDays, blockedDays: issue.status === "Blocked" ? stateDays : null,
    };
    for (const link of new Set((active ? details.relations.blockedBy : []).map(link => link.id))) {
      const upstream = upstreamIndex.get(link);
      if (!upstream?.statusType) throw new Error("A recorded prerequisite was not resolved; retry the read");
      dependencyRows.push({
        consumer: row.id, consumerTitle: row.title, consumerUrl: row.url, consumerDue: row.dueDate,
        team: row.team, project: row.project, assignee: row.assignee,
        upstream: upstream.id, upstreamTitle: upstream.title, upstreamUrl: upstream.url,
        upstreamTeam: upstream.team, upstreamStatus: upstream.status,
        upstreamAssignee: name(upstream.assignee) || "Unassigned", upstreamOpen: isActive(upstream),
      });
    }
    return row;
  });

  const activeProjectIds = new Set(issueRows.filter(row => row.active).map(row => row.projectId));
  const projectRows = projects.filter(project => activeProjectIds.has(project.uuid ?? project.id)).map(project => ({
    id: project.uuid ?? project.id, name: project.name, url: project.url, lead: name(project.lead) ?? "Unassigned",
    initiatives: (project.initiatives ?? []).map(link => {
      const initiative = initiativeIndex.get(link.id);
      return { id: initiative?.uuid ?? link.id, name: initiative?.name ?? link.name };
    }),
  }));
  const linkedInitiatives = new Set(projectRows.flatMap(project => project.initiatives.map(link => link.id)));
  const initiativeRows = initiatives.filter(initiative => linkedInitiatives.has(initiative.uuid ?? initiative.id)).map(initiative => ({
    id: initiative.uuid ?? initiative.id, name: initiative.name, url: initiative.url,
    status: name(initiative.status), lead: name(initiative.owner) ?? "Unassigned",
  }));

  const issueList = listStep("list_issues", requests.issues);
  const detail = detailStep("get_issue", requests.issueDetails, "Resolve each active scoped issue by UUID.");
  const projectList = listStep("list_projects", requests.projects);
  const queries = {
    issues: query(issueRows, "Linear issues tagged Category: AI & Analytics", generatedAt, [issueList, detail],
      "Keep non-archived issues with the exact workspace label across all accessible teams. Active excludes completed, canceled and duplicate workflow types. Use the open matching state history interval for whole elapsed days. A missing interval stays blank.", [
        { label: "Work needing intervention", definition: "Distinct active issues in Blocked status or with a recorded due date earlier than the snapshot date in Pacific time.", componentIds: ["manager-blocked-or-overdue", "manager-intervention", "team-attention"] },
        { label: "Median completed cycle time", definition: "Median elapsed start-to-completion time for current completed issues with valid timestamps in the last 28 complete Pacific days.", componentIds: ["manager-cycle"] },
      ]),
    project_context: query(projectRows, "Linear projects linked to active tagged issues", generatedAt, [issueList, projectList],
      "Join distinct active issue project IDs to project UUIDs. Keep Linear initiative links and the project lead. Unmatched project details stay unavailable."),
    initiatives: query(initiativeRows, "Linear initiatives linked to in-scope projects", generatedAt,
      [projectList, listStep("list_initiatives", requests.initiatives)],
      "Join project initiative links on the returned initiative ID or UUID. Keep the current Linear status and owner."),
    dependencies: query(dependencyRows, "Linear blocked-by relations for active tagged issues", generatedAt, [
      issueList, detail,
      detailStep("get_issue", requests.prerequisites, "Resolve every linked prerequisite not already returned by list_issues, using its relation ID."),
    ], "Emit one row per active consumer and distinct blocked-by issue. Prerequisites are unfinished when they are active, even if they are outside the tagged issue population."),
  };
  const filter = (id, label, field) => ({
    id, label, field, defaultValue: "all", queryIds: ["issues", "dependencies"],
  });
  return {
    ...(previous ?? {
      id: "ai-analytics-team-health",
      title: "AI & Analytics · Team health",
      surface: "dashboard",
      filters: [filter("team", "Team", "team"), filter("project", "Project", "project")],
    }),
    generatedAt, buildStatus, queries: { ...previous?.queries, ...queries },
  };
}

function main(inputPath) {
  if (!inputPath) throw new Error("Usage: node src/content/server/linear-snapshot.mjs <completed-capture.json>");
  const root = fileURLToPath(new URL("../../../", import.meta.url));
  const output = join(root, "src", "data.json");
  const workspaceCache = join(root, ".data-app-assets");
  let previous;
  try {
    previous = JSON.parse(readFileSync(output, "utf8"));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  const snapshot = createSnapshot(JSON.parse(readFileSync(inputPath, "utf8")), previous);
  mkdirSync(workspaceCache, { recursive: true, mode: 0o700 });
  const work = mkdtempSync(join(workspaceCache, "linear-"));
  const staging = join(work, "data.json");
  try {
    writeFileSync(staging, JSON.stringify(snapshot), { mode: 0o600, flag: "wx" });
    renameSync(staging, output);
  } finally {
    try {
      unlinkSync(staging);
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
    rmdirSync(work);
  }
  console.log("Wrote the local dashboard snapshot.");
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) main(process.argv[2]);
