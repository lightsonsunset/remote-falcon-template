import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {parseCatalogue} from '../src/catalogue.js';
import {badgeCSS,inspectViewer,updateViewer,LIMIT,DEFAULT_COLOUR,COLOUR_PRESETS,normaliseColour,badgeTextColour} from '../src/new-badge-tool.js';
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

// Frozen exports from the previously published gold-only implementation, not regenerated
// by the code under test.
const legacyFixtures=[{"style":"badge","html":"<div>{PLAYLISTS}</div><style id=\"los-new-badge-tool\">\n/* LOS NEW BADGE TOOL v1 %7B%22style%22%3A%22badge%22%2C%22names%22%3A%5B%22Legacy%20song%22%5D%7D */\n:is(.jukebox-list,.cell-vote-playlist):is([data-key=\"Legacy song\"])::after {\n  all:revert!important;content:\"NEW\"!important;box-sizing:border-box!important;display:inline-block!important;background:#f9d66b!important;color:#241a06!important;font-family:inherit!important;font-size:.72rem!important;font-weight:800!important;line-height:1.4!important;letter-spacing:.04em!important;text-align:center!important;white-space:nowrap!important;pointer-events:none!important;\n  position:static!important;transform:none!important;width:max-content!important;max-width:100%!important;border-radius:999px!important;padding:.18rem .5rem!important;margin:.25rem 0 .15rem .45rem!important;grid-column:1 / -1!important;justify-self:start!important;align-self:center!important;flex:none!important;\n}\n</style>"},{"style":"sash","html":"<div>{PLAYLISTS}</div><style id=\"los-new-badge-tool\">\n/* LOS NEW BADGE TOOL v1 %7B%22style%22%3A%22sash%22%2C%22names%22%3A%5B%22Legacy%20song%22%5D%7D */\n:is(.jukebox-list,.cell-vote-playlist):is([data-key=\"Legacy song\"]) {\n  position:relative!important;overflow:hidden!important;box-sizing:border-box!important;padding-inline-end:4.25rem!important;\n}\n:is(.jukebox-list,.cell-vote-playlist):is([data-key=\"Legacy song\"])::after {\n  all:revert!important;content:\"NEW\"!important;box-sizing:border-box!important;display:inline-block!important;background:#f9d66b!important;color:#241a06!important;font-family:inherit!important;font-size:.72rem!important;font-weight:800!important;line-height:1.4!important;letter-spacing:.04em!important;text-align:center!important;white-space:nowrap!important;pointer-events:none!important;\n  position:absolute!important;top:.75rem!important;right:-1.85rem!important;width:6.2rem!important;padding:.15rem 0!important;transform:rotate(45deg)!important;border-radius:0!important;box-shadow:0 1px 4px #0003!important;\n}\n</style>"}];
test('all original gold exports remain byte-identical, editable and removable',()=>{
 for(const {style,html} of legacyFixtures){
  const original='<div>{PLAYLISTS}</div>';
  assert.equal(inspectViewer(html).colour,DEFAULT_COLOUR);
  assert.equal(updateViewer(original,['Legacy song'],style),html);
  assert.equal(updateViewer(html,['Legacy song'],style,DEFAULT_COLOUR),html);
  const changed=updateViewer(html,['Legacy song'],style,'#187c58');
  assert.equal(inspectViewer(changed).colour,'#187c58');
  assert.equal(updateViewer(changed,['Legacy song'],style,DEFAULT_COLOUR),html);
  assert.equal(updateViewer(changed,[],style),original);
 }
});
const luminance=hex=>{
 const rgb=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255)
  .map(x=>x<=0.04045?x/12.92:((x+0.055)/1.055)**2.4);
 return 0.2126*rgb[0]+0.7152*rgb[1]+0.0722*rgb[2];
};
test('automatic foreground maintains WCAG AA contrast for small text',()=>{
 const samples=[...COLOUR_PRESETS.map(p=>p.value),'#000000','#ffffff','#757575','#767676','#777777','#00ff00','#aabbcc'];
 for(let r=0;r<256;r+=17)for(let g=0;g<256;g+=17)for(let b=0;b<256;b+=17)samples.push('#'+[r,g,b].map(c=>c.toString(16).padStart(2,'0')).join(''));
 for(const colour of samples){
  const a=luminance(colour),b=luminance(badgeTextColour(colour));
  assert((Math.max(a,b)+0.05)/(Math.min(a,b)+0.05)>=4.5,'Insufficient contrast: '+colour);
 }
});
test('both styles support every preset and custom colours without changing targeting',()=>{
 for(const style of ['badge','sash'])for(const colour of [...COLOUR_PRESETS.map(p=>p.value),'#aB12C3','#000000','#777777']){
  const normal=colour.toLowerCase(),result=updateViewer(fragment,names,style,colour);
  const info=inspectViewer(result);
  assert.equal(info.colour,normal);
  assert.equal(info.style,style);
  assert.deepEqual(info.names,names);
  assert.equal(info.original,fragment);
  assert(result.includes('background:'+normal+'!important;color:'+badgeTextColour(normal)+'!important;'));
  assert.equal(updateViewer(result,names,style,normal),result);
  assert.equal(updateViewer(result,[],style,normal),fragment);
  assert(!result.includes('<script>'));
 }
});
test('reject malformed and injected colours and modified v2 blocks',()=>{
 for(const colour of [null,'red','#abc','#11223344','#ffffff\n','#123456;','url(x)','</style><script>alert(1)</script>',{}]){
  assert.throws(()=>normaliseColour(colour));
  assert.throws(()=>updateViewer(fragment,['A'],'badge',colour));
 }
 const output=updateViewer(fragment,['A'],'sash','#b91c2c');
 assert.throws(()=>inspectViewer(output.replace('background:#b91c2c','background:#187c58')),/edited or is not recognised/);
 assert.throws(()=>inspectViewer(output.replace('color:#ffffff','color:#000000')),/edited or is not recognised/);
 assert.throws(()=>inspectViewer(output.replace('%23b91c2c','%23187c58')),/edited or is not recognised/);
});
