// Navigation depends on validated in-memory inputs, not on which steps were opened.
export function journeyAccess({viewerReady=false,catalogueReady=false,selectedCount=0,hasGroups=false,previousCount=0,outputReady=false,viewerLoading=false,csvLoading=false,outputError=''}={}){
  const blockers=[
    viewerLoading?'Reading your viewer file…':!viewerReady?'Add valid viewer HTML to continue.':'',
    csvLoading?'Reading your song CSV…':!catalogueReady?'Import your song CSV to continue.':!selectedCount&&!previousCount?(hasGroups?'Select at least one song or group to mark NEW.':'Select at least one song to mark NEW.'):'',
    !outputReady?(outputError||'Updated HTML could not be generated. Check your earlier steps.'):''
  ];
  const first=blockers.findIndex(Boolean);
  return {lastReachable:first===-1?4:first+1,blockers};
}
export function canNavigate(target,current,furthest,access){
  return Number.isInteger(target)&&target>=1&&target<=4&&target<=access.lastReachable&&target<=Math.max(furthest,current+1);
}
