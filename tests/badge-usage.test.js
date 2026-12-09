import test from 'node:test';
import assert from 'node:assert/strict';
import {createUsageTracker} from '../badge/usage.js';
import worker from '../scripts/analytics-worker.mjs';
const origin='https://lightsonsunset.github.io';
const production={origin,pathname:'/remote-falcon-template/badge/',search:''};
const key='los-badge-usage-preference:v1';
function client({mode='default-on',nav={},location=production,saved=null,storageBlocked=false,fetcher}={}){
 const calls=[],states=[],values=new Map(saved===null?[]:[[key,saved]]);
 const store={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)};
 const tracker=createUsageTracker({location,nav,getStorage:()=>{if(storageBlocked)throw Error();return store;},notify:s=>states.push(s),
  fetcher:(url,options)=>{calls.push({path:new URL(url).pathname,options});return fetcher?fetcher(url,options):Promise.resolve(new Response(options.method==='GET'?mode:null,{status:options.method==='GET'?200:204}));}});
 return {tracker,calls,states,values,paths:()=>calls.map(c=>c.path.slice('/v1/badge-tool/'.length))};
}
test('eligible default collection sends only fixed empty events, one visit and one export-step event',async()=>{
 const x=client();await x.tracker.start();x.tracker.reached();x.tracker.reached();
 x.tracker.exported('badge',1);x.tracker.exported('badge',1);x.tracker.exported('sash',2);x.tracker.exported('invalid',3);
 assert.deepEqual(x.paths(),['eligibility','page-open','export-reached','badge-export','sash-export']);
 for(const {options} of x.calls){assert.equal(options.credentials,'omit');assert.equal(options.referrerPolicy,'no-referrer');assert(!('body'in options));assert(!('headers'in options));}
 assert.equal(x.values.size,0,'default measurement does not set local storage');
});
test('other countries send no events before explicit permission; preference persists and opt-out stops future events',async()=>{
 const x=client({mode:'consent-required'});await x.tracker.start();x.tracker.reached();x.tracker.exported('badge',1);
 assert.deepEqual(x.paths(),['eligibility']);
 await x.tracker.allow();
 assert.equal(x.values.get(key),'on');
 x.tracker.reached();x.tracker.exported('sash',2);x.tracker.disable();x.tracker.exported('badge',3);
 assert.deepEqual(x.paths(),['eligibility','eligibility','consented/page-open','consented/export-reached','consented/sash-export']);
 assert.equal(x.values.get(key),'off');
 const reload=client({saved:'off'});await reload.tracker.start();reload.tracker.reached();assert.deepEqual(reload.paths(),[]);
});
test('browser signals, local or preview pages and explicit test sessions make no analytics requests',async()=>{
 for(const options of [
  {nav:{globalPrivacyControl:true}},{nav:{doNotTrack:'1'}},{nav:{webdriver:true}},
  {location:{origin:'http://localhost:8080',pathname:'/badge/',search:''}},
  {location:{...production,pathname:'/remote-falcon-template/'}},
  {location:{...production,search:'?analytics=off'}}
 ]){
  const x=client(options);await x.tracker.start();await x.tracker.allow();x.tracker.reached();x.tracker.exported('badge',1);assert.deepEqual(x.paths(),[]);
 }
});
test('paused, blocked, unavailable and storage-restricted sessions fail closed',async()=>{
 for(const mode of ['paused','blocked','unexpected']){
  const x=client({mode});await x.tracker.start();x.tracker.reached();x.tracker.exported('badge',1);assert.deepEqual(x.paths(),['eligibility']);
 }
 const failed=client({fetcher:async()=>{throw Error('offline');}});await failed.tracker.start();failed.tracker.exported('badge',1);assert.deepEqual(failed.paths(),['eligibility']);
 const storage=client({storageBlocked:true});await storage.tracker.start();assert.deepEqual(storage.paths(),[]);await storage.tracker.allow();assert.deepEqual(storage.paths(),['eligibility','consented/page-open']);
});
test('opting out while eligibility is pending or in another tab never sends subsequent events',async()=>{
 let finish;
 const x=client({fetcher:()=>new Promise(resolve=>{finish=resolve;})});
 const pending=x.tracker.start();x.tracker.disable();finish(new Response('default-on'));await pending;x.tracker.reached();assert.deepEqual(x.paths(),['eligibility']);
 const y=client();await y.tracker.start();y.tracker.storageChanged(key,'off');y.tracker.reached();assert.deepEqual(y.paths(),['eligibility','page-open']);
});
test('a failed event transport does not throw into the tool or repeatedly retry unchanged output',async()=>{
 const x=client({fetcher:async(url,opts)=>{if(opts.method==='GET')return new Response('default-on');throw Error('blocked');}});
 await x.tracker.start();x.tracker.exported('badge',1);x.tracker.exported('badge',1);assert.deepEqual(x.paths(),['eligibility','page-open','badge-export']);
});
function database(){
 const writes=[],rows=new Map();let reads=0;
 return {writes,rows,get reads(){return reads;},prepare(sql){return {async first(){reads++;return null;},bind(...args){return {async run(){assert.match(sql,/ON CONFLICT\(day,tool,event\)/);writes.push(args);const k=JSON.stringify(args);rows.set(k,(rows.get(k)||0)+1);}}}}}};
}
const endpoint='https://example.workers.dev';
async function request(path,{country='AU',method='POST',from=origin,headers={},enabled=true,db=database()}={}){
 const req=new Request(endpoint+path,{method,headers:{...(from?{Origin:from}:{}),...headers}});
 Object.defineProperty(req,'cf',{value:country?{country}:{}});
 const response=await worker.fetch(req,{DB:db,COLLECTION_ENABLED:String(enabled)});
 return {response,db};
}
test('Worker eligibility is read-only, region-restricted and paused by default',async()=>{
 for(const [country,expected] of [['AU','default-on'],['GB','consent-required'],['DE','consent-required'],['','consent-required']]){
  const {response,db}=await request('/v1/badge-tool/eligibility',{method:'GET',country});
  assert.equal(await response.text(),expected);assert.equal(db.writes.length,0);assert.equal(response.headers.get('Access-Control-Allow-Origin'),origin);
 }
 const paused=await request('/v1/badge-tool/eligibility',{method:'GET',enabled:false});assert.equal(await paused.response.text(),'paused');
 const blocked=await request('/v1/badge-tool/eligibility',{method:'GET',headers:{'Sec-GPC':'1'}});assert.equal(await blocked.response.text(),'blocked');
});
test('Worker rejects invalid events, origins, methods, queries and non-default regions without explicit consent',async()=>{
 const cases=[
  ['/v1/badge-tool/page-open',{from:'https://other.example'},403],
  ['/v1/badge-tool/page-open',{from:''},403],
  ['/v1/badge-tool/unknown',{},404],
  ['/v1/badge-tool/page-open?visitor=1',{},404],
  ['/v1/badge-tool/page-open',{method:'GET'},405],
  ['/v1/badge-tool/page-open',{country:'DE'},403],
  ['/v1/badge-tool/page-open',{country:''},403],
  ['/v1/badge-tool/consented/page-open',{headers:{DNT:'1'}},204],
  ['/v1/badge-tool/consented/page-open',{enabled:false},503]
 ];
 for(const [path,options,status] of cases){const {response,db}=await request(path,options);assert.equal(response.status,status);assert.equal(db.writes.length,0);}
});
test('Worker writes only aggregate keys, counts increments, and never exposes database contents',async()=>{
 const db=database();
 for(const path of ['page-open','page-open','export-reached','badge-export','consented/sash-export']){
  const {response}=await request('/v1/badge-tool/'+path,{db,country:path.startsWith('consented/')?'DE':'AU'});
  assert.equal(response.status,204);assert.equal(await response.text(),'');
 }
 assert.equal(db.rows.size,4);assert.deepEqual([...db.rows.values()],[2,1,1,1]);
 for(const args of db.writes){assert.equal(args.length,3);assert.match(args[0],/^\d{4}-\d{2}-\d{2}$/);assert.equal(args[1],'badge-tool');}
 const health=await request('/',{db,method:'GET',enabled:false,from:''});
 assert.equal(await health.response.text(),'Usage counter ready. Collection paused.');assert.equal(db.writes.length,5);assert.equal(db.reads,1);
});
