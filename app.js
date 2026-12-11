"use strict";
let D,A;
const $=id=>document.getElementById(id);
const MON=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
function el(tag,props,kids){const e=document.createElement(tag);if(props)for(const k in props)e[k]=props[k];(kids||[]).forEach(k=>e.append(k));return e}
const T=(t,cls)=>el("span",{className:cls||"",textContent:t});
const badge=(cls,t)=>T(t||cls,"badge "+cls);
function fmtDate(s){const m=/^(\d{4})-(\d\d)-(\d\d)/.exec(s||"");return m?(+m[3])+" "+MON[+m[2]-1]+" "+m[1]:s||"no date"}
function plural(n,w){return n+" "+w+(n===1?"":"s")}
function label(s){return s>=.4?"strong":s>=.25?"medium":"weak"}
const rows=new Map(),hubEls=[];let cur=null,hist=[];

/* ---- main: hubs > contents > versions ---- */
function versionsBox(a){
 const box=el("div",{className:"vers"});
 a.versions.forEach((v,i)=>{
  const w=el("div",{className:"ver"+(i?" old":"")},[T(fmtDate(v.date),"d"),
   el("span",{},[badge(v.state),T(i?"  version "+v.n:"  newest, version "+v.n,"small mute"),T("  from "+(v.kind||"unknown source"),"small mute")])]);
  w.lastChild.title=v.source;
  w.append(el("div",{className:"w small",textContent:v.change.length>240?v.change.slice(0,239)+"…":v.change||"No change note.",title:v.change}));
  w.append(readButton(v));box.append(w)});
 return box}
function contentRow(a){
 const r=el("div",{className:"content"+(hidden(a)?" isdraft":"")});r.dataset.id=a.id;
 const n=a.versions.length;
 const tog=el("button",{className:"tog",title:"Show versions",disabled:!n});tog.setAttribute("aria-expanded","false");
 let box=null;
 const flip=()=>{if(!n)return;const open=tog.getAttribute("aria-expanded")==="true";
  tog.setAttribute("aria-expanded",String(!open));if(open){box.remove();box=null}else{box=versionsBox(a);r.append(box)}};
 tog.onclick=flip;r.flip=flip;r.isOpen=()=>!!box;
 const t=el("button",{className:"ctitle",textContent:a.title});t.onclick=()=>open(a.id,false);
 const vc=el("button",{className:"vc",textContent:n?plural(n,"version"):"no versions",disabled:!n,style:"border:0;background:none;padding:0"});vc.onclick=flip;
 r.append(el("div",{className:"crow"},[tog,t,badge(a.state),T(a.views.toLocaleString("en-US")+" views","vc"),vc]));
 return r}
function drawHubs(){const box=$("hubs");
 D.hubs.forEach(h=>{
  const mb=el("button",{className:"mapbtn",textContent:"Show map",title:"Show this hub and its contents as a map"});
  mb.onclick=e=>{e.preventDefault();e.stopPropagation();go({t:"h",id:h.key},true)};
  const d=el("details",{className:"hub"},[el("summary",{},[T(h.name,"nm"),T(plural(h.ids.length,"content"),"cnt"),mb])]);
  if(h.hint)d.append(el("div",{className:"hint",textContent:h.hint}));
  h.ids.map(i=>A.get(i)).sort((x,y)=>hidden(x)-hidden(y)||y.views-x.views||x.title.localeCompare(y.title))
   .forEach(a=>{const r=contentRow(a);rows.set(a.id,r);d.append(r)});
  d.hubKey=h.key;hubEls.push(d);box.append(d)});
 box.append(el("div",{className:"empty",id:"none",textContent:"No content matches your search.",hidden:true}))}
function filter(){const q=$("q").value.trim().toLowerCase();let any=false;
 hubEls.forEach(d=>{let n=0;d.querySelectorAll(".content").forEach(r=>{const a=A.get(r.dataset.id);
   const hit=!q||(a.title+" "+a.catName).toLowerCase().includes(q);r.hidden=!hit;if(hit)n++});
  d.hidden=!n;if(n)any=true;if(q)d.open=true});
 $("none").hidden=any}
$("q").oninput=filter;

