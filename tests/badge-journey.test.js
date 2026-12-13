import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
import {journeyAccess,canNavigate} from '../badge/journey.js';
import {categoryChoicesOf,addCategorySelection} from '../badge/category-selection.js';
import {parseCatalogue} from '../src/catalogue.js';
import {requestableEntriesOf,entryMatches,entryCounts,describeEntries,describeSelection} from '../src/requestable-entries.js';
import {inspectViewer,updateViewer,LIMIT,MAX_HTML,DEFAULT_COLOUR,COLOUR_PRESETS,normaliseColour,badgeTextColour} from '../src/new-badge-tool.js';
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
function mount({clipboardBlocked=false}={}){
 const usageEvents=[];
 const nodes=new Map(),panels=[],nav=[],radios=[];
 let copied='';
 class El{
  constructor(tag='div'){this.tagName=tag;this.children=[];this.hidden=false;this.disabled=false;this.checked=false;this.value='';this.textContent='';this.attrs={};this.events={};this.dataset={};this.files=[];this.classList={toggle(){}};this.style={setProperty:(key,value)=>{this.style[key]=value;}};}
  append(...children){for(const c of children){if(c.tagName==='fragment')this.children.push(...c.children);else this.children.push(c);}}
  replaceChildren(){this.children=[];}
  setAttribute(k,v){this.attrs[k]=v;}
  removeAttribute(k){delete this.attrs[k];}
  addEventListener(k,v){this.events[k]=v;}
  focus(){this.focused=true;}
  select(){this.selected=true;}
  click(){}
  remove(){}
  async fire(k){await this.events[k]?.();}
 }
 for(const m of html.matchAll(/\bid="([^"]+)"/g)){assert(!nodes.has(m[1]),'duplicate id '+m[1]);nodes.set(m[1],new El());}
 for(let i=1;i<=4;i++){const p=new El('section');p.dataset.step=String(i);panels.push(p);const b=new El('button');b.dataset.goStep=String(i);nav.push(b);}
 for(const value of ['badge','sash']){const radio=new El('input');radio.value=value;radio.checked=value==='badge';radios.push(radio);}
 const document={body:new El('body'),getElementById:id=>nodes.get(id),createElement:tag=>new El(tag),createDocumentFragment:()=>new El('fragment'),querySelectorAll:q=>q==='[data-step]'?panels:q==='[data-go-step]'?nav:radios,querySelector:()=>new El('h2')};
 runInNewContext(app,{document,window:{scrollTo(){}},navigator:{clipboard:{async writeText(value){if(clipboardBlocked)throw Error('Clipboard blocked');copied=value;}}},mountBadgeUsage:()=>({reached:()=>usageEvents.push(['reached']),exported:(style,revision)=>usageEvents.push([style,revision])}),URL:{createObjectURL:()=> 'blob:test',revokeObjectURL(){}},Blob:class{},setTimeout:()=>{},journeyAccess,canNavigate,categoryChoicesOf,addCategorySelection,parseCatalogue,requestableEntriesOf,entryMatches,entryCounts,describeEntries,describeSelection,inspectViewer,updateViewer,LIMIT,MAX_HTML,DEFAULT_COLOUR,COLOUR_PRESETS,normaliseColour,badgeTextColour});
 const $=id=>nodes.get(id);
 const step=()=>panels.filter(p=>!p.hidden).map(p=>Number(p.dataset.step));
 const next=()=> $('step-next').fire('click');
 const back=()=> $('step-back').fire('click');
 const paste=async value=>{$('viewer-code').value=value;await $('viewer-code').fire('input');};
 const importCsv=async(text=csv)=>{$('csv-file').files=[{name:'songs.csv',size:text.length,text:async()=>text}];await $('csv-file').fire('change');};
 const select=async index=>{const cb=$('song-list').children[index].children[0];cb.checked=true;await cb.fire('change');};
 return {$,step,next,back,paste,importCsv,select,nav,radios,usageEvents,copied:()=>copied};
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

const groupedCsv='name,displayName,artist,group,imageUrl,category\nExample A,First song,Artist,"Group, One",,\nExample B,Second song,Artist,"Group, One",,\nExample C,Third song,Another artist,,,';
test('grouped step exposes one checkbox per group and descriptive member titles, with member search',async()=>{
 const w=mount();await w.paste(raw);await w.next();await w.importCsv(groupedCsv);
 assert.equal(w.$('group-help').hidden,false);
 assert.equal(w.$('selection-count').textContent,'0 selected · 1 song · 1 group');
 const rows=w.$('song-list').children;
 assert.equal(rows[0].textContent,'Sequence groups');
 const group=rows[1],groupRow=group.children[0],members=group.children[1];
 assert.equal(groupRow.children[1].children[0].textContent,'Group, One');
 assert.equal(groupRow.children[1].children[0].children[0].textContent,'2 songs');
 assert.equal(members.tagName,'details');assert.equal(members.open,false);
 assert.deepEqual(members.children[1].children.map(li=>li.textContent),['First song','Second song']);
 assert.equal(rows[2].textContent,'Individual songs');
 assert.equal(rows[3].children[1].children[0].textContent,'Third song');
 const cb=groupRow.children[0];cb.checked=true;await cb.fire('change');
 w.$('search').value='second';await w.$('search').fire('input');
 assert.equal(w.$('song-list').children.length,2);
 assert(w.$('song-list').children[1].children[1].open);
 assert(w.$('song-list').children[1].children[0].children[0].checked);
 w.$('search').value='';await w.$('search').fire('input');await w.select(3);
 await w.next();await w.next();assert.deepEqual(w.step(),[4]);
 assert.equal(w.$('output-status').textContent,'1 song and 1 group marked NEW using Badge. Ready to export.');
 const generated=w.$('result-code').value;
 assert.deepEqual(inspectViewer(generated).names,['Group, One','Example C']);
 assert.equal(inspectViewer(generated).original,raw);
 const restored=mount();await restored.paste(generated);await restored.next();await restored.importCsv(groupedCsv);
 assert(restored.$('missing').hidden);
 assert(restored.$('song-list').children[1].children[0].children[0].checked);
 assert(restored.$('song-list').children[3].children[0].checked);
 await restored.next();restored.radios[0].checked=false;restored.radios[1].checked=true;await restored.radios[1].fire('change');await restored.next();
 assert.equal(inspectViewer(restored.$('result-code').value).style,'sash');
 assert.deepEqual(inspectViewer(restored.$('result-code').value).names,['Group, One','Example C']);
});
test('missing previously selected group names are retained or removed explicitly',async()=>{
 const w=mount();await w.paste(updateViewer(raw,['Group, One','Example A'],'badge'));await w.next();await w.importCsv(groupedCsv);
 assert(!w.$('missing').hidden);
 assert.match(w.$('missing-text').textContent,/1 previously selected entry is/);
 await w.$('clear-missing').fire('click');assert(w.$('missing').hidden);
 await w.next();await w.next();
 assert.deepEqual(inspectViewer(w.$('result-code').value).names,['Group, One']);
});
test('same-named standalone sequence and group do not silently share a selector',async()=>{
 const w=mount();await w.paste(raw);await w.next();await w.importCsv(groupedCsv);
 await w.importCsv(groupedCsv+'\n"Group, One",Conflict,Artist,,,');
 assert.match(w.$('csv-status').textContent,/share the name/);
 assert.match(w.$('csv-status').textContent,/Previous CSV retained/);
 assert.equal(w.$('selection-count').textContent,'0 selected · 1 song · 1 group');
});
test('no-group CSV keeps original flat song selection and no group guidance',async()=>{
 const w=mount();await w.paste(raw);await w.next();await w.importCsv();
 assert(w.$('group-help').hidden);
 assert.equal(w.$('song-list').children.length,2);
 assert.equal(w.$('selection-count').textContent,'0 selected · 2 songs');
});

const categoryCsv='name,displayName,artist,group,imageUrl,category\nA,First song,Artist,,,Christmas\nB,Second song,Artist,,,Non-Christmas\nC,Third song,Artist,Whole group,,Christmas\nD,Fourth song,Artist,Whole group,,Christmas\nE,Fifth song,Artist,Mixed group,,Christmas\nF,Sixth song,Artist,Mixed group,,Non-Christmas\nG,Seventh song,Artist,,,';
test('optional category section selects eligible entries even when song search is active',async()=>{
 const w=mount();await w.paste(raw);await w.next();await w.importCsv(categoryCsv);
 const section=w.$('category-selection'),options=w.$('category-options');
 assert.equal(section.hidden,false);assert.equal(section.open,false);
 assert.equal(options.children.length,2);
 assert.equal(options.children[0].children[0].children[0].textContent,'Christmas');
 assert.equal(options.children[0].children[0].children[1].textContent,'1 song · 1 group · 0 of 2 selected');
 // A manual selection outside the category survives the bulk action.
 const full=w.$('song-list').children;
 const mixed=full[2].children[0].children[0];mixed.checked=true;await mixed.fire('change');
 w.$('search').value='First song';await w.$('search').fire('input');
 const visible=w.$('song-list').children[1].children[0];
 assert.equal(visible.checked,false);
 section.open=true;await options.children[0].children[1].fire('click');
 assert.equal(visible.checked,true);assert.equal(w.$('search').value,'First song');
 assert.equal(section.open,true);
 assert.equal(w.$('selection-count').textContent,'3 selected · 3 songs · 2 groups');
 assert.equal(options.children[0].children[1].textContent,'All selected');
 assert.equal(options.children[0].children[1].disabled,true);
 assert.equal(w.$('category-selection-status').textContent,'2 entries selected from Christmas.');
 // An individual checkbox can undo the bulk choice.
 visible.checked=false;await visible.fire('change');
 assert.equal(options.children[0].children[1].disabled,false);
 assert.equal(options.children[0].children[0].children[1].textContent,'1 song · 1 group · 1 of 2 selected');
 await w.next();await w.next();assert.deepEqual(w.step(),[4]);
 assert.deepEqual(inspectViewer(w.$('result-code').value).names,['Mixed group','Whole group']);
 await w.nav[1].fire('click');await w.$('clear-selection').fire('click');
 assert.equal(options.children[0].children[1].disabled,false);
 await w.importCsv();assert(w.$('category-selection').hidden);
 assert.equal(options.children.length,0);
});
test('category limit does not partially select entries or change an existing manual choice',async()=>{
 const w=mount();await w.paste(raw);await w.next();
 const many=['name,displayName,artist,group,imageUrl,category','Outside,Outside,,,,Other',...Array.from({length:200},(_,i)=>'Song '+i+',Title '+i+',,,,Christmas')].join('\n');
 await w.importCsv(many);await w.select(0);
 const row=w.$('category-options').children[1];
 await row.children[1].fire('click');
 assert.match(w.$('category-selection-status').textContent,/exceed the 200/);
 assert.equal(w.$('selection-count').textContent,'1 selected · 201 songs');
 assert.equal(w.$('song-list').children[1].children[0].checked,false);
 await w.next();await w.next();
 assert.deepEqual(inspectViewer(w.$('result-code').value).names,['Outside']);
});

test('usage hooks follow actual export actions and not internal HTML generation',async()=>{
 const w=mount();await w.paste(raw);await w.next();await w.importCsv();await w.select(0);await w.next();
 assert.deepEqual(w.usageEvents,[]);
 await w.next();assert.deepEqual(w.usageEvents,[['reached']]);
 await w.$('copy').fire('click');await w.$('download').fire('click');
 const revision=w.usageEvents[1][1];assert.equal(w.usageEvents[1][0],'badge');assert.deepEqual(w.usageEvents[2],['badge',revision]);
 await w.back();await w.next();await w.$('copy').fire('click');assert.deepEqual(w.usageEvents.at(-1),['badge',revision]);
 await w.back();w.radios[0].checked=false;w.radios[1].checked=true;await w.radios[1].fire('change');await w.next();await w.$('copy').fire('click');
 assert.equal(w.usageEvents.at(-1)[0],'sash');assert.notEqual(w.usageEvents.at(-1)[1],revision);
});
test('failed clipboard and removal-only exports do not count as new badge or sash exports',async()=>{
 const blocked=mount({clipboardBlocked:true});await blocked.paste(raw);await blocked.next();await blocked.importCsv();await blocked.select(0);await blocked.next();await blocked.next();
 await blocked.$('copy').fire('click');assert.deepEqual(blocked.usageEvents,[['reached']]);assert(blocked.$('manual').open);
 const remove=mount();await remove.paste(updateViewer(raw,['Example A'],'badge'));await remove.next();await remove.importCsv();await remove.$('clear-selection').fire('click');await remove.next();await remove.next();await remove.$('copy').fire('click');await remove.$('download').fire('click');
 assert.deepEqual(remove.usageEvents,[['reached']]);assert.equal(remove.copied(),raw);
});

test('colour presets and native custom picker update both samples, persist through navigation and export',async()=>{
 const w=mount();await w.paste(raw);await w.next();await w.importCsv();await w.select(0);await w.next();
 const buttons=w.$('colour-presets').children;
 assert.equal(buttons.length,6);
 assert.equal(buttons[0].attrs['aria-pressed'],'true');
 assert.equal(w.$('custom-colour').value,DEFAULT_COLOUR);
 await buttons[1].fire('click');
 assert.equal(buttons[1].attrs['aria-pressed'],'true');
 assert.equal(buttons[0].attrs['aria-pressed'],'false');
 assert.equal(w.$('style-panel').style['--badge-colour'],'#b91c2c');
 assert.equal(w.$('style-panel').style['--badge-text'],'#ffffff');
 w.$('custom-colour').value='#abcdef';await w.$('custom-colour').fire('input');
 assert.equal(w.$('style-panel').style['--badge-colour'],'#abcdef');
 assert.equal(w.$('style-panel').style['--badge-text'],'#000000');
 assert.equal(w.$('colour-value').textContent,'#ABCDEF');
 assert(buttons.every(b=>b.attrs['aria-pressed']==='false'));
 await w.back();await w.next();
 assert.equal(w.$('custom-colour').value,'#abcdef');
 w.radios[0].checked=false;w.radios[1].checked=true;await w.radios[1].fire('change');
 assert.equal(w.$('custom-colour').value,'#abcdef');
 assert.deepEqual(w.usageEvents,[]);
 await w.next();await w.$('copy').fire('click');
 const generated=w.copied(),info=inspectViewer(generated);
 assert.equal(info.colour,'#abcdef');
 assert.equal(info.style,'sash');
 assert.deepEqual(info.names,['Example A']);
 const restored=mount();await restored.paste(generated);await restored.next();await restored.importCsv();await restored.next();
 assert.equal(restored.$('custom-colour').value,'#abcdef');
 assert(restored.radios[1].checked);
 await restored.next();assert.equal(restored.$('result-code').value,generated);
 await restored.nav[0].fire('click');await restored.$('clear-viewer').fire('click');
 assert.equal(restored.$('custom-colour').value,DEFAULT_COLOUR);
 assert.equal(restored.$('colour-presets').children[0].attrs['aria-pressed'],'true');
});

const nativeFixture=JSON.parse(await readFile(new URL('./fixtures/native-badge-layouts.json',import.meta.url),'utf8'))[0];
const nativeViewer=(state='inline-block')=>'<style>:root{--new-badge-display:'+state+';--new-badge-text:"HOT";--ink:#161616}\n'+nativeFixture.css+'</style><div class="'+nativeFixture.profile+'">{PLAYLISTS}</div>';

test('conditional native management restores choice and preserves the original on removal',async()=>{
 const w=mount(),source=nativeViewer();
 assert(w.$('native-label-choice').hidden);
 await w.paste(source);
 assert(!w.$('native-label-choice').hidden);
 assert(w.$('native-label-keep').checked);
 assert(!w.$('native-label-hide').checked);
 await w.next();await w.importCsv();
 assert(w.$('step-next').disabled);
 await w.back();w.$('native-label-hide').checked=true;await w.$('native-label-hide').fire('change');
 assert(w.$('native-label-hide').checked);
 await w.next();assert(w.$('step-next').disabled); // no suppression-only export
 await w.select(0);await w.next();await w.next();
 assert.equal(w.$('output-status').textContent,'1 song marked NEW using Badge. Ready to export.');
 assert.equal(w.$('native-label-summary').textContent,'Template automatic labels: hidden.');
 assert(!w.$('native-label-summary').hidden);
 const hidden=w.$('result-code').value;
 assert.equal(inspectViewer(hidden).hideNative,true);
 assert.equal(inspectViewer(hidden).original,source);
 await w.back();w.radios[0].checked=false;w.radios[1].checked=true;await w.radios[1].fire('change');await w.next();
 assert.equal(w.$('output-status').textContent,'1 song marked NEW using Sash. Ready to export.');
 const sash=w.$('result-code').value;
 assert.equal(inspectViewer(sash).hideNative,true);
 assert.equal(inspectViewer(sash).style,'sash');
 const restored=mount();await restored.paste(sash);
 assert(restored.$('native-label-hide').checked);
 assert(!restored.$('native-label-keep').checked);
 await restored.next();await restored.importCsv();await restored.next();await restored.next();
 assert.equal(restored.$('result-code').value,sash);
 await restored.nav[0].fire('click');
 restored.$('native-label-keep').checked=true;await restored.$('native-label-keep').fire('change');
 await restored.nav[3].fire('click');
 assert.equal(restored.$('native-label-summary').textContent,'Template automatic labels: preserved.');
 assert.equal(restored.$('result-code').value,updateViewer(source,['Example A'],'sash'));
 await restored.nav[0].fire('click');
 restored.$('native-label-hide').checked=true;await restored.$('native-label-hide').fire('change');
 await restored.nav[1].fire('click');await restored.$('clear-selection').fire('click');
 await restored.next();await restored.next();
 assert.equal(restored.$('native-label-summary').textContent,'Template automatic labels: original behaviour restored.');
 assert.equal(restored.$('result-code').value,source);
 await restored.$('copy').fire('click');
 assert(!restored.usageEvents.some(e=>e[0]==='sash'||e[0]==='badge'));
});

test('disabled, ambiguous, unsupported and new viewer input reset native management safely',async()=>{
 const w=mount(),source=nativeViewer();
 await w.paste(source);
 w.$('native-label-hide').checked=true;await w.$('native-label-hide').fire('change');
 await w.paste(nativeViewer('none'));
 assert(w.$('native-label-choice').hidden);assert(!w.$('native-label-disabled').hidden);
 assert(!w.$('native-label-hide').checked);
 await w.next();await w.importCsv();await w.select(0);await w.next();await w.next();
 assert.equal(w.$('native-label-summary').textContent,'Template automatic labels: already disabled.');
 assert.equal(inspectViewer(w.$('result-code').value).hideNative,false);
 await w.nav[0].fire('click');await w.paste(source.replace('flex-wrap:wrap','flex-wrap:nowrap'));
 assert(w.$('native-label-choice').hidden);assert(w.$('native-label-disabled').hidden);
 assert(w.$('viewer-warnings').children.some(e=>e.textContent.includes('category-based NEW')));
 await w.paste(source);assert(!w.$('native-label-choice').hidden);assert(w.$('native-label-keep').checked);
 await w.paste(raw);assert(w.$('native-label-choice').hidden);assert(w.$('native-label-disabled').hidden);
 await w.paste('invalid');assert(w.$('native-label-choice').hidden);
 await w.$('clear-viewer').fire('click');assert(w.$('native-label-choice').hidden);
});
