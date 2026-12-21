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
  ['projects','tasks','inbox','hol','ones'].forEach(k=>{if(!Array.isArray(t[k]))t[k]=[]});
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
/* ---------- management practices: all optional, stored on the task as t.mp (and 1:1s in team.ones) ---------- */
const DEC=[['way','Do it this way'],['rec','Recommend, I decide'],['dec','Decide and tell me']];
const decShort={way:'Do it my way',rec:'Recommend → I decide',dec:'Decide & tell me'};
const MP=t=>t.mp||{};
const mpw=t=>{if(!t.mp)t.mp={};return t.mp};
const H24=864e5;
const fbDue=t=>t.st==='done'&&t.doneAt&&!(MP(t).sbi&&MP(t).sbi.at);
const fbLate=t=>fbDue(t)&&Date.now()-t.doneAt>H24&&Date.now()-t.doneAt<21*H24;
const vague=t=>(MP(t).tb||{}).clear==='vague'&&['ko','fig'].includes(t.st);
const lastOne=pid=>T().ones.filter(o=>o.who===pid).sort((a,b)=>b.at-a.at)[0];
const oneDue=pid=>{const l=lastOne(pid);return !l||Date.now()-l.at>7*H24};
function yourTurn(t){if(t.st==='done')return fbLate(t)?{k:'fb',txt:'feedback is late — over 24h',btn:'Give feedback'}:null;
  if(t.more)return {k:'more',txt:'asks +'+t.more.days+' days'+(t.more.why?' · '+t.more.why:''),btn:'Give '+t.more.days+' days'};
  for(const [k,l] of REV.slice(1))if(t.d[k]&&t.d[k]<=td()&&!(t.saved||{})[k])return {k:'notes',r:k,txt:l+' notes due',btn:'Open review'};
  if(!t.d.dl)return {k:'dl',txt:'no deadline yet',btn:'Set date'};
  const q=Math.floor((Date.now()-(t.upd||Date.now()))/864e5);
  if(q>=5&&t.st!=='ko')return {k:'quiet',txt:'quiet '+q+' days',btn:'Pinged'};
  return null}
const open=()=>T().tasks.filter(t=>t.st!=='done');
const count=()=>T().tasks.filter(yourTurn).length+T().inbox.length+T().people.filter(p=>oneDue(p.id)&&T().tasks.some(t=>pOf(t).who===p.id)).length;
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
    ${MP(t).dec?`<span class="dtag dt-${MP(t).dec}">${decShort[MP(t).dec]}</span>`:''}
    ${t.st!=='done'?phases(t):''}<span class="mt">${chip(person(c.who))}${esc(leftTxt(t))}</span>
    ${vague(t)?'<span class="rebrief">Re-brief before she starts</span>':''}${fbDue(t)&&!fbLate(t)?'<span class="fbsoon">Feedback within 24h</span>':''}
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

