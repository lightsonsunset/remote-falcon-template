// Derive the selectable viewer entries from RF sequence rows without changing the catalogue.
// A group is one requestable entry; its members are descriptive, not separate badge targets.
export function requestableEntriesOf(catalogue){
 const groups=new Map(),singles=[];
 for(const song of catalogue.songs){
  if(!song.group?.trim()){singles.push({kind:'song',name:song.name,displayName:song.displayName,artist:song.artist,members:[]});continue;}
  let group=groups.get(song.group);
  if(!group){group={kind:'group',name:song.group,displayName:song.group,artist:'',members:[]};groups.set(song.group,group);}
  group.members.push(song);
 }
 // Exact data-key selectors cannot distinguish a standalone song from a same-named group.
 const conflict=singles.find(song=>groups.has(song.name));
 if(conflict)throw Error('A sequence group and an individual song share the name “'+conflict.name+'”. They cannot be marked separately. Check their names in RF and export a fresh CSV.');
 return [...groups.values(),...singles];
}
export function entryMatches(entry,query){
 const q=String(query).trim().toLocaleLowerCase();
 if(!q)return true;
 return [entry.name,entry.displayName,entry.artist,...entry.members.flatMap(song=>[song.name,song.displayName,song.artist])].some(value=>String(value||'').toLocaleLowerCase().includes(q));
}
const plural=(n,word)=>n+' '+word+(n===1?'':'s');
export function entryCounts(entries){
 const groups=entries.filter(entry=>entry.kind==='group').length;
 return {groups,songs:entries.length-groups};
}
export function describeEntries(entries){
 const {groups,songs}=entryCounts(entries);
 return groups?[plural(songs,'song'),plural(groups,'group')].join(' · '):plural(songs,'song');
}
export function describeSelection(entries,names){
 const selected=new Set(names);
 const found=entries.filter(entry=>selected.has(entry.name));
 const {groups,songs}=entryCounts(found),missing=selected.size-found.length;
 const parts=[];
 if(songs)parts.push(plural(songs,'song'));
 if(groups)parts.push(plural(groups,'group'));
 if(missing)parts.push(plural(missing,'previous entry').replace('entrys','entries'));
 return parts.join(' and ')||'0 songs';
}
