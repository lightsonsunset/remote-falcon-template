import test from 'node:test';
import assert from 'node:assert/strict';
import {badgeCSS,inspectViewer,updateViewer} from '../src/new-badge-tool.js';

const list='#playlists_container { margin: auto; width: 90%; font-family: \'poppins\'; }';
const red='.jukebox-list { width: 100%; font-size: 24px; border: none; cursor: pointer; }';
const air=".jukebox-list { width: 100%; font-size: 24px; border: solid white; cursor: pointer; font-family: 'Rock Salt', cursive; font-weight: bold; border-width: 2px 2px 1px 2px; }";
const viewer=css=>'<style>'+css+'</style><div>{PLAYLISTS}</div>';
const generic=viewer('');
const names=['Group 1','I Want a Hippopotamus for Christmas','A</style><script>alert(1)</script>',':is(.jukebox-list,.cell-vote-playlist)'];
for(const [name,rules] of [['Red & White',red],['On Air',air]])for(const colour of ['#f9d66b','#753eb5'])test(name+' artwork sash: '+colour,()=>{
 const source=viewer(list+rules),result=updateViewer(source,names,'sash',colour),info=inspectViewer(result);
 assert.equal(info.artworkSash,true);
 assert.match(result,/LOS NEW BADGE TOOL v4 /);
 assert.equal(info.original,source);
 assert.deepEqual(info.names,names);
 assert.equal(info.style,'sash');
 assert.equal(info.colour,colour);
 assert.equal(updateViewer(result,names,'sash',colour),result);
 assert.equal(updateViewer(result,[],'sash',colour),source);
 assert(!result.includes('<script>'));
 assert.equal((result.match(/content:"NEW"!important/g)||[]).length,2);
 // Voting retains the previous declarations and specificity. No Jukebox row
 // is forced to clip its content; both decorative pseudo-elements fit in-row.
 const css=result.slice(result.indexOf('\n.cell-vote-playlist:is('),result.lastIndexOf('\n</style>'));
 const votingEnd=css.indexOf('\n.jukebox-list:is(');
 const voting=css.slice(1,votingEnd),jukebox=css.slice(votingEnd);
 const previous=badgeCSS(names,'sash',colour).replace(/^:is\(\.jukebox-list,\.cell-vote-playlist\)/gm,'.cell-vote-playlist');
 assert.equal(voting,previous);
 assert.doesNotMatch(jukebox,/overflow\s*:/);
 assert.match(jukebox,/::before \{\n  all:revert!important;content:""!important/);
 assert.match(jukebox,/background:linear-gradient\(45deg,transparent 50%,/);
 assert.match(jukebox,/::after \{\n  all:revert!important;content:"NEW"!important/);
 assert.match(jukebox,/min-height:calc\(3\.4rem \+ 4px\)!important/);
 assert.throws(()=>inspectViewer(result.replace('transparent 76%','transparent 80%')),/edited or is not recognised/);
 // Badge output and legacy sash bytes are still recognised and recoverable.
 const badge=updateViewer(source,names,'badge',colour);
 assert.equal(badge,updateViewer(generic,names,'badge',colour).replace(generic,source));
 const legacy=updateViewer(generic,names,'sash',colour).replace(generic,source);
 assert.equal(inspectViewer(legacy).original,source);
 assert.equal(updateViewer(legacy,[],'sash',colour),source);
 assert.equal(updateViewer(legacy,names,'sash',colour),result);
 assert.equal(updateViewer(result,names,'badge',colour),badge);
});

test('artwork correction is conservative and does not claim existing before decorations',()=>{
 for(const css of [red,list+red.replace('border: none','border: 1px solid white'),list+red.replace('cursor: pointer;','cursor: pointer; font-weight:bold;'),list+red+'.jukebox-list::before{content:"*"}',list+red+'.unrelated:before{content:"*"}',list+'/*'+red+'*/']){
  const source=viewer(css);
  assert.equal(inspectViewer(source).artworkSash,false);
  assert.equal(updateViewer(source,['A'],'sash'),updateViewer(generic,['A'],'sash').replace(generic,source));
 }
});
