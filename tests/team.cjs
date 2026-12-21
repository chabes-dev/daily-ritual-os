/* Clicks through Work → Team in a real browser: hand out, kick-off, the plan, reviews and notes, "your turn",
   more time, holidays and the three views. Run from this folder: node team.cjs */
const path=require('path'),fs=require('fs'),http=require('http');
let chromium;try{({chromium}=require('playwright'))}catch(e){({chromium}=require('/opt/node22/lib/node_modules/playwright'))}
const ROOT=path.join(__dirname,'..');
const MT={'.css':'text/css','.html':'text/html','.js':'text/javascript','.png':'image/png','.svg':'image/svg+xml'};
const srv=http.createServer((q,r)=>{const f=path.join(ROOT,q.url.split('?')[0]);if(!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);r.end();return}r.writeHead(200,{'content-type':MT[path.extname(f)]||'x'});fs.createReadStream(f).pipe(r)});
let pass=0,fail=0;const ok=(c,m)=>{if(c){pass++;console.log('  ✓ '+m)}else{fail++;console.log('  ✗ '+m)}};
(async()=>{await new Promise(r=>srv.listen(0,r));const B='http://localhost:'+srv.address().port;const b=await chromium.launch();const errs=[];
 const p=await (await b.newContext({viewport:{width:1300,height:850}})).newPage();p.on('pageerror',e=>errs.push(e.message));
 await p.goto(B+'/index.html');await p.waitForTimeout(500);
 const E=(f,a)=>p.evaluate(f,a),W=s=>p.locator('#work2 '+s),wait=()=>p.waitForTimeout(200);
 const day=n=>E(n=>{const d=new Date(today()+'T12:00:00');d.setDate(d.getDate()+n);return d.toISOString().slice(0,10)},n);
 await E(()=>{S.ui.calm=false;S.ui.mode='work';S.ui.workView='home';save();window.render()});
 await p.locator('#work2 .tab',{hasText:'Team'}).click();await wait();
 ok(await W('.tm-board').isVisible(),'Work → Team opens the board');
 ok((await W('.tm-col h4').allInnerTexts()).map(t=>t.split('\n')[0]).join('|').toUpperCase()==='TO HAND OUT|KICK-OFF|FIGURING OUT|DOING|REVIEWS|BOSS CALL|DELIVERED','… columns: To hand out, Kick-off … Delivered');
 /* hand out → kick-off → task */
 await W('#tmhand').fill('Competitive scan');await p.keyboard.press('Enter');await wait();
 ok(await E(()=>S.team.inbox.length)===1&&await W('.tm-ho').count()===1,'+ add puts it in To hand out');
 ok(await E(()=>S.items.filter(i=>i.text==='Competitive scan').length)===0,'… and not in the work inbox (typing there doesn’t trigger Work’s keys)');
 await W('[data-hand$=":mx"]').click();await wait();
 ok(await W('.tm-ko').isVisible()&&await W('[data-kf="name"]').inputValue()==='Competitive scan','MX on a hand-out opens a kick-off for her, named');
 await W('[data-kf="newProj"]').fill('Latam Switchers');
 await W('[data-kf="dir"]').fill('Banks as courage');
 const ko=await day(3),dl=await day(24);
 await W('[data-kf="ko"]').fill(ko);await W('[data-kf="ko"]').dispatchEvent('change');await wait();
 await W('[data-kf="dl"]').fill(dl);await W('[data-kf="dl"]').dispatchEvent('change');await wait();
 ok(await W('.klist div').count()===9,'the proposed plan appears once both dates are set');
 await W('[data-kcopy]').click();await wait();
 ok(/copied/.test(await W('#toast').innerText()),'Copy for Webex copies the kick-off');
 await W('[data-kstart]').click();await wait();
 const t=await E(()=>S.team.tasks[0]);
 ok(t&&t.st==='ko'&&t.d.ko===ko&&t.d.dl===dl&&t.d.fig>ko&&t.d.r1>t.d.fig&&t.d.r2>t.d.r1&&t.d.r3>t.d.r2&&t.d.boss>t.d.r3&&t.d.boss<dl,'Start: a task with the plan worked back from the deadline ('+JSON.stringify(t&&t.d)+')');
 ok(await E(t=>[t.d.fig,t.d.r1,t.d.r2,t.d.r3,t.d.boss].every(s=>![0,6].includes(new Date(s+"T12:00:00").getDay())),t),'… every review lands on a weekday');
 ok(await E(()=>S.team.inbox.length)===0&&await E(()=>S.team.projects.length)===1,'… the hand-out is gone and the project exists');
 ok(await W('.tm-tp h2').innerText()==='Competitive scan','… and its page opens');
 /* reviews: notes saved at kick-off become what we agreed at R1 */
 await W('#tmnotes').fill('Bring 3 options with proof');await W('[data-nsave="ko"]').click();await wait();
 ok(await E(()=>S.team.tasks[0].st)==='fig','saving kick-off notes moves it to Figuring out');
 ok(/Bring 3 options with proof/.test(await W('.rvc.agreed').innerText())&&/R1 NOTES/i.test(await W('.rvc.notes h4').innerText()),'… and R1 opens with them as “what we agreed”');
 await W('#tmnotes').fill('Pick option 2');await W('[data-nsave="r1"]').click();await wait();
 ok(await E(()=>S.team.tasks[0].st+S.team.tasks[0].rv)==='rev1','saving R1 notes → Reviews, R1');
 ok(/Pick option 2/.test(await W('.rvc.agreed').innerText()),'… and they carry to R2');
 /* moving a date */
 const r2=await E(()=>S.team.tasks[0].d.r2);
 await W('[data-tnudge="r2:1"]').click({force:true});await wait();
 ok(await E(()=>S.team.tasks[0].d.r2)===await E(s=>{const d=new Date(s+'T12:00:00');d.setDate(d.getDate()+1);return d.toISOString().slice(0,10)},r2),'› moves a review a day later');
 /* more time */
 const ans=['3','client data late'];const dh=d=>{d.accept(ans.shift());if(!ans.length)p.off('dialog',dh)};p.on('dialog',dh);
 await W('[data-more]').click();await wait();
 ok(await E(()=>JSON.stringify(S.team.tasks[0].more))==='{"days":3,"why":"client data late"}','“She asked for more time” logs days and why');
 await W('[data-tback]').click();await wait();
 ok(await W('.tm-card.yours').count()===1&&/asks \+3 days/.test(await W('.tm-card.yours').innerText()),'the card shows Your turn · asks +3 days');
 ok((await W('.tab.on').innerText()).replace(/\s/g,'')==='Team'+await E(()=>TEAM.count())&&await E(()=>TEAM.count())>=1,'the Team tab counts it (your turn + a 1:1 that is due)');
 await W('[data-yact]').click();await wait();
 ok(await E(()=>S.team.tasks[0].d.dl)===await day(27)&&await E(()=>!S.team.tasks[0].more),'Give 3 days moves the deadline 3 days and clears it');
 /* quiet / no deadline */
 await E(()=>{S.team.tasks[0].upd=Date.now()-6*864e5;save();window.render()});await wait();
 ok(/quiet 6 days/.test(await W('.tm-card').first().innerText()),'quiet for 5+ days shows as your turn');
 await W('[data-yact]').click();await wait();
 ok(await W('.tm-card.yours').count()===0,'… Pinged clears it');
 /* views + holidays */
 await W('[data-tview="person"]').click();await wait();
 ok(await W('.tm-g').isVisible()&&/Mexico/.test(await W('.tm-grp').first().innerText()),'By person: the 21-day timeline, grouped by person');
 const h=await day(2);await W(`[data-hol="${h}"]`).click();await wait();
 ok(await E(h=>S.team.hol.some(x=>x.id===h),h)&&await W(`[data-hol="${h}"].hol`).count()===1,'click a day: it becomes a holiday');
 await W(`[data-hol="${h}"]`).click();await wait();
 ok(await E(h=>!S.team.hol.some(x=>x.id===h),h),'… click again: a working day');
 await W('[data-tview="proj"]').click();await wait();
 ok(/Latam Switchers/.test(await W('.tm-grp').first().innerText()),'By project groups by project');
 /* survives a reload, and the data is sync-friendly */
 await p.reload();await p.waitForTimeout(600);
 ok(await W('.tm-g').isVisible(),'a refresh comes back to Team, same view');
 ok(await E(()=>['people','projects','tasks','inbox','hol'].every(k=>Array.isArray(S.team[k])&&S.team[k].every(x=>x&&x.id!=null))),'S.team is lists of {id} — merges across devices');
 ok(await E(()=>!('team' in S.ui))&&await E(()=>'team' in syncContent(S)),'… synced (screen state stays local)');
 /* the rest of Work still works */
 await p.locator('#work2 .tab',{hasText:'Home'}).click();await wait();
 ok(await W('.hb').isVisible(),'Home still opens');
 ok(errs.length===0,'no page errors: '+errs.join(' | '));
 console.log(`\n${pass} passed, ${fail} failed`);await b.close();srv.close();process.exit(fail?1:0)})();
