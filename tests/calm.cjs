/* Clicks through the calm Work in a real browser: Home before and after the ritual, the four steps
   (Dump, Sort, Pick today, Go) on real items, the Monday ritual, the Tasks tab and the switch back
   to the full Work. Run from this folder: node calm.cjs */
const path=require('path'),fs=require('fs'),http=require('http');
let chromium;try{({chromium}=require('playwright'))}catch(e){({chromium}=require('/opt/node22/lib/node_modules/playwright'))}
const ROOT=path.join(__dirname,'..');
const MT={'.css':'text/css','.html':'text/html','.js':'text/javascript','.png':'image/png','.svg':'image/svg+xml'};
const srv=http.createServer((q,r)=>{const f=path.join(ROOT,q.url.split('?')[0]);if(!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);r.end();return}r.writeHead(200,{'content-type':MT[path.extname(f)]||'x'});fs.createReadStream(f).pipe(r)});
let pass=0,fail=0;const ok=(c,m)=>{if(c){pass++;console.log('  ✓ '+m)}else{fail++;console.log('  ✗ '+m)}};
(async()=>{await new Promise(r=>srv.listen(0,r));const B='http://localhost:'+srv.address().port;const b=await chromium.launch();const errs=[];
 const p=await (await b.newContext({viewport:{width:1300,height:850}})).newPage();p.on('pageerror',e=>errs.push(e.message));
 await p.goto(B+'/index.html');await p.waitForTimeout(500);
 const E=(f,a)=>p.evaluate(f,a),W=(s,o)=>p.locator('#work2 '+s,o),wait=(n)=>p.waitForTimeout(n||250);
 await E(()=>{S.ui.mode='work';S.ui.workView='home';S.hours.work=2;S.hours.date=today();
   const a=(t,lane,x)=>{const [i]=add(t,'work',lane);Object.assign(i,x||{});return i};
   a('Late deck','urgent',{due:today()});a('Case study','important');a('Research summary','batch',{ai:true});
   const w=a('Apple brief cost','followup');w._wait={who:'Ana',since:today(),checkBack:today()};
   add('Reply to the client','work');save();window.render()});
 await wait(300);
 ok(await W('.cm .ritual h1').isVisible(),'Home: one ritual card (calm is the default)');
 ok((await W('.tabs > .tab').allInnerTexts()).map(t=>t.replace(/\d+/g,'').trim()).join('|')==='Home|Tasks|Goals|Team','tabs: Home · Tasks · Goals · Team');
 ok(/follow-up due/.test(await W('.hside').innerText())&&/late/.test(await W('.hside').innerText()),'side: follow-ups due and late show as reminders');
 await p.keyboard.press('Enter');await wait();
 ok(await W('#cdump').isVisible(),'Enter starts the ritual: Dump');
 await W('#cdump').fill('Book the Webex\nFind the films\nOld idea');
 await p.keyboard.press('Control+Enter');await wait(300);
 ok(/Where does it go/.test(await W('.cm .pane h2').innerText())&&/4 left/.test(await W('.sortc').innerText()),'⌘⏎: Sort shows the inbox + the dump, one at a time (4)');
 for(const k of ['t','w','a','x']){await p.keyboard.press(k);await wait(320)}
 const it=await E(()=>({web:S.items.find(i=>i.text==='Book the Webex'),films:S.items.find(i=>i.text==='Find the films'),old:S.items.find(i=>i.text==='Old idea'),reply:S.items.find(i=>i.text==='Reply to the client')}));
 ok(it.reply&&it.reply.sorted&&it.reply._calmToday,'T = Today (marked for today)');
 ok(it.web&&it.web.sorted&&it.web.bucket==='board'&&!it.web._calmToday,'W = This week (on the board)');
 ok(it.films&&it.films.ai===true,'A = for AI');
 ok(!it.old,'X = dropped');
 ok(/All sorted/.test(await W('.cm .pane h2').innerText()),'… all sorted');
 await p.keyboard.press('Enter');await wait();
 const picked=await W('.pr.on').allInnerTexts();
 ok(picked.some(t=>/Late deck/.test(t))&&picked.some(t=>/Apple brief cost/.test(t))&&picked.some(t=>/Reply to the client/.test(t)),'Pick today: late, check-backs and Today items are pre-ticked');
 await W('.pr',{hasText:'Research summary'}).click();await wait();
 await W('[data-chrs="6"]').click();await wait();
 ok(await E(()=>S.hours.work)===6,'free hours buttons set today’s hours');
 await p.keyboard.press('Enter');await wait();
 const pl=await E(()=>{const p=plan('work');return {deep:byId(p.deep)&&byId(p.deep).text,buffer:p.buffer.map(id=>byId(id).text),n:[p.deep,...p.batch,...p.next,...p.buffer].filter(Boolean).length}});
 ok(pl.deep==='Late deck'&&pl.buffer.includes('Research summary'),'That’s my day: the late one is deep, the AI one goes to AI ('+JSON.stringify(pl)+')');
 ok(/That’s your day/.test(await W('.cm .pane h2').innerText())&&await W('.golist div').count()===pl.n,'Go lists the day');
 await W('#cpers').fill('Call Mom');await W('[data-cnext]').click();await wait(400);
 ok(await E(()=>S.ritual.workDate===today()&&zSteps('work').every(x=>S.ritual.work.includes(x.id))),'Done: today’s ritual counts as done everywhere');
 ok(await E(()=>S.town.items.some(i=>i.title==='Call Mom')),'… the personal thing lands in Personal');
 ok(await W('.cm .asum h1').isVisible()&&await W('.cm .now').count()===1&&await W('.cm .tr').count()===pl.n,'Home after: Today, the list and the personal line');
 await W('.ndone').click();await wait();
 ok(await E(()=>S.items.find(i=>i.text==='Late deck').done)===true&&/1\s*of/.test(await W('.bigring').innerText()),'tick: done, ring moves');
 await W('.cm .tr.ok').first().click();await wait();
 ok(await E(()=>!S.items.find(i=>i.text==='Late deck').done),'… untick brings it back');
 await W('[data-cadd]').click();await W('#caddin').fill('One more thing');await p.keyboard.press('Enter');await wait();
 ok(await E(()=>{const i=S.items.find(i=>i.text==='One more thing');return !!i&&plan('work').next.includes(i.id)}),'+ add one more: on today');
 /* Monday */
 await E(()=>{S.ritual.mon=null;window.render()});await wait();
 await W('[data-cmon]').first().click();await wait();
 ok(await W('.wkgrid .wkc').count()===5,'Monday ritual: five steps');
 await W('[data-cwh="20"]').click();await wait();
 ok(await E(()=>S.workWeekHours.hours)===20&&await W('.wkc.done').count()===1,'… free time this week sets the week’s hours and ticks');
 await p.keyboard.press('Escape');await wait();
 /* Tasks */
 await p.locator('#work2 .tab',{hasText:'Tasks'}).first().click();await wait(400);
 ok(await E(()=>S.ui.workView)==='today'&&await W('.subtabs').isVisible(),'Tasks: today’s screen, with Today · Backlog · Waiting · For AI');
 await W('.subtabs .tab',{hasText:'Waiting'}).click();await wait();
 ok(await W('.wrow').count()===1,'… Waiting is one tap away');
 await p.locator('#work2 .tab',{hasText:'Home'}).first().click();await wait();

 /* round 2: Next week, For AI beyond today's slot, Now / Later today / copy for One Thing */
 await E(()=>{add('Plan the offsite\nAsk Claude for a recap','work');window.render()});await wait();
 await W('[data-csortnow]').click();await wait(300);
 ok(/Next week/.test(await W('.where.w5').innerText()),'Sort has Next week');
 await p.keyboard.press('n');await wait(320);await p.keyboard.press('a');await wait(320);
 const nw=await E(()=>{const i=S.items.find(x=>x.text==='Plan the offsite');return [i.bucket,i.snoozeUntil,new Date(i.snoozeUntil+'T12:00:00').getDay()].join('|')});
 ok(nw.startsWith('backlog|')&&nw.endsWith('|1'),'N = Next week: in the backlog until next Monday ('+nw+')');
 await p.keyboard.press('Escape');await wait();
 await p.locator('#work2 .tab',{hasText:'Tasks'}).first().click();await wait(300);
 const fa=(await W('.subtabs').innerText()).replace(/\s+/g,' ');ok(/For AI 3/.test(fa),'For AI counts everything sent to AI, not just today’s slot ('+fa+')');
 await W('.subtabs .tab',{hasText:'For AI'}).click();await wait(400);
 ok(await W('#rcard').count()===1,'… and opens the AI round');
 await p.keyboard.press('Escape');await wait();
 await p.locator('#work2 .tab',{hasText:'Home'}).first().click();await wait(300);
 const first=await W('.now b').innerText();
 await W('[data-clast]').click();await wait();
 ok(await W('.now b').innerText()!==first,'Later today ↓ moves Now to the end');
 const second=(await W('.tr .tx').first().innerText());
 await W('.tr').first().hover();await W('[data-cfirst]').first().click();await wait();
 ok(await W('.now b').innerText()===second,'↑ now makes a task the Now');
 await W('[data-cone]').click();await wait();
 ok(/copied/.test(await W('#toast').innerText()),'Copy for One Thing copies the list');
 await W('.ndone').click();await wait();
 ok(await W('.sk.nx',{hasText:'Done'}).count()===1,'✓ Done moves it to Done and the next one becomes Now');
 /* reload + switch back */
 await p.reload();await wait(700);
 ok(await W('.cm .asum').isVisible(),'a refresh keeps Today');
 await W('.more2').click();await W('[data-m="calm"]').click();await wait(400);
 ok(await W('.hb').isVisible()&&await E(()=>S.ui.calm)===false,'⋯ → Switch to the full Work: the old Home, all rituals');
 await W('.more2').click();await W('[data-m="calm"]').click();await wait(400);
 ok(await W('.cm').isVisible(),'… and back to calm');
 ok(errs.length===0,'no page errors: '+errs.join(' | '));
 console.log(`\n${pass} passed, ${fail} failed`);await b.close();srv.close();process.exit(fail?1:0)})();