function homeView(){const u=UI(),v=u.view||'board',n=T().tasks.filter(yourTurn).length;
  return `<div class="tm-head"><h1>Team</h1><span class="sub">only you see this</span>${n?`<button class="tm-yf ${u.only?'on':''}" data-yf="1">● Your turn ${n}</button>`:''}<span class="grow"></span>
    <span class="tm-seg">${[['board','▦ Board'],['proj','▬ By project'],['person','▬ By person']].map(([k,l])=>`<button class="${v===k?'on':''}" data-tview="${k}">${l}</button>`).join('')}</span>
    <button class="tm-pill dark" data-kick="1">+ Kick-off</button></div>
    ${v==='person'?peoplePanel():''}${v==='board'?board():timeline(v)}`}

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
  const curI={ko:0,fig:1,doing:1,rev:1+Math.max(0,t.rv||1),boss:4,done:6}[t.st];
  const nodes=[...REV,['dl','Deadline',''],['after','After','feedback']];
  const a=agreedFor(t,sel),label=sel==='ko'?'kick-off':sel==='boss'?'boss call':sel.toUpperCase();
  return `<button class="tm-back" data-tback="1">← Team</button>
  <div class="tm-tp">
    <div class="tph">${chip(pp,1)}<div><h2>${esc(t.name)}</h2><div class="m"><i class="sq" style="background:${c.color}"></i>${esc(c.name)} · ${esc(pp.name)}</div></div>
      <div class="left"><b>${d.dl?dTo(d.dl):'—'}</b><small>${d.dl?'days left · deadline '+wd(d.dl)+' '+fmt(d.dl):'<button class="tm-link" data-setdl="1">set the deadline</button>'}</small></div></div>
    <div class="tm-stsel">${STAGES.map(([k,l])=>`<button class="${stageOf(t)===k?'on':''}" data-tst="${k}">${l}</button>`).join('')}</div>
    <div class="tm-path">${nodes.map(([k,l,kind],j)=>{const done=j<curI,cur=j===curI;
      return `<div class="pn ${done?'d':''} ${cur?'c':''} ${sel===k?'sel':''}" data-rsel="${k}">
        <span class="o" style="${done?'background:'+c.color:cur?'border-color:'+c.color+';background:'+c.soft:''}">${done?'✓':k==='dl'?'⚑':k==='after'?'✦':l==='Kick-off'?'KO':l==='Boss'?'B':l}</span>
        <span class="nm">${l}${kind?` <small>· ${kind}</small>`:''}</span>
        ${k==='after'?`<span class="dt">${t.doneAt?'delivered '+fmt(new Date(t.doneAt).toISOString().slice(0,10)):'after delivery'}</span>`:`<span class="dt"><button data-tnudge="${k}:-1" title="a day earlier">‹</button>${d[k]?wd(d[k])+' '+fmt(d[k]):'—'}<button data-tnudge="${k}:1" title="a day later">›</button></span>`}
        ${k==='r3'||k==='boss'?'<span class="buf">buffer</span>':''}</div>`}).join('')}</div>
    <div class="tm-hint">You are here: <b style="color:${c.color}">${esc(STAGES.find(s=>s[0]===stageOf(t))[1])}</b> · click a step to open that review · hover a date and use ‹ › to move it</div>
    ${/^r[123]$/.test(sel)?askStrip(t,sel):''}
    ${sel==='after'?afterBox(t):sel==='dl'?`<div class="tm-dlbox"><label>Deadline <input type="date" id="tmdl" value="${d.dl||''}"></label><label>Boss call <input type="date" id="tmboss" value="${d.boss||''}"></label><button class="tm-pill" data-replan="1">Re-plan the reviews from today</button></div>`:
    `<div class="tm-rv">
      <div class="rvc agreed"><h4>${esc(a.from)}</h4>${a.body}</div>
      <div class="rvc notes"><h4>Your ${label} notes <button class="s" data-nsave="${sel}">${(t.saved||{})[sel]?'Saved ✓':'Save'}</button><button data-ncopy="${sel}">Copy for Webex</button></h4>
        <textarea id="tmnotes" data-nk="${sel}" placeholder="Type while you talk or read the deck. Save turns these notes into “what we agreed” for the next review.">${esc((t.notes||{})[sel]||'')}</textarea>
        <div class="foot">Saved on this task · it moves the status to ${sel==='ko'?'Figuring out':sel==='boss'?'Boss call':sel.toUpperCase()}</div></div></div>${sel==='ko'?koPractices(t):''}`}
    <div class="tm-foot"><button class="tm-pill" data-more="1">⏳ She asked for more time</button><span class="grow"></span>
      ${(t.log||[]).length?`<span class="tm-note">${esc((t.log[t.log.length-1]||{}).txt||'')}</span>`:''}<button class="tm-link" data-tdel="1">Delete task</button></div>
    ${(t.log||[]).length?`<details class="tm-log"><summary>History · ${t.log.length}</summary>${t.log.slice().reverse().map(e=>`<div><span>${fmt(new Date(e.at).toISOString().slice(0,10))}</span>${esc(e.txt)}</div>`).join('')}</details>`:''}
  </div>`}