/* ---- opening a content or a hub: show its map on the right ---- */
let showSem=false,showOld=false;const openGroups=new Set();
const sameView=(a,b)=>a&&b&&a.t===b.t&&a.id===b.id;
function go(v,fromSide){
 if(fromSide)hist=[];else if(cur&&!sameView(cur,v))hist.push(cur);
 cur=v;
 if(v.t==="a"){if($("q").value){$("q").value="";filter()}
  const r=rows.get(v.id);r.closest("details").open=true;
  document.querySelectorAll(".content.flash").forEach(x=>x.classList.remove("flash"));
  r.classList.add("flash");r.scrollIntoView({block:"center"})}
 drawer()}
const open=(id,fromSide)=>{if(A.get(id))go({t:"a",id},fromSide)};
const hidden=a=>a.state==="draft"||a.old;
function related(title,list,render){
 const box=el("div",{},[el("h3",{textContent:title+" ("+list.length+")"})]);
 if(!list.length)box.append(el("div",{className:"note",textContent:"None."}));
 list.forEach(x=>box.append(render(x)));return box}
function rrow(o,extra,note){
 const r=el("div",{className:"rrow"},[el("span",{className:"t",textContent:o.title})]);
 r.append(el("span",{className:"m"},[T(o.catName+" "),...(extra||[])]));
 if(note)r.append(el("span",{className:"m",textContent:note}));
 r.onclick=()=>open(o.id,false);return r}

/* ---- the map (SVG): centre = selected content or hub, spokes around it ---- */
const NS="http://www.w3.org/2000/svg",GW=680,LW=170,CW=180,LH=16;
function sv(tag,attrs,text){const e=document.createElementNS(NS,tag);for(const k in attrs)e.setAttribute(k,attrs[k]);if(text!=null)e.textContent=text;return e}
function wrap(s,n,max){const L=[];let c="";for(const w of s.split(/\s+/)){if(c&&(c+" "+w).length>n){L.push(c);c=w}else c=c?c+" "+w:w}if(c)L.push(c);
 if(L.length>max){L.length=max;L[max-1]=L[max-1].slice(0,Math.max(1,n-1))+"…"}return L}
function lines(g,x,y0,list,cls,anchor){const t=sv("text",{x:x,y:y0,"text-anchor":anchor,class:cls});
 list.forEach((s,i)=>t.append(sv("tspan",{x:x,dy:i?LH:0},s)));g.append(t)}
function entriesFor(side,items,grouped){
 if(!grouped)return items.map(a=>({k:"n",a}));
 const by=new Map();items.forEach(a=>{if(!by.has(a.catName))by.set(a.catName,[]);by.get(a.catName).push(a)});
 const out=[];by.forEach((l,cat)=>{if(l.length<2){out.push({k:"n",a:l[0]});return}
  const key=side+":"+cat,op=openGroups.has(key);out.push({k:op?"h":"g",key,cat,n:l.length});if(op)l.forEach(a=>out.push({k:"n",a}))});
 return out}
