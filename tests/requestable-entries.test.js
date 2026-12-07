import test from 'node:test';
import assert from 'node:assert/strict';
import {parseCatalogue} from '../src/catalogue.js';
import {requestableEntriesOf,entryMatches,entryCounts,describeEntries,describeSelection} from '../src/requestable-entries.js';
import {inspectViewer,updateViewer} from '../src/new-badge-tool.js';
const csv='name,displayName,artist,group,imageUrl,category\nA,First title,Artist,"  Group, ""One""  ",,\nB,Second title,Artist,"  Group, ""One""  ",,\nC,Third title,Other,,,\nD,Fourth title,Artist,Group Two,,';
test('exact group targets are derived without mutating the underlying catalogue',()=>{
 const legacy=parseCatalogue(csv),cat=parseCatalogue(csv,'example.csv',{preserveGroupName:true});
 assert.equal(legacy.songs[0].group,'Group, "One"');
 assert.equal(cat.songs[0].group,'  Group, "One"  ');
 const snapshot=JSON.stringify(cat);
 const entries=requestableEntriesOf(cat);
 assert.equal(JSON.stringify(cat),snapshot);
 assert.deepEqual(entries.map(x=>x.name),['  Group, "One"  ','Group Two','C']);
 assert.deepEqual(entryCounts(entries),{groups:2,songs:1});
 assert.equal(describeEntries(entries),'1 song · 2 groups');
 assert.deepEqual(entries[0].members.map(x=>x.name),['A','B']);
 assert(entryMatches(entries[0],'second title'));
 assert(entryMatches(entries[2],'other'));
 assert(!entryMatches(entries[0],'third title'));
 assert.equal(describeSelection(entries,new Set([entries[0].name,'C','Missing'])),'1 song and 1 group and 1 previous entry');
 for(const style of ['badge','sash']){
  const raw='<style>.jukebox-list{color:white}</style><div>{PLAYLISTS}</div>';
  const updated=updateViewer(raw,[entries[0].name,'C'],style);
  assert.deepEqual(inspectViewer(updated).names,[entries[0].name,'C']);
  assert.equal(inspectViewer(updated).original,raw);
  assert(!updated.includes('[data-key="A"]'));
  assert(!updated.includes('[data-key="B"]'));
  assert.equal(updateViewer(updated,[],style),raw);
 }
});
test('exact duplicate viewer keys cannot be selected independently',()=>{
 const cat=parseCatalogue(csv+'\nGroup Two,Conflicting song,Artist,,,','example.csv',{preserveGroupName:true});
 assert.throws(()=>requestableEntriesOf(cat),/share the name/);
});
