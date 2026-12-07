import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
import {journeyAccess,canNavigate} from '../badge/journey.js';
import {parseCatalogue} from '../src/catalogue.js';
import {inspectViewer,updateViewer,LIMIT,MAX_HTML} from '../src/new-badge-tool.js';
const ready={viewerReady:true,catalogueReady:true,selectedCount:1,outputReady:true};
test('steps are gated by valid inputs, pending reads and export generation',()=>{
 assert.equal(journeyAccess().lastReachable,1);
 assert.equal(journeyAccess({viewerReady:true}).lastReachable,2);
 assert.equal(journeyAccess({viewerReady:true,catalogueReady:true}).lastReachable,2);
 assert.equal(journeyAccess({...ready,outputReady:false}).lastReachable,3);
 assert.equal(journeyAccess(ready).lastReachable,4);
 assert.equal(journeyAccess({...ready,viewerLoading:true}).lastReachable,1);
 assert.equal(journeyAccess({...ready,csvLoading:true}).lastReachable,2);
 assert.equal(journeyAccess({...ready,selectedCount:0,previousCount:1}).lastReachable,4);
 assert.equal(journeyAccess({...ready,selectedCount:0}).lastReachable,2);
 assert.equal(journeyAccess({...ready,outputReady:false,outputError:'Export is too large'}).blockers[2],'Export is too large');
});
test('forward navigation cannot skip unvisited or invalid steps',()=>{
 const access=journeyAccess(ready);
 assert.equal(canNavigate(2,1,1,access),true);
 assert.equal(canNavigate(4,1,1,access),false);
 assert.equal(canNavigate(1,4,4,access),true);
 assert.equal(canNavigate(4,1,4,access),true);
 assert.equal(canNavigate(4,1,4,journeyAccess({viewerReady:true})),false);
 assert.equal(canNavigate(0,1,1,access),false);
});
const html=await readFile(new URL('../badge/index.html',import.meta.url),'utf8');
const app=(await readFile(new URL('../badge/app.js',import.meta.url),'utf8')).replace(/^import .*;\r?\n/gm,'');
const raw='<style>.jukebox-list{color:white}</style><div>{PLAYLISTS}</div>';
const csv='name,displayName,artist,group,imageUrl,category\nExample A,First song,Artist,,,\nExample B,Second song,Artist,,,';
function mount(){
 const nodes=new Map(),panels=[],nav=[],radios=[];
 let copied='';
 class El{
  constructor(tag='div'){this.tagName=tag;this.children=[];this.hidden=false;this.disabled=false;this.checked=false;this.value='';this.textContent='';this.attrs={};this.events={};this.dataset={};this.files=[];this.classList={toggle(){}};}
  append(...children){for(const c of children){if(c.tagName==='fragment')this.children.push(...c.children);else this.children.push(c);}}
  replaceChildren(){this.children=[];}
  setAttribute(k,v){this.attrs[k]=v;}
  removeAttribute(k){delete this.attrs[k];}
  addEventListener(k,v){this.events[k]=v;}
  focus(){this.focused=true;}
  async fire(k){await this.events[k]?.();}
 }
 for(const m of html.matchAll(/\bid="([^"]+)"/g)){assert(!nodes.has(m[1]),'duplicate id '+m[1]);nodes.set(m[1],new El());}
 for(let i=1;i<=4;i++){const p=new El('section');p.dataset.step=String(i);panels.push(p);const b=new El('button');b.dataset.goStep=String(i);nav.push(b);}
 for(const value of ['badge','sash']){const radio=new El('input');radio.value=value;radio.checked=value==='badge';radios.push(radio);}
 const document={getElementById:id=>nodes.get(id),createElement:tag=>new El(tag),createDocumentFragment:()=>new El('fragment'),querySelectorAll:q=>q==='[data-step]'?panels:q==='[data-go-step]'?nav:radios,querySelector:()=>new El('h2')};
 runInNewContext(app,{document,window:{scrollTo(){}},navigator:{clipboard:{async writeText(value){copied=value;}}},journeyAccess,canNavigate,parseCatalogue,inspectViewer,updateViewer,LIMIT,MAX_HTML});
 const $=id=>nodes.get(id);
 const step=()=>panels.filter(p=>!p.hidden).map(p=>Number(p.dataset.step));
 const next=()=> $('step-next').fire('click');
 const back=()=> $('step-back').fire('click');
 const paste=async value=>{$('viewer-code').value=value;await $('viewer-code').fire('input');};
 const importCsv=async()=>{$('csv-file').files=[{name:'songs.csv',size:csv.length,text:async()=>csv}];await $('csv-file').fire('change');};
 const select=async index=>{const cb=$('song-list').children[index].children[0];cb.checked=true;await cb.fire('change');};
 return {$,step,next,back,paste,importCsv,select,nav,radios,copied:()=>copied};
}
test('mounted flow retains selection and style across steps and copies generated HTML',async()=>{
 const w=mount();assert.deepEqual(w.step(),[1]);assert(w.$('step-next').disabled);
 await w.paste('invalid');await w.next();assert.deepEqual(w.step(),[1]);
 await w.paste(raw);await w.next();assert.deepEqual(w.step(),[2]);assert(w.$('step-next').disabled);
 await w.importCsv();assert(w.$('step-next').disabled);await w.select(0);await w.next();assert.deepEqual(w.step(),[3]);
 w.radios[0].checked=false;w.radios[1].checked=true;await w.radios[1].fire('change');
 await w.next();assert.deepEqual(w.step(),[4]);assert(!w.$('copy').disabled);
 await w.$('copy').fire('click');const generated=w.copied();assert.deepEqual(inspectViewer(generated).names,['Example A']);assert.equal(inspectViewer(generated).style,'sash');
 await w.back();assert.deepEqual(w.step(),[3]);assert(w.radios[1].checked);
 await w.back();assert.deepEqual(w.step(),[2]);assert(w.$('song-list').children[0].children[0].checked);
 await w.back();assert.deepEqual(w.step(),[1]);assert.equal(w.$('viewer-code').value,raw);
 await w.nav[3].fire('click');assert.deepEqual(w.step(),[4]);assert.equal(w.$('result-code').value,generated);
 await w.nav[1].fire('click');await w.$('clear-csv').fire('click');assert.deepEqual(w.step(),[2]);assert(w.nav[3].disabled);assert(w.$('step-next').disabled);
 await w.nav[3].fire('click');assert.deepEqual(w.step(),[2]);
});
test('clearing previous tool-managed badges still allows an exact restoration export',async()=>{
 const w=mount();await w.paste(updateViewer(raw,['Example A'],'sash'));await w.next();await w.importCsv();assert(w.$('song-list').children[0].children[0].checked);
 await w.$('clear-selection').fire('click');assert(!w.$('step-next').disabled);await w.next();await w.next();
 assert.deepEqual(w.step(),[4]);assert.equal(w.$('result-code').value,raw);
});
