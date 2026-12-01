import React from "react";
import { DataComponent, DataTable } from "../../data-app-public.jsx";
export function InitiativeSummary({issues,projects,initiatives,today,columns}){
 const activeProjects=projects.filter(p=>issues.some(r=>r.projectId===p.id));
 const entries=initiatives.map(i=>{
  const linked=activeProjects.filter(p=>p.initiatives?.some(x=>x.id===i.id));
  const cards=issues.filter(r=>linked.some(p=>p.id===r.projectId));
  return {...i,linked,cards,working:cards.filter(r=>r.statusType==="started"&&!["Testing","In Review","Staged"].includes(r.status)).length,review:cards.filter(r=>["Testing","In Review","Staged"].includes(r.status)).length,blocked:cards.filter(r=>r.status==="Blocked").length,overdue:cards.filter(r=>r.dueDate&&r.dueDate<today).length};
 }).filter(i=>i.cards.length).sort((a,b)=>(b.working+b.review)-(a.working+a.review)||a.name.localeCompare(b.name));
 const other=activeProjects.filter(p=>!p.initiatives?.length);
 const unprojected=issues.filter(r=>!r.projectId);
 const displayRows=entries.map(({linked,cards,...i})=>({...i,projects:linked.length,activeCards:cards.length}));
 const projectDetails=(project,cards)=><div className="health-initiative-project" key={project.id}><h4><a href={project.url} target="_blank" rel="noreferrer">{project.name}</a></h4><p className="health-node-meta">Project lead: {project.lead} · {cards.length} active tagged cards</p><DataTable caption={project.name+" · active tagged cards"} rows={cards} columns={columns}/></div>;
 const initiativeRow=i=><details className="health-initiative" key={i.id}><summary><span className="health-initiative-name">{i.name}<small>{i.lead} · Linear status: {i.status}</small></span><span className="health-initiative-signals"><span className="health-signal-info">{i.working} in progress</span><span className="health-signal-review">{i.review} review/testing</span><span className={i.blocked||i.overdue?"health-signal-risk":"health-signal-neutral"}>{i.blocked} blocked · {i.overdue} overdue</span></span></summary><div className="health-initiative-detail"><a href={i.url} target="_blank" rel="noreferrer">Open initiative in Linear ↗</a>{i.linked.map(p=>projectDetails(p,i.cards.filter(r=>r.projectId===p.id)))}</div></details>;
 return <DataComponent id="team-initiatives" title="Active initiatives" kind="custom" variant="card" queryId="initiatives" queryIds={["initiatives","project_context","issues"]} sourceRowsByQuery={{initiatives:entries.map(i=>initiatives.find(x=>x.id===i.id)),project_context:activeProjects,issues}} displayRows={displayRows}>
 <p className="health-attention-caption">Activity reflects tagged cards in this scope; Linear status describes the initiative. Expand a row for projects and cards. Shared projects can appear in several initiatives, so counts overlap.</p>
 <div data-reviewed-rows>{entries.length?entries.slice(0,5).map(initiativeRow):<p className="health-empty">No linked initiatives have active tagged work in this scope.</p>}
 {entries.length>5&&<details className="health-initiative-more"><summary>View all {entries.length} initiatives</summary>{entries.slice(5).map(initiativeRow)}</details>}
 <details className="health-initiative-more"><summary>Other active projects · {other.length} without an initiative · {unprojected.length} unprojected cards</summary>{other.map(p=>projectDetails(p,issues.filter(r=>r.projectId===p.id)))}{unprojected.length>0&&<div className="health-initiative-project"><h4>Work without a project</h4><DataTable caption="Unprojected active tagged cards" rows={unprojected} columns={columns}/></div>}</details></div>
 </DataComponent>;
}
