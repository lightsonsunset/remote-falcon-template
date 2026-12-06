// Standalone editor-only helper. GPL-3.0-only. No uploaded HTML is executed.
const ID="los-new-badge-tool",MARK="LOS NEW BADGE TOOL v1 ",LIMIT=200,MAX_HTML=5000000;
function validateChoices(names,style){
 if(!["badge","sash"].includes(style))throw Error("Choose Badge or Sash.");
 if(!Array.isArray(names)||names.length>LIMIT||new Set(names).size!==names.length||names.some(n=>typeof n!=="string"||!n.trim()||n.length>4000||n.includes("\0")))throw Error("Choose up to 200 unique, non-empty RF sequence names.");
}

function escapeName(name){
 // Hex escapes protect CSS strings and prevent a sequence name closing the HTML style tag.
 return name.replace(/["\\<>\u0000-\u001f\u007f]/g,c=>"\\"+c.codePointAt(0).toString(16)+" ");
}

function badgeCSS(names,style){
 validateChoices(names,style);
 if(!names.length)return "";
 const selector=":is(.jukebox-list,.cell-vote-playlist):is("+names.map(n=>'[data-key="'+escapeName(n)+'"]').join(",\n  ")+")";
 const shared="all:revert!important;content:\"NEW\"!important;box-sizing:border-box!important;display:inline-block!important;background:#f9d66b!important;color:#241a06!important;font-family:inherit!important;font-size:.72rem!important;font-weight:800!important;line-height:1.4!important;letter-spacing:.04em!important;text-align:center!important;white-space:nowrap!important;pointer-events:none!important;";
 if(style==="badge")return selector+"::after {\n  "+shared+"\n  position:static!important;transform:none!important;width:max-content!important;max-width:100%!important;border-radius:999px!important;padding:.18rem .5rem!important;margin:.25rem 0 .15rem .45rem!important;grid-column:1 / -1!important;justify-self:start!important;align-self:center!important;flex:none!important;\n}";
 return selector+" {\n  position:relative!important;overflow:hidden!important;box-sizing:border-box!important;padding-inline-end:4.25rem!important;\n}\n"+selector+"::after {\n  "+shared+"\n  position:absolute!important;top:.75rem!important;right:-1.85rem!important;width:6.2rem!important;padding:.15rem 0!important;transform:rotate(45deg)!important;border-radius:0!important;box-shadow:0 1px 4px #0003!important;\n}";
}

function buildBlock(names,style){
 const css=badgeCSS(names,style);
 if(!css)return "";
 return '<style id="'+ID+'">\n/* '+MARK+encodeURIComponent(JSON.stringify({style,names}))+' */\n'+css+'\n</style>';
}

function scanHTML(html){
 // Never parse uploaded HTML into a browser document or load its resources.
 const tokens=/<!--[\s\S]*?-->|<![^>]*>|<\/?[A-Za-z][\w:-]*(?:"[^"]*"|'[^']*'|[^'">])*?>/g;
 const raw=new Set(["script","style","textarea","title","xmp","iframe","noembed","noframes"]);
 const styles=[],heads=[],headOpen=[],htmlOpen=[],htmlClose=[];
 let last=0,hasPlaylist=false,m;
 const checkText=s=>{if(s.includes("<!--"))throw Error("An HTML comment is not closed.");if(/\{PLAYLISTS\}/i.test(s))hasPlaylist=true;};
 while((m=tokens.exec(html))){
  checkText(html.slice(last,m.index));
  last=tokens.lastIndex;
  if(m[0].startsWith("<!"))continue;
  const name=/^<\/?([A-Za-z][\w:-]*)/.exec(m[0])[1].toLowerCase();
  const close=m[0].startsWith("</");
  if(name==="head"){(close?heads:headOpen).push(m.index);}
  if(name==="html"){(close?htmlClose:htmlOpen).push(m.index);}
  if(!close&&raw.has(name)){
   const end=new RegExp("</"+name+"\\s*>","ig");end.lastIndex=last;
   const found=end.exec(html);
   if(!found)throw Error("The viewer contains an unclosed "+name+" element.");
   if(name==="style")styles.push({start:m.index,end:end.lastIndex,tag:m[0],content:html.slice(last,found.index)});
   last=tokens.lastIndex=end.lastIndex;
  }
 }
 checkText(html.slice(last));
 if(heads.length>1||headOpen.length>1||heads.length!==headOpen.length||(heads.length&&heads[0]<headOpen[0]))throw Error("The viewer has an incomplete or ambiguous head element.");
 if(htmlOpen.length>1||htmlClose.length>1||htmlClose.length>htmlOpen.length||(htmlClose.length&&htmlClose[0]<htmlOpen[0]))throw Error("The viewer has an incomplete or ambiguous HTML element.");
 return {styles,hasPlaylist,insertion:heads[0]??htmlClose[0]??html.length};
}