function entryText(e){return e.k==="n"?wrap(e.a.title,21,3):wrap(e.cat+" ("+e.n+")"+(e.k==="g"?" +":" -"),21,2)}
function stackH(es){return es.reduce((s,e)=>s+entryText(e).length*LH+10,0)}
/* draw one side; dir: "in" (arrow into the centre), "out" (arrow out of it) or "" (plain spoke) */
function drawSideEntries(svg,es,left,cy,ay0,dir,empty,redraw){
 const dotX=left?LW+22:GW-LW-22,ax=left?GW/2-CW/2:GW/2+CW/2,col=dir==="in"?"#d9730d":dir==="out"?"#2457d6":"#9aa3b5";
 if(!es.length){const t=sv("text",{x:left?LW+10:GW-LW-10,y:cy+4,"text-anchor":left?"end":"start",class:"sm"});
  empty.forEach((s,i)=>t.append(sv("tspan",{x:left?LW+10:GW-LW-10,dy:i?LH:0},s)));svg.append(t);return}
 let y=cy-stackH(es)/2;
 es.forEach(e=>{const tx=entryText(e),h=tx.length*LH+10,yc=y+h/2,g=sv("g",{class:"node"});
  if(e.k!=="h"){
   const ay=ay0+Math.max(-14,Math.min(14,(yc-cy)*0.12)),dx=dotX-ax,dy=yc-ay,len=Math.hypot(dx,dy)||1,r=e.k==="g"?9:7;
   const x2=dotX-dx/len*(r+1),y2=yc-dy/len*(r+1);
   const ln=dir==="in"?[x2,y2,ax,ay]:[ax,ay,x2,y2];
   svg.append(sv("line",{x1:ln[0],y1:ln[1],x2:ln[2],y2:ln[3],stroke:col,"stroke-width":1.5,"marker-end":dir?"url(#"+(dir==="in"?"mo":"mb")+")":"none"}));
   if(e.k==="g")g.append(sv("circle",{cx:dotX,cy:yc,r:9,fill:"#1d2433"}),sv("text",{x:dotX,y:yc+4,"text-anchor":"middle",fill:"#fff","font-size":13},"+"));
   else{const a=e.a,d=a.state==="draft"||a.old;g.append(sv("circle",{cx:dotX,cy:yc,r:6,fill:d?"#fff":"#1f9d55",stroke:d?"#7b8499":"#14663a","stroke-width":2,"stroke-dasharray":a.old&&a.state!=="draft"?"3 2":"none"}))}}
  const lx=left?dotX-14:dotX+14,anchor=left?"end":"start";
  lines(g,lx,yc-(tx.length-1)*LH/2+5,tx,"lbl"+(e.k==="n"&&hidden(e.a)?" mu":"")+(e.k==="h"?" hd":""),anchor);
  if(e.k==="n"){g.append(sv("title",{},e.a.title+" ("+e.a.catName+(e.a.state==="draft"?", draft":e.a.old?", older version":"")+")"));g.onclick=()=>open(e.a.id,false)}
  else{g.append(sv("title",{},e.cat+": click to "+(e.k==="g"?"show":"hide")+" these "+e.n+" contents"));g.onclick=()=>{openGroups.has(e.key)?openGroups.delete(e.key):openGroups.add(e.key);redraw()}}
  svg.append(g);y+=h})}
function centreBox(svg,cy,title,cls){const tx=wrap(title,19,4),h=tx.length*LH+16;
 svg.append(sv("rect",{x:GW/2-CW/2,y:cy-h/2,width:CW,height:h,rx:8,fill:"#1d2433"}));
 const t=sv("text",{x:GW/2,y:cy-(tx.length-1)*LH/2+5,"text-anchor":"middle",class:"ctr"});
 tx.forEach((s,i)=>t.append(sv("tspan",{x:GW/2,dy:i?LH:0},s)));svg.append(t,sv("title",{},title));return h}
function makeSvg(){const svg=sv("svg",{viewBox:"0 0 "+GW+" 100",role:"img"});
 const d=sv("defs",{});[["mo","#d9730d"],["mb","#2457d6"]].forEach(([id,c])=>{
  const m=sv("marker",{id,viewBox:"0 0 10 10",refX:"9",refY:"5",markerWidth:"7",markerHeight:"7",orient:"auto"});
  m.append(sv("path",{d:"M0 0L10 5L0 10z",fill:c}));d.append(m)});svg.append(d);return svg}
