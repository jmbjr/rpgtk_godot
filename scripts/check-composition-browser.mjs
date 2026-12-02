import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {resolve,relative,extname} from 'node:path';
import {createHash} from 'node:crypto';
import {chromium} from 'playwright';
const root=resolve(process.argv[2]||'.'),out=resolve(process.argv[3]||'dist/studio-planning-review');await mkdir(out,{recursive:true});
const registryPath='/docs/planning/index.json',registry=JSON.parse(await readFile(root+registryPath,'utf8')),entry=registry.projects.find(p=>p.id==='rpg-studio'),statusPath=new URL(entry.compositionStatus.path,'https://test'+registryPath).pathname;
const status=JSON.parse(await readFile(root+statusPath,'utf8')),hash=s=>createHash('sha256').update(s).digest('hex');let fixture=false;
const fixtureStatus=structuredClone(status);for(const [name,accepted] of [['resolve-capabilities',true],['select-neighborhood',false]]){
 const result={id:'synthetic:'+name,revision:1,contentHash:'a'.repeat(64)},id='synthetic-claim:'+name;
 fixtureStatus.claims.push({id,capabilityId:'arch:capability:'+name,result,by:'Synthetic contributor',evidence:['Browser regression fixture only']});
 if(accepted)fixtureStatus.decisions.push({id:'synthetic-review:'+name,claimId:id,result:structuredClone(result),revision:1,decision:'accepted',target:'studio-browser',by:'Synthetic reviewer',evidence:['Browser regression fixture only']});
}
const fixtureBytes=JSON.stringify(fixtureStatus),fixtureRegistry=structuredClone(registry);fixtureRegistry.projects.find(p=>p.id==='rpg-studio').compositionStatus.sha256=hash(fixtureBytes);fixtureRegistry.projects.find(p=>p.id==='rpg-studio').title='Synthetic color fixture';
const server=createServer(async(req,res)=>{try{const pathname=new URL(req.url,'http://test').pathname.replace(/\/$/,'/index.html'),path=resolve(root,'.'+pathname);if(relative(root,path).startsWith('..'))throw Error();const body=fixture&&pathname===registryPath?JSON.stringify(fixtureRegistry):fixture&&pathname===statusPath?fixtureBytes:await readFile(path);res.setHeader('Content-Type',({'.html':'text/html','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.md':'text/plain'})[extname(path)]||'application/octet-stream');res.end(body);}catch{res.writeHead(404).end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
try{
 browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.PLANNING_CHROMIUM?{executablePath:process.env.PLANNING_CHROMIUM}:{})});
 const page=await browser.newPage({viewport:{width:1440,height:900},hasTouch:true}),base=`http://127.0.0.1:${server.address().port}`,errors=[];page.on('pageerror',e=>errors.push(e.message));
 const ready=()=>page.waitForFunction(()=>document.body.dataset.state==='ready');
 const fits=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1&&document.documentElement.scrollHeight<=innerHeight+1),'Composition workspace fits viewport');
 const visibleNodes=async()=>assert.ok(await page.evaluate(()=>{const box=document.querySelector('#canvas-area').getBoundingClientRect();return [...document.querySelectorAll('.overview-node rect')].every(el=>{const b=el.getBoundingClientRect();return b.left>=box.left-1&&b.right<=box.right+1&&b.top>=box.top-1&&b.bottom<=box.bottom+1;});}),'Fit all must display the complete role graph');
 await page.goto(base+'/planning/');await ready();assert.equal(await page.locator('body').getAttribute('data-mode'),'overview');assert.equal(await page.locator('button[data-role=director]').getAttribute('aria-pressed'),'true');assert.equal(await page.locator('.overview-node').count(),15);assert.equal(await page.locator('.overview-node.product').count(),1);assert.match(await page.locator('.overview-node.product').textContent(),/RPG Studio/);assert.equal(await page.locator('#inspector').isVisible(),false);
 await fits();await visibleNodes();await page.screenshot({path:resolve(out,'composition-director-desktop.png')});
 assert.equal(await page.locator('.overview-node[data-node="person:creative-direction"]').getAttribute('data-completion'),'orphan');
 assert.ok(await page.locator('.overview-edge[data-from="arch:capability:reopen-trace"]').count()>=4);
 async function colors(){assert.ok(await page.evaluate(()=>[...document.querySelectorAll('.overview-edge')].every(e=>e.getAttribute('stroke')===document.querySelector(`.overview-node[data-node="${e.dataset.from}"]`).dataset.color)),'Arrows inherit the source node color');}await colors();
 await page.locator('.overview-node.product').click();assert.equal(await page.locator('#inspector').isVisible(),true);assert.match(await page.locator('#inspector-body').textContent(),/No current completion claim|not complete and accepted/);await page.click('#close-inspector');
 const transform=await page.locator('#composition-world').getAttribute('transform');await page.click('#overview-zoom-in');assert.notEqual(await page.locator('#composition-world').getAttribute('transform'),transform);await page.click('#overview-fit');await visibleNodes();
 const box=await page.locator('#graph').boundingBox();await page.mouse.move(box.x+40,box.y+box.height-60);await page.mouse.down();await page.mouse.move(box.x+100,box.y+box.height-80,{steps:5});await page.mouse.up();assert.notEqual(await page.locator('#composition-world').getAttribute('transform'),transform);await page.click('#overview-fit');
 await page.click('#overview-all');assert.equal(await page.locator('.overview-node').count(),24);await visibleNodes();await page.click('#overview-all');assert.equal(await page.locator('.overview-node').count(),15);
 await page.locator('button[data-role=squirrel]').click();assert.equal(await page.locator('.overview-node').count(),17);await page.locator('button[data-role=director]').click();
 await page.locator('.overview-node[data-node="arch:capability:recover-model"]').click();assert.match(await page.locator('#inspector-body').textContent(),/prerequisites are outside this role/);await page.click('#focus-selected');assert.equal(await page.locator('body').getAttribute('data-mode'),'graph');assert.equal(await page.locator('#canvas-area').getAttribute('data-focus'),'arch:capability:recover-model');await page.click('#back');assert.equal(await page.locator('body').getAttribute('data-mode'),'overview');await page.click('#close-inspector');
 await page.locator('[data-overview-edge]').first().click();assert.match(await page.locator('#inspector-body').textContent(),/Supporting records/);await page.click('#close-inspector');
 await page.click('#tools-toggle');const download=page.waitForEvent('download');await page.click('#save-view');const saved=await (await download).path(),record=JSON.parse(await readFile(saved,'utf8'));assert.equal(record.state.mode,'overview');assert.ok(record.sourceFingerprints.compositionStatus);await page.click('#tools-toggle');
 await page.selectOption('#project-picker','bstw-owner-demo');assert.match(await page.locator('#lifecycle').textContent(),/On hold/);assert.equal(await page.locator('.overview-node.product').count(),1);await page.selectOption('#project-picker','rpg-studio');assert.equal(await page.locator('.overview-node').count(),15);
 await page.locator('button[data-mode=capabilities]').click();assert.equal(await page.locator('#capability-inventory').isVisible(),true);
 await page.click('#tools-toggle');await page.setInputFiles('#load-view',saved);await page.waitForFunction(()=>document.querySelector('#tools').hidden);assert.equal(await page.locator('body').getAttribute('data-mode'),'overview');
 for(const viewport of [{width:1024,height:720},{width:390,height:844}]){
  await page.setViewportSize(viewport);await page.reload();await ready();await page.click('#overview-fit');await fits();await visibleNodes();assert.equal(await page.locator('.overview-node').count(),15);await page.screenshot({path:resolve(out,viewport.width<700?'composition-director-mobile.png':'composition-director-laptop.png')});
 }
 const touch=await page.context().newCDPSession(page),beforePinch=await page.locator('#composition-world').getAttribute('transform');
 await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,x:130,y:350},{id:2,x:230,y:350}]});
 await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{id:1,x:100,y:350},{id:2,x:260,y:350}]});
 await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 assert.notEqual(await page.locator('#composition-world').getAttribute('transform'),beforePinch,'Phone pinch changes the map camera');await page.click('#overview-fit');
 await page.locator('.overview-node.product').focus();await page.keyboard.press('Enter');assert.equal(await page.locator('#inspector').isVisible(),true);await page.click('#overview-selected');await fits();await page.screenshot({path:resolve(out,'composition-mobile-detail.png')});await page.click('#close-inspector');await page.click('#overview-fit');
 // The exact same normal entry with synthetic source records, never real acceptance claims.
 fixture=true;await page.setViewportSize({width:1440,height:900});await page.goto(base+'/planning/');await ready();await page.click('#overview-fit');if(await page.locator('#notice').isVisible())await page.getByRole('button',{name:'Dismiss notice',exact:true}).click();
 assert.equal(await page.locator('.overview-node[data-node="arch:capability:resolve-capabilities"]').getAttribute('data-completion'),'accepted');assert.equal(await page.locator('.overview-node[data-node="arch:capability:select-neighborhood"]').getAttribute('data-completion'),'claimed');
 assert.ok(await page.locator('.overview-node[data-completion=workable]').count()>0);assert.ok(await page.locator('.overview-node[data-completion=blocked]').count()>0);assert.ok(await page.locator('.overview-node[data-completion=orphan]').count()>0);await colors();await page.screenshot({path:resolve(out,'composition-synthetic-colors.png')});
 assert.deepEqual(errors,[]);console.log('PASS: normal Director product composition entry, complete role/all-capability graph, shared arrows and exact colors, orphan discovery, blocker/evidence inspection, zoom/pan/fit, saved view and project isolation, desktop/laptop/mobile keyboard interaction and synthetic claim/acceptance colors.');
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
