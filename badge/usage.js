// Aggregate usage only; no file contents, song names, visitor IDs or fingerprints.
const ENDPOINT="https://los-tool-analytics.dpegan20.workers.dev/v1/badge-tool/";
const KEY="los-badge-usage-preference:v1";
const EVENTS=new Set(["page-open","export-reached","badge-export","sash-export"]);
const noUsage={reached(){},exported(){}};
export function isProductionPage(location,nav){
 return location?.origin==="https://lightsonsunset.github.io"&&
  ["/remote-falcon-template/badge/","/remote-falcon-template/badge/index.html"].includes(location.pathname)&&
  nav?.webdriver!==true&&
  new URLSearchParams(location.search||"").get("analytics")!=="off";
}
export function privacySignal(nav={},win={}){
 return nav.globalPrivacyControl===true||
  [nav.doNotTrack,nav.msDoNotTrack,win.doNotTrack].some(value=>value==="1"||value==="yes");
}
export function createUsageTracker({location,nav={},win={},getStorage,fetcher,notify=()=>{}}){
 const production=isProductionPage(location,nav);
 let preference=null,mode=production?"checking":"preview",storage=null,storageBlocked=false,version=0;
 let opened=false,reached=false;
 const exports=new Set();
 const signal=()=>privacySignal(nav,win);
 const active=()=>production&&!signal()&&preference!=="off"&&
  (mode==="default-on"||mode==="consent-required"&&preference==="on");
 function update(){
  const blocked=signal()||mode==="blocked";
  const enabled=active();
  const message=blocked?"Disabled by your browser privacy preference.":
   !production?"Usage statistics are disabled in previews.":
   preference==="off"?"Usage statistics are disabled.":
   enabled?"Usage statistics are enabled.":
   mode==="paused"?"Usage statistics are currently paused.":
   mode==="checking"?"Checking availability…":
   mode==="consent-required"?"Usage statistics are off unless you choose to allow them.":
   "Usage statistics are currently unavailable.";
  notify({message,enabled,preference,blocked:blocked||!production,storageBlocked});
 }
 function send(event){
  if(!EVENTS.has(event)||!active())return false;
  const path=preference==="on"?"consented/"+event:event;
  try{
   // A simple, empty POST. Do not send referrer, cookies, headers with IDs, or a body.
   Promise.resolve(fetcher(ENDPOINT+path,{
    method:"POST",mode:"cors",credentials:"omit",referrerPolicy:"no-referrer",
    cache:"no-store",redirect:"error",keepalive:true
   })).catch(()=>{});
   return true;
  }catch{return false;}
 }
 function pageOpen(){
  if(!opened&&send("page-open"))opened=true;
 }
 async function check(){
  const token=++version;
  if(!production||signal()||preference==="off"){update();return;}
  // If the privacy preference cannot be read, don't assume default permission.
  if(storageBlocked&&preference!=="on"){mode="consent-required";update();return;}
  mode="checking";update();
  try{
   const response=await fetcher(ENDPOINT+"eligibility",{
    method:"GET",mode:"cors",credentials:"omit",referrerPolicy:"no-referrer",cache:"no-store",redirect:"error"
   });
   const result=response.ok?await response.text():"unavailable";
   if(token!==version||preference==="off")return;
   mode=["default-on","consent-required","paused","blocked"].includes(result)?result:"unavailable";
  }catch{if(token!==version)return;mode="unavailable";}
  update();pageOpen();
 }
 function save(value){
  preference=value;
  try{
   if(!storage)throw Error("Storage unavailable");
   storage.setItem(KEY,value);storageBlocked=false;
  }catch{storageBlocked=true;}
 }
 return {
  async start(){
   if(!production||signal()){update();return;}
   try{
    storage=getStorage();
    const saved=storage.getItem(KEY);
    if(saved==="on"||saved==="off")preference=saved;
   }catch{storageBlocked=true;}
   await check();
  },
  allow(){
   if(!production||signal()||mode==="blocked")return Promise.resolve();
   save("on");return check();
  },
  disable(){
   ++version;
   save("off");update();
  },
  storageChanged(key,value){
   if(key!==KEY&&key!==null)return;
   // An opt-out in another tab also stops this page. Clearing storage does not
   // silently re-enable a running page.
   if(key===null||value!=="on"){
    ++version;preference="off";update();return;
   }
   preference="on";void check();
  },
  reached(){
   if(!reached&&send("export-reached"))reached=true;
  },
  exported(style,revision){
   if((style!=="badge"&&style!=="sash")||!Number.isInteger(revision)||revision<1||exports.has(revision))return;
   if(send(style+"-export"))exports.add(revision);
  }
 };
}
export function mountBadgeUsage(){
 try{
  const status=document.getElementById("usage-status"),allow=document.getElementById("usage-allow"),
   disable=document.getElementById("usage-disable"),storageNote=document.getElementById("usage-storage-note");
  if(!status||!allow||!disable||!storageNote)return noUsage;
  const tracker=createUsageTracker({location:window.location,nav:window.navigator,win:window,
   getStorage:()=>window.localStorage,fetcher:(...args)=>window.fetch(...args),
   notify:state=>{
    status.textContent=state.message;
    allow.disabled=state.blocked||state.enabled||state.preference==="on";
    disable.disabled=state.blocked||state.preference==="off";
    storageNote.hidden=!state.storageBlocked;
   }
  });
  allow.addEventListener("click",()=>{void tracker.allow();});
  disable.addEventListener("click",()=>tracker.disable());
  window.addEventListener("storage",event=>tracker.storageChanged(event.key,event.newValue));
  // Never await analytics from the editor's normal flow.
  void tracker.start().catch(()=>{status.textContent="Usage statistics are currently unavailable.";});
  return tracker;
 }catch{return noUsage;}
}