function finish(svg,H){svg.setAttribute("viewBox","0 0 "+GW+" "+Math.ceil(H));return svg}
function contentMap(a,redraw){
 const svg=makeSvg(),vis=x=>showOld||!hidden(x);
 const all=(ids)=>ids.map(i=>A.get(i)).filter(Boolean),ins=all(a.in),outs=all(a.out);
 const sems=a.sem.filter(s=>A.get(s[0]));
 const grouped=ins.length+outs.length>=20;
 const L=entriesFor("in",ins.filter(vis),grouped),R=entriesFor("out",outs.filter(vis),grouped);
 const ctx=wrap(a.title,19,4).length*LH+16,body=Math.max(stackH(L),stackH(R),ctx,50)+30,cy=body/2;
 const hid=(x=>x.filter(y=>!vis(y)).length);
 svg.append(sv("text",{x:LW+10,y:14,"text-anchor":"end",class:"cap"},"Linked from ("+ins.length+")"),sv("text",{x:GW-LW-10,y:14,class:"cap"},"Links to ("+outs.length+")"));
 const ch=centreBox(svg,cy+8,a.title);const c0=cy+8;
 const emptyIn=ins.length&&!L.length?["Only drafts or","older versions."]:["Nothing links","to this article."];
 const emptyOut=outs.length&&!R.length?["Only drafts or","older versions."]:["This article","links to nothing."];
 drawSideEntries(svg,L,true,c0,c0,"in",emptyIn,redraw);drawSideEntries(svg,R,false,c0,c0,"out",emptyOut,redraw);
 let H=body+16;
 if(showSem){const rowsS=sems.map(s=>[A.get(s[0]),s]).filter(([o])=>vis(o));
  const y0=H+4;svg.append(sv("path",{d:"M"+GW/2+","+(c0+ch/2)+" V"+y0+" H16",fill:"none",stroke:"#9aa3b5","stroke-width":1.5,"stroke-dasharray":"5 4"}));
  svg.append(sv("text",{x:30,y:y0+22,class:"cap"},"Related by meaning, not linked ("+rowsS.length+")"));
  let y=y0+34,lastY=y0;
  if(!rowsS.length)svg.append(sv("text",{x:30,y:y+4,class:"sm"},sems.length?"Only drafts or older versions (tick the box above to show them).":"No content related by meaning."));
  rowsS.forEach(([o,s])=>{const t1=wrap(o.title,70,2),meta=label(s[1])+" match"+(s[3]==="approved"?" (approved)":"")+(o.cat!==a.cat?" · other category: "+o.catName:" · same category"),t3=wrap(s[2],85,2);
   const h=t1.length*LH+LH+t3.length*LH+10,yc=y+6,g=sv("g",{class:"node"});
   svg.append(sv("line",{x1:16,y1:yc,x2:30,y2:yc,stroke:"#9aa3b5","stroke-width":1.5,"stroke-dasharray":"3 3"}));
   const d=hidden(o);g.append(sv("circle",{cx:38,cy:yc,r:6,fill:d?"#fff":"#1f9d55",stroke:d?"#7b8499":"#14663a","stroke-width":2}));
   lines(g,52,yc+4,t1,"lbl"+(d?" mu":""),"start");lines(g,52,yc+4+t1.length*LH,[meta],"sm","start");lines(g,52,yc+4+(t1.length+1)*LH,t3,"sm","start");
   g.append(sv("title",{},o.title+" ("+o.catName+")"));g.onclick=()=>open(o.id,false);svg.append(g);lastY=yc;y+=h});
  svg.insertBefore(sv("line",{x1:16,y1:y0,x2:16,y2:lastY,stroke:"#9aa3b5","stroke-width":1.5,"stroke-dasharray":"5 4"}),svg.children[1]);
  H=y+8}
 return [finish(svg,H),sems.filter(s=>!vis(A.get(s[0]))).length+hid(ins)+hid(outs),sems.length]}
function hubMap(h,redraw){
 const svg=makeSvg(),vis=x=>showOld||!hidden(x);
 const all=h.ids.map(i=>A.get(i)).sort((x,y)=>hidden(x)-hidden(y)||y.views-x.views),shown=all.filter(vis);
 const L=shown.filter((_,i)=>i%2===0).map(a=>({k:"n",a})),R=shown.filter((_,i)=>i%2).map(a=>({k:"n",a}));
 const body=Math.max(stackH(L),stackH(R),70)+30,cy=body/2;
 centreBox(svg,cy,h.name);
 drawSideEntries(svg,L,true,cy,cy,"",["No content"],redraw);drawSideEntries(svg,R,false,cy,cy,"",[""],redraw);
 return [finish(svg,body),all.length-shown.length]}
