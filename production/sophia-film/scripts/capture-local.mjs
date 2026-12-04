import {createRequire} from 'node:module';import fs from 'node:fs';import path from 'node:path';
const require=createRequire(new URL('../../../package.json',import.meta.url));const {chromium}=require('playwright');const browser=await chromium.launch({headless:true});
try{
const context=await browser.newContext({viewport:{width:1680,height:1050},deviceScaleFactor:1.25});const page=await context.newPage();const base='http://127.0.0.1:3108';
async function post(url,data){const r=await context.request.post(base+url,{data,headers:{origin:base}});const j=await r.json();if(!r.ok())throw Error(JSON.stringify(j));return j.result||j;}
await post('/api/session',{name:'Maya'});
const deadline=new Date(Date.now()+86400000).toISOString();const commitDeadline=new Date(Date.now()+7200000).toISOString();
const rules={description:'Explore how a new tariff decision could connect policy responses, gold and the yuan. Each question has independent rules and its own USDC pool.',category:'Economics',group:'Trade policy group',source:'original',visibility:'public',deadline,commitDeadline,minimum:2,asset:'BTC',window:900,yesCondition:'The official published record confirms the specified outcome within the observation window.',noCondition:'The official published record does not confirm the specified outcome within the observation window.',resolutionSource:'Official government releases and the specified price-source observation methodology'};
const create=data=>post('/api/actions',{action:'create',data:{...rules,...data}});
const root=await create({title:'Will new U.S. tariffs on China take effect?',marketDimension:'event'});
const response=await create({title:'Will China announce new trade restrictions?',parentArenaId:root.id,marketDimension:'action'});
const gold=await create({title:'Will gold rise over the observation window?',parentArenaId:root.id,marketDimension:'consequence'});
const yuan=await create({title:'Will the yuan weaken against the dollar?',parentArenaId:root.id,marketDimension:'consequence'});
await create({title:'Will gold rise while the yuan weakens?',parentArenaId:root.id,marketDimension:'correlation',correlation:{operator:'ALL',windowStart:new Date(Date.now()-60000).toISOString(),windowEnd:deadline,legs:[{arenaId:gold.id,side:'YES'},{arenaId:yuan.id,side:'YES'}]}});
for(const [kind,title,confidence] of [['catalyst','Government publishes the tariff schedule',70],['alternative','Negotiations delay the implementation',40],['consequence','China announces a formal policy response',60]])await post('/api/actions',{action:'path',data:{arenaId:root.id,kind,title,confidence}});
await post('/api/actions',{action:'evidence',data:{arenaId:root.id,side:'YES',title:'Read the official trade-policy record',body:'Compare the exact implementation date, exceptions and product coverage in official releases. A proposal is different from an enacted restriction.',url:'https://ustr.gov/'}});
await post('/api/desk',{action:'strategy-create',data:{rootId:root.id,name:'Policy response strategy',thesis:'A tariff implementation may be followed by a policy response and stronger demand for gold.',invalidation:'A delay, policy reversal or contradictory response would invalidate the thesis.',legs:[{arenaId:response.id,side:'YES',amount:'10'},{arenaId:gold.id,side:'YES',amount:'15'}]}});
await post('/api/desk',{action:'catalyst-create',data:{rootId:root.id,arenaIds:[response.id,gold.id],title:'Watch the next official policy statement',actor:'Trade authorities',dueAt:commitDeadline,sourceUrl:'https://ustr.gov/',expected:'Watch for a dated official announcement specifying implementation, exemptions or a formal response.'}});
await page.goto(base+'/arena/'+root.id,{waitUntil:'networkidle'});await page.locator('.detail-toolbar').waitFor();
async function save(name,target){if(target)await page.locator(target).first().evaluate(el=>el.scrollIntoView({block:'start'}));await page.waitForTimeout(250);await page.screenshot({path:path.resolve('public/captures/'+name+'.png')});console.log('Captured local '+name);}
await save('market','.detail-toolbar');
await page.getByRole('button',{name:'Network',exact:true}).click();await save('network','.market-network');
const desk=page.getByRole('region',{name:'Event trading desk',exact:true});await desk.evaluate(el=>el.scrollIntoView({block:'start'}));await save('desk');
await page.getByRole('button',{name:/^Path/}).first().click();await save('path','.detail-toolbar');
await page.getByRole('button',{name:'Evidence',exact:true}).click();await save('evidence','.detail-toolbar');
await page.getByRole('button',{name:'Rules',exact:true}).click();await save('rules','.detail-toolbar');
await page.getByRole('button',{name:'Network',exact:true}).click();await desk.getByRole('tab',{name:'Catalysts',exact:true}).click();await desk.evaluate(el=>el.scrollIntoView({block:'start'}));await save('catalysts');
await page.goto(base+'/groups',{waitUntil:'networkidle'});await save('groups');
await page.goto(base+'/networks',{waitUntil:'networkidle'});await save('networks');
await page.setViewportSize({width:430,height:932});await page.goto(base+'/arena/'+root.id,{waitUntil:'networkidle'});await page.getByRole('button',{name:'Network',exact:true}).click();await save('mobile','.market-network');
fs.writeFileSync('capture-notes.json',JSON.stringify({kind:'Isolated demonstration workspace using the real application services',financialActivity:'No fabricated balances, quotes, transactions or outcomes',rootId:root.id,at:new Date().toISOString()},null,2));
}finally{await browser.close();}