/* ---------- practice views ---------- */
const fld=(k,label,val,ph,rows)=>`<label class="mpf"><span>${label}</span><textarea data-mp="${k}" rows="${rows||2}" placeholder="${esc(ph||'')}">${esc(val||'')}</textarea></label>`;
function koPractices(t){const m=MP(t),tb=m.tb||{};
  return `<div class="mp">
    <div class="mph"><b>Kick-off practices</b><span class="tm-note">all optional · fill in on the call</span><span class="grow"></span><button class="tm-pill" data-kocopy="1">⧉ Copy kick-off for Webex</button></div>
    <div class="mps"><span class="mpn">1</span><div class="mpb"><h5>Decision level</h5><p>How much is hers to decide on this task?</p>
      <div class="dec">${DEC.map(([k,l])=>`<button class="${m.dec===k?'on dt-'+k:''}" data-dec="${k}">${l}</button>`).join('')}</div></div></div>
    <div class="mps"><span class="mpn">2</span><div class="mpb"><h5>Teach-back <small>what she said back to you</small></h5>
      <div class="g2">${fld('tb.what','What we’re doing',tb.what,'in her words')}${fld('tb.why','Why it matters',tb.why)}${fld('tb.good','What good looks like',tb.good)}${fld('tb.stuck','Where she expects to get stuck',tb.stuck)}</div>
      <div class="clr"><span>Was it…</span><button class="${tb.clear==='clear'?'on ok':''}" data-clear="clear">✓ Clear</button><button class="${tb.clear==='vague'?'on vg':''}" data-clear="vague">~ Vague</button></div>
      ${tb.clear==='vague'?'<div class="warnl">Re-brief before she starts — a vague start is where you end up taking over at the end.</div>':''}</div></div>
    <div class="mps"><span class="mpn">3</span><div class="mpb"><h5>Pre-mortem</h5>${fld('pm','“It’s the deadline and this went badly. What happened?” — her answer',m.pm,'',3)}
      <div class="nosur">No surprises: bad news reaches me early.</div></div></div></div>`}
function askStrip(t,k){const on=!!((MP(t).asked||{})[k]);
  return `<div class="ask"><b>Ask before you tell</b><span>“How would you approach this?”</span><span>“What have you tried?”</span><span>“What would you do next?”</span>
    <label class="askc ${on?'on':''}"><input type="checkbox" data-asked="${k}" ${on?'checked':''}> I asked before telling</label></div>`}
function afterBox(t){const m=MP(t),sb=m.sbi||{},rt=m.retro||{},fx=m.fixes||[];
  const since=t.doneAt?Math.floor((Date.now()-t.doneAt)/36e5):null;
  return `<div class="mp">
    ${t.st!=='done'?'<div class="tm-note" style="margin-bottom:12px">This opens properly once the task is Delivered. You can still fill it in.</div>':''}
    <div class="mps"><span class="mpn">5</span><div class="mpb"><h5>Feedback within 24h <small>Situation · Behavior · Impact — one point</small></h5>
      ${fbDue(t)?`<div class="${since>24?'warnl red':'okl'}">${since>24?`Delivered ${since}h ago and no feedback yet — give it today.`:`Delivered ${since}h ago — feedback lands best within 24h.`}</div>`:sb.at?`<div class="okl">Given ${fmt(new Date(sb.at).toISOString().slice(0,10))}${t.doneAt&&sb.at-t.doneAt<=H24?' · within 24h ✓':''}</div>`:''}
      <div class="g3">${fld('sbi.s','Situation',sb.s,'When / where — “In the R3 deck on Tuesday…”')}${fld('sbi.b','Behavior',sb.b,'What she did, observable — not a judgment')}${fld('sbi.i','Impact',sb.i,'What it caused — for the client, the team, you')}</div>
      <div class="rowb"><button class="tm-pill dark" data-sbisave="1">${sb.at?'Update feedback':'Log feedback'}</button><button class="tm-pill" data-sbicopy="1">⧉ Copy for Webex</button></div></div></div>
    <div class="mps"><span class="mpn">6</span><div class="mpb"><h5>Retro <small>10 minutes</small></h5>
      <div class="g3">${fld('retro.worked','What worked',rt.worked)}${fld('retro.change','What I’d change',rt.change)}${fld('retro.next','What the next brief should include',rt.next)}</div></div></div>
    <div class="mps fix"><span class="mpn">✋</span><div class="mpb"><h5>Things I fixed myself at the end <small>log it honestly — the goal is to see this go down</small></h5>
      ${fx.map(f=>`<div class="fxi"><span>${fmt(new Date(f.at).toISOString().slice(0,10))}</span>${esc(f.what)}<button data-fxdel="${f.id}">×</button></div>`).join('')}
      <div class="fxadd"><input id="tmfix" placeholder="What did you fix, and why? ⏎"></div></div></div></div>`}

