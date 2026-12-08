// Deploy only to the dedicated los-tool-analytics Worker. DB is los-tool-usage.
// Keep COLLECTION_ENABLED unset/false until integration and live tests are approved.
const ORIGIN="https://lightsonsunset.github.io";
const PREFIX="/v1/badge-tool/";
const DEFAULT_COUNTRIES=new Set(["AU"]);
const EVENTS=new Map([
 ["page-open","page_open"],["export-reached","export_reached"],
 ["badge-export","badge_export"],["sash-export","sash_export"]
]);
const formatter=new Intl.DateTimeFormat("en-AU",{timeZone:"Australia/Sydney",year:"numeric",month:"2-digit",day:"2-digit"});
function currentDay(){
 const date=Object.fromEntries(formatter.formatToParts(new Date()).map(p=>[p.type,p.value]));
 return date.year+"-"+date.month+"-"+date.day;
}
export default {
 async fetch(request,env){
  const url=new URL(request.url),origin=request.headers.get("Origin");
  const headers={"Cache-Control":"no-store","Vary":"Origin","Content-Type":"text/plain; charset=utf-8"};
  if(origin===ORIGIN)headers["Access-Control-Allow-Origin"]=origin;
  const reply=(message,status=200)=>new Response(message,{status,headers});
  if(request.method==="GET"&&url.pathname==="/"&&!url.search){
   try{await env.DB.prepare("SELECT 1 FROM daily_usage LIMIT 1").first();
    return reply("Usage counter ready. Collection "+(env.COLLECTION_ENABLED==="true"?"enabled.":"paused."));
   }catch{return reply("Database unavailable.",503);}
  }
  if(origin!==ORIGIN)return reply("Forbidden",403);
  if(url.search||!url.pathname.startsWith(PREFIX))return reply("Not found",404);
  const path=url.pathname.slice(PREFIX.length);
  const blocked=request.headers.get("Sec-GPC")==="1"||request.headers.get("DNT")==="1";
  // Country is derived by Cloudflare; never request browser location or retain the country.
  const defaultAllowed=DEFAULT_COUNTRIES.has(request.cf?.country);
  if(path==="eligibility"){
   if(request.method!=="GET")return reply("Method not allowed",405);
   return reply(blocked?"blocked":env.COLLECTION_ENABLED!=="true"?"paused":defaultAllowed?"default-on":"consent-required");
  }
  const explicit=path.startsWith("consented/");
  const event=EVENTS.get(explicit?path.slice("consented/".length):path);
  if(!event)return reply("Not found",404);
  if(request.method!=="POST")return reply("Method not allowed",405);
  if(blocked)return reply(null,204);
  if(env.COLLECTION_ENABLED!=="true")return reply("Collection paused",503);
  if(!defaultAllowed&&!explicit)return reply("Consent required",403);
  // Only fixed event names, tool name, date and count are written.
  // Never inspect, store or forward the request body or connection metadata.
  try{
   await env.DB.prepare(`INSERT INTO daily_usage (day,tool,event,count)
    VALUES (?, ?, ?, 1)
    ON CONFLICT(day,tool,event) DO UPDATE SET count = count + 1`)
    .bind(currentDay(),"badge-tool",event).run();
   return reply(null,204);
  }catch{return reply("Counter unavailable",503);}
 }
};
