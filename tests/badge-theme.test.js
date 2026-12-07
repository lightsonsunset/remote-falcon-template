import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
const code=await readFile(new URL('../badge/theme.js',import.meta.url),'utf8');
const key='los-new-badge-tool:theme';
function start({saved=null,dark=false,blocked=false,noSystem=false}={}){
 const store=new Map(saved===null?[]:[[key,saved]]);
 const events={},buttonEvents={},mediaEvents={};
 const button={hidden:true,pressed:null,setAttribute(k,v){if(k==='aria-pressed')this.pressed=v;},addEventListener(k,fn){buttonEvents[k]=fn;}};
 const root={dataset:{}},meta={content:''};
 const media={matches:dark,addEventListener(k,fn){mediaEvents[k]=fn;}};
 let loaded=false;
 const document={documentElement:root,querySelector:()=>meta,getElementById:id=>loaded&&id==='theme-toggle'?button:null,addEventListener(k,fn){events[k]=fn;}};
 const localStorage={getItem(k){if(blocked)throw Error('unavailable');return store.get(k)??null;},setItem(k,v){if(blocked)throw Error('unavailable');store.set(k,v);}};
 runInNewContext(code,{document,window:noSystem?{}:{matchMedia:()=>media},localStorage});
 const initial=root.dataset.theme;
 loaded=true;events.DOMContentLoaded();
 return {root,meta,button,store,initial,click:()=>buttonEvents.click(),system:d=>{media.matches=d;mediaEvents.change();}};
}
test('initial appearance follows system before DOM ready',()=>{
 const x=start({dark:true});
 assert.equal(x.initial,'dark');assert.equal(x.button.hidden,false);assert.equal(x.button.pressed,'true');assert.equal(x.meta.content,'#121a16');
 x.system(false);assert.equal(x.root.dataset.theme,'light');assert.equal(x.button.pressed,'false');
});
test('manual preference persists and overrides system',()=>{
 const x=start({dark:false});x.click();assert.equal(x.store.get(key),'dark');assert.equal(x.root.dataset.theme,'dark');
 x.system(false);assert.equal(x.root.dataset.theme,'dark');x.click();assert.equal(x.store.get(key),'light');assert.equal(x.meta.content,'#f6f5ef');
 const y=start({saved:x.store.get(key),dark:true});assert.equal(y.initial,'light');
});
test('unavailable storage does not break manual toggle',()=>{
 const x=start({blocked:true,dark:false});x.click();assert.equal(x.root.dataset.theme,'dark');x.click();assert.equal(x.root.dataset.theme,'light');
});

test('light is the fallback without a system preference; a stored dark choice still wins',()=>{
 const x=start({noSystem:true});assert.equal(x.initial,'light');x.click();assert.equal(x.root.dataset.theme,'dark');
 const y=start({noSystem:true,saved:'dark'});assert.equal(y.initial,'dark');
});