/* per person: practices lately + 1:1 */
const D30=30*H24;
function stats(pid){const now=Date.now(),mine=T().tasks.filter(t=>pOf(t).who===pid),in30=x=>x&&now-x<D30,in60=x=>x&&now-x>=D30&&now-x<2*D30;
  const started=mine.filter(t=>in30(t.created)),deliv=mine.filter(t=>t.st==='done'&&in30(t.doneAt));
  const reviews=mine.reduce((n,t)=>n+['r1','r2','r3'].filter(k=>(t.saved||{})[k]&&in30(t.upd)).length,0);
  const asked=mine.reduce((n,t)=>n+['r1','r2','r3'].filter(k=>(MP(t).asked||{})[k]&&in30(t.upd)).length,0);
  const fixes=mine.reduce((a,t)=>a.concat(MP(t).fixes||[]),[]);
  return {started:started.length,dec:started.filter(t=>MP(t).dec).length,clear:started.filter(t=>(MP(t).tb||{}).clear==='clear').length,
    pm:started.filter(t=>(MP(t).pm||'').trim()).length,reviews,asked,deliv:deliv.length,
    fb24:deliv.filter(t=>MP(t).sbi&&MP(t).sbi.at&&MP(t).sbi.at-t.doneAt<=H24).length,retro:deliv.filter(t=>Object.values(MP(t).retro||{}).some(v=>String(v).trim())).length,
    ones:T().ones.filter(o=>o.who===pid&&in30(o.at)).length,fix:fixes.filter(f=>in30(f.at)).length,fixPrev:fixes.filter(f=>in60(f.at)).length}}
function peoplePanel(){return `<div class="pp-row">${T().people.map(p=>{const s=stats(p.id),due=oneDue(p.id);
  const ch=(l,a,b)=>{const lv=b===0?'':a>=b?'g':a>0?'a':'r';return `<span class="pch ${lv}"><b>${b===0?'—':a+'/'+b}</b>${l}</span>`};
  const trend=s.fix<s.fixPrev?'↓ down from '+s.fixPrev:s.fix>s.fixPrev?'↑ up from '+s.fixPrev:s.fixPrev?'same as last month':'last 30 days';
  return `<div class="pcard" style="--pc:${p.color};--pcs:${p.soft}"><div class="pch1">${chip(p,1)}<div><b>${esc(p.name)}</b><small>${p.senior?'senior — light touch':'junior — break it down'} · <button class="tm-link" data-rename="${p.id}">rename</button></small></div>
     <span class="grow"></span><button class="tm-pill ${due?'due':''}" data-one="${p.id}">${due?'● 1:1 due':'1:1'}</button></div>
    <div class="fixn"><b>${s.fix}</b><span>things I fixed myself<small>${trend}</small></span></div>
    <div class="pchips"><span class="sk2">Practices · last 30 days</span>${ch('decision level set',s.dec,s.started)}${ch('clear teach-back',s.clear,s.started)}${ch('pre-mortem',s.pm,s.started)}${ch('asked before telling',s.asked,s.reviews)}${ch('feedback in 24h',s.fb24,s.deliv)}${ch('retro',s.retro,s.deliv)}${ch('1:1s held',Math.min(s.ones,4),4)}</div></div>`}).join('')}</div>`}
