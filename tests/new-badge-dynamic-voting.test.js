import test from 'node:test';
import assert from 'node:assert/strict';
import {inspectViewer,updateViewer} from '../src/new-badge-tool.js';

// Minimal source signature of the official Dynamic Menu template (not a hosted DOM).
const dynamic='<style>.rf_menu__item{display:flex}.content__body{display:flex}.cell-vote-playlist{display:flex;overflow:hidden}</style><div>{PLAYLISTS}</div>';
const generic='<style>.cell-vote-playlist{display:flex;overflow:hidden}</style><div>{PLAYLISTS}</div>';
const names=['Group 1','I Want a Hippopotamus for Christmas','A</style><script>alert(1)</script>'];

for(const style of ['badge','sash'])for(const colour of ['#f9d66b','#753eb5'])test('Dynamic Menu narrow Voting correction: '+style+' '+colour,()=>{
 const output=updateViewer(dynamic,names,style,colour);
 const info=inspectViewer(output);
 assert.equal(info.original,dynamic);
 assert.deepEqual(info.names,names);
 assert.equal(info.style,style);
 assert.equal(info.colour,colour);
 assert.match(output,/LOS NEW BADGE TOOL v3 /);
 const responsive=output.slice(output.indexOf('@media (max-width:480px)'));
 assert.match(responsive,/\.content__body\.tab-green \.cell-vote-playlist:is\(\[data-key="Group 1"\]/);
 assert.match(responsive,/flex-wrap:wrap!important/);
 assert.doesNotMatch(responsive,/\.jukebox-list|\.cell-vote\b(?!-playlist)/);
 assert.equal(responsive.includes('min-block-size:4.5rem!important'),style==='sash');
 assert(!output.includes('<script>'));
 assert.equal(updateViewer(output,names,style,colour),output);
 assert.equal(updateViewer(output,[],style,colour),dynamic);
 assert.throws(()=>inspectViewer(output.replace('flex-wrap:wrap','flex-wrap:nowrap')),/edited or is not recognised/);
 // Legacy v1/v2 block generated on an unaffected source has exactly the same
 // bytes as a previous release's block on Dynamic Menu. Check migration.
 const legacy=updateViewer(generic,names,style,colour);
 assert.match(legacy,colour==='#f9d66b'?/LOS NEW BADGE TOOL v1 /:/LOS NEW BADGE TOOL v2 /);
 assert(!legacy.includes('@media (max-width:480px)'));
 const oldDynamic=legacy.replace(generic,dynamic);
 assert.equal(inspectViewer(oldDynamic).original,dynamic);
 assert.equal(updateViewer(oldDynamic,[],style,colour),dynamic);
 assert.equal(updateViewer(oldDynamic,names,style,colour),output);
});

test('Dynamic Menu responsive rules are not emitted on unrelated flex layouts',()=>{
 for(const source of [generic,dynamic.replace('.rf_menu__item','.unrelated'),dynamic.replace('.content__body','.other-body'),dynamic.replace('.cell-vote-playlist{display:flex','.cell-vote-playlist{display:block')]){
  assert.equal(inspectViewer(source).dynamicVoting,false);
  assert.doesNotMatch(updateViewer(source,['A'],'badge'),/LOS NEW BADGE TOOL v3|@media \(max-width:480px\)/);
 }
});
