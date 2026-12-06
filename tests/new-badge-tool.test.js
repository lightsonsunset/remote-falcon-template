import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {parseCatalogue} from '../src/catalogue.js';
import {badgeCSS,inspectViewer,updateViewer,LIMIT} from '../src/new-badge-tool.js';
const full='<!doctype html>\r\n<html><head><!-- </head> --><style>.song{color:red}</style></head><body>{PLAYLISTS}</body></html>';
const fragment='<style>.jukebox-list{color:white}</style><div {jukebox-dynamic-container}>{PLAYLISTS}</div><div {playlist-voting-dynamic-container}>{PLAYLISTS}</div>';
const names=['A "quoted" song','A\\B','  Exact name  ','Winter ☃','A</style><script>alert(1)</script>','A\nB'];
for(const [kind,html] of [['full document',full],['RF fragment',fragment],['optional HTML end tag','<!doctype html><html><div>{PLAYLISTS}</div>']]){
 for(const style of ['badge','sash'])test(kind+' / '+style+' is reversible and idempotent',()=>{
  const result=updateViewer(html,names,style);
  const inspection=inspectViewer(result);
  assert.equal(inspection.original,html);
  assert.deepEqual(inspection.names,names);
  assert.equal(inspection.style,style);
  assert.equal(updateViewer(result,names,style),result);
  assert.equal(updateViewer(result,[],style),html);
  assert.equal(inspectViewer(updateViewer(result,['Different song'],style)).names[0],'Different song');
  assert(!result.includes('<script>'));
  assert.match(result,/data-key="  Exact name  "/);
  assert.match(result,/\.jukebox-list/);
  assert.match(result,/\.cell-vote-playlist/);
  assert.equal((result.match(/id="los-new-badge-tool"/g)||[]).length,1);
 });
}
test('style inserted after existing styles, before actual head close',()=>{
 const result=updateViewer(full,['A'],'badge');
 assert(result.indexOf('id="los-new-badge-tool"')>result.indexOf('</style>'));
 assert(result.indexOf('id="los-new-badge-tool"')<result.lastIndexOf('</head>'));
});
test('original category and other label CSS stays intact, with warnings',()=>{
 const source='<style>.category-section .jukebox-list::after{content:var(--new-badge-text);--new-badge-display:inline-block}</style><div>{PLAYLISTS}</div>';
 const inspection=inspectViewer(source);
 assert.equal(inspection.warnings.length,2);
 assert.equal(inspectViewer(updateViewer(source,['A'],'sash')).original,source);
});
test('reject non-viewer text, placeholder in comments and incomplete raw text elements',()=>{
 for(const input of ['','<div>hello</div>','<!-- {PLAYLISTS} -->','<style>{PLAYLISTS}</style>','<head>{PLAYLISTS}','<div>{PLAYLISTS}</div><style>unclosed'])assert.throws(()=>inspectViewer(input));
});
test('reject damaged generated block instead of silently replacing edits',()=>{
 const modified=updateViewer(full,['A'],'badge').replace('NEW"!important','OLD"!important');
 assert.throws(()=>inspectViewer(modified),/edited or is not recognised/);
});
test('reject invalid names and styles',()=>{
 assert.throws(()=>badgeCSS(['A','A'],'badge'));
 assert.throws(()=>badgeCSS(['A'],'other'));
 assert.throws(()=>badgeCSS([''],'badge'));
 assert.throws(()=>badgeCSS(Array.from({length:LIMIT+1},(_,i)=>'Song '+i),'badge'));
});
test('use the CSV exact sequence name, never the display title or category',()=>{
 const csv='name,displayName,artist,group,imageUrl,category\n"  Song, A  ","Title, A",Artist,,,New\n';
 const {songs}=parseCatalogue(csv);
 const result=updateViewer(full,[songs[0].name],'badge');
 assert.match(result,/data-key="  Song, A  "/);
 assert(!result.includes('data-key="Title, A"'));
 assert(!result.includes('data-key="New"'));
});
for(const name of ['Festive RF Template.html','Compact Console Christmas.html'])test('round trip current supplied template: '+name,async()=>{
 const source=await readFile(new URL('../downloads/'+name,import.meta.url),'utf8');
 for(const style of ['badge','sash']){
  const result=updateViewer(source,['Example song'],style);
  assert.equal(inspectViewer(result).original,source);
  assert.equal(updateViewer(result,[],style),source);
  assert.equal(updateViewer(result,['Example song'],style),result);
 }
});