function oneView(){const u=UI(),p=person(u.onePerson),dr=u.oneDraft&&u.oneDraft.who===p.id?u.oneDraft:(u.oneDraft={who:p.id,agenda:'',stuck:'',diff:'',notes:''});
  const past=T().ones.filter(o=>o.who===p.id).sort((a,b)=>b.at-a.at);
  return `<button class="tm-back" data-tback="1">← Team</button><div class="tm-tp one" style="--pc:${p.color}">
    <div class="tph">${chip(p,1)}<div><h2>1:1 with ${esc(p.name)}</h2><div class="m">Weekly · about her, not projects${past[0]?' · last one '+fmt(new Date(past[0].at).toISOString().slice(0,10)):''}</div></div></div>
    <div class="g2" style="margin-top:20px">${['agenda|Her agenda items|What she wants to talk about — let her go first','stuck|Where are you stuck?|','diff|What would you do differently?|','notes|Notes|What you heard, what you’ll do'].map(x=>{const [k,l,ph]=x.split('|');return `<label class="mpf"><span>${l}</span><textarea data-onef="${k}" rows="4" placeholder="${esc(ph)}">${esc(dr[k]||'')}</textarea></label>`}).join('')}</div>
    <div class="rowb"><button class="tm-pill dark" data-onesave="1">Save this 1:1</button><span class="tm-note">Saved on ${esc(p.name)}’s profile · next one due in 7 days</span></div>
    ${past.length?`<h5 class="pasth">Past 1:1s · ${past.length}</h5>${past.map(o=>`<details class="pone"><summary>${fmt(new Date(o.at).toISOString().slice(0,10))}<span>${esc((o.agenda||o.notes||'').split('\n')[0].slice(0,80))}</span></summary>
      ${['agenda|Her agenda','stuck|Stuck','diff|Differently','notes|Notes'].map(x=>{const [k,l]=x.split('|');return o[k]?`<div class="kv"><span>${l}</span>${esc(o[k])}</div>`:''}).join('')}</details>`).join('')}`:''}</div>`}
function koCopyText(t){const d=t.d,m=MP(t),dl=DEC.find(x=>x[0]===m.dec);
  return [`Kick-off — ${t.name} · ${pOf(t).name}`,t.ask&&`What they asked: ${t.ask}`,t.goal&&`Goal: ${t.goal}`,t.dir&&`Direction: ${t.dir}`,dl&&`Decision level: ${dl[1]}`,
    d.dl&&`Deadline: ${wd(d.dl)} ${fmt(d.dl)}`,d.r1&&`Reviews: R1 call ${fmt(d.r1)}${d.r2?' · R2 notes '+fmt(d.r2):''}${d.r3?' · R3 notes '+fmt(d.r3):''}${d.boss?' · Boss call '+fmt(d.boss):''}`,
    (t.steps||[]).length&&'Steps:\n'+t.steps.map(s=>'- '+s.t).join('\n'),'No surprises: if something is going wrong, tell me early.'].filter(Boolean).join('\n')}
function sbiText(t){const s=MP(t).sbi||{};return `Feedback — ${t.name}\n\nSituation: ${s.s||''}\nBehavior: ${s.b||''}\nImpact: ${s.i||''}`}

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
function page(){const u=UI();return `<div class="tm">${u.sub==='task'?taskView():u.sub==='ko'?koView():u.sub==='one'?oneView():homeView()}</div>`}
function setStage(t,k){const was=t.st;
  if(k==='done'){t.st='done';t.doneAt=Date.now()}else{delete t.doneAt;if(/^r[123]$/.test(k)){t.st='rev';t.rv=+k[1]}else t.st=k}
  log(t,'st','status → '+STAGES.find(s=>s[0]===k)[1]);return was!==t.st}
function act(t,ctx){const y=yourTurn(t);if(!y)return;
  if(y.k==='more'){const n=+t.more.days||0;['r3','boss','dl'].forEach(k=>{if(t.d[k]&&t.d[k]>=td())t.d[k]=addDays(t.d[k],n)});log(t,'gave','gave +'+n+' days'+(t.more.why?' ('+t.more.why+')':''));delete t.more;ctx.toast('+'+n+' days — deadline now '+fmt(t.d.dl))}
  else if(y.k==='quiet'){log(t,'ping','pinged her');ctx.toast('noted — pinged')}
  else{UI().sub='task';UI().task=t.id;UI().rsel=y.k==='dl'?'dl':y.k==='fb'?'after':y.r}
  ctx.save();ctx.render()}