function legend(parts){return el("div",{className:"legend"},parts.map(p=>el("span",{},[el("span",{className:"sw "+p[0]}),T(p[1])])))}
function check(text,on,fn){const c=el("input",{type:"checkbox",checked:on});c.onchange=()=>fn(c.checked);return el("label",{className:"chk"},[c,T(" "+text)])}
let shown=null;
function drawer(){const p=$("drawer"),keep=sameView(shown,cur)?p.scrollTop:0;p.textContent="";shown=cur;
 if(!cur){p.className="";return}p.className="on";
 const back=el("button",{textContent:"← Back",disabled:!hist.length});back.onclick=()=>{const prev=hist.pop();cur=null;go(prev,false)};
 const close=el("button",{textContent:"Close"});close.onclick=()=>{cur=null;hist=[];drawer()};
 p.append(el("div",{className:"bar"},[back,el("span",{className:"sp"}),close]));
 const body=el("div"),redraw=()=>drawer();
 if(cur.t==="h"){const h=D.hubs.find(x=>x.key===cur.id);const [svg,nh]=hubMap(h,redraw);
  p.append(el("h1",{textContent:h.name}),el("div",{className:"para",textContent:(h.hint?h.hint+" ":"")+plural(h.ids.length,"content")+"; click a content to open it."}),
   check("Show drafts and older versions ("+nh+" hidden)",showOld,v=>{showOld=v;redraw()}),
   legend([["live","live"],["draft","draft or older version (grey ring)"]]),el("div",{className:"gwrap"},[svg]));
  p.scrollTop=keep;return}
 const a=A.get(cur.id),[svg,nh,ns]=contentMap(a,redraw);
 p.append(el("h1",{textContent:a.title}));
 const hubName=(D.hubs.find(h=>h.ids.includes(a.id))||{}).name||"no hub";
 p.append(el("div",{className:"metaline"},[badge(a.state),T(a.catName+" · "+hubName+" · "+plural(a.views,"view")+" · "+(a.versions.length?plural(a.versions.length,"version")+", newest "+fmtDate(a.versions[0].date):"no versions stored"))]));
 p.append(stageControl(a));
 p.append(check("Show related by meaning ("+ns+")",showSem,v=>{showSem=v;redraw()}),
  check("Show drafts and older versions ("+nh+" hidden)",showOld,v=>{showOld=v;redraw()}),
  legend([["lin","orange: links to this content"],["lout","blue: this content links to"],["live","live"],["draft","draft or older (grey ring)"]]),
  el("div",{className:"gwrap"},[svg]));
 if(a.why)p.append(el("h3",{textContent:"Why it is here"}),el("div",{className:"para",textContent:a.why}));
 if(a.excerpt)p.append(el("h3",{textContent:"Start of the text"}),el("div",{className:"para",textContent:a.excerpt}));
 const plain=ids=>ids.map(i=>A.get(i)).filter(Boolean);
 const withTag=o=>rrow(o,o.cat!==a.cat?[badge("other","other category")]:null);
 const det=el("details",{className:"g"},[el("summary",{textContent:"The same links as a list"}),
  related("This article links to",plain(a.out),withTag),related("Linked from",plain(a.in),withTag),
  related("Related by meaning",a.sem.filter(s=>A.get(s[0])).map(s=>[A.get(s[0]),s]),([o,s])=>
   rrow(o,[badge(s[3]==="approved"?"approved":"proposed",label(s[1])+" match"+(s[3]==="approved"?" (approved)":"")),
    ...(o.cat!==a.cat?[T(" "),badge("other","other category")]:[])],s[2]))]);
 p.append(det);p.scrollTop=keep}
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&cur){cur=null;hist=[];drawer()}});

/* ---- sidebar: facts + ongoing work ---- */
function group(title,openIt,cls){const d=el("details",{className:"g "+(cls||"")},[el("summary",{textContent:title})]);d.open=!!openIt;return d}
function srow(id,main,meta){const r=el("div",{className:"srow"},[el("span",{className:"t",textContent:main})]);
 if(meta)r.append(el("span",{className:"m",textContent:meta}));r.onclick=()=>open(id,true);return r}