function inspectViewer(html){
 if(typeof html!=="string"||!html.trim()||html.length>MAX_HTML)throw Error("Paste or upload a viewer page smaller than 5 MB.");
 const parsed=scanHTML(html);
 if(!parsed.hasPlaylist)throw Error("This does not look like RF viewer code: the {PLAYLISTS} placeholder is missing. Copy the HTML from the RF Viewer Page editor, not the live page source.");
 const owned=parsed.styles.filter(s=>new RegExp("\\bid\\s*=\\s*(?:\""+ID+"\"|'"+ID+"'|"+ID+"(?=\\s|>))","i").test(s.tag)||s.content.includes("/* "+MARK));
 if(owned.length>1)throw Error("More than one NEW Badge Tool block was found. Restore an unmodified copy before continuing.");
 let original=html,names=[],style="badge";
 if(owned.length){
  const s=owned[0];
  try{
   const meta=/\/\* LOS NEW BADGE TOOL v1 ([^\s]+) \*\//.exec(s.content);
   if(!meta)throw Error();
   const config=JSON.parse(decodeURIComponent(meta[1]));
   validateChoices(config.names,config.style);
   if(!config.names.length||html.slice(s.start,s.end).replace(/\r\n/g,"\n")!==buildBlock(config.names,config.style))throw Error();
   names=config.names;style=config.style;original=html.slice(0,s.start)+html.slice(s.end);
  }catch{throw Error("The existing NEW Badge Tool block has been edited or is not recognised. Use an unmodified tool export or your original viewer code.");}
 }
 const base=scanHTML(original);
 const warnings=[];
 if(base.styles.some(s=>/(?:jukebox-list|cell-vote-playlist)[^{}]{0,1000}::after\b/i.test(s.content)))warnings.push("This viewer already styles song-card labels. The NEW treatment uses the same CSS label slot and may override an existing decoration on selected songs. Check both music modes in an RF draft.");
 if(base.styles.some(s=>/--new-badge-display\s*:/i.test(s.content)))warnings.push("This template has its own category-based NEW labels. They remain unchanged on unselected songs; this tool only manages the songs you tick. Check your original template settings if you want to turn those labels off.");
 if(base.styles.some(s=>/NEW SONG ASSIGNMENTS|MOVING HEADS ASSIGNMENTS/i.test(s.content)))warnings.push("Existing template badges and category filters are not managed by this tool. Use your template customiser to change those settings.");
 return {original,names,style,warnings,insertion:base.insertion};
}

function updateViewer(html,names,style){
 validateChoices(names,style);
 const {original,insertion}=inspectViewer(html);
 const block=buildBlock(names,style);
 const result=original.slice(0,insertion)+block+original.slice(insertion);
 if(result.length>MAX_HTML)throw Error("The updated viewer is larger than 5 MB.");
 return result;
}
export {LIMIT, MAX_HTML, badgeCSS, inspectViewer, updateViewer};