function wire(root,ctx){const u=UI(),q=s=>root.querySelectorAll('.tm '+s),on=(s,f)=>q(s).forEach(b=>b.onclick=e=>{e.stopPropagation();f(b,e)});
  const sub0=u.sub,go=()=>{ctx.save();ctx.render();if(UI().sub!==sub0)root.scrollTop=0};
  on('[data-tview]',b=>{u.view=b.dataset.tview;go()});
  on('[data-yf]',()=>{u.only=!u.only;go()});
  on('[data-kick]',()=>{u.ko=null;koDraft();u.sub='ko';go()});
  on('[data-tback]',()=>{u.sub='home';go()});
  on('[data-topen]',b=>{u.sub='task';u.task=b.dataset.topen;const tk=taskById(u.task),y=yourTurn(tk);u.rsel=tk&&tk.st==='done'?'after':y&&y.r?y.r:tk&&tk.st==='ko'?'ko':'r1';go()});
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
  /* practices on the task page */
  if(u.sub==='task'&&t){
    const setPath=(path,val)=>{const m=mpw(t),ks=path.split('.');let o=m;ks.slice(0,-1).forEach(k=>{if(!o[k]||typeof o[k]!=='object')o[k]={};o=o[k]});o[ks[ks.length-1]]=val};
    let mt;q('[data-mp]').forEach(f=>{f.onkeydown=e=>e.stopPropagation();f.oninput=()=>{setPath(f.dataset.mp,f.value);clearTimeout(mt);mt=setTimeout(()=>ctx.save(),400)}});
    on('[data-dec]',b=>{const m=mpw(t),k=b.dataset.dec;m.dec=m.dec===k?null:k;if(m.dec)log(t,'dec','decision level: '+DEC.find(x=>x[0]===k)[1]);go()});
    on('[data-clear]',b=>{const m=mpw(t);m.tb=m.tb||{};const k=b.dataset.clear;m.tb.clear=m.tb.clear===k?null:k;if(m.tb.clear)log(t,'tb','teach-back: '+k);go()});
    q('[data-asked]').forEach(c=>c.onchange=()=>{const m=mpw(t);m.asked=m.asked||{};m.asked[c.dataset.asked]=c.checked;if(c.checked)log(t,'ask',c.dataset.asked.toUpperCase()+': asked before telling');go()});
    on('[data-kocopy]',()=>ctx.cp(koCopyText(t)));
    on('[data-sbisave]',()=>{const m=mpw(t);m.sbi=m.sbi||{};if(!(m.sbi.s||m.sbi.b||m.sbi.i)){ctx.toast('write at least one line first');return}m.sbi.at=Date.now();log(t,'sbi','feedback logged'+(t.doneAt&&m.sbi.at-t.doneAt<=H24?' within 24h':''));ctx.toast('feedback logged');go()});
    on('[data-sbicopy]',()=>ctx.cp(sbiText(t)));
    const fi=root.querySelector('#tmfix');if(fi)fi.onkeydown=e=>{e.stopPropagation();if(e.key==='Enter'&&fi.value.trim()){const m=mpw(t);m.fixes=m.fixes||[];m.fixes.push({id:uid(),at:Date.now(),what:fi.value.trim()});log(t,'fix','I fixed: '+fi.value.trim());go()}};
    on('[data-fxdel]',b=>{const m=mpw(t);m.fixes=(m.fixes||[]).filter(f=>f.id!==b.dataset.fxdel);go()});
  }
  /* people: rename, 1:1 */
  on('[data-rename]',b=>{const p=person(b.dataset.rename),v=prompt('Name',p.name);if(v&&v.trim()){p.name=v.trim();p.short=v.trim().slice(0,2).toUpperCase();go()}});
  on('[data-one]',b=>{u.sub='one';u.onePerson=b.dataset.one;go()});
  if(u.sub==='one'){const dr=u.oneDraft;
    q('[data-onef]').forEach(f=>{f.onkeydown=e=>e.stopPropagation();f.oninput=()=>{dr[f.dataset.onef]=f.value}});
    on('[data-onesave]',()=>{if(!['agenda','stuck','diff','notes'].some(k=>(dr[k]||'').trim())){ctx.toast('write something first');return}
      T().ones.push(Object.assign({id:uid(),at:Date.now()},dr));u.oneDraft=null;ctx.toast('1:1 saved');go()});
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
.tm-path{display:grid;grid-template-columns:repeat(7,minmax(100px,1fr));margin:24px 0 6px;position:relative;overflow-x:auto}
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

/* practices */
.tm .dtag{align-self:flex-start;font:600 10.5px var(--sans);letter-spacing:.04em;padding:3px 8px;border-radius:999px;border:1px solid}
.tm .dt-way{color:#B3261E;border-color:#F3C9C5;background:#FFF5F4}.tm .dt-rec{color:#8A5A00;border-color:#F1DDB0;background:#FFFAEE}.tm .dt-dec{color:#1E7A4E;border-color:#BFE3CF;background:#F2FBF6}
.tm .rebrief{font:600 11.5px var(--sans);color:#8A5A00;background:#FFF6DF;border-radius:8px;padding:4px 8px;align-self:flex-start}
.tm .fbsoon{font:600 11.5px var(--sans);color:#1E7A4E;background:#EEF9F2;border-radius:8px;padding:4px 8px;align-self:flex-start}
.rvc.agreed{background:var(--surface)!important;border:1.5px solid var(--line)}
.tm .mp{margin-top:18px;border:1.5px solid var(--line);border-radius:22px;padding:18px 20px 8px;background:var(--surface)}
.tm .mph{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:6px}.tm .mph b{font-weight:500;font-size:18px}
.tm .mps{display:flex;gap:14px;padding:14px 0;border-top:1px solid var(--line-soft)}.tm .mps:first-of-type{border-top:0}
.tm .mpn{width:28px;height:28px;border-radius:50%;background:var(--ink);color:#fff;display:grid;place-items:center;font:600 12px var(--sans);flex:none}
.tm .mps.fix .mpn{background:#FFF6DF;color:#8A5A00}
.tm .mpb{flex:1;min-width:0}.tm .mpb h5{font:500 16px var(--sans);margin-bottom:4px}.tm .mpb h5 small{font-weight:400;color:var(--ink-3);font-size:13px;margin-left:6px}
.tm .mpb p{font-size:13.5px;color:var(--ink-3);margin-bottom:8px}
.tm .dec{display:flex;gap:6px;flex-wrap:wrap}.tm .dec button{border:1.5px solid var(--line);border-radius:999px;padding:8px 14px;font-weight:500;font-size:14px;background:var(--surface)}
.tm .dec button.on.dt-way{color:#B3261E;border-color:#E9A9A3;background:#FFF5F4}.tm .dec button.on.dt-rec{color:#8A5A00;border-color:#E4C27A;background:#FFFAEE}.tm .dec button.on.dt-dec{color:#1E7A4E;border-color:#8FD0AE;background:#F2FBF6}.tm .dec button.on::before{content:'✓ '}
.tm .mpf{display:flex;flex-direction:column;gap:5px;margin-top:8px}.tm .mpf span{font:600 11.5px var(--sans);letter-spacing:.05em;text-transform:uppercase;color:var(--ink-3)}
.tm .mpf textarea{border:1.5px solid var(--line);border-radius:12px;padding:9px 12px;font:400 14.5px/1.45 var(--sans);background:var(--surface);resize:vertical;outline:none;width:100%}
.tm .mpf textarea:focus{border-color:var(--ink-3)}
.tm .g2{display:grid;grid-template-columns:1fr 1fr;gap:0 14px}.tm .g3{display:grid;grid-template-columns:repeat(3,1fr);gap:0 14px}
.tm .clr{display:flex;gap:6px;align-items:center;margin-top:10px;font-size:13.5px;color:var(--ink-3)}
.tm .clr button{border:1.5px solid var(--line);border-radius:999px;padding:6px 12px;font-weight:500;color:var(--ink-2);background:var(--surface)}
.tm .clr button.ok{border-color:#BFE3CF;background:#F2FBF6;color:#1E7A4E}.tm .clr button.vg{border-color:#F1DDB0;background:#FFFAEE;color:#8A5A00}
.tm .warnl{margin-top:10px;background:#FFF6DF;color:#6E4A00;border-radius:12px;padding:9px 12px;font-size:14px}.tm .warnl.red{background:#FDEEEC;color:#A12B1F}
.tm .okl{margin:4px 0 4px;background:#EEF9F2;color:#1E6B45;border-radius:12px;padding:8px 12px;font-size:14px}
.tm .nosur{margin-top:10px;font-size:13.5px;color:var(--ink-2);border-left:3px solid var(--late);padding-left:10px}
.tm .ask{display:flex;flex-wrap:wrap;gap:8px;align-items:center;border:1.5px solid #E6DDF8;background:#FBF9FF;border-radius:16px;padding:12px 14px;margin-bottom:14px;font-size:14px}
.tm .ask b{font-weight:600;color:#5B45D6;margin-right:4px}.tm .ask span{background:var(--surface);border:1px solid #E6DDF8;border-radius:999px;padding:4px 10px;color:var(--ink-2)}
.tm .askc{margin-left:auto;display:flex;gap:6px;align-items:center;color:var(--ink-2);cursor:pointer}.tm .askc input{accent-color:#5B45D6}.tm .askc.on{color:#5B45D6;font-weight:500}
.tm .rowb{display:flex;gap:10px;align-items:center;margin:12px 0 6px;flex-wrap:wrap}
.tm .fxi{display:flex;gap:10px;align-items:center;font-size:14.5px;padding:6px 0;border-bottom:1px solid var(--line-soft)}.tm .fxi span{color:var(--ink-3);width:52px;flex:none}
.tm .fxi button{margin-left:auto;color:var(--ink-3)}
.tm .fxadd input{width:100%;margin-top:8px;border:1.5px dashed var(--line);border-radius:12px;padding:9px 12px;outline:none;background:transparent;font-size:14.5px}
/* people panel */
.tm .pp-row{display:grid;grid-template-columns:repeat(auto-fit,minmax(380px,1fr));gap:16px;margin-bottom:18px}
.tm .pcard{background:var(--surface);border-radius:24px;box-shadow:var(--shadow);padding:18px 20px;border-top:4px solid var(--pc)}
.tm .pch1{display:flex;align-items:center;gap:12px}.tm .pch1 b{font-weight:500;font-size:19px;display:block}.tm .pch1 small{color:var(--ink-3);font-size:13px}
.tm .tm-pill.due{border-color:var(--late);color:var(--late)}
.tm .fixn{display:flex;align-items:center;gap:12px;margin:14px 0 10px}.tm .fixn b{font:400 44px/1 var(--sans);letter-spacing:-.02em}
.tm .fixn span{font-size:14.5px;color:var(--ink-2);line-height:1.3}.tm .fixn small{display:block;color:var(--ink-3);font-size:12.5px}
.tm .pchips{display:flex;flex-wrap:wrap;gap:6px}.tm .sk2{flex-basis:100%;font:600 11px var(--sans);letter-spacing:.08em;text-transform:uppercase;color:var(--ink-3);margin-bottom:2px}
.tm .pch{font-size:12.5px;color:var(--ink-2);border:1px solid var(--line);border-radius:999px;padding:4px 10px;background:var(--surface)}
.tm .pch b{font-weight:600;margin-right:5px}.tm .pch.g{border-color:#BFE3CF;background:#F2FBF6}.tm .pch.a{border-color:#F1DDB0;background:#FFFAEE}.tm .pch.r{border-color:#F3C9C5;background:#FFF5F4}
.tm .tm-tp.one{border-top:4px solid var(--pc)}
.tm .pasth{font:600 12px var(--sans);letter-spacing:.07em;text-transform:uppercase;color:var(--ink-3);margin:22px 0 6px}
.tm .pone{border-top:1px solid var(--line-soft);padding:10px 0}.tm .pone summary{cursor:pointer;display:flex;gap:12px}.tm .pone summary span{color:var(--ink-3)}
.tm .pone .kv{font-size:14px;margin:6px 0 0 18px;white-space:pre-wrap}.tm .pone .kv span{color:var(--ink-3);margin-right:8px}
@media (max-width:900px){.tm .g2,.tm .g3{grid-template-columns:1fr}.tm .pp-row{grid-template-columns:1fr}}
@media (max-width:900px){.tm{padding:16px 16px 80px}.tm-rv,.tm-ko{grid-template-columns:1fr}.tm-head h1{font-size:34px}.tm-path{grid-template-columns:repeat(7,140px)}.tm-path::before{display:none}.tph{flex-wrap:wrap}.tph .left{margin-left:0;text-align:left;flex-basis:100%}.tm-col{min-height:200px}}
`;
window.TEAM={page,wire,count,css:CSS,T,yourTurn,propose,
  /* the ritual hands things to the team: they land in To hand out */
  handOut(text,from){T().inbox.push({id:uid(),text:String(text),from:from||'from your ritual',at:Date.now()})}};
})();