function days(d){return d==null?"waiting time unknown":d===0?"today":plural(d,"day")}
function drawSide(){const s=$("side"),F=D.facts;s.textContent="";
 s.append(el("h2",{textContent:"At a glance"}));
 const ul=el("ul",{className:"facts"});
 [[F.articles+" contents in "+F.hubs+" hubs (hub = topic group)"],
  [F.live+" live, "+F.draft+" draft"],
  [F.versions+" stored versions, across "+F.versioned+" contents"],
  [F.linked+" links between contents, "+F.semantic+" related by meaning"],
  [F.cross+" connections join different categories"],
  [F.orphans+" contents have no links or relations"],
  ["Loaded "+when(D.loadedAt)]].forEach(x=>ul.append(el("li",{textContent:x[0]})));
 s.append(ul,el("h2",{textContent:"Ongoing work"}));
 const g1=group("Needs you ("+D.needs.length+")",true);
 D.needs.forEach(x=>g1.append(srow(x.id,A.get(x.id).title,x.stage+", "+days(x.days)+": "+x.next.slice(0,80)+(x.next.length>80?"…":""))));
 const needIds=new Set(D.needs.map(x=>x.id)),g2=group("In flight ("+D.flight.length+")",false);
 const by={};D.flight.forEach(x=>(by[x.stage]=by[x.stage]||[]).push(x));
 Object.keys(by).sort((a,b)=>D.stages.indexOf(a)-D.stages.indexOf(b)).forEach(st=>{
  const gs=group(st.replace("-"," ")+" ("+by[st].length+")",false,"sub2");
  by[st].forEach(x=>gs.append(srow(x.id,A.get(x.id).title,(needIds.has(x.id)?"also needs you, ":"")+days(x.days))));g2.append(gs)});
 const g3=group("Activity ("+D.events.length+")",true);
 D.events.forEach(e=>g3.append(e.article_id&&A.get(e.article_id)?srow(e.article_id,e.message,when(e.at)+", "+e.agent):el("div",{className:"srow",style:"cursor:default"},[el("span",{className:"t",textContent:e.message}),el("span",{className:"m",textContent:when(e.at)+", "+e.agent})])));
 s.append(g1,g2,g3,el("h2",{textContent:"Explore"}),patterns())}
function patterns(){const P=D.patterns,g=group("Patterns",false);
 const pair=r=>{const a=A.get(r.a),b=A.get(r.b),x=el("div",{className:"srow"},[el("span",{className:"t",textContent:a.title}),
   el("span",{className:"m",textContent:"with "+b.title}),el("span",{className:"m",textContent:label(r.score)+" match: "+r.reason})]);
  x.onclick=()=>open(r.a,true);return x};
 const o=group("No links at all ("+P.orphans.length+")",false,"sub2");P.orphans.forEach(i=>o.append(srow(i,A.get(i).title,A.get(i).catName)));
 const c=group("Strongest matches across categories ("+P.cross.length+")",false,"sub2");P.cross.forEach(r=>c.append(pair(r)));
 const v=group("Versions kept as separate articles ("+P.dups.length+")",false,"sub2");
 P.dups.forEach(ids=>{const w=group(plural(ids.length,"article")+": "+A.get(ids[0]).title.slice(0,40),false,"sub2");ids.forEach(i=>w.append(srow(i,A.get(i).title,A.get(i).state)));v.append(w)});
 g.append(o,c,v);return g}

/* ---- data: Supabase tables -> the shape the page draws ---- */
const KIND={snapshot:"copy of the live article",live:"live article",work:"work file",draft:"draft"};
const NO_HUB="No hub yet",DAY=864e5;
let sb=null,STAGES=[];
const daysSince=s=>s?Math.max(0,Math.floor((Date.now()-new Date(s))/DAY)):null;
function when(s){const d=new Date(s);return isNaN(d)?"":fmtDate(d.toISOString())+" "+d.toTimeString().slice(0,5)}
function plainChange(note){
 const m=/### Changed vs previous version\n\n([\s\S]*?)(?=\n###|\n<!--|$)/.exec(note||"");
 let s=(m?m[1].trim():"").replace(/Previous: \[\[[^\]]*\]\]\.?\s*/,"").trim();
 if(s.startsWith("First stored version"))return "First version stored.";
 return s.replace(/Text difference: \+(\d+) \/ -(\d+) lines[;.]?\s*/,"$1 lines added, $2 removed. ")
  .replace("headings added:","Sections added:").replace("headings removed:","Sections removed:").trim()}
async function fetchAll(table,cols,order){
 const out=[];for(let from=0;;from+=1000){
  const {data,error}=await sb.from(table).select(cols).order(order,{ascending:true}).range(from,from+999);
  if(error)throw new Error(table+": "+error.message);out.push(...data);if(data.length<1000)return out}}
