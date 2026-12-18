/* ======================================================================
   Team — a page inside Work (work2.js draws it in its shadow root as UI().page==='team').
   Only you see it. Two strategists, their projects and tasks, a 21-day timeline, the board,
   one page per task built around its reviews (what we agreed before → your notes), and kick-off.
   Data: S.team (synced like everything else; lists of {id} objects so two devices merge cleanly).
   Screen state: S.ui._w2.team (never synced).
   ====================================================================== */
(function(){
const R=()=>window.__W2REAL();
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const uid=()=>Math.random().toString(36).slice(2,10);
const td=()=>today();
const addDays=(s,n)=>{const d=new Date(s+'T12:00:00');d.setDate(d.getDate()+n);return d.toISOString().slice(0,10)};
const dTo=s=>Math.round((new Date(s+'T12:00:00')-new Date(td()+'T12:00:00'))/864e5);
const fmt=s=>s?new Date(s+'T12:00:00').toLocaleDateString('en',{month:'short',day:'numeric'}):'—';
const wd=s=>new Date(s+'T12:00:00').toLocaleDateString('en',{weekday:'short'});
const dow=s=>new Date(s+'T12:00:00').getDay();

/* ---------- data ---------- */
const PEOPLE0=[{id:'mx',name:'Mexico',short:'MX',color:'#2F7D6E',soft:'#E1F0EC',senior:true},
               {id:'br',name:'Brazil',short:'BR',color:'#D07A1E',soft:'#FBEBDA',senior:false}];
const SHADES={mx:[['#1F6B5C','#CFE6DF','#9CCBBE'],['#5FB29C','#E0F2EC','#B6DED2'],['#2E8F7A','#D6EEE7','#A6D6C8'],['#7FC4B0','#E6F5F0','#C2E5DA']],
              br:[['#B85418','#F7DCC8','#EBB48F'],['#E6A93F','#FBEED3','#F3D39A'],['#C9741E','#F9E3CC','#EFC08F'],['#F0C27A','#FDF3E1','#F6DDB0']]};
function T(){const s=R();if(!s.team||typeof s.team!=='object')s.team={};const t=s.team;
  if(!Array.isArray(t.people)||!t.people.length)t.people=PEOPLE0.map(p=>Object.assign({},p));
  ['projects','tasks','inbox','hol'].forEach(k=>{if(!Array.isArray(t[k]))t[k]=[]});
  return t}
const person=id=>T().people.find(p=>p.id===id)||T().people[0];
const proj=id=>T().projects.find(p=>p.id===id);
const taskById=id=>T().tasks.find(t=>t.id===id);
const pOf=t=>proj(t.proj)||{name:'—',who:'mx',color:'#888',soft:'#eee',hatch:'#ccc'};
const isHol=s=>T().hol.some(h=>h.id===s);
const workday=s=>![0,6].includes(dow(s))&&!isHol(s);
const UI=()=>{const u=R().ui;if(!u._w2||typeof u._w2!=='object')u._w2={page:'home'};if(!u._w2.team||typeof u._w2.team!=='object')u._w2.team={view:'board',sub:'home'};return u._w2.team};

/* phases: kick-off → figuring out → doing → reviews (R1 R2 R3) → boss call → delivered */
const PH=[['ko','Kick-off'],['fig','Figuring out'],['doing','Doing'],['rev','Reviews'],['boss','Boss call'],['done','Delivered']];
const STAGES=[['ko','Kick-off'],['fig','Figuring out'],['doing','Doing'],['r1','R1 · call'],['r2','R2 · notes'],['r3','R3 · notes'],['boss','Boss call'],['done','Delivered']];
const stageOf=t=>t.st==='rev'?'r'+Math.max(1,t.rv||1):t.st;
const phLabel=t=>t.st==='rev'?'R'+Math.max(1,t.rv||1)+' of 3':(PH.find(p=>p[0]===t.st)||PH[0])[1];
const REV=[['ko','Kick-off','call'],['r1','R1','call'],['r2','R2','notes'],['r3','R3','notes'],['boss','Boss','call']];

/* the plan, worked back from the deadline over working days (weekends and your holidays skipped) */
function propose(ko,dl){if(!ko||!dl||dl<=ko)return {ko,dl};
  const W=[];for(let s=ko;s<=dl;s=addDays(s,1))if(workday(s)||s===ko||s===dl)W.push(s);
  const at=f=>W[Math.min(W.length-1,Math.max(1,Math.round((W.length-1)*f)))];
  return {ko,fig:at(.25),r1:at(.45),r2:at(.6),r3:at(.72),boss:at(.85),dl}}
function nextWorkday(s){let d=addDays(s,1);for(let i=0;i<14&&!workday(d);i++)d=addDays(d,1);return d}

/* what needs you on a task — at most one thing, most urgent first */
function yourTurn(t){if(t.st==='done')return null;
  if(t.more)return {k:'more',txt:'asks +'+t.more.days+' days'+(t.more.why?' · '+t.more.why:''),btn:'Give '+t.more.days+' days'};
  for(const [k,l] of REV.slice(1))if(t.d[k]&&t.d[k]<=td()&&!(t.saved||{})[k])return {k:'notes',r:k,txt:l+' notes due',btn:'Open review'};
  if(!t.d.dl)return {k:'dl',txt:'no deadline yet',btn:'Set date'};
  const q=Math.floor((Date.now()-(t.upd||Date.now()))/864e5);
  if(q>=5&&t.st!=='ko')return {k:'quiet',txt:'quiet '+q+' days',btn:'Pinged'};
  return null}
const open=()=>T().tasks.filter(t=>t.st!=='done');
const count=()=>open().filter(yourTurn).length+T().inbox.length;
function log(t,k,txt){(t.log=t.log||[]).push({id:uid(),at:Date.now(),k,txt});t.upd=Date.now()}

/* ---------- small views ---------- */
const chip=(p,big)=>`<span class="tm-who ${big?'big':''}" style="background:${p.color}">${esc((p.short||p.name.slice(0,2)).toUpperCase())}</span>`;
function phases(t){const k=PH.findIndex(p=>p[0]===t.st),c=pOf(t);
  return `<div class="tm-st">${PH.slice(0,5).map(([id],j)=>{const done=j<k||t.st==='done',cur=j===k;
    const bar=id==='rev'?`<i class="pips">${[1,2,3].map(n=>`<u style="background:${(done||(cur&&n<(t.rv||1)))?c.color:cur&&n===(t.rv||1)?c.hatch:'var(--sunken)'}"></u>`).join('')}</i>`
      :`<i style="background:${done?c.color:cur?c.hatch:'var(--sunken)'}"></i>`;
    return `<div class="ph ${cur?'cur':''}">${bar}<small>${cur?esc(phLabel(t)):''}</small></div>`}).join('')}</div>`}
const leftTxt=t=>t.st==='done'?'delivered '+fmt(t.doneAt?new Date(t.doneAt).toISOString().slice(0,10):t.d.dl):t.d.dl?(dTo(t.d.dl)<0?(-dTo(t.d.dl))+'d late':dTo(t.d.dl)+'d left')+' · '+wd(t.d.dl)+' '+fmt(t.d.dl):'no deadline yet';

function card(t){const c=pOf(t),y=yourTurn(t);
  return `<div class="tm-card ${y?'yours':''}" data-topen="${t.id}" draggable="true" data-tdrag="${t.id}" style="--pc:${c.color}">${y?'<span class="yt">!</span>':''}
    <span class="pj"><i style="background:${c.color}"></i>${esc(c.name)}</span><b>${esc(t.name)}</b>
    ${t.st!=='done'?phases(t):''}<span class="mt">${chip(person(c.who))}${esc(leftTxt(t))}</span>
    ${y?`<span class="yn"><span>Your turn · ${esc(y.txt)}</span><button data-yact="${t.id}">${esc(y.btn)}</button></span>`:''}</div>`}

function board(){const cols=PH.map(([id,l])=>{let L=T().tasks.filter(t=>t.st===id);
    if(id==='done')L=L.filter(t=>!t.doneAt||Date.now()-t.doneAt<21*864e5);
    return `<div class="tm-col" data-tdrop="${id}"><h4>${l}<span>${L.length}</span></h4>${L.map(card).join('')}</div>`}).join('');
  const hand=`<div class="tm-col hand"><h4>To hand out<span>${T().inbox.length}</span></h4>
    ${T().inbox.map(i=>`<div class="tm-ho"><button class="x" data-hdel="${i.id}" title="Remove">×</button><b>${esc(i.text)}</b><small>${i.from?esc(i.from)+' · ':''}${fmt(new Date(i.at).toISOString().slice(0,10))}</small>
      <span class="act">${T().people.map(p=>`<button style="background:${p.color}" data-hand="${i.id}:${p.id}">${esc(p.name)}</button>`).join('')}</span></div>`).join('')}
    <input class="tm-add" id="tmhand" placeholder="+ add ⏎"></div>`;
  return `<div class="tm-board">${hand}${cols}</div>`}

function timeline(grp){const N=21,days=Array.from({length:N},(_,k)=>addDays(td(),k));
  const pc=n=>(Math.max(0,Math.min(N,n))/N*100)+'%';
  const colsBg=days.map(s=>`<i class="${isHol(s)?'hol':[0,6].includes(dow(s))?'we':''}"></i>`).join('');
  let h=`<div class="tm-corner">${grp==='proj'?'Project · task':'Person · task'}</div>`+days.map((s,k)=>{const d=dow(s),ho=isHol(s);
    return `<div class="tm-dh ${ho?'hol':[0,6].includes(d)?'we':''} ${k?'':'today'}" data-hol="${s}" title="Click: mark or unmark a holiday">${wd(s).slice(0,2)}<b>${+s.slice(8)}</b>${!ho&&d===1?'<span class="ck">status</span>':!ho&&d===4?'<span class="ck th">check-in</span>':''}</div>`}).join('');
  const groups=grp==='proj'?T().projects.map(p=>({p,label:p.name,color:p.color,who:p.who,tasks:open().filter(t=>t.proj===p.id)})).filter(g=>g.tasks.length)
    :T().people.map(p=>({person:p,label:p.name,color:p.color,who:p.id,tasks:open().filter(t=>pOf(t).who===p.id)}));
  if(!groups.some(g=>g.tasks.length))return `<div class="tm-empty">No open tasks yet. Start one with <b>+ Kick-off</b>.</div>`;
  groups.forEach(g=>{const pp=person(g.who);
    h+=`<div class="tm-grp" style="box-shadow:inset 5px 0 0 ${g.color}">${grp==='proj'?`<i class="sq" style="background:${g.color}"></i>`:chip(pp)}<b>${esc(g.label)}</b><small>${grp==='proj'?esc(pp.name):g.tasks.length+' of 3 at once'}</small></div>`;
    g.tasks.forEach(t=>{const c=pOf(t),d=t.d,y=yourTurn(t);
      h+=`<div class="tm-rl" data-topen="${t.id}"><span class="p">${y?'<i class="rd"></i>':''}${grp==='person'?`<i class="sq" style="background:${c.color}"></i>`:''}${esc(t.name)}</span><span class="w">${esc(phLabel(t))} · ${d.dl?dTo(d.dl)+'d left':'no deadline'}</span></div>
        <div class="tm-lane" data-topen="${t.id}"><div class="cols">${colsBg}</div><div class="now" style="left:${pc(.5)}"></div>`;
      const at=s=>dTo(s);
      const seg=(a,b,bg)=>{if(!a||!b||b<a)return '';const s=at(a),e=at(b)+1;if(e<=0||s>=N)return '';return `<div class="bar" style="left:${pc(s)};width:${(Math.min(N,e)-Math.max(0,s))/N*100}%;background:${bg}"></div>`};
      const buf='repeating-linear-gradient(90deg,#F6D9A8 0 3px,#FFF1DE 3px 7px)',last=d.r3||d.r2||d.r1;
      h+=seg(d.ko,d.fig,`repeating-linear-gradient(135deg,${c.hatch} 0 5px,${c.soft} 5px 10px)`)+seg(d.fig&&addDays(d.fig,1),last,c.color)+seg(last&&addDays(last,1),d.boss,buf)+seg(d.boss&&addDays(d.boss,1),d.dl,buf);
      [['r1','R1',1],['r2','R2',0],['r3','R3',0]].forEach(([k,l,call])=>{if(d[k]&&at(d[k])>=0&&at(d[k])<N)h+=`<div class="ms ${call?'call':''}" style="left:${pc(at(d[k])+.5)}"><em>${l}</em><span></span></div>`});
      if(d.boss&&at(d.boss)>=0&&at(d.boss)<N)h+=`<div class="ms boss" style="left:${pc(at(d.boss)+.5)}"><em>Boss</em><span></span></div>`;
      if(d.ko&&at(d.ko)>=0&&at(d.ko)<N&&t.st==='ko')h+=`<div class="ms ko" style="left:${pc(at(d.ko)+.5)}"><em>Kick-off</em><span style="background:${c.color}"></span></div>`;
      if(d.dl&&at(d.dl)>=0&&at(d.dl)<N)h+=`<div class="dl" style="left:${pc(at(d.dl)+.85)}"></div>`;
      h+='</div>'})});
  return `<div class="tm-tl"><div class="tm-g">${h}</div></div>
    <div class="tm-legend"><span><i class="sw" style="background:repeating-linear-gradient(135deg,#A9D4C8 0 5px,#E1F0EC 5px 10px)"></i>Figuring it out</span><span><i class="sw" style="background:${T().people[0].color}"></i>Doing</span><span><i class="sw" style="background:repeating-linear-gradient(90deg,#F6D9A8 0 3px,#FFF1DE 3px 7px)"></i>Buffer</span><span>◆ R1 call · ◇ R2/R3 notes · <span style="color:#7C5CFC">○</span> Boss call · <b style="color:var(--late)">▍</b> deadline · click a day for a holiday</span></div>`}

function homeView(){const u=UI(),v=u.view||'board',n=open().filter(yourTurn).length;
  return `<div class="tm-head"><h1>Team</h1><span class="sub">only you see this</span>${n?`<button class="tm-yf ${u.only?'on':''}" data-yf="1">● Your turn ${n}</button>`:''}<span class="grow"></span>
    <span class="tm-seg">${[['board','▦ Board'],['proj','▬ By project'],['person','▬ By person']].map(([k,l])=>`<button class="${v===k?'on':''}" data-tview="${k}">${l}</button>`).join('')}</span>
    <button class="tm-pill dark" data-kick="1">+ Kick-off</button></div>
    ${v==='board'?board():timeline(v)}`}

/* ---------- task page ---------- */
function agreedFor(t,k){const i=REV.findIndex(r=>r[0]===k),prev=i>0?REV[i-1][0]:null;
  if(!prev||prev==='ko'){return {from:prev?'What we agreed at kick-off'+(t.d.ko?' · '+fmt(t.d.ko):''):'The brief',
    body:`${t.dir?`<div class="dir">“${esc(t.dir)}”</div>`:''}${t.ask?`<div class="kv"><span>Task</span>${esc(t.ask)}</div>`:''}${t.goal?`<div class="kv"><span>Goal</span>${esc(t.goal)}</div>`:''}
      ${(t.steps||[]).map(s=>`<label class="ag ${s.ok?'ok':''}"><input type="checkbox" data-step="${s.id}" ${s.ok?'checked':''}><span>${esc(s.t)}</span></label>`).join('')}
      ${prev?`<div class="kv" style="margin-top:8px"><span>Kick-off notes</span></div><div class="prevn">${esc((t.notes||{}).ko||'—')}</div>`:''}`}}
  const txt=(t.notes||{})[prev]||'';
  return {from:'What we agreed at '+REV[i-1][1]+(t.d[prev]?' · '+fmt(t.d[prev]):''),body:txt?`<div class="prevn">${esc(txt)}</div>`:`<div class="tm-note">Nothing saved at ${REV[i-1][1]} yet — your notes from that review land here.</div>`}}
function taskView(){const u=UI(),t=taskById(u.task);if(!t){u.sub='home';return homeView()}
  const c=pOf(t),pp=person(c.who),d=t.d,sel=u.rsel||'r1';
  const order=['ko','r1','r2','r3','boss','dl'],curI={ko:0,fig:1,doing:1,rev:1+Math.max(0,t.rv||1),boss:4,done:6}[t.st];
  const nodes=[...REV,['dl','Deadline','']];
  const a=agreedFor(t,sel),label=sel==='ko'?'kick-off':sel==='boss'?'boss call':sel.toUpperCase();
  return `<button class="tm-back" data-tback="1">← Team</button>
  <div class="tm-tp">
    <div class="tph">${chip(pp,1)}<div><h2>${esc(t.name)}</h2><div class="m"><i class="sq" style="background:${c.color}"></i>${esc(c.name)} · ${esc(pp.name)}</div></div>
      <div class="left"><b>${d.dl?dTo(d.dl):'—'}</b><small>${d.dl?'days left · deadline '+wd(d.dl)+' '+fmt(d.dl):'<button class="tm-link" data-setdl="1">set the deadline</button>'}</small></div></div>
    <div class="tm-stsel">${STAGES.map(([k,l])=>`<button class="${stageOf(t)===k?'on':''}" data-tst="${k}">${l}</button>`).join('')}</div>
    <div class="tm-path">${nodes.map(([k,l,kind],j)=>{const done=j<curI,cur=j===curI;
      return `<div class="pn ${done?'d':''} ${cur?'c':''} ${sel===k?'sel':''}" data-rsel="${k}">
        <span class="o" style="${done?'background:'+c.color:cur?'border-color:'+c.color+';background:'+c.soft:''}">${done?'✓':k==='dl'?'⚑':l==='Kick-off'?'KO':l==='Boss'?'B':l}</span>
        <span class="nm">${l}${kind?` <small>· ${kind}</small>`:''}</span>
        <span class="dt"><button data-tnudge="${k}:-1" title="a day earlier">‹</button>${d[k]?wd(d[k])+' '+fmt(d[k]):'—'}<button data-tnudge="${k}:1" title="a day later">›</button></span>
        ${k==='r3'||k==='boss'?'<span class="buf">buffer</span>':''}</div>`}).join('')}</div>
    <div class="tm-hint">You are here: <b style="color:${c.color}">${esc(STAGES.find(s=>s[0]===stageOf(t))[1])}</b> · click a step to open that review · hover a date and use ‹ › to move it</div>
    ${sel==='dl'?`<div class="tm-dlbox"><label>Deadline <input type="date" id="tmdl" value="${d.dl||''}"></label><label>Boss call <input type="date" id="tmboss" value="${d.boss||''}"></label><button class="tm-pill" data-replan="1">Re-plan the reviews from today</button></div>`:
    `<div class="tm-rv">
      <div class="rvc agreed"><h4>${esc(a.from)}</h4>${a.body}</div>
      <div class="rvc notes"><h4>Your ${label} notes <button class="s" data-nsave="${sel}">${(t.saved||{})[sel]?'Saved ✓':'Save'}</button><button data-ncopy="${sel}">Copy for Webex</button></h4>
        <textarea id="tmnotes" data-nk="${sel}" placeholder="Type while you talk or read the deck. Save turns these notes into “what we agreed” for the next review.">${esc((t.notes||{})[sel]||'')}</textarea>
        <div class="foot">Saved on this task · it moves the status to ${sel==='ko'?'Figuring out':sel==='boss'?'Boss call':sel.toUpperCase()}</div></div></div>`}
    <div class="tm-foot"><button class="tm-pill" data-more="1">⏳ She asked for more time</button><span class="grow"></span>
      ${(t.log||[]).length?`<span class="tm-note">${esc((t.log[t.log.length-1]||{}).txt||'')}</span>`:''}<button class="tm-link" data-tdel="1">Delete task</button></div>
    ${(t.log||[]).length?`<details class="tm-log"><summary>History · ${t.log.length}</summary>${t.log.slice().reverse().map(e=>`<div><span>${fmt(new Date(e.at).toISOString().slice(0,10))}</span>${esc(e.txt)}</div>`).join('')}</details>`:''}
  </div>`}

/* ---------- kick-off ---------- */
function koDraft(){const u=UI();if(!u.ko)u.ko={who:T().people[0].id,proj:'',newProj:'',name:'',ask:'',goal:'',dir:'',dl:'',ko:nextWorkday(td()),steps:''};return u.ko}
function koView(){const k=koDraft(),pp=person(k.who),P=T().projects.filter(p=>p.who===k.who),pl=propose(k.ko,k.dl);
  const rows=[['●','Kick-off · call','ko'],['◇','Figuring it out until','fig'],['◆','R1 · call','r1'],['◇','R2 · notes','r2'],['◇','R3 · notes','r3'],['↕','buffer — fix it or ask for more time',''],['○','Boss · call','boss'],['↕','buffer — deliver early',''],['⚑','Deadline','dl']];
  return `<button class="tm-back" data-tback="1">← Team</button><div class="tm-ko">
   <div class="kf"><h2>New kick-off</h2>
    <div class="fl"><label>Who</label><div class="whopick">${T().people.map(p=>`<button data-kw="${p.id}" class="${k.who===p.id?'on':''}" style="--pc:${p.color};--pcs:${p.soft}">${chip(p)}<span>${esc(p.name)}<small>${p.senior?'senior — light touch':'break things down'}</small></span></button>`).join('')}</div></div>
    <div class="fl"><label>Project</label><select data-kf="proj">${P.map(p=>`<option value="${p.id}" ${k.proj===p.id?'selected':''}>${esc(p.name)}</option>`).join('')}<option value="" ${!k.proj?'selected':''}>+ New project…</option></select>
      ${!k.proj?`<input data-kf="newProj" value="${esc(k.newProj)}" placeholder="Project (campaign) name" style="margin-top:8px">`:''}</div>
    <div class="fl"><label>Task · the deliverable</label><input data-kf="name" value="${esc(k.name)}" placeholder="e.g. Strategy doc"></div>
    <div class="fl"><label>What they asked</label><input data-kf="ask" value="${esc(k.ask)}"></div>
    <div class="fl"><label>Goal · why</label><input data-kf="goal" value="${esc(k.goal)}"></div>
    <div class="fl"><label>Your direction · how you see it</label><textarea data-kf="dir" rows="2">${esc(k.dir)}</textarea></div>
    <div class="fl two"><span><label>Kick-off call</label><input type="date" data-kf="ko" value="${k.ko}"></span><span><label>Final deadline</label><input type="date" data-kf="dl" value="${k.dl}"></span></div>
    <div class="fl"><label>Steps for ${esc(pp.name)} · one per line${pp.senior?' · optional':''}</label><textarea data-kf="steps" rows="4" placeholder="${pp.senior?'Senior — skip this, or add a few':'Draft them together on the call'}">${esc(k.steps)}</textarea></div></div>
   <div class="kp"><h3>Proposed plan</h3><p class="s">Worked back from the deadline · weekends and holidays skipped · move any date later on the task page</p>
    ${k.dl&&k.ko&&k.dl>k.ko?`<div class="klist">${rows.map(([i,l,key])=>`<div class="${key?'':'b'}"><span>${i}</span>${l}<small>${key?wd(pl[key])+' '+fmt(pl[key]):''}</small></div>`).join('')}</div>`:'<div class="tm-note">Pick the kick-off and the deadline to see the plan.</div>'}
    <div class="rfoot"><button class="tm-pill" data-kcopy="1">Copy for Webex</button><span class="grow"></span><button class="tm-pill dark" data-kstart="1">Start · goes to Kick-off</button></div></div></div>`}
function koText(k){const pl=propose(k.ko,k.dl),pn=k.proj?(proj(k.proj)||{}).name:k.newProj;
  return [`Kick-off — ${k.name||'(task)'}${pn?' · '+pn:''}`,k.ask&&`What they asked: ${k.ask}`,k.goal&&`Goal: ${k.goal}`,k.dir&&`Direction: ${k.dir}`,k.dl&&`Deadline: ${wd(k.dl)} ${fmt(k.dl)}`,
    k.dl&&`Plan:\n- Figuring it out until ${fmt(pl.fig)}\n- R1 call: ${fmt(pl.r1)}\n- R2 notes: ${fmt(pl.r2)}\n- R3 notes: ${fmt(pl.r3)}\n- Boss call: ${fmt(pl.boss)}`,
    k.steps.trim()&&'Steps:\n'+k.steps.trim().split('\n').filter(Boolean).map(s=>'- '+s.trim()).join('\n')].filter(Boolean).join('\n')}
function startKo(ctx){const k=koDraft();if(!k.name.trim()){ctx.toast('give the task a name');return false}
  let pid=k.proj;
  if(!pid){const nm=(k.newProj||'').trim()||'Untitled project',used=T().projects.filter(p=>p.who===k.who).length,sh=SHADES[k.who]?SHADES[k.who][used%4]:[person(k.who).color,person(k.who).soft,person(k.who).soft];
    pid=uid();T().projects.push({id:pid,name:nm,who:k.who,color:sh[0],soft:sh[1],hatch:sh[2]})}
  const t={id:uid(),proj:pid,name:k.name.trim(),st:'ko',rv:0,d:propose(k.ko,k.dl||null),ask:k.ask,goal:k.goal,dir:k.dir,
    steps:k.steps.split('\n').map(s=>s.trim()).filter(Boolean).map(s=>({id:uid(),t:s,ok:false})),notes:{},saved:{},log:[],created:Date.now(),upd:Date.now()};
  if(!k.dl)t.d={ko:k.ko};
  log(t,'ko','kick-off set for '+fmt(k.ko));T().tasks.push(t);
  if(k.from)T().inbox=T().inbox.filter(i=>i.id!==k.from);
  UI().ko=null;UI().sub='task';UI().task=t.id;UI().rsel='ko';return true}

/* ---------- page + wiring ---------- */
function page(){const u=UI();return `<div class="tm">${u.sub==='task'?taskView():u.sub==='ko'?koView():homeView()}</div>`}
function setStage(t,k){const was=t.st;
  if(k==='done'){t.st='done';t.doneAt=Date.now()}else{delete t.doneAt;if(/^r[123]$/.test(k)){t.st='rev';t.rv=+k[1]}else t.st=k}
  log(t,'st','status → '+STAGES.find(s=>s[0]===k)[1]);return was!==t.st}
function act(t,ctx){const y=yourTurn(t);if(!y)return;
  if(y.k==='more'){const n=+t.more.days||0;['r3','boss','dl'].forEach(k=>{if(t.d[k]&&t.d[k]>=td())t.d[k]=addDays(t.d[k],n)});log(t,'gave','gave +'+n+' days'+(t.more.why?' ('+t.more.why+')':''));delete t.more;ctx.toast('+'+n+' days — deadline now '+fmt(t.d.dl))}
  else if(y.k==='quiet'){log(t,'ping','pinged her');ctx.toast('noted — pinged')}
  else{UI().sub='task';UI().task=t.id;UI().rsel=y.k==='dl'?'dl':y.r}
  ctx.save();ctx.render()}
function wire(root,ctx){const u=UI(),q=s=>root.querySelectorAll('.tm '+s),on=(s,f)=>q(s).forEach(b=>b.onclick=e=>{e.stopPropagation();f(b,e)});
  const sub0=u.sub,go=()=>{ctx.save();ctx.render();if(UI().sub!==sub0)root.scrollTop=0};
  on('[data-tview]',b=>{u.view=b.dataset.tview;go()});
  on('[data-yf]',()=>{u.only=!u.only;go()});
  on('[data-kick]',()=>{u.ko=null;koDraft();u.sub='ko';go()});
  on('[data-tback]',()=>{u.sub='home';go()});
  on('[data-topen]',b=>{u.sub='task';u.task=b.dataset.topen;const y=yourTurn(taskById(u.task));u.rsel=y&&y.r?y.r:'r1';go()});
  on('[data-yact]',b=>act(taskById(b.dataset.yact),ctx));
  on('[data-hol]',b=>{const s=b.dataset.hol,H=T();if(isHol(s))H.hol=H.hol.filter(h=>h.id!==s);else H.hol.push({id:s});ctx.toast(isHol(s)?fmt(s)+' marked as a holiday':fmt(s)+' is a working day again');go()});
  on('[data-hand]',b=>{const [iid,pid]=b.dataset.hand.split(':'),it=T().inbox.find(i=>i.id===iid);u.ko=null;const k=koDraft();k.who=pid;k.name=it?it.text:'';k.from=iid;u.sub='ko';go()});
  on('[data-hdel]',b=>{T().inbox=T().inbox.filter(i=>i.id!==b.dataset.hdel);go()});
  const hi=root.querySelector('#tmhand');if(hi)hi.onkeydown=e=>{e.stopPropagation();if(e.key==='Enter'&&hi.value.trim()){T().inbox.push({id:uid(),text:hi.value.trim(),at:Date.now()});go();const n=root.querySelector('#tmhand');if(n)n.focus()}};
  /* board: drag a card to another column */
  q('[data-tdrag]').forEach(c=>c.ondragstart=e=>{e.dataTransfer.setData('text/plain',c.dataset.tdrag)});
  q('[data-tdrop]').forEach(col=>{col.ondragover=e=>{e.preventDefault();col.classList.add('over')};col.ondragleave=()=>col.classList.remove('over');
    col.ondrop=e=>{e.preventDefault();const t=taskById(e.dataTransfer.getData('text/plain'));if(!t)return;const k=col.dataset.tdrop;setStage(t,k==='rev'?'r'+Math.max(1,t.rv||1):k);go()}});
  /* task page */
  const t=taskById(u.task);
  if(u.sub==='task'&&t){
    on('[data-tst]',b=>{setStage(t,b.dataset.tst);go()});
    on('[data-rsel]',(b,e)=>{if(e.target.closest('[data-tnudge]'))return;u.rsel=b.dataset.rsel;go()});
    on('[data-tnudge]',b=>{const [k,n]=b.dataset.tnudge.split(':');if(!t.d[k]){ctx.toast('no date to move yet');return}t.d[k]=addDays(t.d[k],+n);log(t,'move',(k==='dl'?'deadline':k.toUpperCase())+' moved to '+wd(t.d[k])+' '+fmt(t.d[k]));go()});
    q('[data-step]').forEach(c=>c.onchange=()=>{const s=t.steps.find(x=>x.id===c.dataset.step);if(s){s.ok=c.checked;t.upd=Date.now();go()}});
    const ta=root.querySelector('#tmnotes');let tt;if(ta){ta.onkeydown=e=>e.stopPropagation();ta.oninput=()=>{t.notes=t.notes||{};t.notes[ta.dataset.nk]=ta.value;clearTimeout(tt);tt=setTimeout(()=>ctx.save(),400)}}
    on('[data-nsave]',b=>{const k=b.dataset.nsave;t.notes=t.notes||{};if(ta)t.notes[k]=ta.value;t.saved=t.saved||{};t.saved[k]=true;
      const nx={ko:'fig',r1:'r1',r2:'r2',r3:'r3',boss:'boss'}[k];const rank=x=>STAGES.findIndex(s=>s[0]===x);if(rank(nx)>rank(stageOf(t)))setStage(t,nx);
      log(t,'notes',(k==='ko'?'kick-off':k.toUpperCase())+' notes saved');const i=REV.findIndex(r=>r[0]===k);if(i<REV.length-1)u.rsel=REV[i+1][0];ctx.toast('saved — now “what we agreed” for the next review');go()});
    on('[data-ncopy]',b=>{const k=b.dataset.ncopy,txt=(ta?ta.value:(t.notes||{})[k])||'';ctx.cp(`${t.name} — ${k==='ko'?'kick-off':k==='boss'?'boss call':k.toUpperCase()} notes\n\n${txt}`)});
    on('[data-more]',()=>{const n=prompt('How many more days did she ask for?','2');if(!n||!(+n>0))return;const why=prompt('Why? (one line — it is logged on her profile)','')||'';t.more={days:+n,why:why.trim()};log(t,'more','asked +'+n+' days'+(why?' · '+why:''));go()});
    on('[data-setdl]',()=>{u.rsel='dl';go()});
    const dli=root.querySelector('#tmdl'),bi=root.querySelector('#tmboss');
    if(dli)dli.onchange=()=>{if(!dli.value)return;const first=!t.d.dl;t.d.dl=dli.value;if(first){const keep=t.d.ko&&t.d.ko<dli.value?t.d.ko:td();t.d=propose(keep,dli.value)}log(t,'dl','deadline '+fmt(dli.value));go()};
    if(bi)bi.onchange=()=>{if(bi.value){t.d.boss=bi.value;log(t,'boss','boss call '+fmt(bi.value));go()}};
    on('[data-replan]',()=>{if(!t.d.dl){ctx.toast('set the deadline first');return}const p=propose(td(),t.d.dl);['fig','r1','r2','r3','boss'].forEach(k=>{if(!t.d[k]||t.d[k]>=td())t.d[k]=p[k]});log(t,'replan','reviews re-planned');go()});
    on('[data-tdel]',()=>{if(!confirm('Delete “'+t.name+'”? This can’t be undone.'))return;T().tasks=T().tasks.filter(x=>x.id!==t.id);u.sub='home';go()});
  }
  /* kick-off */
  if(u.sub==='ko'){const k=koDraft();
    on('[data-kw]',b=>{k.who=b.dataset.kw;k.proj='';go()});
    q('[data-kf]').forEach(f=>{f.onkeydown=e=>e.stopPropagation();
      const set=()=>{k[f.dataset.kf]=f.value};f.oninput=set;
      if(['proj','ko','dl'].includes(f.dataset.kf))f.onchange=()=>{set();go()}});
    on('[data-kcopy]',()=>ctx.cp(koText(k)));
    on('[data-kstart]',()=>{if(startKo(ctx)){ctx.toast('kicked off — it’s on the board');go()}});
  }
  /* your-turn filter on the board */
  if(u.only&&(u.view||'board')==='board')q('.tm-card').forEach(c=>{if(!c.classList.contains('yours'))c.style.opacity='.35'});
}

const CSS=`
.tm{padding:22px 32px 80px;--lime:#D9EE55}
.tm .grow{flex:1}
.tm-head{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:18px}
.tm-head h1{font:400 44px/1 var(--sans);letter-spacing:-.03em}
.tm-head .sub{color:var(--ink-3)}
.tm-seg{display:inline-flex;background:var(--surface);border:1px solid var(--line);border-radius:999px;padding:4px}
.tm-seg button{padding:8px 15px;border-radius:999px;font-weight:500;color:var(--ink-2)}
.tm-seg button.on{background:var(--ink);color:#fff}
.tm-pill{flex:none;width:auto;background:var(--surface);border:1px solid var(--line);border-radius:999px;padding:10px 16px;font-weight:600;white-space:nowrap}
.tm-pill.dark{background:var(--ink);color:#fff;border-color:var(--ink)}
.tm-yf{background:var(--late);color:#fff;border-radius:999px;padding:7px 13px;font:600 13px var(--sans)}
.tm-yf.on{box-shadow:0 0 0 3px var(--late-soft)}
.tm-link{font:500 13px var(--sans);color:var(--ink-3);text-decoration:underline;text-underline-offset:3px}
.tm-note{font-size:13.5px;color:var(--ink-3)}
.tm-who{display:inline-grid;place-items:center;width:24px;height:24px;border-radius:50%;color:#fff;font:600 10.5px var(--sans);flex:none}
.tm-who.big{width:46px;height:46px;font-size:15px}
.tm .sq{width:10px;height:10px;border-radius:3px;display:inline-block;flex:none}
/* board */
.tm-board{display:grid;grid-template-columns:repeat(7,minmax(170px,1fr));gap:12px;overflow-x:auto;padding-bottom:8px}
.tm-col{background:rgba(0,0,0,.035);border-radius:20px;padding:10px;min-height:320px}
.tm-col.over{background:rgba(217,238,85,.35)}
.tm-col.hand{background:rgba(217,238,85,.28)}
.tm-col h4{font:600 12px var(--sans);letter-spacing:.07em;text-transform:uppercase;color:var(--ink-3);padding:4px 6px 10px;display:flex;justify-content:space-between}
.tm-card{background:var(--surface);border-radius:16px;box-shadow:var(--shadow);padding:12px 13px 12px 17px;margin-bottom:10px;cursor:pointer;display:flex;flex-direction:column;gap:7px;position:relative;overflow:hidden}
.tm-card::before{content:'';position:absolute;left:0;top:0;bottom:0;width:5px;background:var(--pc)}
.tm-card:hover{transform:translateY(-1px)}
.tm-card.yours{box-shadow:0 0 0 2px var(--late),var(--shadow)}
.tm-card .yt{position:absolute;top:10px;right:10px;width:22px;height:22px;border-radius:50%;background:var(--late);color:#fff;font:600 11px var(--sans);display:grid;place-items:center}
.tm-card .pj{font-size:12.5px;color:var(--ink-2);display:flex;gap:6px;align-items:center;padding-right:24px}.tm-card .pj i{width:9px;height:9px;border-radius:3px}
.tm-card b{font-weight:500;font-size:16px;line-height:1.2}
.tm-card .mt{display:flex;align-items:center;gap:7px;font-size:12.5px;color:var(--ink-2)}
.tm-card .yn{display:flex;flex-wrap:wrap;align-items:center;gap:6px;font-size:12.5px;color:var(--late);font-weight:500}
.tm-card .yn button{margin-left:auto;background:var(--late);color:#fff;border-radius:999px;padding:4px 10px;font:600 12px var(--sans);white-space:nowrap}
.tm-ho{background:var(--surface);border-radius:16px;box-shadow:var(--shadow);padding:12px 13px;margin-bottom:10px;display:flex;flex-direction:column;gap:8px;position:relative}
.tm-ho b{font-weight:500;line-height:1.2;padding-right:18px}.tm-ho small{color:var(--ink-3);font-size:12px}
.tm-ho .x{position:absolute;top:6px;right:8px;color:var(--ink-3);font-size:16px}
.tm-ho .act{display:flex;gap:6px}.tm-ho .act button{flex:1;border-radius:999px;color:#fff;font:600 12px var(--sans);padding:7px 0}
.tm-add{width:100%;border:1.5px dashed rgba(0,0,0,.15);border-radius:14px;padding:10px 12px;background:transparent;outline:none;font-size:14px}
.tm-st{display:flex;gap:4px}
.tm-st .ph{flex:1;display:flex;flex-direction:column;gap:4px;min-width:0}
.tm-st .ph i{height:7px;border-radius:7px;display:flex;gap:2px;overflow:hidden}
.tm-st .ph i.pips{background:transparent}.tm-st .ph i.pips u{flex:1;border-radius:3px;text-decoration:none}
.tm-st .ph small{font-size:10.5px;height:13px;line-height:13px;white-space:nowrap;font-weight:600}
/* timeline */
.tm-tl{background:var(--surface);border-radius:24px;box-shadow:var(--shadow);overflow-x:auto}
.tm-g{display:grid;grid-template-columns:250px repeat(21,minmax(38px,1fr));min-width:1100px}
.tm-dh{font-size:11px;color:var(--ink-3);text-align:center;padding:10px 0 6px;border-bottom:1px solid var(--line);cursor:pointer;user-select:none}
.tm-dh b{display:block;font-size:14px;color:var(--ink);font-weight:500}
.tm-dh.we{background:var(--sunken)}.tm-dh.hol{background:repeating-linear-gradient(135deg,var(--sunken) 0 6px,var(--surface) 6px 12px)}.tm-dh.hol b{color:var(--ink-3)}
.tm-dh.today b{background:var(--ink);color:#fff;border-radius:999px;width:26px;height:26px;line-height:26px;margin:0 auto}
.tm-dh .ck{display:block;margin:5px auto 0;font:600 9px var(--sans);letter-spacing:.04em;text-transform:uppercase;background:var(--lime);color:#141414;border-radius:999px;width:fit-content;padding:1px 6px}
.tm-dh .ck.th{background:var(--sunken);color:var(--ink-2)}
.tm-corner{border-bottom:1px solid var(--line);padding:12px 18px;font-size:12.5px;color:var(--ink-3);display:flex;align-items:flex-end}
.tm-grp{grid-column:1/-1;display:flex;align-items:center;gap:10px;padding:11px 18px;border-top:1px solid var(--line);background:var(--sunken)}
.tm-grp b{font-weight:500;font-size:16px}.tm-grp small{color:var(--ink-3);font-size:13px}.tm-grp .sq{width:14px;height:14px}
.tm-rl{padding:8px 18px 8px 40px;border-bottom:1px solid var(--line-soft);display:flex;flex-direction:column;position:sticky;left:0;background:var(--surface);z-index:2;cursor:pointer}
.tm-rl .p{font-weight:500;display:flex;gap:8px;align-items:center}.tm-rl .w{font-size:12.5px;color:var(--ink-3)}
.tm-rl .rd{width:9px;height:9px;border-radius:50%;background:var(--late)}
.tm-lane{grid-column:2/-1;position:relative;border-bottom:1px solid var(--line-soft);min-height:52px;cursor:pointer}
.tm-lane .cols{position:absolute;inset:0;display:grid;grid-template-columns:repeat(21,1fr)}
.tm-lane .cols i{border-left:1px solid var(--line-soft)}.tm-lane .cols i.we{background:rgba(0,0,0,.025)}.tm-lane .cols i.hol{background:repeating-linear-gradient(135deg,rgba(0,0,0,.04) 0 6px,transparent 6px 12px)}
.tm-lane .now{position:absolute;top:0;bottom:0;width:2px;background:var(--ink);z-index:1}
.tm-lane .bar{position:absolute;top:17px;height:18px;border-radius:999px}
.tm-lane .ms{position:absolute;top:12px;width:28px;height:28px;margin-left:-14px;display:grid;place-items:center;z-index:2}
.tm-lane .ms span{width:15px;height:15px;border-radius:4px;transform:rotate(45deg);background:#fff;border:2px solid #141414;display:block}
.tm-lane .ms.call span{background:#141414;border-color:#fff;box-shadow:0 0 0 1.5px #141414}
.tm-lane .ms.boss span{border-radius:50%;transform:none;border:3px solid #7C5CFC}
.tm-lane .ms.ko span{border-radius:50%;transform:none;border:0}
.tm-lane .ms em{position:absolute;top:-10px;font:600 9.5px var(--sans);font-style:normal;color:var(--ink-2);white-space:nowrap}
.tm-lane .dl{position:absolute;top:8px;bottom:8px;width:3px;background:var(--late);border-radius:3px;z-index:2}
.tm-legend{display:flex;flex-wrap:wrap;gap:16px;font-size:12.5px;color:var(--ink-2);margin:10px 4px 0}
.tm-legend span{display:inline-flex;align-items:center;gap:6px}.tm-legend .sw{width:22px;height:9px;border-radius:5px;display:inline-block}
.tm-empty{background:var(--surface);border-radius:24px;box-shadow:var(--shadow);padding:40px;text-align:center;color:var(--ink-2)}
/* task page */
.tm-back{display:inline-flex;gap:6px;align-items:center;color:var(--ink-2);font-weight:500;margin-bottom:12px}
.tm-tp{background:var(--surface);border-radius:28px;box-shadow:var(--shadow);padding:26px 30px}
.tph{display:flex;align-items:flex-start;gap:14px}
.tph h2{font:400 38px/1.05 var(--sans);letter-spacing:-.025em}.tph .m{color:var(--ink-2);margin-top:6px;display:flex;gap:8px;align-items:center}
.tph .left{margin-left:auto;text-align:right}.tph .left b{font:400 38px/1 var(--sans)}.tph .left small{display:block;color:var(--ink-3)}
.tm-stsel{display:flex;flex-wrap:wrap;gap:5px;margin:16px 0 4px}
.tm-stsel button{font-size:13px;padding:6px 11px;border-radius:999px;background:var(--sunken);color:var(--ink-2)}
.tm-stsel button.on{background:var(--ink);color:#fff}
.tm-path{display:grid;grid-template-columns:repeat(6,minmax(110px,1fr));margin:24px 0 6px;position:relative;overflow-x:auto}
.tm-path::before{content:'';position:absolute;left:8%;right:8%;top:19px;height:3px;background:var(--line);border-radius:3px}
.pn{display:flex;flex-direction:column;align-items:center;gap:6px;position:relative;cursor:pointer;padding:0 4px}
.pn .o{width:40px;height:40px;border-radius:50%;background:var(--surface);border:3px solid var(--line);display:grid;place-items:center;font:600 12px var(--sans);color:var(--ink-3);z-index:1}
.pn.d .o{border-color:transparent;color:#fff}
.pn.c .o{width:48px;height:48px;margin-top:-4px;color:#141414;border-width:4px}
.pn .nm{font-weight:500;font-size:14.5px}.pn .nm small{color:var(--ink-3);font-weight:400}
.pn .dt{display:flex;align-items:center;gap:4px;color:var(--ink-2);font-size:13px;white-space:nowrap}
.pn .dt button{width:22px;height:22px;border-radius:50%;background:var(--sunken);font-size:13px;line-height:1;opacity:0;transition:opacity .15s}
.pn:hover .dt button{opacity:1}
@media (hover:none){.pn .dt button{opacity:1}}
.pn.sel .nm{text-decoration:underline;text-underline-offset:5px;text-decoration-thickness:2px}
.pn .buf{position:absolute;right:-22%;top:10px;font:600 9.5px var(--sans);letter-spacing:.04em;text-transform:uppercase;color:#9A5A00;background:#FFF1DE;border-radius:999px;padding:2px 7px;z-index:2}
.tm-hint{font-size:12.5px;color:var(--ink-3);text-align:center;margin-bottom:18px}
.tm-rv{display:grid;grid-template-columns:1fr 1fr;gap:16px}
.rvc{border-radius:20px;padding:18px 20px}
.rvc.agreed{background:var(--sunken)}.rvc.notes{border:1.5px solid var(--line)}
.rvc h4{font:600 12px var(--sans);letter-spacing:.07em;text-transform:uppercase;color:var(--ink-3);margin-bottom:10px;display:flex;gap:8px;align-items:center}
.rvc h4 button{font:500 13px var(--sans);letter-spacing:0;text-transform:none;background:var(--ink);color:#fff;padding:6px 12px;border-radius:999px}
.rvc h4 button.s{margin-left:auto;background:var(--lime);color:#141414}
.rvc .dir{font-size:17px;line-height:1.4;margin-bottom:10px}
.rvc .kv{font-size:14px;margin-bottom:4px}.rvc .kv span{color:var(--ink-3);margin-right:8px}
.rvc .prevn{white-space:pre-wrap;font-size:15px;line-height:1.5}
.ag{display:flex;gap:10px;padding:5px 0;font-size:14.5px;align-items:flex-start;cursor:pointer}
.ag input{margin-top:4px;width:16px;height:16px;accent-color:#141414}.ag.ok span{color:var(--ink-3);text-decoration:line-through}
.rvc textarea{width:100%;min-height:200px;border:0;outline:none;resize:vertical;font-size:15px;line-height:1.5;background:transparent}
.rvc .foot{font-size:12.5px;color:var(--ink-3);border-top:1px solid var(--line-soft);padding-top:8px}
.tm-dlbox{display:flex;gap:16px;flex-wrap:wrap;align-items:flex-end;background:var(--sunken);border-radius:20px;padding:18px 20px}
.tm-dlbox label{display:flex;flex-direction:column;gap:6px;font:600 12px var(--sans);color:var(--ink-3);text-transform:uppercase;letter-spacing:.06em}
.tm-dlbox input{border:1.5px solid var(--line);border-radius:12px;padding:9px 12px;font:400 15px var(--sans);background:var(--surface)}
.tm-foot{display:flex;align-items:center;gap:12px;margin-top:18px;flex-wrap:wrap}
.tm-log{margin-top:12px;font-size:13.5px;color:var(--ink-2)}.tm-log summary{cursor:pointer;color:var(--ink-3)}
.tm-log div{display:flex;gap:10px;padding:3px 0}.tm-log div span{color:var(--ink-3);width:52px;flex:none}
/* kick-off */
.tm-ko{display:grid;grid-template-columns:1.05fr 1fr;gap:18px}
.kf,.kp{background:var(--surface);border-radius:28px;box-shadow:var(--shadow);padding:24px 26px}
.kf h2{font:400 34px/1.05 var(--sans);letter-spacing:-.02em;margin-bottom:14px}
.fl{margin-bottom:14px}.fl label{display:block;font:600 11.5px var(--sans);letter-spacing:.07em;text-transform:uppercase;color:var(--ink-3);margin-bottom:6px}
.fl input,.fl textarea,.fl select{width:100%;border:1.5px solid var(--line);border-radius:14px;padding:10px 14px;outline:none;background:var(--surface);resize:vertical;font-size:15px}
.fl.two{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.whopick{display:flex;gap:10px}
.whopick button{flex:1;display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:16px;border:2px solid var(--line);text-align:left}
.whopick button small{display:block;color:var(--ink-3);font-size:12.5px}
.whopick button.on{border-color:var(--pc);background:var(--pcs)}
.kp h3{font-weight:500;font-size:20px}.kp p.s{color:var(--ink-3);font-size:13.5px;margin:2px 0 16px}
.klist div{display:grid;grid-template-columns:26px 1fr auto;padding:7px 0;border-top:1px solid var(--line-soft);font-size:14.5px;align-items:center}
.klist div small{color:var(--ink-3)}.klist div.b{color:#9A5A00;font-size:13px}
.rfoot{display:flex;align-items:center;gap:12px;margin-top:18px}
@media (max-width:900px){.tm{padding:16px 16px 80px}.tm-rv,.tm-ko{grid-template-columns:1fr}.tm-head h1{font-size:34px}.tm-path{grid-template-columns:repeat(6,150px)}.tm-path::before{display:none}.tph{flex-wrap:wrap}.tph .left{margin-left:0;text-align:left;flex-basis:100%}.tm-col{min-height:200px}}
`;
window.TEAM={page,wire,count,css:CSS,T,yourTurn,propose,
  /* the ritual hands things to the team: they land in To hand out */
  handOut(text,from){T().inbox.push({id:uid(),text:String(text),from:from||'from your ritual',at:Date.now()})}};
})();
