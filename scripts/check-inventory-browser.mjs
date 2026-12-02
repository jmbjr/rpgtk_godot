import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {resolve,relative,extname} from 'node:path';
import {chromium} from 'playwright';
const root=resolve(process.argv[2]||'.'),out=resolve(process.argv[3]||'dist/studio-planning-review');await mkdir(out,{recursive:true});
const server=createServer(async(req,res)=>{try{const path=resolve(root,'.'+new URL(req.url,'http://test').pathname.replace(/\/$/,'/index.html'));if(relative(root,path).startsWith('..'))throw Error();res.setHeader('Content-Type',({'.html':'text/html','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.md':'text/plain'})[extname(path)]||'application/octet-stream');res.end(await readFile(path));}catch{res.writeHead(404).end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
try{
 browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.PLANNING_CHROMIUM?{executablePath:process.env.PLANNING_CHROMIUM}:{})});
 const page=await browser.newPage({viewport:{width:1440,height:900}}),base=`http://127.0.0.1:${server.address().port}`,errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base+'/planning/?mode=capabilities');await page.waitForFunction(()=>document.body.dataset.state==='ready');
 assert.equal(await page.locator('body').getAttribute('data-mode'),'capabilities');
 const fits=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+1&&document.documentElement.scrollWidth<=innerWidth+1),'Inventory fits viewport');
 const select=async id=>{await page.locator(`[data-capability="${id}"]`).click();assert.equal(await page.locator('#selected-title').textContent(),await page.locator(`[data-capability="${id}"] strong`).textContent());};
 await fits();await page.screenshot({path:resolve(out,'inventory-entry.png')});
 for(const role of ['director','worker','squirrel']){
  await page.locator(`button[data-role="${role}"]`).click();
  const counts=await page.locator('#inventory-summary strong').allTextContents(),rows=await page.locator('[data-capability]').count();assert.equal(counts.reduce((a,n)=>a+Number(n),0),rows);
  await page.check('#inventory-all');assert.equal(await page.locator('[data-capability]').count(),24,'Every project capability remains discoverable from every role');await page.uncheck('#inventory-all');
 }
 await page.locator('button[data-role=director]').click();await page.check('#inventory-all');
 await select('arch:capability:select-neighborhood');assert.match(await page.locator('#selected-status').textContent(),/Implementation: Available/);
 assert.match(await page.locator('#inspector-body').textContent(),/How to use it now|Limits/);
 await page.screenshot({path:resolve(out,'inventory-desktop.png')});
 await page.getByRole('tab',{name:'Evidence',exact:true}).click();assert.match(await page.locator('#inspector-body').textContent(),/planning\/focus-view.mjs|check-focus-browser/);
 await page.getByRole('tab',{name:'Use / status',exact:true}).click();
 await page.locator('#inspector-body [data-capability-action]').click();assert.equal(await page.locator('body').getAttribute('data-mode'),'graph');assert.equal(await page.locator('#canvas-area').getAttribute('data-focus'),'arch:capability:select-neighborhood');
 await page.click('#back');assert.equal(await page.locator('body').getAttribute('data-mode'),'capabilities');assert.equal(await page.locator('[data-capability]').count(),24);
 await page.selectOption('#inventory-status','planned');assert.ok(await page.locator('[data-capability]').count()>0);
 await select('arch:capability:submit-variant');assert.equal(await page.locator('#inspector-body [data-capability-action]').count(),0);assert.match(await page.locator('#selected-status').textContent(),/Planned/);
 await page.locator('#inventory-query').fill('no such capability');assert.equal(await page.locator('[data-capability]').count(),0);assert.match(await page.locator('#inventory-list').textContent(),/No capabilities match/);
 await page.locator('#inventory-query').fill('');await page.selectOption('#inventory-status','all');
 // More than the former 12-result search bound is available and exported.
 const download=page.waitForEvent('download');await page.click('#inventory-export');const snapshot=JSON.parse(await readFile(await (await download).path(),'utf8'));assert.equal(snapshot.capabilities.length,24);assert.ok(snapshot.sourceFingerprints.inventory);
 // A saved view round-trips the surface, capability selection and inventory filters.
 await page.selectOption('#inventory-status','partial');await page.locator('#inventory-query').fill('reopen');await select('arch:capability:reopen-trace');
 await page.click('#tools-toggle');const savedEvent=page.waitForEvent('download');await page.click('#save-view');const saved=await (await savedEvent).path();
 await page.reload();await page.waitForFunction(()=>document.body.dataset.state==='ready');assert.equal(await page.locator('#inventory-query').inputValue(),'reopen');assert.equal(await page.locator('#inventory-status').inputValue(),'partial');assert.equal(await page.locator('#selected-title').textContent(),'Reopen trace');
 await page.selectOption('#project-picker','bstw-owner-demo');await page.locator('button[data-mode=capabilities]').click();
 assert.match(await page.locator('#lifecycle').textContent(),/On hold/);assert.match(await page.locator('#inventory-context').textContent(),/No implementation inventory/);
 assert.ok(await page.locator('[data-capability]').count()>0);assert.ok((await page.locator('.capability-row .badge').allTextContents()).every(x=>x==='Not assessed'));
 await page.selectOption('#project-picker','rpg-studio');assert.equal(await page.locator('#inventory-query').inputValue(),'reopen');
 await page.click('#tools-toggle');await page.setInputFiles('#load-view',saved);await page.waitForFunction(()=>document.querySelector('#tools').hidden);assert.equal(await page.locator('#selected-title').textContent(),'Reopen trace');
 // Usage routes launch the real existing tools, not just their definitions.
 await page.locator('#inventory-query').fill('');await page.selectOption('#inventory-status','all');await page.check('#inventory-all');
 await select('arch:capability:manage-projects');await page.locator('[data-capability-action][data-action-index="0"]').click();assert.equal(await page.locator('#project-picker').evaluate(n=>n===document.activeElement),true);
 await select('arch:capability:reopen-trace');await page.locator('[data-capability-action][data-action-index="0"]').click();assert.equal(await page.locator('#tools').isVisible(),true);await page.keyboard.press('Escape');
 await select('arch:capability:evaluate-conditions');await page.locator('[data-capability-action]').click();await page.waitForURL('**/director.html?project=*');await page.waitForFunction(()=>document.body.dataset.state==='ready');await page.goBack();await page.waitForFunction(()=>document.body.dataset.state==='ready');
 await select('inspection:assets');await page.locator('[data-capability-action]').click();await page.waitForURL(base+'/index.html');await page.goBack();await page.waitForFunction(()=>document.body.dataset.state==='ready');
 for(const viewport of [{width:1024,height:720},{width:390,height:844}]){
  await page.setViewportSize(viewport);await page.reload();await page.waitForFunction(()=>document.body.dataset.state==='ready');await fits();
  assert.equal(await page.locator('[data-capability]').count(),24);await page.screenshot({path:resolve(out,viewport.width<700?'inventory-mobile.png':'inventory-laptop.png')});
 }
 await page.locator('[data-capability="arch:capability:submit-variant"]').focus();await page.keyboard.press('Enter');assert.equal(await page.locator('#inspector').isVisible(),true);await fits();assert.match(await page.locator('#selected-status').textContent(),/Planned/);await page.screenshot({path:resolve(out,'inventory-mobile-detail.png')});
 await page.click('#close-inspector');assert.equal(await page.locator('#inspector').isVisible(),false);
 assert.deepEqual(errors,[]);console.log('PASS: complete role/project inventories, honest implementation status, usage/evidence, real tool launches, filters/counts/empty states, full export, saved view recovery, held-project isolation, keyboard and compact desktop/laptop/mobile layout.');
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