function assemble(t){
 const cats=new Map(t.categories.map(c=>[c.slug,c.name]));
 const arts=new Map();
 t.articles.forEach(r=>arts.set(r.id,{id:r.id,title:r.title,cat:r.category_slug||"",catName:cats.get(r.category_slug)||r.category_slug||"No category",
  state:r.art_state==="published"?"live":"draft",views:r.views||0,hub:r.hub||"",why:r.why||"",excerpt:r.excerpt||"",
  stage:r.stage,next:r.next_action||"",needsYou:!!r.needs_you,updatedAt:r.updated_at,versions:[],out:[],in:[],sem:[],old:false}));
 t.versions.slice().sort((x,y)=>y.version_no-x.version_no).forEach(v=>{const a=arts.get(v.article_id);if(a)
  a.versions.push({id:v.id,date:v.version_date,n:v.version_no,state:v.state,kind:KIND[v.kind]||v.kind,source:v.source,change:plainChange(v.change_note)})});
 let linked=0,sem=0,pairs=0,cross=0;const has=new Set(),par={};
 const find=x=>{while(par[x]!==x)x=par[x]=par[par[x]];return x};
 arts.forEach((_,i)=>par[i]=i);
 const crossList=[];
 t.relations.forEach(r=>{if(r.status==="rejected"||!arts.has(r.a)||!arts.has(r.b))return;
  has.add(r.a);has.add(r.b);if(r.cross_category)cross++;
  if(r.type==="linked"){linked++;
   if(r.direction==="a->b"||r.direction==="both"){arts.get(r.a).out.push(r.b);arts.get(r.b).in.push(r.a)}
   if(r.direction==="b->a"||r.direction==="both"){arts.get(r.b).out.push(r.a);arts.get(r.a).in.push(r.b)}}
  else if(r.type==="semantic"){sem++;
   arts.get(r.a).sem.push([r.b,r.score,r.reason,r.status]);arts.get(r.b).sem.push([r.a,r.score,r.reason,r.status]);
   if(r.cross_category&&!r.draft)crossList.push(r)}
  else{pairs++;par[find(r.a)]=find(r.b)}});
 arts.forEach(a=>a.sem.sort((x,y)=>(y[1]||0)-(x[1]||0)||(+x[0]||0)-(+y[0]||0)));
 crossList.sort((x,y)=>(y.score||0)-(x.score||0)||(+x.a||0)-(+y.a||0));
 const groups={};arts.forEach((_,i)=>(groups[find(i)]=groups[find(i)]||[]).push(i));
 const dups=Object.values(groups).filter(g=>g.length>1);
 dups.forEach(ids=>{const newest=ids.filter(i=>/\(newest\)/i.test(arts.get(i).title));
  ids.forEach(i=>arts.get(i).old=/\bversion\s*1\b|\bv1\b|old version/i.test(arts.get(i).title)||(newest.length>0&&!newest.includes(i)))});
 const patterns={orphans:[...arts.keys()].filter(i=>!has.has(i)&&/^\d+$/.test(i)),
  cross:crossList.slice(0,10).map(r=>({a:r.a,b:r.b,score:r.score,reason:r.reason,status:r.status})),dups};
 const hubs=t.hubs.map(h=>({key:h.key,name:h.name,hint:h.hint||"",ids:[...arts.values()].filter(a=>a.hub===h.key).map(a=>a.id)}));
 hubs.push({key:"",name:NO_HUB,hint:"Contents that have not been placed in a hub.",ids:[...arts.values()].filter(a=>!a.hub).map(a=>a.id)});
 const inFlight=[...arts.values()].filter(a=>a.stage&&a.stage!=="Live OK");
 const item=a=>({id:a.id,stage:a.stage,days:daysSince(a.updatedAt),next:a.next});
 const all=[...arts.values()];
 return {arts,D:{loadedAt:new Date().toISOString(),stages:t.stages.map(s=>s.name),hubs:hubs.filter(h=>h.ids.length),articles:all,patterns,events:t.events,
  needs:all.filter(a=>a.needsYou).map(item),flight:inFlight.map(item),
  facts:{articles:all.length,hubs:hubs.filter(h=>h.key&&h.ids.length).length,live:all.filter(a=>a.state==="live").length,draft:all.filter(a=>a.state==="draft").length,
   versions:all.reduce((n,a)=>n+a.versions.length,0),versioned:all.filter(a=>a.versions.length).length,linked,semantic:sem,cross,orphans:patterns.orphans.length}}}}
