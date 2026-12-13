import {parseCatalogue} from '../src/catalogue.js';
import {requestableEntriesOf,entryMatches,entryCounts,describeEntries,describeSelection} from '../src/requestable-entries.js';
import {journeyAccess,canNavigate} from './journey.js';
import {categoryChoicesOf,addCategorySelection} from './category-selection.js';
import {mountBadgeUsage} from './usage.js';
import {inspectViewer,updateViewer,LIMIT,MAX_HTML,DEFAULT_COLOUR,COLOUR_PRESETS,normaliseColour,badgeTextColour} from '../src/new-badge-tool.js?v=3';
const $=id=>document.getElementById(id);
let source='',viewer=null,catalogue=null,entries=[],selected=new Set(),style='badge',colour=DEFAULT_COLOUR,output='',viewerFilename='viewer.html',viewerRead=0,csvRead=0;
let activeStep=1,furthestStep=1,viewerLoading=false,csvLoading=false,outputError='';
let outputRevision=0,hideNative=false;
const usage=mountBadgeUsage();
let categoryRows=[];
const visibleCheckboxes=new Map();
const status=(id,message,error=false)=>{const node=$(id);node.textContent=message;node.classList.toggle('error',error);};
const element=(tag,cls,text)=>{const node=document.createElement(tag);if(cls)node.className=cls;if(text!==undefined)node.textContent=text;return node;};
function access(){return journeyAccess({viewerReady:!!viewer,catalogueReady:!!catalogue,selectedCount:selected.size,hasGroups:entryCounts(entries).groups>0,previousCount:viewer?.names.length||0,outputReady:!!output,viewerLoading,csvLoading,outputError});}
function refreshJourney(){
 const state=access();
 if(activeStep>state.lastReachable)activeStep=state.lastReachable;
 for(const panel of document.querySelectorAll('[data-step]'))panel.hidden=Number(panel.dataset.step)!==activeStep;
 for(const button of document.querySelectorAll('[data-go-step]')){
  const step=Number(button.dataset.goStep),current=step===activeStep;
  button.disabled=current||step>furthestStep||step>state.lastReachable;
  if(current)button.setAttribute('aria-current','step');else button.removeAttribute('aria-current');
  button.classList.toggle('is-complete',!current&&step<furthestStep&&step<state.lastReachable);
 }
 $('step-position').textContent='Step '+activeStep+' of 4';
 $('journey-actions').hidden=false;$('step-back').hidden=activeStep===1;
 const next=$('step-next');next.hidden=activeStep===4;next.disabled=activeStep===4||!!state.blockers[activeStep-1];
 next.textContent=activeStep===3?'Review & export →':'Next →';
 const help=$('step-help');help.textContent=activeStep<4?(state.blockers[activeStep-1]||(activeStep===2&&!selected.size&&viewer?.names.length?'Continue to remove this tool’s previous NEW badges.':'')):'';
 help.classList.toggle('error',activeStep===3&&!!outputError);
}
function goToStep(target){
 if(!canNavigate(target,activeStep,furthestStep,access())||target===activeStep)return;
 activeStep=target;furthestStep=Math.max(furthestStep,target);refreshJourney();
 if(activeStep===4&&output)usage.reached();
 const heading=document.querySelector('[data-step="'+target+'"] h2');
 heading?.focus({preventScroll:true});window.scrollTo({top:0,behavior:'auto'});
}
function refreshOutput(){
 const previousOutput=output;
 output='';outputError='';
 try{$('download').disabled=true;$('copy').disabled=true;$('manual').hidden=true;$('result-code').value='';$('native-label-summary').hidden=true;status('action-status','');
 if(!viewer||!catalogue){status('output-status','Add valid viewer code and a song CSV to continue.');return;}
 if(!selected.size&&!viewer.names.length){status('output-status','Select at least one new song.');return;}
 try{output=updateViewer(source,[...selected],style,colour,hideNative);if(output!==previousOutput)outputRevision++;$('download').disabled=false;$('copy').disabled=false;$('result-code').value=output;$('manual').hidden=false;
 status('output-status',selected.size?describeSelection(entries,selected)+' marked NEW using '+(style==='badge'?'Badge':'Sash')+'. Ready to export.':'All badges previously added by this tool will be removed.');
 if(viewer.nativeLabels){
  $('native-label-summary').hidden=false;
  $('native-label-summary').textContent='Template automatic labels: '+(!selected.size?'original behaviour restored.':viewer.nativeLabels==='disabled'?'already disabled.':hideNative?'hidden.':'preserved.');
 }
 }catch(err){outputError=err.message;status('output-status',err.message,true);}
 }finally{refreshJourney();}
}
function clearCategoryStatus(){
 const node=$('category-selection-status');node.hidden=true;status('category-selection-status','');
}
function refreshCategoryChoices(){
 for(const {choice,count,button} of categoryRows){
  const total=choice.eligible.length,chosen=choice.eligible.filter(entry=>selected.has(entry.name)).length;
  count.textContent=total?describeEntries(choice.eligible)+' · '+chosen+' of '+total+' selected':'No eligible songs or groups';
  button.disabled=!total||chosen===total;
  button.textContent=total&&chosen===total?'All selected':'Select all';
  button.setAttribute('aria-label',button.textContent+' — '+choice.name);
 }
}
function renderCategoryChoices(){
 const section=$('category-selection'),container=$('category-options');
 container.replaceChildren();categoryRows=[];clearCategoryStatus();section.open=false;
 const choices=catalogue?categoryChoicesOf(catalogue,entries):[];
 section.hidden=!choices.length;
 $('category-group-help').hidden=!entryCounts(entries).groups;
 for(const choice of choices){
  const row=element('div','category-row'),label=element('div','category-label');
  const name=element('strong','',choice.name),count=element('small','');
  label.append(name,count);
  const button=element('button','category-select','Select all');button.type='button';
  button.addEventListener('click',()=>{
   if(!choice.eligible.length||choice.eligible.every(entry=>selected.has(entry.name)))return;
   const next=addCategorySelection(selected,choice.eligible,LIMIT);
   if(!next){
    status('category-selection-status','Selecting this whole category would exceed the '+LIMIT+' song or group limit. Your selections have not changed. Select fewer entries individually.',true);
    $('category-selection-status').hidden=false;return;
   }
   const added=next.size-selected.size;
   selected=next;
   // Update visible rows in place so search text, scroll and expanded groups are retained.
   for(const [key,checkbox] of visibleCheckboxes)checkbox.checked=selected.has(key);
   $('selection-error').hidden=true;refreshSelection();
   status('category-selection-status',added+' '+(added===1?'entry':'entries')+' selected from '+choice.name+'.');$('category-selection-status').hidden=false;
  });
  row.append(label,button);container.append(row);categoryRows.push({choice,count,button});
 }
 refreshCategoryChoices();
}
function refreshSelection(){
 $('selection').hidden=!catalogue;$('clear-csv').disabled=!catalogue;
 if(!catalogue){refreshOutput();return;}
 const imported=new Set(entries.map(entry=>entry.name)),missing=[...selected].filter(name=>!imported.has(name));
 $('missing').hidden=!missing.length;$('missing-text').textContent=missing.length+' previously selected '+(missing.length===1?'entry is':'entries are')+' no longer individually selectable in this CSV. '+(missing.length===1?'Its badge selector will':'Their badge selectors will')+' be kept unless you remove '+(missing.length===1?'it.':'them.');
 $('selection-count').textContent=selected.size+' selected · '+describeEntries(entries);
 $('group-help').hidden=!entryCounts(entries).groups;
 $('clear-selection').disabled=!selected.size;
 refreshCategoryChoices();refreshOutput();
}
function renderSongs(){
 const list=$('song-list');list.replaceChildren();visibleCheckboxes.clear();
 if(!catalogue){refreshSelection();return;}
 const query=$('search').value.trim().toLocaleLowerCase();
 const matches=entries.filter(entry=>entryMatches(entry,query));
 const fragment=document.createDocumentFragment();
 const hasGroups=entryCounts(entries).groups>0;
 let previousKind='';
 for(const song of matches){
  if(hasGroups&&song.kind!==previousKind){const heading=element('p','entry-heading',song.kind==='group'?'Sequence groups':'Individual songs');heading.setAttribute('role','heading');heading.setAttribute('aria-level','3');fragment.append(heading);previousKind=song.kind;}
  const row=element('label','song-row'),checkbox=element('input');checkbox.type='checkbox';checkbox.checked=selected.has(song.name);visibleCheckboxes.set(song.name,checkbox);
  const copy=element('span','song-copy'),title=element('strong','',song.displayName||song.name);
  copy.append(title);
  if(song.kind==='group'){const count=element('span','group-count',song.members.length+' '+(song.members.length===1?'song':'songs'));title.append(count);}
  else {if(song.artist)copy.append(element('small','',song.artist));if(song.displayName&&song.displayName!==song.name)copy.append(element('small','',song.name));}
  const marker=element('span','song-list-badge','NEW');marker.setAttribute('aria-hidden','true');
  checkbox.addEventListener('change',()=>{
   if(checkbox.checked&&selected.size>=LIMIT){checkbox.checked=false;$('selection-error').hidden=false;status('selection-error','Choose up to '+LIMIT+' songs or groups.',true);return;}
   if(checkbox.checked)selected.add(song.name);else selected.delete(song.name);
   $('selection-error').hidden=true;clearCategoryStatus();refreshSelection();
  });
  row.append(checkbox,copy,marker);
  if(song.kind==='group'){
   const wrapper=element('div','group-entry');const members=element('details','group-members');
   members.open=!!query;
   const summary=element('summary','','View songs');summary.setAttribute('aria-label','View songs in '+song.name);
   const names=element('ul','group-member-list');for(const member of song.members)names.append(element('li','',member.displayName||member.name));
   members.append(summary,names);wrapper.append(row,members);fragment.append(wrapper);
  }else fragment.append(row);
 }
 list.append(fragment);$('song-empty').hidden=!!matches.length;refreshSelection();
}
const colourButtons=[];
function syncColour(){
 const panel=$('style-panel');
 panel.style.setProperty('--badge-colour',colour);
 panel.style.setProperty('--badge-text',badgeTextColour(colour));
 $('custom-colour').value=colour;
 $('colour-value').textContent=colour.toUpperCase();
 for(const {button,value} of colourButtons)button.setAttribute('aria-pressed',String(value===colour));
}
function chooseColour(value){
 try{colour=normaliseColour(value);}catch{return;}
 syncColour();refreshOutput();
}
function mountColours(){
 const container=$('colour-presets');
 for(const {name,value} of COLOUR_PRESETS){
  const button=element('button','colour-preset');
  button.type='button';button.setAttribute('aria-label',name+' badge colour');
  const swatch=element('span','colour-swatch');swatch.setAttribute('aria-hidden','true');
  swatch.style.setProperty('--swatch',value);swatch.style.setProperty('--swatch-text',badgeTextColour(value));
  button.append(swatch,element('span','',name));container.append(button);
  button.addEventListener('click',()=>chooseColour(value));
  colourButtons.push({button,value});
 }
 // Keep the generated output in sync even if a browser only emits input.
 $('custom-colour').addEventListener('input',()=>chooseColour($('custom-colour').value));
 $('custom-colour').addEventListener('change',()=>chooseColour($('custom-colour').value));
 syncColour();
}
function syncStyle(){for(const control of document.querySelectorAll('input[name="style"]'))control.checked=control.value===style;syncColour();}
function syncNativeLabels(){
 const available=viewer?.nativeLabels==='enabled';
 $('native-label-choice').hidden=!available;
 $('native-label-disabled').hidden=viewer?.nativeLabels!=='disabled';
 $('native-label-keep').disabled=!available;$('native-label-hide').disabled=!available;
 $('native-label-keep').checked=!hideNative;$('native-label-hide').checked=hideNative;
}
function loadViewer(text,filename='viewer.html'){
 source=text;viewer=null;hideNative=false;viewerFilename=filename;clearCategoryStatus();$('viewer-warnings').hidden=true;$('viewer-warnings').replaceChildren();
 try{
  viewer=inspectViewer(text);selected=new Set(viewer.names);style=viewer.style;colour=viewer.colour;hideNative=viewer.hideNative;syncStyle();
  status('viewer-status',viewer.names.length?'Viewer loaded · '+viewer.names.length+' previous NEW selections restored.':'Viewer code loaded.');
  if(viewer.warnings.length){$('viewer-warnings').hidden=false;for(const warning of viewer.warnings)$('viewer-warnings').append(element('p','',warning));}
 }catch(err){status('viewer-status',text.trim()?err.message:'No viewer code added yet.',!!text.trim());}
 syncNativeLabels();renderSongs();
}
for(const [id,hidden] of [['native-label-keep',false],['native-label-hide',true]]){
 $(id).addEventListener('change',()=>{if(viewer?.nativeLabels==='enabled'&&$(id).checked){hideNative=hidden;syncNativeLabels();refreshOutput();}});
}
$('viewer-code').addEventListener('input',()=>{++viewerRead;viewerLoading=false;loadViewer($('viewer-code').value);});
$('viewer-file').addEventListener('change',async()=>{
 const file=$('viewer-file').files[0];$('viewer-file').value='';if(!file)return;const request=++viewerRead;viewerLoading=true;refreshJourney();
 try{if(file.size>MAX_HTML)throw Error('Choose a viewer file smaller than 5 MB.');const text=await file.text();if(request!==viewerRead)return;$('viewer-code').value=text;loadViewer(text,file.name);}
 catch(err){if(request===viewerRead){status('viewer-status',err.message+(viewer?' Previous viewer retained.':''),true);}}
 finally{if(request===viewerRead){viewerLoading=false;refreshJourney();}}
});
$('clear-viewer').addEventListener('click',()=>{++viewerRead;viewerLoading=false;$('viewer-code').value='';source='';viewer=null;selected.clear();style='badge';colour=DEFAULT_COLOUR;syncStyle();loadViewer('');});
$('csv-file').addEventListener('change',async()=>{
 const file=$('csv-file').files[0];$('csv-file').value='';if(!file)return;const request=++csvRead;csvLoading=true;refreshJourney();
 try{if(file.size>2000000)throw Error('Choose an RF CSV export smaller than 2 MB.');const text=await file.text();if(request!==csvRead)return;const next=parseCatalogue(text,file.name,{preserveGroupName:true});const nextEntries=requestableEntriesOf(next);catalogue=next;entries=nextEntries;renderCategoryChoices();$('search').value='';status('csv-status',describeEntries(entries)+' loaded from '+next.filename+'.');renderSongs();}
 catch(err){if(request===csvRead)status('csv-status',err.message+(catalogue?' Previous CSV retained.':''),true);}
 finally{if(request===csvRead){csvLoading=false;refreshJourney();}}
});
$('clear-csv').addEventListener('click',()=>{++csvRead;csvLoading=false;catalogue=null;entries=[];renderCategoryChoices();selected=new Set(viewer?.names||[]);$('search').value='';status('csv-status','No song CSV added yet.');renderSongs();});
$('clear-selection').addEventListener('click',()=>{selected.clear();$('selection-error').hidden=true;clearCategoryStatus();renderSongs();});
$('clear-missing').addEventListener('click',()=>{const names=new Set(entries.map(entry=>entry.name));selected=new Set([...selected].filter(name=>names.has(name)));clearCategoryStatus();renderSongs();});
$('search').addEventListener('input',renderSongs);
for(const control of document.querySelectorAll('input[name="style"]'))control.addEventListener('change',()=>{if(control.checked){style=control.value;refreshOutput();}});
$('download').addEventListener('click',()=>{
 if(!output)return;
 const name=viewerFilename.replace(/\.(?:html?|txt)$/i,'').replace(/-new-badges$/i,'').replace(/[^a-z0-9 _.-]/gi,'-').slice(0,100)||'viewer';
 const url=URL.createObjectURL(new Blob([output],{type:'text/html;charset=utf-8'})),link=document.createElement('a');link.href=url;link.download=name+'-new-badges.html';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);if(selected.size)usage.exported(style,outputRevision);status('action-status','Download requested. Test the updated HTML in a new RF viewer page.');
});
$('copy').addEventListener('click',async()=>{
 if(!output)return;const snapshot=output,snapshotRevision=outputRevision,snapshotStyle=style,hasBadges=selected.size>0;
 try{await navigator.clipboard.writeText(snapshot);if(hasBadges)usage.exported(snapshotStyle,snapshotRevision);if(output===snapshot)status('action-status','HTML copied. Paste it into a separate RF viewer draft.');}
 catch{if(output===snapshot){$('manual').open=true;$('result-code').focus();$('result-code').select();status('action-status','Clipboard access unavailable. Select and copy the generated HTML manually, or download it.');}}
});
$('step-back').addEventListener('click',()=>goToStep(activeStep-1));
$('step-next').addEventListener('click',()=>goToStep(activeStep+1));
for(const button of document.querySelectorAll('[data-go-step]'))button.addEventListener('click',()=>{const target=Number(button.dataset.goStep);if(target<=furthestStep)goToStep(target);});
mountColours();
syncNativeLabels();
refreshOutput();
