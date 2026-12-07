// Category selection is an editor shortcut only. The exported viewer still targets
// exact requestable names, not categories or category order.
export function categoryChoicesOf(catalogue,entries){
 const categories=new Map(),songs=new Map();
 for(const song of catalogue.songs){
  songs.set(song.name,song);
  if(song.category&&!categories.has(song.category))categories.set(song.category,[]);
 }
 for(const entry of entries){
  const members=entry.kind==='group'?entry.members:[songs.get(entry.name)];
  const category=members[0]?.category;
  if(category&&members.every(member=>member?.category===category)&&categories.has(category))categories.get(category).push(entry);
 }
 return [...categories].map(([name,eligible])=>({name,eligible}));
}
// Preserve all existing choices; never silently truncate a bulk selection.
export function addCategorySelection(selected,eligible,limit){
 const next=new Set(selected);
 for(const entry of eligible)next.add(entry.name);
 return next.size>limit?null:next;
}
