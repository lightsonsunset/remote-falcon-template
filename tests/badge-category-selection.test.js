import test from 'node:test';
import assert from 'node:assert/strict';
import {parseCatalogue} from '../src/catalogue.js';
import {requestableEntriesOf} from '../src/requestable-entries.js';
import {categoryChoicesOf,addCategorySelection} from '../badge/category-selection.js';
import {inspectViewer,updateViewer} from '../src/new-badge-tool.js';
const csv='name,displayName,artist,group,imageUrl,category\nA,Song A,,,,"Christmas"\nB,Song B,,,,Non-Christmas\nC,Song C,,Whole group,,Christmas\nD,Song D,,Whole group,,Christmas\nE,Song E,,Mixed group,,Christmas\nF,Song F,,Mixed group,,Non-Christmas\nG,Song G,,Incomplete group,,Christmas\nH,Song H,,Incomplete group,,\nI,Song I,,,,\nJ,Song J,,Other group,,Only mixed\nK,Song K,,Other group,,Christmas';
test('bulk choices match only individual songs and wholly matching groups',()=>{
 const cat=parseCatalogue(csv),entries=requestableEntriesOf(cat);
 const snapshot=JSON.stringify(cat);
 const choices=categoryChoicesOf(cat,entries);
 assert.deepEqual(choices.map(x=>[x.name,x.eligible.map(e=>e.name)]),[
  ['Christmas',['Whole group','A']],['Non-Christmas',['B']],['Only mixed',[]]
 ]);
 assert.equal(JSON.stringify(cat),snapshot);
 const existing=new Set(['Mixed group','I']);
 const result=addCategorySelection(existing,choices[0].eligible,200);
 assert.deepEqual([...existing],['Mixed group','I']);
 assert.deepEqual([...result],['Mixed group','I','Whole group','A']);
 for(const style of ['badge','sash']){
  const raw='<style>.jukebox-list{color:white}</style><div>{PLAYLISTS}</div>';
  const output=updateViewer(raw,[...result],style);
  assert.deepEqual(inspectViewer(output).names,[...result]);
  assert.equal(inspectViewer(output).original,raw);
  assert(!output.includes('[data-key="Christmas"]'));
  assert(!output.includes('[data-key="C"]'));
  assert(!output.includes('[data-key="E"]'));
 }
});
test('bulk selection deduplicates and refuses over-limit selection atomically',()=>{
 const existing=new Set(['old','A']);
 const eligible=[{name:'A'},{name:'B'}];
 assert.equal(addCategorySelection(existing,eligible,2),null);
 assert.deepEqual([...existing],['old','A']);
 assert.deepEqual([...addCategorySelection(existing,eligible,3)],['old','A','B']);
});
test('no named categories produces no shortcut choices',()=>{
 const cat=parseCatalogue('name,displayName,artist,group,imageUrl,category\nA,Song A,,,,\nB,Song B,,Group,,');
 assert.deepEqual(categoryChoicesOf(cat,requestableEntriesOf(cat)),[]);
});
