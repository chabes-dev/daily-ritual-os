/* Clicks through the Work tab in a real browser with work2.js on top: the new bar on Home, Today, Backlog and
   Goals, and every old screen still working under it. Run from this folder: node work2.parity.cjs */
const path=require('path'),fs=require('fs'),http=require('http');
let chromium;try{({chromium}=require('playwright'))}catch(e){({chromium}=require('/opt/node22/lib/node_modules/playwright'))}
const ROOT=path.join(__dirname,'..');
const T={'.css':'text/css','.html':'text/html','.js':'text/javascript','.png':'image/png','.svg':'image/svg+xml'};
const srv=http.createServer((q,r)=>{const f=path.join(ROOT,q.url.split('?')[0]);if(!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);r.end();return}r.writeHead(200,{'content-type':T[path.extname(f)]||'x'});fs.createReadStream(f).pipe(r)});
let pass=0,fail=0;const ok=(c,m)=>{if(c){pass++;console.log('  ✓ '+m)}else{fail++;console.log('  ✗ '+m)}};
(async()=>{await new Promise(r=>srv.listen(0,r));const B='http://localhost:'+srv.address().port;const b=await chromium.launch();const errs=[];
 const p=await (await b.newContext({viewport:{width:1000,height:700}})).newPage();p.on('pageerror',e=>errs.push(e.message));
 await p.goto(B+'/index.html');
 await p.evaluate(()=>{S.ui.calm=false;S.ui.mode='work';S.hours.work=6;S.hours.date=today();
   const L=add('First thing\nSecond thing\nThird thing','work');L.forEach(i=>{i.sorted=true;i.lane='batch'});
   assign('work','batch',L[0].id,true);assign('work','batch',L[1].id,true);
   const B=add('Backlog one\nBacklog two','work');B.forEach(i=>{i.sorted=true;i.lane='batch';setBucket(i,'backlog')});
   S.ui.workView='home';save();window.render()});
 const tab=async name=>{await p.locator('#work2 .tab',{hasText:name}).first().click();await p.waitForTimeout(250)};
 ok(await p.locator('#work2 .hb').count()===1,'Home: the new home');
 /* Personal AI queue: ✓ Already done, by click and by the D key */
 await p.evaluate(()=>{tAdd('Book the flights',null,'ai');tAdd('Renew the passport',null,'ai');S.ui.mode='personal';save();window.render()});await p.waitForTimeout(300);
 await p.evaluate(()=>{const R=document.getElementById('town2').shadowRoot;[...R.querySelectorAll('[data-rit="ai"]')][0].click()});await p.waitForTimeout(400);
 const tile=await p.evaluate(()=>{const R=document.getElementById('town2').shadowRoot;const b=R.querySelector('[data-rai="done"]');if(b)b.click();return !!b});await p.waitForTimeout(700);
 const st=await p.evaluate(()=>S.town.items.filter(i=>['Book the flights','Renew the passport'].includes(i.title)).map(i=>i.title+':'+i.state).join(','));
 ok(tile&&/Book the flights:done/.test(st)&&/Renew the passport:ai/.test(st),'Personal AI queue: ✓ Already done finishes it and moves on ('+st+')');
 await p.keyboard.press('d');await p.waitForTimeout(700);
 ok(await p.evaluate(()=>S.town.items.find(i=>i.title==='Renew the passport').state)==='done','… and D does the same');
 await p.keyboard.press('Escape');await p.waitForTimeout(200);
 /* Personal AI queue: Later → tomorrow keeps it in the queue, hidden until then */
 await p.evaluate(()=>{tAdd('Compare the insurance quotes',null,'ai');tAdd('Draft the school email',null,'ai');window.render()});await p.waitForTimeout(200);
 await p.evaluate(()=>{const R=document.getElementById('town2').shadowRoot;[...R.querySelectorAll('[data-rit="ai"]')][0].click()});await p.waitForTimeout(400);
 const first=await p.evaluate(()=>document.getElementById('town2').shadowRoot.querySelector('#rcard h3').textContent);
 await p.evaluate(()=>{const R=document.getElementById('town2').shadowRoot;R.querySelector('[data-rlater]').click()});await p.waitForTimeout(700);
 const it=await p.evaluate(t=>{const i=S.town.items.find(x=>x.title===t);return i.state+'|'+i.aiAfter},first);
 const next=await p.evaluate(()=>{const h=document.getElementById('town2').shadowRoot.querySelector('#rcard h3');return h?h.textContent:''});
 ok(it.startsWith('ai|')&&it.split('|')[1]>await p.evaluate(()=>today())&&next!==first,'Personal AI queue: Later → Tomorrow keeps it queued but hidden till then; the next card shows ('+it+')');
 await p.keyboard.press('Escape');await p.waitForTimeout(200);
 const cnt=await p.evaluate(()=>{const R=document.getElementById('town2').shadowRoot;const b=[...R.querySelectorAll('.tab')].find(x=>x.textContent.startsWith('AI queue'));return b?b.textContent:''});
 ok(cnt==='AI queue1','… and the AI queue count only counts what’s ready now ('+cnt+')');
 await p.evaluate(t=>{S.town.items.find(x=>x.title===t).aiAfter=today();window.render()},first);await p.waitForTimeout(200);
 ok(await p.evaluate(()=>{const R=document.getElementById('town2').shadowRoot;return [...R.querySelectorAll('.tab')].find(x=>x.textContent.startsWith('AI queue')).textContent})==='AI queue2','… on its day it’s back');
 /* Work AI round: Later → out of today, into the backlog's For AI row with the date */
 await p.evaluate(()=>{S.ui.mode='work';S.ui.workView='home';const [a]=add('Summarise the research deck','work');a.sorted=true;a.lane='batch';assign('work','buffer',a.id,true);save();window.render()});await p.waitForTimeout(300);
 await p.evaluate(()=>{const R=document.getElementById('work2').shadowRoot;R.querySelector('[data-go="ai"]').click()});await p.waitForTimeout(400);
 const wt=await p.evaluate(()=>document.getElementById('work2').shadowRoot.querySelector('#rcard h3').textContent);
 await p.keyboard.press('l');await p.waitForTimeout(600);
 const w=await p.evaluate(t=>{const i=S.items.find(x=>x.text===t);return [i.bucket,i.ai,i.snoozeUntil,plan('work').buffer.includes(i.id),backlogCol(i)].join('|')},wt);
 ok(w.startsWith('backlog|true|')&&w.includes('|false|sched')&&w.split('|')[2]===await p.evaluate(()=>tAddPer(today(),7,'days')),'Work AI round: L = later (next week): out of today, in the backlog under Scheduled, still for AI ('+w+')');
 await p.keyboard.press('Escape');await p.evaluate(()=>{S.ui.mode='work';save();window.render()});await p.waitForTimeout(300);
 /* the look switch in ⋯: classic ↔ new, on the page and inside the layer, and it survives a reload */
 const looks=()=>p.evaluate(()=>({html:document.documentElement.dataset.look,host:document.getElementById('work2').dataset.look,
   bg:getComputedStyle(document.body).backgroundColor,hero:getComputedStyle(document.getElementById('work2').shadowRoot.querySelector('.hb')).backgroundImage.slice(0,30)}));
 const l1=await looks();
 await p.locator('#work2 .more2').click();await p.locator('#work2 [data-m="look"]').click();await p.waitForTimeout(200);
 const l2=await looks();
 ok(l1.html==='lime'&&l2.html==='classic'&&l2.host==='classic'&&l1.bg!==l2.bg&&l1.hero!==l2.hero,'⋯ → switch to the classic look: page and Home both change ('+l1.bg+' → '+l2.bg+')');
 await p.reload();await p.waitForTimeout(600);
 ok((await looks()).html==='classic','… and it stays after a reload');
 await p.locator('#work2 .more2').click();await p.locator('#work2 [data-m="look"]').click();await p.waitForTimeout(900);   /* the background fades */
 const l3=await looks();ok(l3.html==='lime'&&l3.bg===l1.bg&&l3.hero===l1.hero,'… and back to the new look');
 /* a refresh on Backlog (or Today, Goals) comes back with the new bar, not the old header */
 await p.evaluate(()=>{S.ui.mode='work';S.ui.workView='backlog';save()});await p.reload();await p.waitForTimeout(600);
 ok(await p.evaluate(()=>document.body.hasAttribute('data-w2strip'))&&await p.locator('#app .top').isHidden(),'refresh on Backlog: new bar straight away, old header hidden');
 /* the bar's stylesheet can arrive after the first draw: the page must still start below the bar */
 await p.route('**/frame2.css',async r=>{await new Promise(z=>setTimeout(z,700));await r.continue()});
 await p.evaluate(()=>{S.ui.workView='today';save()});await p.reload();await p.waitForTimeout(1600);
 const gap=await p.evaluate(()=>{const bar=document.getElementById('work2').getBoundingClientRect().bottom;
   const t=[...document.querySelectorAll('#app .daybar,#app .planhead')].filter(e=>e.offsetParent).map(e=>e.getBoundingClientRect().top);return Math.min(...t)-bar});
 ok(gap>=0,'slow stylesheet: Today still starts below the bar (gap '+Math.round(gap)+'px)');
 await p.unroute('**/frame2.css');
 await p.evaluate(()=>{S.ui.workView='home';save();window.render()});await p.waitForTimeout(200);
 const tiles=async()=>p.evaluate(()=>{const R=document.getElementById('work2').shadowRoot;
   return {order:[...R.querySelectorAll('.hb,.hsr')].map(b=>b.dataset.go).join(),lit:R.querySelectorAll('.hb.next,.hsr.next').length,chip:R.querySelectorAll('.upnext').length}});
 const t1=await tiles();ok(t1.order==='work,ai,follow,step,reset'&&t1.lit===1,'Home: the tiles sit in a fixed order, exactly one is lit as next ('+t1.order+')');
 await p.evaluate(()=>{S.ritual.work=ritSteps().map(s=>s.id||s);S.ritual.date=today();save();window.render()}).catch(()=>{});
 const t2=await tiles();ok(t2.order===t1.order&&t2.lit===1,'… still in place when the next ritual changes');
 await tab('Today');
 ok(await p.evaluate(()=>S.ui.workView)==='today'&&await p.locator('#work2 .tab.on').innerText()==='Today','Today tab from the bar');
 ok(await p.locator('#app .qrow').count()===2&&await p.locator('#app .top').isHidden()&&await p.locator('#app .nav .tab').first().isHidden(),'… the queue shows; the old header is hidden');
 const barH=await p.evaluate(()=>document.getElementById('work2').getBoundingClientRect().bottom),firstTop=await p.evaluate(()=>document.querySelector('#app .wrap').getBoundingClientRect().top);
 ok(firstTop>=barH-1,'… nothing sits under the bar ('+Math.round(firstTop)+' ≥ '+Math.round(barH)+')');
 await p.locator('#app .qrow').first().locator('[data-qdown]').click();await p.waitForTimeout(200);
 ok((await p.locator('#app .qrow .qt').first().innerText())==='Second thing','↓ reorders the queue under the bar');
 await p.locator('#app .qrow').first().locator('[data-done]').click();await p.waitForTimeout(1600);
 ok(await p.locator('#app .qrow').count()===1,'Done finishes a task');
 await p.locator('#app .capopen').click();await p.waitForTimeout(200);
 ok(await p.locator('#mlayer .sheet').isVisible(),'the This week pill still opens its sheet, above the bar');
 await p.keyboard.press('Escape');await p.waitForTimeout(150);
 await tab('Backlog');ok(await p.evaluate(()=>S.ui.workView)==='backlog'&&await p.locator('#app .blmap').isVisible(),'Backlog tab: the map');
 await p.locator('#brgo').click();await p.waitForTimeout(250);
 ok(await p.locator('.brv').isVisible(),'Review one by one opens over the bar');
 await p.keyboard.press('ArrowRight');await p.keyboard.press('Escape');await p.waitForTimeout(200);
 ok(!(await p.locator('.brv').count())&&await p.locator('#work2 .tab.on').innerText().then(t=>t.startsWith('Backlog')),'… Esc closes it and the bar is still there');
 await tab('Goals');ok(await p.evaluate(()=>S.ui.workView)==='goals'&&await p.locator('#app .planhead h2').innerText()==='Goals','Goals tab');
 await p.locator('#work2 [data-personal]').click();await p.waitForTimeout(300);
 ok(await p.evaluate(()=>S.ui.mode)==='personal'&&await p.evaluate(()=>!document.body.dataset.w2strip),'Personal from the bar — the strip steps aside');
 await p.evaluate(()=>{S.ui.mode='work';save();window.render()});await p.waitForTimeout(300);
 ok(await p.evaluate(()=>S.ui.workView)==='goals'&&await p.evaluate(()=>document.body.dataset.w2strip==='1'),'back to Work: same tab, bar back');
 await tab('Home');ok(await p.locator('#work2 .hb').isVisible()&&await p.evaluate(()=>!document.body.dataset.w2strip),'Home from the bar: the full new home');
 await p.locator('#work2 .cap input').fill('Call the printer');await p.keyboard.press('Enter');await p.waitForTimeout(200);
 ok(await p.evaluate(()=>S.items.some(i=>i.text==='Call the printer')),'capture box still adds to the work inbox');
 await p.evaluate(()=>{S.ui.workView='today';save();window.render()});await p.evaluate(()=>startZen());await p.waitForTimeout(300);
 ok(await p.evaluate(()=>ZEN)&&await p.locator('#zen').isVisible(),'the work ritual opens full screen from Today');
 await p.evaluate(()=>exitZen());await p.waitForTimeout(200);
 ok(await p.evaluate(()=>document.body.dataset.w2strip==='1'),'… and closing it brings the bar back');
 ok(errs.length===0,'no page errors: '+errs.join(' | '));
 console.log(`\n${pass} passed, ${fail} failed`);await b.close();srv.close();process.exit(fail?1:0)})();