async function loadAll(){
 const [categories,stages,hubsRaw,articles,versions,relations,ev]=await Promise.all([
  fetchAll("categories","slug,name","position"),fetchAll("stages","name,position","position"),fetchAll("hubs","key,name,hint,position","position"),
  fetchAll("articles","id,title,category_slug,art_state,views,hub,why,excerpt,stage,next_action,needs_you,updated_at","id"),
  fetchAll("article_versions","id,article_id,version_no,version_date,state,kind,source,change_note","id"),
  fetchAll("relations","id,a,b,type,direction,score,cross_category,draft,status,reason","id"),
  sb.from("events").select("id,at,agent,article_id,message").order("at",{ascending:false}).limit(60)]);
 if(ev.error)throw new Error("events: "+ev.error.message);
 return assemble({categories,stages,hubs:hubsRaw,articles,versions,relations,events:ev.data})}

/* ---- version text: loaded only when you ask for it ---- */
function readButton(v){
 const b=el("button",{className:"rd",textContent:"Read text"});let box=null;
 b.onclick=async()=>{if(box){box.remove();box=null;b.textContent="Read text";return}
  b.disabled=true;b.textContent="Loading…";
  const {data,error}=await sb.from("article_versions").select("body_md").eq("id",v.id).single();
  b.disabled=false;
  if(error){b.textContent="Read text";alert("Could not load: "+error.message);return}
  box=el("div",{className:"vbody",textContent:data.body_md});b.after(box);b.textContent="Hide text"};
 return b}

/* ---- stage control: the same RPC the agents call ---- */
function stageControl(a){
 const sel=el("select",{},[el("option",{value:"",textContent:"No stage"}),...D.stages.map(s=>el("option",{value:s,textContent:s}))]);
 sel.value=a.stage||"";const res=T("","res");
 sel.onchange=async()=>{if(!sel.value)return;sel.disabled=true;res.textContent="Saving…";
  const {error}=await sb.rpc("report_progress",{p_article_id:a.id,p_agent:"khanhnln",p_message:"Stage set to "+sel.value+" by khanhnln",p_stage:sel.value});
  sel.disabled=false;res.textContent=error?"Failed: "+error.message:"Saved.";if(error)sel.value=a.stage||""};
 return el("div",{className:"stagebar"},[T("Stage","small mute"),sel,T(a.next?"Next: "+a.next:"","small"),res])}

/* ---- live updates: agents write, the page follows ---- */
function followChanges(){
 const refreshSide=()=>{D.needs=D.articles.filter(a=>a.needsYou).map(a=>({id:a.id,stage:a.stage,days:daysSince(a.updatedAt),next:a.next}));
  D.flight=D.articles.filter(a=>a.stage&&a.stage!=="Live OK").map(a=>({id:a.id,stage:a.stage,days:daysSince(a.updatedAt),next:a.next}));drawSide()};
 sb.channel("workspace")
  .on("postgres_changes",{event:"UPDATE",schema:"public",table:"articles"},p=>{const a=A.get(p.new.id);if(!a)return;
   Object.assign(a,{stage:p.new.stage,next:p.new.next_action||"",needsYou:!!p.new.needs_you,updatedAt:p.new.updated_at});refreshSide();if(cur&&cur.t==="a"&&cur.id===a.id)drawer()})
  .on("postgres_changes",{event:"INSERT",schema:"public",table:"events"},p=>{D.events.unshift(p.new);D.events.length=Math.min(D.events.length,60);drawSide()})
  .subscribe()}

/* ---- start ---- */
function show(ready){$("login").hidden=ready;$("out").hidden=!ready}
async function start(){
 $("foot").textContent="Loading…";
 try{const r=await loadAll();A=r.arts;D=r.D}catch(e){$("foot").textContent="Could not load: "+e.message;return}
 $("hubs").textContent="";$("side").textContent="";rows.clear();hubEls.length=0;
 drawSide();drawHubs();followChanges();$("foot").textContent="Live: changes from agents appear here as they happen.";show(true)}
async function boot(){
 const c=window.CONFIG||{};
 if(!c.url||!c.key){$("foot").textContent="config.js has no Supabase URL and key yet.";return}
 sb=window.__sb||supabase.createClient(c.url,c.key);
 $("lf").onsubmit=async e=>{e.preventDefault();$("err").textContent="";
  const {error}=await sb.auth.signInWithPassword({email:$("em").value,password:$("pw").value});
  if(error)$("err").textContent=error.message;else start()};
 $("out").onclick=async()=>{await sb.auth.signOut();location.reload()};
 const {data}=await sb.auth.getSession();
 if(data.session)start();else show(false)}
boot();
