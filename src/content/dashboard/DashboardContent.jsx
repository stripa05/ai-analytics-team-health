import React from "react";
import { DataComponent, DataTable, EvidenceChart, Filters, MetricCard, Section, SortableItem, SortableRegion, useDataApp, useDashboardTabs, useSectionFilters } from "../../data-app-public.jsx";
import "./health.css";
import { InitiativeSummary } from "./InitiativeSummary.jsx";
import { isInProgress, isInReview } from "./delivery-metrics.js";

const terminal = s => ["completed","canceled","duplicate"].includes(s);
const date = v => v ? new Intl.DateTimeFormat("en-CA",{timeZone:"America/Los_Angeles",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date(v)) : null;
const pretty = v => v ? new Intl.DateTimeFormat("en-US",{timeZone:"America/Los_Angeles",month:"short",day:"numeric"}).format(new Date(v.length===10?v+"T12:00:00Z":v)) : "Not set";
const median = vals => { const a=vals.filter(Number.isFinite).sort((a,b)=>a-b); return a.length ? (a[Math.floor((a.length-1)/2)]+a[Math.ceil((a.length-1)/2)])/2 : null; };
const counts = (rows,key) => Object.entries(rows.reduce((a,r)=>(a[r[key]]=(a[r[key]]||0)+1,a),{})).map(([label,count])=>({label,count})).sort((a,b)=>b.count-a.count||a.label.localeCompare(b.label));
const stage = r => r.status==="Blocked"?"Blocked":r.statusType==="backlog"?"Backlog":r.status==="Todo"?"Ready to start":["Testing","In Review","Staged"].includes(r.status)?"Review / testing / staged":r.statusType==="started"?"In progress":r.status;
const ownerFilters = [{ id: "owner", label: "Owner", field: "assignee", queryIds: ["issues", "dependencies"] }];
const itemLink = (v,r) => <a href={r.url} target="_blank" rel="noreferrer">{v}</a>;
const issueColumns = [{field:"id",label:"Issue",renderCell:itemLink},{field:"title",label:"Deliverable"},{field:"status",label:"Status",presentation:"status"},{field:"assignee",label:"Owner"},{field:"project",label:"Project"},{field:"dueDate",label:"Due",renderCell:v=>pretty(v)}];
const blockedColumns = [{field:"id",label:"Issue",renderCell:itemLink},{field:"title",label:"Deliverable"},{field:"assignee",label:"Owner"},{field:"blockedDays",label:"Days blocked"},{field:"dueDate",label:"Due",renderCell:v=>pretty(v)},{field:"project",label:"Project"}];
const dependencyColumns = [{field:"consumer",label:"Consumer",renderCell:(v,r)=><a href={r.consumerUrl} target="_blank" rel="noreferrer">{v}</a>},{field:"consumerTitle",label:"Deliverable"},{field:"upstream",label:"Predecessor",renderCell:(v,r)=>r.upstreamUrl?<a href={r.upstreamUrl} target="_blank" rel="noreferrer">{v}</a>:v},{field:"upstreamTitle",label:"Needed from upstream"},{field:"upstreamStatus",label:"Upstream status",presentation:"status"},{field:"upstreamAssignee",label:"Upstream owner"},{field:"consumerDue",label:"Consumer due",renderCell:v=>pretty(v)}];
function EvidenceTable({id,title,rows,columns=issueColumns,queryId="issues",empty,description}){
 return <DataComponent id={id} title={title} queryId={queryId} kind="table" variant="card" displayRows={rows} sourceRows={rows}>{description&&<p className="health-attention-caption">{description}</p>}{rows.length?<DataTable caption={title} rows={rows} columns={columns}/>:<div className="health-empty">{empty||"No matching records in this scope."}</div>}</DataComponent>;
}
function Metric({id,title,value,description,rows,displayRows=rows,queryId="issues"}){
const tone=id.includes("blocked")||id.includes("overdue")?"risk":id.includes("review")||id.includes("unowned")?"review":"info";
return <MetricCard id={id} title={title} value={value} description={description} queryId={queryId} sourceRows={rows} displayRows={displayRows} className={"health-metric health-metric-"+tone}/>;
}
function Missing({title,reason}){return <div className="health-missing"><span className="health-state">Not measured</span><h3>{title}</h3><p>{reason}</p></div>;}
function WorkflowBadge({status}){
 const tone=status==="Blocked"?"blocked":status==="In Progress"?"started":["Testing","In Review","Staged"].includes(status)?"review":["Done","Completed"].includes(status)?"done":"queued";
 return <span className={"health-workflow health-workflow-"+tone}>{status||"Unknown"}</span>;
}
function DependencyMap({edges,issues}){
 const groups=Object.entries(edges.reduce((out,edge)=>{(out[edge.project]??=[]).push(edge);return out;},{}));
 return <DataComponent id="platform-dependency-map" title="What needs to finish first" queryId="dependencies" queryIds={["dependencies","issues"]} kind="custom" variant="card" sourceRows={edges} sourceRowsByQuery={{dependencies:edges,issues:issues.filter(r=>edges.some(e=>e.consumer===r.id))}} displayRows={edges}>
 <p className="health-map-caption">Required work → affected delivery. Badges show the current Linear workflow status; a dependency link does not mean the delivery issue is in Blocked status.</p>
 <div className="health-dependency-map" data-reviewed-rows>
 {groups.length?groups.map(([project,links])=><section className="health-dependency-project" key={project}><h3>{project}</h3>
 {Array.from(new Set(links.map(e=>e.consumer))).map(id=>{const required=links.filter(e=>e.consumer===id);const issue=issues.find(r=>r.id===id);return <div className="health-dependency-flow" key={id}>
 <div className="health-prerequisites">{required.map(edge=><div className="health-dependency-node" key={edge.upstream}>
 <div className="health-node-top"><a href={edge.upstreamUrl} target="_blank" rel="noreferrer">{edge.upstream}</a><WorkflowBadge status={edge.upstreamStatus}/></div>
 <div className="health-node-title">{edge.upstreamTitle}</div><div className="health-node-meta">{edge.upstreamAssignee||"Unassigned"} · {edge.upstreamTeam||"Team unavailable"}</div>
 </div>)}</div>
 <div className="health-dependency-arrow" aria-label="required before"><span>required before</span><b aria-hidden="true">→</b></div>
 <div className="health-dependency-node health-delivery-node"><div className="health-node-top"><a href={required[0].consumerUrl} target="_blank" rel="noreferrer">{id}</a><WorkflowBadge status={issue?.status}/></div><div className="health-node-title">{required[0].consumerTitle}</div><div className="health-node-meta">{issue?.assignee||"Owner unavailable"} · Due {pretty(required[0].consumerDue)}</div></div>
 </div>;})}</section>):<div className="health-empty">No unfinished prerequisites are recorded in this scope.</div>}
 </div></DataComponent>;
}
export function DashboardContent(){
const app=useDataApp();
const {activeTabId}=useDashboardTabs([{id:"team",label:"Team Delivery",filterIds:["team","project"]},{id:"manager",label:"Delivery Performance",previousLabels:["Manager Health"],filterIds:["team","project"]},{id:"platform",label:"Dependency view",previousLabels:["Platform Health"],filterIds:["team","project"]}]);
const tab=activeTabId||"team";
const ownerScope = useSectionFilters(ownerFilters);
const rows = tab === "team" ? ownerScope.reviewedRows("issues", ["id"]) : app.reviewedRows("issues", ["id"]);
const filters = app.snapshot.filters.filter(filter => filter.id !== "owner");
const shownFilters = tab === "team" ? [...filters, ...ownerFilters] : filters;
const active=rows.filter(r=>r.active);
const deps = app.reviewedRows("dependencies", ["consumer", "upstream"]);
const openDeps=deps.filter(r=>r.upstreamOpen===true);
const blocked=active.filter(r=>r.status==="Blocked").sort((a,b)=>(b.blockedDays??-1)-(a.blockedDays??-1));
const review=active.filter(isInReview);
const progress=active.filter(isInProgress);
const stateColumns=[issueColumns[0],{field:"stateDays",label:"Days in state",renderCell:v=>v==null?"Unavailable":v},issueColumns[3],issueColumns[1],issueColumns[4],issueColumns[5]];
const aged=items=>[...items].sort((a,b)=>(b.stateDays??-1)-(a.stateDays??-1));
const projects=app.queries.project_context.rows;
const initiatives=app.queries.initiatives?.rows||[];
const today=date(app.snapshot.generatedAt);
const until=new Date(today+"T12:00:00Z");until.setUTCDate(until.getUTCDate()+14);
const nextDate=until.toISOString().slice(0,10);
const dated=active.filter(r=>r.dueDate);
const overdue=dated.filter(r=>r.dueDate<today);
const upcoming=active.filter(r=>r.dueDate&&r.dueDate>=today&&r.dueDate<=nextDate).sort((a,b)=>a.dueDate.localeCompare(b.dueDate));
const unowned=active.filter(r=>r.assignee==="Unassigned");
const ownershipColumns=[issueColumns[0],{field:"team",label:"Team"},issueColumns[1],issueColumns[2],issueColumns[4],issueColumns[5]];
const ownershipSort=(a,b)=>(a.statusType==="backlog")-(b.statusType==="backlog")||(a.dueDate||"9999").localeCompare(b.dueDate||"9999")||a.id.localeCompare(b.id,undefined,{numeric:true});
const crossTeamUnowned=unowned.filter(r=>r.team!=="AI and Analytics").sort(ownershipSort);
const aiaUnowned=unowned.filter(r=>r.team==="AI and Analytics");
const aiaQueue=aiaUnowned.filter(r=>r.statusType!=="backlog").sort(ownershipSort);
const aiaBacklog=aiaUnowned.filter(r=>r.statusType==="backlog").sort(ownershipSort);
const working=active.filter(r=>r.statusType==="started");
const start=new Date(today+"T12:00:00Z");start.setUTCDate(start.getUTCDate()-28);const startDate=start.toISOString().slice(0,10);
const completed=rows.filter(r=>r.statusType==="completed"&&r.completedAt&&date(r.completedAt)>=startDate&&date(r.completedAt)<today);
const cycles=completed.filter(r=>r.startedAt&&Date.parse(r.completedAt)>=Date.parse(r.startedAt));
const cycle=median(cycles.map(r=>(Date.parse(r.completedAt)-Date.parse(r.startedAt))/86400000));
const workByProject=counts(working,"project").slice(0,8);
const displayedWorkProjects=new Set(workByProject.map(r=>r.label));
const displayedWorking=working.filter(r=>displayedWorkProjects.has(String(r.project)));
const stageRows=counts(active.map(r=>({...r,stage:stage(r)})),"stage");
const attention=[...blocked,...overdue.filter(x=>!blocked.includes(x))];
const monday=new Date(today+"T12:00:00Z");monday.setUTCDate(monday.getUTCDate()-((monday.getUTCDay()+6)%7));const weekStart=monday.toISOString().slice(0,10);
const thisWeekCompleted=rows.filter(r=>r.statusType==="completed"&&r.completedAt&&date(r.completedAt)>=weekStart&&Date.parse(r.completedAt)<=Date.parse(app.snapshot.generatedAt));
const undatedWorking=working.filter(r=>!r.dueDate);
const blockerContext=attention.map(r=>({...r,requiredWork:deps.filter(e=>e.consumer===r.id&&e.upstreamOpen).map(e=>e.upstream+": "+e.upstreamTitle).join("; ")||"No unfinished prerequisite link recorded"}));
const intervention=attention.map(r=>({...r,attentionReason:[r.status==="Blocked"?"Blocked":null,r.dueDate&&r.dueDate<today?"Overdue":null].filter(Boolean).join(" · ")}));
const interventionColumns=[issueColumns[0],{field:"attentionReason",label:"Attention needed"},{field:"team",label:"Team"},issueColumns[1],issueColumns[2],issueColumns[3],{field:"blockedDays",label:"Days blocked"},issueColumns[5],issueColumns[4]];
const weekly=Array.from({length:4},(_,i)=>{const begin=new Date(start);begin.setUTCDate(begin.getUTCDate()+i*7);const end=new Date(begin);end.setUTCDate(end.getUTCDate()+7);const b=begin.toISOString().slice(0,10),en=end.toISOString().slice(0,10);return {label:pretty(b)+"–"+pretty(new Date(end.getTime()-86400000).toISOString().slice(0,10)),count:completed.filter(r=>date(r.completedAt)>=b&&date(r.completedAt)<en).length};});
const dependencyProjects=counts(openDeps,"project");
const teams=counts(openDeps,"upstreamTeam");
const consumerCount=new Set(openDeps.map(r=>r.consumer)).size;
const upstreamCount=new Set(openDeps.map(r=>r.upstream)).size;
const projectsCount=new Set(openDeps.map(r=>r.project)).size;
return <article className="health-page">
<Filters filters={shownFilters} queries={app.queries} values={{ ...app.filters, ...ownerScope.values }}
 onChange={(id, value) => id === "owner" ? ownerScope.setFilter(id, value) : app.setFilter(id, value)} sticky/>
<div className="health-context"><span><strong>{active.length}</strong> active tagged issues · {new Set(active.map(r=>r.project).filter(p=>p!=="Unprojected")).size} project contexts</span><span>Linear snapshot · {pretty(app.snapshot.generatedAt)}, {new Intl.DateTimeFormat("en-US",{timeZone:"America/Los_Angeles",hour:"numeric",minute:"2-digit"}).format(new Date(app.snapshot.generatedAt))} PT</span></div>
{tab==="team"&&<>
<SortableRegion id="health-team-kpis" variant="freeform" authoredRevision={1} className="health-kpis">
<SortableItem id="team-progress" kind="metric"><Metric id="team-progress" title="In progress" value={progress.length} description="Started work excluding blocked, review, testing and staged issues" rows={progress}/></SortableItem>
<SortableItem id="team-review" kind="metric"><Metric id="team-review" title="Review / testing / staged" value={review.length} description="Work waiting for its next completion or release step" rows={review}/></SortableItem>
<SortableItem id="team-blocked" kind="metric"><Metric id="team-blocked" title="Explicitly blocked" value={blocked.length} description="Current Blocked workflow state" rows={blocked}/></SortableItem>
</SortableRegion>
<Section id="team-portfolio-heading" title="Outcomes we are supporting" spacing="after-metrics">
<InitiativeSummary issues={active} projects={projects} initiatives={initiatives} today={today} columns={issueColumns}/>
</Section>
<Section id="team-now-heading" title="Needs a response">
<EvidenceTable id="team-attention" title="Blocked or overdue work" rows={blockerContext} columns={[...blockedColumns,{field:"requiredWork",label:"Recorded prerequisites"}]} empty="No explicitly blocked or overdue dated work."/>
<p className="health-caption">Review queues below are ordered by time in the current workflow state, measured at the snapshot. These are elapsed days, not time since the last edit.</p>
<div className="health-review-grid">{["In Review","Testing","Staged"].map(status=><EvidenceTable key={status} id={"team-queue-"+status.toLowerCase().replaceAll(" ","-")} title={status+" · "+review.filter(r=>r.status===status).length} rows={aged(review.filter(r=>r.status===status))} columns={stateColumns}/>)}</div>
</Section>
<Section id="team-working-heading" title="Current delivery">
<EvidenceTable id="team-working" title="Work in progress" rows={aged(progress)} columns={stateColumns} description="Owner, project and elapsed days in the current workflow state. Use the Owner filter to focus this page."/>
</Section>
<Section id="team-next-heading" title="Dated work in the next two weeks">
<EvidenceTable id="team-dated" title="Upcoming issue commitments" rows={upcoming} empty="No active issues have a structured due date in the next two weeks. Undated work is not a confirmed delivery commitment."/>
<details className="health-details"><summary>Started work without a due date ({undatedWorking.length})</summary><EvidenceTable id="team-undated-working" title="Started work with no recorded due date" rows={undatedWorking} description="Confirm whether a delivery date is needed. Undated work is a scheduling question, not automatically a late commitment."/></details>
</Section>
<Section id="team-completed-heading" title="Recently completed"><EvidenceTable id="team-completed-week" title={"Completed this week · since "+pretty(weekStart)} rows={thisWeekCompleted.sort((a,b)=>b.completedAt.localeCompare(a.completedAt))} columns={[issueColumns[0],issueColumns[1],issueColumns[3],issueColumns[4],{field:"completedAt",label:"Completed",renderCell:v=>pretty(v)}]} description="Monday through the snapshot, including the partial current day. Completed workflow cards do not imply accepted business outcomes."/></Section>
<details className="health-details"><summary>Browse all active work, including backlog</summary><EvidenceTable id="team-all" title="All active tagged work" rows={active}/></details>
</>}
{tab==="manager"&&<>
<SortableRegion id="health-manager-kpis" variant="freeform" authoredRevision={1} className="health-kpis health-manager-kpis">
<SortableItem id="manager-overdue" kind="metric"><Metric id="manager-overdue" title="Overdue dated work" value={dated.length ? overdue.length : "Not measured"} description={dated.length+" of "+active.length+" active issues have a due date"} rows={overdue}/></SortableItem>
<SortableItem id="manager-unowned" kind="metric"><Metric id="manager-unowned" title="Without an owner" value={unowned.length} description={active.length?"Of "+active.length+" active issues":"No active issues in this scope"} rows={unowned}/></SortableItem>
<SortableItem id="manager-cycle" kind="metric"><Metric id="manager-cycle" title="Median completed cycle time" value={cycle==null?"Not measured":cycle.toFixed(1)+" days"} description={cycles.length+" of "+completed.length+" completions have usable start/end timestamps · last 28 complete days (Pacific time)"} rows={completed} displayRows={cycles}/></SortableItem>
<SortableItem id="manager-blocked-or-overdue" kind="metric"><Metric id="manager-blocked-or-overdue" title="Blocked or overdue work" value={attention.length} description={dated.length ? "Active issues in the Blocked workflow state or past their recorded due date. Each issue is counted once." : "Counts explicitly blocked issues. No active issues have a recorded due date."} rows={attention}/></SortableItem>
</SortableRegion>
<Section id="manager-flow-heading" title="Delivery flow" columns={2} spacing="after-metrics">
<EvidenceChart id="manager-wip" title="Started work by project · largest eight" queryId="issues" spec={{type:"horizontalBar",x:"label",y:"count",valueDecimals:0,colors:{count:"var(--chart-1)"}}} rows={workByProject} sourceRows={displayedWorking} height={310} variant="card"/>
<EvidenceChart id="manager-completions" title="Completions by seven-day period" queryId="issues" spec={{type:"bar",x:"label",y:"count",valueDecimals:0,colors:{count:"var(--chart-1)"}}} rows={weekly} sourceRows={completed} height={310} variant="card"><p className="health-caption">Last 28 complete days. Current label membership; counts are completed workflow records, not accepted business outcomes.</p></EvidenceChart>
</Section>
<Section id="manager-blockers-heading" title="Delivery Attention">
<EvidenceTable id="manager-cross-team-ownership" title={"Cross-team ownership gaps · "+crossTeamUnowned.length} rows={crossTeamUnowned} columns={ownershipColumns} description="Unassigned tagged cards outside the AIA team. Agree an accountable owner with the receiving team. Todo and other non-backlog work appear before future backlog." empty="No unassigned tagged cards outside AIA in this scope."/>
<EvidenceTable id="manager-intervention" title={"Work needing intervention · "+intervention.length} rows={intervention} columns={interventionColumns} description="Blocked or overdue work. Resolve the blocker or agree a recovery step with the owner; these signals do not automatically require leadership escalation." empty="No explicitly blocked or overdue dated cards in this scope."/>
<EvidenceTable id="manager-aia-ownership" title={"AIA ownership queue · "+aiaQueue.length} rows={aiaQueue} columns={ownershipColumns} description="Unassigned AIA cards outside backlog, including Todo. Assign an owner or confirm the next step." empty="No unassigned AIA cards outside backlog in this scope."/>
<details className="health-details"><summary>Future AIA backlog needing triage ({aiaBacklog.length})</summary><EvidenceTable id="manager-aia-unowned-backlog" title="Unassigned AIA backlog" rows={aiaBacklog} columns={ownershipColumns} description="Future work to triage before it enters delivery. An unassigned backlog card alone is not an escalation."/></details>
</Section>

</>}
{tab==="platform"&&<>
<DependencyMap edges={openDeps} issues={rows}/>
</>}
<footer className="health-footer">Includes Linear issues tagged “Category: AI &amp; Analytics” across teams.</footer>
</article>;
}








