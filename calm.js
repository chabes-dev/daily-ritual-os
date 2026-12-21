/* ======================================================================
   Calm Work — a quieter Work Home led by one short ritual.
   Home before the ritual: one card (Dump · Sort · Pick today · Go) and a few reminders.
   Home after: today's list to tick off. A Monday ritual holds the week-level steps.
   It runs on app_1's engine (items, plan('work'), assign, setBucket, R().hours) and work2's helpers.
   Nothing is removed: ⋯ → "Switch to the full Work" brings back the old Home, rituals and tabs.
   Screen state: S.ui._w2.calm (never synced). Ritual marks: S.ritual (as the old ritual).
   ====================================================================== */
(function(){
const R=()=>window.__W2REAL();
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const on=()=>R().ui.calm!==false;
const U=()=>{const u=R().ui;if(!u._w2||typeof u._w2!=='object')u._w2={page:'home'};if(!u._w2.calm||typeof u._w2.calm!=='object')u._w2.calm={};return u._w2.calm};
const dateTxt=()=>new Date(today()+'T12:00:00').toLocaleDateString('en',{weekday:'long',month:'short',day:'numeric'});
const hello=()=>{const h=new Date().getHours();return h<12?'Good morning':h<18?'Good afternoon':'Good evening'};
const isLate=i=>!!(i.due&&i.due<=today());
const waitDue=i=>!!(i.lane==='followup'&&i._wait&&i._wait.checkBack&&i._wait.checkBack<=today());
const P=()=>plan('work');
const inToday=id=>{const p=P();return p.deep===id||p.batch.includes(id)||p.next.includes(id)||p.buffer.includes(id)};
const ritualDoneToday=()=>{const s=R().ritual||{};return s.workDate===today()&&zSteps('work').every(x=>(s.work||[]).includes(x.id))};
const mondayDone=()=>(R().ritual||{}).mon===isoWeek();
const isMonday=()=>new Date().getDay()===1;
const nextMon=()=>{const d=new Date(today()+'T12:00:00');d.setDate(d.getDate()+((8-d.getDay())%7||7));return d.toISOString().slice(0,10)};

/* ---------- the four steps ---------- */
const WHERE=[['today','Today','do it','T'],['week','This week','soon','W'],['nextwk','Next week','back on Monday','N'],['later','Later','backlog','L'],['drop','Drop','not needed','X'],
             ['ai','→ AI','Claude does it','A'],['team','→ Team','hand it out','G'],['wait','Waiting','on someone','F'],['imp','Important','a bigger thing','I']];
const STEPS=['Dump','Sort','Pick today','Go'];
function start(ctx){const u=U();u.rit={step:0,dump:'',sorted:[],picks:null,personal:''};u.open=true;ctx.save();ctx.render()}
function close(ctx){const u=U();u.open=false;ctx.save();ctx.render()}
const queue=()=>raw('work').slice().sort((a,b)=>(a.created||0)-(b.created||0));
/* candidates for today: what's already planned, what's late, check-backs that are due, AI items, then the week */
function candidates(){const L=onBoard('work').filter(i=>!isParked(i)&&!i.done);
  const score=i=>(inToday(i.id)?0:10)+(isLate(i)?0:3)+(waitDue(i)?0:2)+(i._calmToday?0:4)+(i.lane==='urgent'?0:1);
  return L.sort((a,b)=>score(a)-score(b)||((a.ord||0)-(b.ord||0))).slice(0,10)}
function defaultPicks(){return candidates().filter(i=>inToday(i.id)||isLate(i)||waitDue(i)||i._calmToday).map(i=>i.id)}
const caps=()=>dayCaps('work');
const holds=()=>{const c=caps();return c.deep+c.batch+c.next};
function tagOf(i){if(isLate(i))return['late','late'];if(waitDue(i))return['wait','check back'];if(i.lane==='followup')return['wait','waiting'];
  if(i.ai)return['ai','ai'];if(i._calmToday)return['new','new'];if(i.lane==='urgent')return['late','urgent'];if(i.lane==='important')return['imp','important'];return null}

function sortOne(i,w,ctx){
  const mark=x=>{x.sorted=true;if(!x.lane)x.lane=x.due&&x.due<=today()?'urgent':'batch'};
  if(w==='drop'){R().items=R().items.filter(x=>x.id!==i.id)}
  else if(w==='team'){if(window.TEAM)window.TEAM.handOut(i.text,'from your ritual');R().items=R().items.filter(x=>x.id!==i.id)}
  else if(w==='wait'){mark(i);ctx.toWait(i,'',3)}
  else{mark(i);if(w==='imp')i.lane='important';
    if(w==='ai')i.ai=true;
    setBucket(i,w==='later'||w==='nextwk'?'backlog':'board');
    if(w==='nextwk')i.snoozeUntil=nextMon();
    if(w==='today')i._calmToday=today()}
  U().rit.sorted.push({t:i.text,w});ctx.save()}

function commitPicks(ctx){const ids=U().rit.picks||defaultPicks(),c=caps();
  const L=ids.map(byId).filter(Boolean);
  const p=R().plan.work;p.deep=null;p.batch=[];p.next=[];p.buffer=[];
  const ai=L.filter(i=>i.ai),rest=L.filter(i=>!i.ai);
  /* the deep one: the late or urgent thing if there is one, else the first */
  rest.sort((a,b)=>(isLate(b)-isLate(a))||((b.lane==='urgent')-(a.lane==='urgent')));
  rest.forEach((i,k)=>{if(k===0&&c.deep)p.deep=i.id;else if(p.batch.length<c.batch)p.batch.push(i.id);else p.next.push(i.id)});
  ai.forEach(i=>p.buffer.push(i.id));
  L.forEach(i=>{if(i.bucket==='backlog')setBucket(i,'board');delete i._calmToday});ctx.save()}
function finish(ctx){const u=U(),r=u.rit;commitPicks(ctx);
  const t=(r.personal||'').trim();
  if(t&&typeof tAdd==='function'){const it=tAdd(t,null,'inbox');R().ritual.calmPersonal={date:today(),id:it.id,text:t}}
  R().ritual.workDate=today();R().ritual.work=zSteps('work').map(x=>x.id);R().ritual.calmAt=Date.now();
  u.open=false;u.rit=null;ctx.save();ctx.render();ctx.toast('Ritual done ✦ have a good day')}

function next(ctx){const r=U().rit;
  if(r.step===0){if(r.dump.trim()){add(r.dump.trim(),'work');r.dump=''}r.step=queue().length?1:2;if(r.step===2&&!r.sorted.length)ctx.toast('Nothing new — Sort skipped')}
  else if(r.step===1){if(queue().length)return;r.step=2}
  else if(r.step===2){if(!(r.picks||defaultPicks()).length)return;commitPicks(ctx);r.step=3}
  else if(r.step===3){finish(ctx);return}
  ctx.save();ctx.render()}

/* ---------- views ---------- */
function ritView(){const r=U().rit,n=r.step;
  const rail=STEPS.map((l,i)=>`<button class="${i<n?'d':i===n?'on':''}" data-cstep="${i}"><i>${i<n?'✓':i+1}</i>${l}</button>`).join('');
  let pane='';
  if(n===0)pane=`<span class="k">Step 1 of 4</span><h2>Empty your head</h2><p class="s">Inbox first, then everything else. One line each — no order, no judgement.</p>
    <textarea class="dump" id="cdump" placeholder="Everything on your mind, one line each…">${esc(r.dump)}</textarea>
    <div class="foot"><span class="ghost" id="cdcount">${queue().length?queue().length+' already waiting in your inbox':''}</span><button class="next" data-cnext>Sort them <kbd>⌘⏎</kbd></button></div>`;
  else if(n===1){const Q=queue(),i=Q[0];
    pane=`<span class="k">Step 2 of 4${Q.length?` · ${r.sorted.length+1} of ${r.sorted.length+Q.length}`:''}</span><h2>${Q.length?'Where does it go?':'All sorted.'}</h2>
    <p class="s">${Q.length?'One tap or one key each. Nothing else to decide.':'Nice. On to picking today.'}</p>
    ${i?`<div class="stack">${Q.length>1?'<div class="behind"></div>':''}<div class="sortc" id="csc"><span class="n"><span>new · from your dump</span><span>${Q.length} left</span></span><b>${esc(i.text)}</b>
      <div class="where w5">${WHERE.slice(0,5).map(([k,l,s,key])=>`<button data-cwhere="${k}">${l}<small>${s}</small><kbd>${key}</kbd></button>`).join('')}</div>
      <div class="where">${WHERE.slice(5).map(([k,l,s,key])=>`<button data-cwhere="${k}">${l}<small>${s}</small><kbd>${key}</kbd></button>`).join('')}</div></div></div>`:''}
    <div class="sorted">${r.sorted.slice(-8).map(s=>`<span>${esc(s.t.length>34?s.t.slice(0,32)+'…':s.t)} → <b>${(WHERE.find(w=>w[0]===s.w)||[])[1]}</b></span>`).join('')}</div>
    <div class="foot">${Q.length?'<button class="link" data-cskip>Sort these later</button>':''}<button class="next" data-cnext ${Q.length?'disabled':''}>Pick today <kbd>⏎</kbd></button></div>`}
  else if(n===2){const C=candidates(),picks=r.picks||defaultPicks(),h=R().hours.work,cap=holds(),over=picks.length>cap;
    pane=`<span class="k">Step 3 of 4</span><h2>Pick today</h2><p class="s">Already suggested — what’s late, what’s due and what you put on today. Tick what really fits.</p>
    <div class="pick"><div class="plist">${C.length?C.map(i=>{const t=tagOf(i),pk=picks.includes(i.id);return `<div class="pr ${pk?'on':''}" data-cpick="${i.id}"><i>${pk?'✓':''}</i><span class="t">${esc(i.text)}${t?`<span class="tag ${t[0]}">${t[1]}</span>`:''}</span><small>${i.due?dueLabel(i.due).t:''}</small></div>`}).join('')
      :'<div class="pr" style="opacity:.6">Nothing on the board this week. Add a line in Dump, or pull from the backlog on Monday.</div>'}</div>
     <div class="fit"><span class="h">Free today</span><div class="hrs">${[2,4,6,8].map(x=>`<button class="${h===x?'on':''}" data-chrs="${x}">${x}h${x===8?'+':''}</button>`).join('')}</div>
      <div class="big ${over?'over':''}">${picks.length}</div><span class="h">${over?`picked — today holds about ${cap}`:`picked · today holds about ${cap}`}</span>
      <div class="bar"><i class="${over?'over':''}" style="width:${Math.min(100,picks.length/Math.max(1,cap)*100)}%"></i></div>
      <div class="note">${window.TEAM&&window.TEAM.count()?`Team: ${window.TEAM.count()} thing${window.TEAM.count()>1?'s':''} need you — they’re on the Team tab.`:'Follow-ups and AI items show up here when they’re due.'}</div></div></div>
    <div class="foot"><span class="ghost">${isMonday()&&!mondayDone()?'It’s Monday — the Monday ritual picks the week.':''}</span><button class="next" data-cnext ${picks.length?'':'disabled'}>That’s my day <kbd>⏎</kbd></button></div>`}
  else{const p=P(),L=[p.deep,...p.batch,...p.next,...p.buffer].map(byId).filter(Boolean);
    pane=`<span class="k">Step 4 of 4</span><h2>That’s your day.</h2><p class="s">Copy it down if you like paper. Then close this and go.</p>
    <div class="golist">${L.map((x,i)=>`<div style="animation-delay:${i*60}ms"><span class="num">${i+1}</span>${esc(x.text)}${x.id===p.deep?'<span class="deep">the deep one</span>':p.buffer.includes(x.id)?'<span class="deep">to AI</span>':''}</div>`).join('')}</div>
    <div class="oneperson"><span>One personal thing today?</span><input id="cpers" value="${esc(r.personal)}" placeholder="optional — e.g. call Mom"></div>
    <div class="foot"><button class="link" data-ccopy>Copy to paper</button><button class="next" data-cnext>Done — go <kbd>⏎</kbd></button></div>`}
  return `<div class="cm"><div class="rit"><div class="rprog" style="width:${(n+1)/4*100}%"></div>
    <div class="rail"><h3>Daily ritual</h3><small>about 5 minutes</small>${rail}
     <div class="habit">♫ Music on, timer set —<br>a habit, not a step.</div><button class="exit" data-cclose>Pause and close</button></div>
    <div class="pane">${pane}</div></div></div>`}

function homeBefore(){const late=onBoard('work').filter(isLate).length,fu=onBoard('work').filter(waitDue).length,tm=window.TEAM?window.TEAM.count():0,mon=!mondayDone();
  const notes=[];
  if(fu)notes.push(`<button class="nt" data-cstart><i style="background:#3B5BDB"></i><span><b>${fu} follow-up${fu>1?'s':''} due</b><small>they’ll be in Pick today</small></span></button>`);
  if(late)notes.push(`<button class="nt" data-cstart><i style="background:#D0452F"></i><span><b>${late} late</b><small>first in Pick today</small></span></button>`);
  if(tm)notes.push(`<button class="nt" data-cteam><i style="background:#2F7D6E"></i><span><b>Team · ${tm} need${tm>1?'':'s'} you</b><small>open the Team tab</small></span></button>`);
  if(mon)notes.push(`<button class="nt ${isMonday()?'hl':''}" data-cmon><i style="background:${isMonday()?'#D9EE55':'#9A9CA0'}"></i><span><b>Monday ritual</b><small>${isMonday()?'today · about 10 minutes':'not done this week'}</small></span></button>`);
  return `<div class="cm"><div class="hgrid"><div class="ritual">
    <div class="rh"><span class="k">Up next · about 5 minutes</span><span class="date">${hello()} · ${dateTxt()}</span></div>
    <div class="rmid"><h1>Daily<br>ritual</h1><p>Empty your head, pick today, go.</p></div>
    <div class="rsteps"><div><b>01</b><span>Dump</span><small>everything in your head, one line each</small></div><div><b>02</b><span>Sort</span><small>one tap per new thing</small></div>
     <div><b>03</b><span>Pick today</span><small>already suggested, fits your hours</small></div><div><b>04</b><span>Go</span><small>your list, then close</small></div>
     <button class="go" data-cstart>Start <kbd>⏎</kbd></button></div></div>
   <aside class="hside"><span class="sk">${notes.length?'Waiting for you':'All clear'}</span>${notes.join('')||'<div class="nt calm"><span><b>Nothing waiting.</b><small>Just the ritual.</small></span></div>'}
    <button class="stuck" data-creset>Stuck? <u>Energy reset</u></button></aside></div></div>`}

/* Today after the ritual: one thing at a time — the first open one is NOW, the rest wait underneath */
function todayIds(){const p=P(),base=[p.deep,...p.batch,...p.next,...p.buffer].filter(Boolean),r=R().ritual,ord=(r.calmOrder&&r.calmOrder.date===today())?r.calmOrder.ids:[];
  return [...ord.filter(id=>base.includes(id)),...base.filter(id=>!ord.includes(id))]}
function oneThingText(){const L=todayIds().map(byId).filter(Boolean).map(i=>i.text),pers=R().ritual.calmPersonal;
  if(pers&&pers.date===today())L.push(pers.text);return L.join('\n')}
function homeAfter(){const p=P(),ids=todayIds();
  const doneToday=R().items.filter(i=>i.mode==='work'&&i.done&&i.doneAt&&new Date(i.doneAt).toISOString().slice(0,10)===today()&&(R().ritual.calmAt?i.doneAt>=R().ritual.calmAt:true));
  const open_=ids.map(byId).filter(Boolean),pers=R().ritual.calmPersonal&&R().ritual.calmPersonal.date===today()?R().ritual.calmPersonal:null;
  const persItem=pers&&R().town?R().town.items.find(x=>x.id===pers.id):null,persDone=!!(persItem&&persItem.state==='done');
  const n=open_.length+doneToday.length+(pers?1:0),d=doneToday.length+(persDone?1:0),off=327-(n?d/n:0)*327;
  const tag=i=>i.id===p.deep?'the deep one':p.buffer.includes(i.id)?'to AI':i.lane==='followup'?'waiting':'';
  const now=open_[0],rest=open_.slice(1),inbox=raw('work').length;
  const at=R().ritual.calmAt?new Date(R().ritual.calmAt).toLocaleTimeString('en',{hour:'numeric',minute:'2-digit'}):'';
  return `<div class="cm"><div class="agrid"><div class="asum"><span class="sk">Ritual done${at?' · '+at:''}</span><h1>Today</h1>
    <div class="bigring"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" fill="none" stroke="var(--line)" stroke-width="10"/><circle cx="60" cy="60" r="52" fill="none" stroke="var(--ink)" stroke-width="10" stroke-linecap="round" stroke-dasharray="327" stroke-dashoffset="${off}"/></svg><span>${d}<small>of ${n} done</small></span></div>
    <small class="sub">${dateTxt()}</small>
    <div class="after-foot"><button class="dark" data-cone>⧉ Copy for One Thing</button><button data-cadd>+ add one more</button>${inbox?`<button data-csortnow>${inbox} new in the inbox · sort</button>`:''}<button data-creset>Stuck? Energy reset</button>${mondayDone()?'':`<button data-cmon>Monday ritual${isMonday()?' · today':''}</button>`}<button data-cagain>Redo the ritual</button></div></div>
   <div class="today">
    ${now?`<div class="now"><span class="sk">Now${tag(now)?' · '+tag(now):''}</span><b>${esc(now.text)}</b>
      <div class="nowa"><button class="ndone" data-ctick="${now.id}">✓ Done</button><button data-clast="${now.id}">Later today ↓</button></div></div>`
     :n?'':'<div class="tm-note">Nothing picked today. “Redo the ritual” to pick.</div>'}
    ${rest.length?`<span class="sk nx">Next · ${rest.length}</span>${rest.map(i=>`<div class="tr" data-ctick="${i.id}"><i></i><span class="tx">${esc(i.text)}</span>${tag(i)?`<span class="lbl">${tag(i)}</span>`:''}<button class="up" data-cfirst="${i.id}" title="Do this now">↑ now</button></div>`).join('')}`:''}
    ${pers?`<div class="tr ${persDone?'ok':''}" data-cpers="1"><i>${persDone?'✓':''}</i><span class="tx">${esc(pers.text)}</span><span class="lbl">personal</span></div>`:''}
    ${doneToday.length?`<span class="sk nx">Done · ${doneToday.length}</span>${doneToday.map(i=>`<div class="tr ok" data-ctick="${i.id}"><i>✓</i><span class="tx">${esc(i.text)}</span></div>`).join('')}`:''}
    <div class="addone ${U().adding?'on':''}"><input id="caddin" placeholder="One more thing for today ⏎"></div>
    <div class="alldone ${n&&d===n?'on':''}">✦ All done. That’s the day — close the laptop with a clear head.</div></div></div></div>`}

const MON=[['hours','Free time this week','sets how much the week can hold'],['goals','Look at your goals','was Step back · which 2 are in focus'],
           ['week','Pick the week','from the backlog, up to the limit'],['team','Team','statuses, kick-offs, deadlines'],['personal','Personal round','health, money, family — in Town']];
function monView(){const m=R().ritual.monDone&&R().ritual.monDone.iso===isoWeek()?R().ritual.monDone.ids:[],h=R().workWeekHours.hours;
  return `<div class="cm"><div class="rit one"><div class="pane"><span class="k">Mondays · about 10 minutes</span><h2>Monday ritual</h2>
   <p class="s">The week-level things. Tap one to do it, then come back here — it ticks itself.</p>
   <div class="wkgrid">${MON.map(([k,b,s],i)=>`<button class="wkc ${m.includes(k)?'done':''}" data-cmonstep="${k}"><i>${m.includes(k)?'✓ DONE':i+1}</i><b>${b}</b><small>${s}</small>
     ${k==='hours'?`<span class="whrs">${[10,20,30,40].map(x=>`<em class="${h===x?'on':''}" data-cwh="${x}">${x}h</em>`).join('')}</span>`:''}</button>`).join('')}</div>
   <div class="foot"><button class="link" data-cmonclose>Close</button><button class="next" data-cmondone ${m.length>=MON.length?'':'disabled'}>${m.length>=MON.length?'Done for the week ✦':m.length+' of 5'}</button></div></div></div></div>`}

function page(){const u=U();if(u.mon)return monView();if(u.open&&u.rit)return ritView();return ritualDoneToday()?homeAfter():homeBefore()}

/* ---------- wiring ---------- */
function wire(root,ctx){const u=U(),q=s=>root.querySelectorAll('.cm '+s),onc=(s,f)=>q(s).forEach(b=>b.onclick=e=>{e.stopPropagation();f(b,e)});
  onc('[data-cstart]',()=>start(ctx));
  onc('[data-cagain]',()=>start(ctx));
  onc('[data-cclose]',()=>close(ctx));
  onc('[data-creset]',()=>{startReset();window.render()});
  onc('[data-cteam]',()=>{ctx.UI().page='team';ctx.save();ctx.render()});
  onc('[data-cmon]',()=>{u.mon=true;ctx.save();ctx.render()});
  onc('[data-cmonclose]',()=>{u.mon=false;ctx.save();ctx.render()});
  const monMark=k=>{const r=R().ritual;if(!r.monDone||r.monDone.iso!==isoWeek())r.monDone={iso:isoWeek(),ids:[]};if(!r.monDone.ids.includes(k))r.monDone.ids.push(k)};
  onc('[data-cwh]',b=>{R().workWeekHours={weekIso:isoWeek(),hours:+b.dataset.cwh};monMark('hours');ctx.save();ctx.render()});
  onc('[data-cmonstep]',b=>{const k=b.dataset.cmonstep;if(k==='hours')return;monMark(k);ctx.save();
    if(k==='goals'){R().ui.workView='goals';ctx.save();window.render();try{startStepBack()}catch(e){}}
    else if(k==='week'){R().ui.workView='backlog';ctx.save();window.render()}
    else if(k==='team'){ctx.UI().page='team';ctx.save();ctx.render()}
    else if(k==='personal'){R().ui.mode='personal';ctx.save();window.render()}});
  onc('[data-cmondone]',()=>{R().ritual.mon=isoWeek();u.mon=false;ctx.save();ctx.render();ctx.toast('A good week starts here ✦')});
  if(u.open&&u.rit){const r=u.rit;
    onc('[data-cstep]',b=>{const k=+b.dataset.cstep;if(k<r.step){r.step=k;ctx.render()}});
    const d=root.querySelector('#cdump');if(d){d.oninput=()=>{r.dump=d.value};d.onkeydown=e=>{e.stopPropagation();if(e.key==='Enter'&&(e.metaKey||e.ctrlKey)){e.preventDefault();next(ctx)}};setTimeout(()=>{d.focus();d.setSelectionRange(d.value.length,d.value.length)},30)}
    onc('[data-cwhere]',b=>pickWhere(b.dataset.cwhere,root,ctx));
    onc('[data-cskip]',()=>{queue().forEach(()=>{});r.step=2;ctx.toast('Left in the inbox for tomorrow');ctx.render()});
    onc('[data-cpick]',b=>{const id=b.dataset.cpick,P0=r.picks||defaultPicks();r.picks=P0.includes(id)?P0.filter(x=>x!==id):[...P0,id];ctx.render()});
    onc('[data-chrs]',b=>{R().hours.work=+b.dataset.chrs;R().hours.date=today();ctx.save();ctx.render()});
    const pe=root.querySelector('#cpers');if(pe){pe.oninput=()=>{r.personal=pe.value};pe.onkeydown=e=>{e.stopPropagation();if(e.key==='Enter')next(ctx)}}
    onc('[data-ccopy]',()=>ctx.cp(planText('work')+((r.personal||'').trim()?'\n+ '+r.personal.trim():'')));
    onc('[data-cnext]',()=>next(ctx));
  }
  onc('[data-ctick]',b=>{const i=R().items.find(x=>x.id===b.dataset.ctick);if(!i)return;
    if(i.done){i.done=false;delete i.doneAt;const p=R().plan.work;if(!p.batch.includes(i.id))p.next.push(i.id)}else ctx.finishIt(i);ctx.save();ctx.render()});
  onc('[data-cpers]',()=>{const c=R().ritual.calmPersonal,it=c&&R().town.items.find(x=>x.id===c.id);if(it){if(it.state==='done'){it.state='inbox';it.doneAt=null}else{it.state='done';it.doneAt=Date.now()}ctx.save();ctx.render()}});
  const setOrder=ids=>{R().ritual.calmOrder={date:today(),ids};ctx.save();ctx.render()};
  onc('[data-cfirst]',b=>{const id=b.dataset.cfirst;setOrder([id,...todayIds().filter(x=>x!==id)])});
  onc('[data-clast]',b=>{const id=b.dataset.clast;setOrder([...todayIds().filter(x=>x!==id),id])});
  onc('[data-cone]',()=>ctx.cp(oneThingText()));
  onc('[data-csortnow]',()=>{U().rit={step:1,dump:'',sorted:[],picks:null,personal:''};U().open=true;ctx.save();ctx.render()});
  onc('[data-cadd]',()=>{u.adding=!u.adding;ctx.render();const n=root.querySelector('#caddin');if(n)n.focus()});
  const ai=root.querySelector('#caddin');if(ai)ai.onkeydown=e=>{e.stopPropagation();if(e.key==='Enter'&&ai.value.trim()){const [x]=add(ai.value.trim(),'work','batch');R().plan.work.next.push(x.id);ctx.save();ctx.render();const n=root.querySelector('#caddin');if(n)n.focus()}}}
function pickWhere(w,root,ctx){const i=queue()[0];if(!i)return;const c=root.querySelector('#csc');
  const go=()=>{sortOne(i,w,ctx);ctx.render()};if(c){c.classList.add('out');setTimeout(go,200)}else go()}
/* keys while Calm owns the screen; returns true when it handled the key */
function key(e,typing,ctx){const u=U();if(!on())return false;
  if(u.mon){if(e.key==='Escape'){u.mon=false;ctx.render();return true}return false}
  if(u.open&&u.rit){const r=u.rit;
    if(e.key==='Escape'){close(ctx);return true}
    if(typing)return false;
    if(r.step===1){const w=WHERE.find(x=>x[3].toLowerCase()===e.key.toLowerCase());if(w&&queue().length){e.preventDefault();pickWhere(w[0],ctx.root,ctx);return true}}
    if(e.key==='Enter'){e.preventDefault();next(ctx);return true}
    return false}
  if(e.key==='Enter'&&!typing){e.preventDefault();if(!ritualDoneToday())start(ctx);return true}
  return false}

const CSS=`
.cm{padding:22px 32px 40px;--lime:#D9EE55;--ease:cubic-bezier(.2,.8,.2,1)}
.cm kbd{font:600 11px var(--sans);padding:1px 6px;border-radius:6px;border:1px solid currentColor;opacity:.55}
@media (hover:none){.cm kbd{display:none}}
.cm .sk{font:600 12px var(--sans);letter-spacing:.12em;text-transform:uppercase;color:var(--ink-3);padding:6px 4px 4px}
.cm .hgrid,.cm .agrid{display:grid;grid-template-columns:repeat(12,1fr);gap:20px;min-height:calc(100vh - 230px)}
.cm .ritual{grid-column:span 9;background:#141414;color:#fff;border-radius:36px;padding:40px 44px;position:relative;overflow:hidden;display:grid;grid-template-rows:auto 1fr auto;gap:24px}
.cm .ritual::after{content:'';position:absolute;right:-140px;top:-140px;width:460px;height:460px;border-radius:50%;background:radial-gradient(circle,rgba(217,238,85,.32),transparent 65%);animation:cmb 6s ease-in-out infinite;pointer-events:none}
@keyframes cmb{50%{transform:scale(1.08);opacity:.8}}
.cm .rh{display:flex;justify-content:space-between;align-items:baseline;gap:12px;position:relative;z-index:1}
.cm .k{font:600 12px var(--sans);letter-spacing:.14em;text-transform:uppercase;color:var(--lime)}
.cm .date{font-size:15px;color:rgba(255,255,255,.55)}
.cm .rmid{align-self:center;position:relative;z-index:1}
.cm .rmid h1{font:400 clamp(64px,8.5vw,148px)/.92 var(--sans);letter-spacing:-.045em;margin:0 0 18px}
.cm .rmid p{font-size:20px;opacity:.7}
.cm .rsteps{display:grid;grid-template-columns:repeat(4,1fr) auto;border-top:1px solid rgba(255,255,255,.12);position:relative;z-index:1}
.cm .rsteps div{padding:18px 18px 0 0;display:flex;flex-direction:column;gap:3px}
.cm .rsteps div+div{padding-left:18px;border-left:1px solid rgba(255,255,255,.08)}
.cm .rsteps b{font:500 13px var(--sans);color:var(--lime);letter-spacing:.06em}
.cm .rsteps span{font-size:19px}.cm .rsteps small{font-size:13.5px;color:rgba(255,255,255,.5);line-height:1.35;max-width:190px}
.cm .go{background:var(--lime);color:#141414;border-radius:999px;padding:18px 30px;font:500 20px var(--sans);display:flex;gap:10px;align-items:center;margin:18px 0 0 18px;align-self:center;transition:transform .2s var(--ease),box-shadow .2s}
.cm .go:hover{transform:translateY(-2px);box-shadow:0 14px 30px -12px rgba(217,238,85,.7)}
.cm .hside{grid-column:span 3;display:flex;flex-direction:column;gap:10px}
.cm .nt{display:flex;gap:12px;align-items:flex-start;text-align:left;background:var(--surface);border-radius:22px;padding:18px 20px;box-shadow:var(--shadow);transition:transform .2s var(--ease)}
.cm button.nt:hover{transform:translateY(-2px)}.cm .nt.hl{box-shadow:0 0 0 2px var(--lime),var(--shadow)}
.cm .nt i{width:9px;height:9px;border-radius:50%;margin-top:8px;flex:none}
.cm .nt b{display:block;font-weight:500;font-size:17px}.cm .nt small{color:var(--ink-3);font-size:14px}
.cm .stuck{margin-top:auto;text-align:left;color:var(--ink-2);padding:14px 6px;font-size:15px}
/* after */
.cm .asum{grid-column:span 4;background:var(--surface);border-radius:32px;box-shadow:var(--shadow);padding:32px 34px;display:flex;flex-direction:column}
.cm .asum h1{font:400 clamp(56px,6vw,96px)/.95 var(--sans);letter-spacing:-.04em;margin:6px 0 24px}
.cm .bigring{position:relative;width:min(220px,80%);aspect-ratio:1;margin:10px 0 14px}
.cm .bigring svg{width:100%;height:100%;transform:rotate(-90deg)}.cm .bigring circle{transition:stroke-dashoffset .7s var(--ease)}
.cm .bigring span{position:absolute;inset:0;display:flex;flex-direction:column;justify-content:center;align-items:center;font:400 40px var(--sans)}
.cm .bigring small{font-size:14px;color:var(--ink-3)}
.cm .asum .sub{color:var(--ink-3);font-size:15px}
.cm .after-foot{margin-top:auto;display:flex;flex-direction:column;align-items:flex-start;gap:8px;padding-top:20px}
.cm .after-foot button{font-size:14.5px;color:var(--ink-2);background:var(--sunken);border-radius:999px;padding:9px 15px}
.cm .agrid>*{align-self:stretch}
.cm .agrid .today{grid-column:span 8;background:var(--surface);border-radius:32px;box-shadow:var(--shadow);padding:18px 34px 22px;display:flex;flex-direction:column}
.cm .tr{display:flex;align-items:center;gap:14px;padding:20px 4px;border-top:1px solid var(--line-soft);font-size:20px;cursor:pointer;user-select:none}
.cm .tr:first-child{border-top:0}
.cm .tr i{width:26px;height:26px;border-radius:50%;border:2px solid var(--line);flex:none;font-style:normal;display:grid;place-items:center;font-size:13px;transition:.25s var(--ease)}
.cm .tr:hover i{border-color:var(--ink)}
.cm .tr.ok{color:var(--ink-3)}.cm .tr.ok .tx{text-decoration:line-through}.cm .tr.ok i{background:var(--ink);border-color:var(--ink);color:#fff}
.cm .tr.deepr{font-size:26px}
.cm .tr .lbl{margin-left:auto;font:600 10.5px var(--sans);letter-spacing:.08em;text-transform:uppercase;color:var(--ink-3);white-space:nowrap}
.cm .alldone{margin-top:14px;background:var(--lime);border-radius:18px;padding:14px 18px;display:none}.cm .alldone.on{display:block}
.cm .addone{display:none;margin-top:12px}.cm .addone.on{display:flex}
.cm .addone input{flex:1;border:1.5px solid var(--line);border-radius:14px;padding:12px 16px;outline:0;background:var(--surface)}
.cm .tm-note{color:var(--ink-3);padding:20px 4px}
/* ritual */
.cm .rit{background:#141414;color:#fff;border-radius:32px;min-height:calc(100vh - 230px);display:grid;grid-template-columns:250px 1fr;overflow:hidden;position:relative}
.cm .rit.one{grid-template-columns:1fr}
.cm .rprog{position:absolute;left:0;top:0;height:3px;background:var(--lime);transition:width .5s var(--ease)}
.cm .rail{border-right:1px solid rgba(255,255,255,.07);padding:30px 22px;display:flex;flex-direction:column;gap:4px}
.cm .rail h3{font:400 24px var(--sans)}.cm .rail small{opacity:.5;margin:2px 0 22px;display:block}
.cm .rail button{display:flex;align-items:center;gap:12px;padding:11px 12px;border-radius:14px;color:#fff;opacity:.45;text-align:left;font-size:16px}
.cm .rail button i{width:28px;height:28px;border-radius:50%;border:1.5px solid rgba(255,255,255,.35);display:grid;place-items:center;font-style:normal;font-size:13px;flex:none}
.cm .rail button.on{opacity:1;background:rgba(255,255,255,.07)}.cm .rail button.on i{background:var(--lime);color:#141414;border-color:var(--lime)}
.cm .rail button.d{opacity:.75}.cm .rail button.d i{background:rgba(255,255,255,.14);border-color:transparent}
.cm .rail .habit{margin-top:auto;font-size:13.5px;opacity:.5;line-height:1.5}
.cm .rail .exit{font-size:13.5px;opacity:.6;text-decoration:underline;text-underline-offset:3px;padding:12px 0 0}
.cm .pane{padding:40px 50px 34px;display:flex;flex-direction:column;min-width:0}
.cm .pane h2{font:400 46px/1.05 var(--sans);letter-spacing:-.025em;margin:10px 0 8px}
.cm .pane p.s{opacity:.62;font-size:17px;max-width:600px}
.cm .dump{margin-top:22px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.08);border-radius:20px;padding:18px 20px;font-size:18px;line-height:1.75;min-height:260px;color:#fff;width:100%;resize:vertical;outline:0}
.cm .dump:focus{border-color:rgba(217,238,85,.5)}.cm .dump::placeholder{color:rgba(255,255,255,.3)}
.cm .foot{margin-top:auto;display:flex;align-items:center;gap:14px;padding-top:24px}
.cm .foot .ghost{opacity:.55;font-size:15px}
.cm .next{margin-left:auto;background:var(--lime);color:#141414;border-radius:999px;padding:14px 26px;font:500 17px var(--sans);display:flex;gap:10px;align-items:center}
.cm .next:disabled{opacity:.35;cursor:default}
.cm .link{color:#fff;opacity:.6;text-decoration:underline;text-underline-offset:3px;font-size:15px}
.cm .stack{position:relative;margin-top:26px;max-width:680px}
.cm .sortc{background:#fff;color:#141414;border-radius:24px;padding:24px 26px;position:relative;z-index:2;transition:transform .25s var(--ease),opacity .25s}
.cm .sortc.out{transform:translateX(60px) rotate(2deg);opacity:0}
.cm .stack .behind{position:absolute;left:14px;right:14px;top:10px;bottom:-10px;background:rgba(255,255,255,.35);border-radius:24px;z-index:1}
.cm .sortc .n{font-size:13px;color:#9A9CA0;display:flex;justify-content:space-between}.cm .sortc b{display:block;font:400 28px/1.18 var(--sans);margin:8px 0 18px}
.cm .where{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}.cm .where.w5{grid-template-columns:repeat(5,1fr);margin-bottom:8px}
.cm .where button{background:#F1F2EE;border-radius:14px;padding:12px 6px 10px;font-weight:500;display:flex;flex-direction:column;align-items:center;gap:3px;border:1.5px solid transparent;color:#141414}
@media (hover:hover){.cm .where button:hover{border-color:#141414;background:#fff}}
.cm .where button small{font-size:11.5px;color:#9A9CA0;font-weight:400}
.cm .sorted{display:flex;flex-wrap:wrap;gap:6px;margin-top:22px;max-width:680px}
.cm .sorted span{font-size:13px;background:rgba(255,255,255,.08);border-radius:999px;padding:5px 11px}.cm .sorted b{color:var(--lime);font-weight:500}
.cm .pick{margin-top:20px;display:grid;grid-template-columns:1fr 280px;gap:20px;align-items:start}
.cm .plist{background:rgba(255,255,255,.05);border-radius:20px;padding:6px}
.cm .pr{display:flex;align-items:center;gap:12px;padding:12px 14px;border-radius:14px;font-size:16px;cursor:pointer;user-select:none}
.cm .pr:hover{background:rgba(255,255,255,.05)}
.cm .pr i{width:22px;height:22px;border-radius:7px;border:1.5px solid rgba(255,255,255,.35);flex:none;font-style:normal;display:grid;place-items:center;font-size:12px}
.cm .pr.on i{background:var(--lime);border-color:var(--lime);color:#141414}
.cm .pr .t{min-width:0;flex:1;display:flex;align-items:center;gap:8px;flex-wrap:wrap}.cm .pr small{font-size:12.5px;opacity:.5;white-space:nowrap}
.cm .tag{font:600 10px var(--sans);letter-spacing:.07em;text-transform:uppercase;padding:2px 8px;border-radius:999px;background:rgba(255,255,255,.12);color:#fff;white-space:nowrap}
.cm .tag.late{background:#D0452F}.cm .tag.wait{background:#3B5BDB}.cm .tag.ai{background:#7C5CFC}.cm .tag.new{background:rgba(217,238,85,.2);color:var(--lime)}.cm .tag.imp{background:#A142F4}
.cm .fit{background:rgba(255,255,255,.06);border-radius:20px;padding:20px}
.cm .fit .h{font-size:14px;opacity:.6}.cm .fit .big{font:400 58px/1 var(--sans);margin:14px 0 2px}.cm .fit .big.over{color:#FF8A73}
.cm .fit .bar{height:8px;border-radius:8px;background:rgba(255,255,255,.1);overflow:hidden;margin:12px 0 10px}.cm .fit .bar i{display:block;height:100%;background:var(--lime);transition:width .4s var(--ease)}.cm .fit .bar i.over{background:#FF8A73}
.cm .hrs{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-top:10px}.cm .hrs button{background:rgba(255,255,255,.08);color:#fff;border-radius:10px;padding:9px 0}.cm .hrs button.on{background:#fff;color:#141414}
.cm .fit .note{font-size:13px;opacity:.5;line-height:1.45}
.cm .golist{margin-top:22px;background:#fff;color:#141414;border-radius:24px;padding:8px 24px;max-width:680px}
.cm .golist div{display:flex;gap:14px;align-items:center;padding:14px 0;border-top:1px solid #F1F2EE;font-size:17px;animation:cmi .4s var(--ease) both}
.cm .golist div:first-child{border-top:0}.cm .golist .num{font:500 14px var(--sans);color:#9A9CA0;width:16px}
.cm .golist .deep{margin-left:auto;font:600 10.5px var(--sans);letter-spacing:.08em;text-transform:uppercase;color:#9A9CA0}
@keyframes cmi{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
.cm .oneperson{margin-top:14px;max-width:680px;display:flex;gap:12px;align-items:center;background:rgba(255,255,255,.06);border-radius:16px;padding:13px 18px}
.cm .oneperson span{opacity:.55;white-space:nowrap}.cm .oneperson input{flex:1;background:transparent;border:0;outline:0;color:#fff;font-size:16px;min-width:0}
.cm .wkgrid{display:grid;grid-template-columns:repeat(5,1fr);gap:10px;margin-top:24px}
.cm .wkc{background:rgba(255,255,255,.06);border-radius:20px;padding:18px;border:1px solid transparent;text-align:left;color:#fff;display:flex;flex-direction:column;gap:6px}
.cm .wkc:hover{border-color:rgba(255,255,255,.2)}.cm .wkc.done{background:rgba(217,238,85,.12);border-color:rgba(217,238,85,.35)}
.cm .wkc i{font-style:normal;color:var(--lime);font:600 12px var(--sans);letter-spacing:.1em}.cm .wkc b{font:400 21px/1.15 var(--sans)}.cm .wkc small{opacity:.55;font-size:13.5px}
.cm .whrs{display:flex;gap:4px;margin-top:6px}.cm .whrs em{font-style:normal;font-size:12.5px;background:rgba(255,255,255,.1);border-radius:8px;padding:4px 7px}.cm .whrs em.on{background:#fff;color:#141414}

.cm .after-foot button.dark{background:var(--ink);color:#fff}
.cm .now{background:var(--sunken);border-radius:24px;padding:26px 28px;margin:6px 0 14px;animation:cmi .35s var(--ease)}
.cm .now b{display:block;font:400 clamp(28px,3vw,42px)/1.12 var(--sans);letter-spacing:-.02em;margin:8px 0 20px}
.cm .nowa{display:flex;gap:10px;align-items:center}
.cm .nowa button{border-radius:999px;padding:12px 20px;font:500 16px var(--sans);background:var(--surface);color:var(--ink-2)}
.cm .nowa .ndone{background:#D9EE55;color:#141414;padding:14px 26px;font-size:17px}
.cm .sk.nx{display:block;margin-top:10px}
.cm .tr .up{margin-left:12px;font:500 13px var(--sans);color:var(--ink-3);background:var(--sunken);border-radius:999px;padding:5px 10px;opacity:0;transition:opacity .15s}
.cm .tr:hover .up{opacity:1}
@media (hover:none){.cm .tr .up{opacity:1}}
@media (max-width:1100px){.cm .ritual,.cm .hside,.cm .asum,.cm .agrid .today{grid-column:1/-1}.cm .hside{flex-direction:row;flex-wrap:wrap}.cm .nt{flex:1;min-width:220px}.cm .stuck{margin-top:0}
 .cm .rsteps{grid-template-columns:1fr 1fr}.cm .rsteps .go{grid-column:1/-1;margin:18px 0 0;justify-self:start}.cm .rsteps div:nth-child(3){border-left:0;padding-left:0}.cm .wkgrid{grid-template-columns:repeat(2,1fr)}}
@media (max-width:760px){.cm{padding:14px 14px 40px}.cm .hgrid,.cm .agrid,.cm .rit{min-height:0}.cm .ritual{padding:28px 24px}.cm .rh{flex-direction:column;gap:6px}
 .cm .rit{grid-template-columns:1fr}.cm .rail{display:none}.cm .pane{padding:26px 20px}.cm .pane h2{font-size:34px}.cm .where{grid-template-columns:repeat(2,1fr)}.cm .pick,.cm .wkgrid{grid-template-columns:1fr}}
`;
window.CALM={on,page,wire,key,css:CSS,ritualDoneToday,isOpen:()=>!!(U().open||U().mon)};
})();
