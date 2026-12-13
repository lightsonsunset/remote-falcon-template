import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {inspectViewer,updateViewer} from '../src/new-badge-tool.js';

const fixtures=JSON.parse(readFileSync(new URL('./fixtures/native-badge-layouts.json',import.meta.url),'utf8'));
const names=['Group 1','Later song','A</StYlE><SCRIPT data-test="x">alert(1)</SCRIPT>'];
const viewer=(f,state='inline-block',word='HOT')=>`<style>:root{--new-badge-display: ${state};--new-badge-text:"${word}";--ink:#161616}\n${f.css}</style><div class="${f.profile}">{PLAYLISTS}</div>`;
for(const f of fixtures)for(const style of ['badge','sash'])for(const colour of ['#f9d66b','#753eb5'])test(`${f.name}, ${style}, ${colour}: optional native suppression and exact restoration`,()=>{
 const source=viewer(f),kept=updateViewer(source,names,style,colour),hidden=updateViewer(source,names,style,colour,true);
 assert.equal(inspectViewer(source).nativeLabels,'enabled');
 assert.equal(inspectViewer(source).hideNative,false);
 assert.equal(updateViewer(source,names,style,colour,false),kept);
 assert.equal(inspectViewer(kept).hideNative,false);
 assert.doesNotMatch(kept,/LOS NEW BADGE TOOL v6 /);
 assert.match(hidden,/LOS NEW BADGE TOOL v6 /);
 const info=inspectViewer(hidden);
 assert.equal(info.hideNative,true);
 assert.equal(info.nativeLabels,'enabled');
 assert.equal(info.nativeBadge,f.profile);
 assert.equal(info.original,source);
 assert.equal(info.style,style);
 assert.equal(info.colour,colour);
 assert.deepEqual(info.names,names);
 const block=hidden.slice(source.length);
 const suppression='.'+f.profile+' :is(.jukebox-list,.cell-vote-playlist) {\n  --new-badge-display:none!important;\n}\n';
 assert(block.includes(suppression));
 assert.equal((block.match(/--new-badge-display\s*:/g)||[]).length,1);
 assert.doesNotMatch(block,/<script\b/i);
 // The selected marker CSS is identical to the corresponding B1 output.
 const css=html=>html.slice(html.indexOf(' */\n',source.length)+4,html.lastIndexOf('\n</style>'));
 assert.equal(css(hidden).replace(suppression,''),css(kept));
 assert.equal(updateViewer(hidden,names,style,colour,true),hidden);
 assert.equal(updateViewer(hidden,names,style,colour,false),kept);
 assert.equal(updateViewer(hidden,[],style,colour,true),source);
 assert.equal(updateViewer(source,[],style,colour,true),source);
 const edited=updateViewer(hidden,['Group 2'],style==='badge'?'sash':'badge','#187c58',true);
 assert.equal(inspectViewer(edited).hideNative,true);
 assert.deepEqual(inspectViewer(edited).names,['Group 2']);
 assert.equal(updateViewer(edited,[],'badge'),source);
 assert.throws(()=>inspectViewer(hidden.replace('--new-badge-display:none!important','--new-badge-display:block!important')),/edited or is not recognised/);
 assert.throws(()=>inspectViewer(hidden.replace('%22profile%22%3A%22'+f.profile+'%22','%22profile%22%3A%22__proto__%22')),/edited or is not recognised/);
});

test('native state is conservative, and changed originals can still be recovered',()=>{
 for(const f of fixtures){
  const source=viewer(f),hidden=updateViewer(source,names,'badge','#753eb5',true);
  const disabled=viewer(f,'none');
  assert.equal(inspectViewer(disabled).nativeLabels,'disabled');
  assert.equal(inspectViewer(disabled).hideNative,false);
  assert.throws(()=>updateViewer(disabled,names,'badge','#753eb5',true),/cannot be safely hidden/);
  for(const custom of [source.replace('--new-badge-display: inline-block','--new-badge-display: flex'),source.replace('</style>','\n:root{--new-badge-display:none;}\n</style>'),source.replace('<div class=',`<div style="--new-badge-display:inline-block" class=`),source.replace('flex-wrap:wrap','flex-wrap:nowrap'),source.replace('<style>','<style>body{color:red}'),'<div>{PLAYLISTS}</div>']){
   assert.equal(inspectViewer(custom).nativeLabels,null);
   assert.throws(()=>updateViewer(custom,names,'badge','#753eb5',true),/cannot be safely hidden/);
  }
  const changed=hidden.replace('flex-wrap:wrap','flex-wrap:nowrap');
  const info=inspectViewer(changed);
  assert.equal(info.nativeLabels,null);
  assert.equal(info.hideNative,false);
  assert(info.warnings.some(s=>s.includes('cannot be safely reapplied')));
  assert.equal(updateViewer(changed,[],'badge'),source.replace('flex-wrap:wrap','flex-wrap:nowrap'));
  const alreadyOff=hidden.replace('--new-badge-display: inline-block','--new-badge-display: none');
  assert.equal(inspectViewer(alreadyOff).nativeLabels,'disabled');
  assert.equal(inspectViewer(alreadyOff).hideNative,false);
  assert.equal(updateViewer(alreadyOff,[],'badge'),disabled);
 }
 assert.throws(()=>updateViewer(viewer(fixtures[0]),names,'badge','#753eb5','true'),/Choose how to manage/);
});
