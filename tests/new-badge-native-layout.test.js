import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {inspectViewer,updateViewer} from '../src/new-badge-tool.js';

// Compact row CSS projections of the reviewed official source blobs. The
// source settings and wrappers below are fixture inputs, not hosted pages.
const fixtures=JSON.parse(readFileSync(new URL('./fixtures/native-badge-layouts.json',import.meta.url),'utf8'));
const plain='<div>{PLAYLISTS}</div>';
const names=['Group 1','I Want a Hippopotamus for Christmas','Zero','A</style><script>alert(1)</script>','A</StYlE><SCRIPT data-test="x">alert(1)</SCRIPT>','A "quoted" \\ song'];
const viewer=(f,state='inline-block')=>`<style>:root{--new-badge-display: ${state};--new-badge-text:"NEW";--ink:#161616}\n${f.css}</style><div class="${f.profile}">{PLAYLISTS}</div>`;
const previous=(source,style,colour)=>updateViewer(plain,names,style,colour).replace(plain,()=>source);
for(const f of fixtures)for(const state of ['inline-block','none'])for(const colour of ['#f9d66b','#753eb5'])test(`${f.name}, native ${state}, ${colour}: right-aligned badge and round trip`,()=>{
 const source=viewer(f,state),out=updateViewer(source,names,'badge',colour),info=inspectViewer(out);
 assert.equal(info.nativeBadge,f.profile);
 assert.equal(info.original,source);
 assert.equal(info.colour,colour);
 assert.deepEqual(info.names,names);
 assert.equal(info.style,'badge');
 assert.match(out,/LOS NEW BADGE TOOL v5 /);
 const block=out.slice(source.length);
 assert(block.includes('.'+f.profile+' :is(.jukebox-list,.cell-vote-playlist):is([data-key="Group 1"]'));
 assert.match(block,/position:absolute!important;right:(?:4|10)px!important;top:50%!important;transform:translateY\(-50%\)!important/);
 assert(block.includes('padding-right:'+(f.profile==='wb'?62:58)+'px!important'));
 assert.match(block,/content:"NEW"!important/);
 assert(block.includes('background:'+colour+'!important'));
 assert.match(block,/pointer-events:none!important/);
 assert.doesNotMatch(block,/::before|\.cell-vote\b(?!-playlist)|--new-badge-display|category-section/);
 assert.doesNotMatch(block,/<script\b/i);
 assert.equal((block.match(/content:"NEW"!important/g)||[]).length,1);
 assert.equal(updateViewer(out,names,'badge',colour),out);
 assert.equal(updateViewer(out,[],'badge',colour),source);
 // Prior v1/v2 exports are recognised byte-for-byte, then upgraded on export.
 const old=previous(source,'badge',colour);
 assert.equal(inspectViewer(old).original,source);
 assert.equal(updateViewer(old,[], 'badge',colour),source);
 assert.equal(updateViewer(old,names,'badge',colour),out);
 // A sash is still the previous generator output, not an adaptive badge.
 const sash=previous(source,'sash',colour);
 assert.equal(updateViewer(source,names,'sash',colour),sash);
 assert.equal(updateViewer(out,names,'sash',colour),sash);
 assert.equal(updateViewer(sash,names,'badge',colour),out);
 const edited=updateViewer(out,['Different song'],'badge','#187c58');
 assert.deepEqual(inspectViewer(edited).names,['Different song']);
 assert.equal(inspectViewer(edited).colour,'#187c58');
 assert.equal(updateViewer(edited,[],'badge'),source);
 assert.equal(inspectViewer(out.replace(/\n/g,'\r\n')).nativeBadge,f.profile);
 assert.throws(()=>inspectViewer(out.replace('top:50%!important','top:40%!important')),/edited or is not recognised/);
 assert.throws(()=>inspectViewer(out.replace('%22profile%22%3A%22'+f.profile+'%22','%22profile%22%3A%22__proto__%22')),/edited or is not recognised/);
});

test('only compatible layouts activate: known wrapper, stock song rules and native settings',()=>{
 for(const f of fixtures){
  const source=viewer(f);
  for(const custom of [
   source.replace(`class="${f.profile}"`,'class="other"'),
   source.replace('--new-badge-display: inline-block','--new-badge-display: flex'),
   source.replace('--new-badge-text:','--other-text:'),
   source.replace('flex-wrap:wrap','flex-wrap:nowrap'),
   source.replace('transform:translateY(-50%);font-', 'transform:translateY(-30%);font-'),
   source.replace('</style>',`.${f.profile} .jukebox-list{padding-right:0!important}</style>`),
   source.replace('</style>','[data-key="Group 1"]{padding:0}</style>'),
   source.replace(f.css,'@media(min-width:800px){'+f.css+'}'),
   source.replace(f.css,'/*'+f.css+'*/'),
   `<style>${f.css}</style><div class="${f.profile}">{PLAYLISTS}</div>`
  ]){
   assert.equal(inspectViewer(custom).nativeBadge,null,custom.slice(0,90));
   assert.equal(updateViewer(custom,names,'badge','#753eb5'),previous(custom,'badge','#753eb5'));
  }
  const settings=source.replace('--ink:#161616','--ink:#654321').replace('--new-badge-text:"NEW"','--new-badge-text:"JUST ADDED"').replace(f.css,'/* a comment */\n'+f.css.replace(/\n/g,'\n\n  '));
  assert.equal(inspectViewer(settings).nativeBadge,f.profile);
  assert.match(updateViewer(settings,names,'badge'),/LOS NEW BADGE TOOL v5 /);
 }
});
