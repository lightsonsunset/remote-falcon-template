import {parseCatalogue} from '../src/catalogue.js';
import {inspectViewer,updateViewer,LIMIT,MAX_HTML} from '../src/new-badge-tool.js';
const $=id=>document.getElementById(id);
let source='',viewer=null,catalogue=null,selected=new Set(),style='badge',output='',viewerFilename='viewer.html',viewerRead=0,csvRead=0;
const status=(id,message,error=false)=>{const node=$(id);node.textContent=message;node.classList.toggle('error',error);};
const element=(tag,cls,text)=>{const node=document.createElement(tag);if(cls)node.className=cls;if(text!==undefined)node.textContent=text;return node;};
function refreshOutput(){
 output='';$('download').disabled=true;$('copy').disabled=true;$('manual').hidden=true;$('result-code').value='';status('action-status','');
 if(!viewer||!catalogue){status('output-status','Add valid viewer code and a song CSV to continue.');return;}
 if(!selected.size&&!viewer.names.length){status('output-status','Select at least one new song.');return;}
 try{output=updateViewer(source,[...selected],style);$('download').disabled=false;$('copy').disabled=false;$('result-code').value=output;$('manual').hidden=false;
 status('output-status',selected.size?selected.size+' '+(selected.size===1?'song':'songs')+' marked NEW · '+(style==='badge'?'Badge':'Sash')+'. Ready to export.':'All badges previously added by this tool will be removed.');
 }catch(err){status('output-status',err.message,true);}
}
function refreshSelection(){
 $('selection').hidden=!catalogue;$('clear-csv').disabled=!catalogue;
 if(!catalogue){refreshOutput();return;}
 const imported=new Set(catalogue.songs.map(song=>song.name)),missing=[...selected].filter(name=>!imported.has(name));
 $('missing').hidden=!missing.length;$('missing-text').textContent=missing.length+' previously selected '+(missing.length===1?'song is':'songs are')+' not in this CSV. They will stay marked unless you remove them.';
 $('selection-count').textContent=selected.size+' selected · '+catalogue.songs.length+' songs';
 $('clear-selection').disabled=!selected.size;
 refreshOutput();
}
function renderSongs(){
 const list=$('song-list');list.replaceChildren();
 if(!catalogue){refreshSelection();return;}
 const query=$('search').value.trim().toLocaleLowerCase();
 const matches=catalogue.songs.filter(song=>[song.displayName,song.artist,song.name].some(s=>s.toLocaleLowerCase().includes(query)));
 const fragment=document.createDocumentFragment();
 for(const song of matches){
  const row=element('label','song-row'),checkbox=element('input');checkbox.type='checkbox';checkbox.checked=selected.has(song.name);
  const copy=element('span','song-copy'),title=element('strong','',song.displayName||song.name);
  copy.append(title);
  if(song.artist)copy.append(element('small','',song.artist));
  if(song.displayName&&song.displayName!==song.name)copy.append(element('small','',song.name));
  const marker=element('span','song-list-badge','NEW');marker.setAttribute('aria-hidden','true');
  checkbox.addEventListener('change',()=>{
   if(checkbox.checked&&selected.size>=LIMIT){checkbox.checked=false;$('selection-error').hidden=false;status('selection-error','Choose up to '+LIMIT+' songs.',true);return;}
   if(checkbox.checked)selected.add(song.name);else selected.delete(song.name);
   $('selection-error').hidden=true;refreshSelection();
  });
  row.append(checkbox,copy,marker);fragment.append(row);
 }
 list.append(fragment);$('song-empty').hidden=!!matches.length;refreshSelection();
}
function syncStyle(){for(const control of document.querySelectorAll('input[name="style"]'))control.checked=control.value===style;}
function loadViewer(text,filename='viewer.html'){
 source=text;viewer=null;viewerFilename=filename;$('viewer-warnings').hidden=true;$('viewer-warnings').replaceChildren();
 try{
  viewer=inspectViewer(text);selected=new Set(viewer.names);style=viewer.style;syncStyle();
  status('viewer-status',viewer.names.length?'Viewer loaded · '+viewer.names.length+' previous NEW selections restored.':'Viewer code loaded.');
  if(viewer.warnings.length){$('viewer-warnings').hidden=false;for(const warning of viewer.warnings)$('viewer-warnings').append(element('p','',warning));}
 }catch(err){status('viewer-status',text.trim()?err.message:'No viewer code added yet.',!!text.trim());}
 renderSongs();
}
$('viewer-code').addEventListener('input',()=>{++viewerRead;loadViewer($('viewer-code').value);});
$('viewer-file').addEventListener('change',async()=>{
 const file=$('viewer-file').files[0];$('viewer-file').value='';if(!file)return;const request=++viewerRead;
 try{if(file.size>MAX_HTML)throw Error('Choose a viewer file smaller than 5 MB.');const text=await file.text();if(request!==viewerRead)return;$('viewer-code').value=text;loadViewer(text,file.name);}
 catch(err){if(request===viewerRead){status('viewer-status',err.message,true);}}
});
$('clear-viewer').addEventListener('click',()=>{++viewerRead;$('viewer-code').value='';source='';viewer=null;selected.clear();style='badge';syncStyle();loadViewer('');});
$('csv-file').addEventListener('change',async()=>{
 const file=$('csv-file').files[0];$('csv-file').value='';if(!file)return;const request=++csvRead;
 try{if(file.size>2000000)throw Error('Choose an RF CSV export smaller than 2 MB.');const text=await file.text();if(request!==csvRead)return;const next=parseCatalogue(text,file.name);catalogue=next;$('search').value='';status('csv-status',next.songs.length+' songs loaded from '+next.filename+'.');renderSongs();}
 catch(err){if(request===csvRead)status('csv-status',err.message+(catalogue?' Previous CSV retained.':''),true);}
});
$('clear-csv').addEventListener('click',()=>{++csvRead;catalogue=null;selected=new Set(viewer?.names||[]);$('search').value='';status('csv-status','No song CSV added yet.');renderSongs();});
$('clear-selection').addEventListener('click',()=>{selected.clear();$('selection-error').hidden=true;renderSongs();});
$('clear-missing').addEventListener('click',()=>{const names=new Set(catalogue.songs.map(song=>song.name));selected=new Set([...selected].filter(name=>names.has(name)));renderSongs();});
$('search').addEventListener('input',renderSongs);
for(const control of document.querySelectorAll('input[name="style"]'))control.addEventListener('change',()=>{if(control.checked){style=control.value;refreshOutput();}});
$('download').addEventListener('click',()=>{
 if(!output)return;
 const name=viewerFilename.replace(/\.(?:html?|txt)$/i,'').replace(/-new-badges$/i,'').replace(/[^a-z0-9 _.-]/gi,'-').slice(0,100)||'viewer';
 const url=URL.createObjectURL(new Blob([output],{type:'text/html;charset=utf-8'})),link=document.createElement('a');link.href=url;link.download=name+'-new-badges.html';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);status('action-status','Download requested. Test the updated HTML in a new RF viewer page.');
});
$('copy').addEventListener('click',async()=>{
 if(!output)return;const snapshot=output;
 try{await navigator.clipboard.writeText(snapshot);if(output===snapshot)status('action-status','HTML copied. Paste it into a separate RF viewer draft.');}
 catch{if(output===snapshot){$('manual').open=true;$('result-code').focus();$('result-code').select();status('action-status','Clipboard access unavailable. Select and copy the generated HTML manually, or download it.');}}
});
refreshOutput();
