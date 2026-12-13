// Standalone editor-only helper. GPL-3.0-only. No uploaded HTML is executed.
const ID="los-new-badge-tool",MARK="LOS NEW BADGE TOOL v1 ",MARK_COLOUR="LOS NEW BADGE TOOL v2 ",MARK_DYNAMIC="LOS NEW BADGE TOOL v3 ",MARK_ARTWORK="LOS NEW BADGE TOOL v4 ",MARK_NATIVE="LOS NEW BADGE TOOL v5 ",MARK_HIDDEN="LOS NEW BADGE TOOL v6 ",LIMIT=200,MAX_HTML=5000000;
const DEFAULT_COLOUR="#f9d66b";
const COLOUR_PRESETS=Object.freeze([
 Object.freeze({name:"Gold",value:DEFAULT_COLOUR}),
 Object.freeze({name:"Red",value:"#b91c2c"}),
 Object.freeze({name:"Green",value:"#187c58"}),
 Object.freeze({name:"Blue",value:"#2563b9"}),
 Object.freeze({name:"Purple",value:"#753eb5"}),
 Object.freeze({name:"White",value:"#ffffff"})
]);
function normaliseColour(value){
 if(typeof value!=="string"||value.length!==7||!/^#[0-9a-f]{6}$/i.test(value))throw Error("Choose a valid six-digit hex colour.");
 return value.toLowerCase();
}
function badgeTextColour(value){
 const colour=normaliseColour(value);
 // Retain the exact legacy gold lettering for existing exports.
 if(colour===DEFAULT_COLOUR)return "#241a06";
 // Select black or white using WCAG relative luminance and contrast.
 const channels=[1,3,5].map(i=>parseInt(colour.slice(i,i+2),16)/255)
  .map(v=>v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4);
 const luminance=0.2126*channels[0]+0.7152*channels[1]+0.0722*channels[2];
 return (luminance+0.05)/0.05>=1.05/(luminance+0.05)?"#000000":"#ffffff";
}
function validateChoices(names,style){
 if(!["badge","sash"].includes(style))throw Error("Choose Badge or Sash.");
 if(!Array.isArray(names)||names.length>LIMIT||new Set(names).size!==names.length||names.some(n=>typeof n!=="string"||!n.trim()||n.length>4000||n.includes("\0")))throw Error("Choose up to 200 unique, non-empty RF sequence names.");
}

function escapeName(name){
 // Hex escapes protect CSS strings and prevent a sequence name closing the HTML style tag.
 return name.replace(/["\\<>\u0000-\u001f\u007f]/g,c=>"\\"+c.codePointAt(0).toString(16)+" ");
}

function badgeCSS(names,style,colour=DEFAULT_COLOUR){
 return markerCSS(names,style,colour,false);
}

function markerCSS(names,style,colour,votingOnly){
 validateChoices(names,style);
 colour=normaliseColour(colour);
 if(!names.length)return "";
 const selector=(votingOnly?".cell-vote-playlist":":is(.jukebox-list,.cell-vote-playlist)")+":is("+names.map(n=>'[data-key="'+escapeName(n)+'"]').join(",\n  ")+")";
 const shared="all:revert!important;content:\"NEW\"!important;box-sizing:border-box!important;display:inline-block!important;background:"+colour+"!important;color:"+badgeTextColour(colour)+"!important;font-family:inherit!important;font-size:.72rem!important;font-weight:800!important;line-height:1.4!important;letter-spacing:.04em!important;text-align:center!important;white-space:nowrap!important;pointer-events:none!important;";
 if(style==="badge")return selector+"::after {\n  "+shared+"\n  position:static!important;transform:none!important;width:max-content!important;max-width:100%!important;border-radius:999px!important;padding:.18rem .5rem!important;margin:.25rem 0 .15rem .45rem!important;grid-column:1 / -1!important;justify-self:start!important;align-self:center!important;flex:none!important;\n}";
 return selector+" {\n  position:relative!important;overflow:hidden!important;box-sizing:border-box!important;padding-inline-end:4.25rem!important;\n}\n"+selector+"::after {\n  "+shared+"\n  position:absolute!important;top:.75rem!important;right:-1.85rem!important;width:6.2rem!important;padding:.15rem 0!important;transform:rotate(45deg)!important;border-radius:0!important;box-shadow:0 1px 4px #0003!important;\n}";
}

// Dynamic Menu uses a non-wrapping flex row with hidden overflow in Voting mode.
// Apply a narrow-screen repair only to exact selected keys in the music tab.
function dynamicVotingCSS(names,style){
 const selector=".content__body.tab-green .cell-vote-playlist:is("+names.map(n=>'[data-key="'+escapeName(n)+'"]').join(",\n  ")+")";
 return "@media (max-width:480px) {\n"+selector+" {\n  flex-wrap:wrap!important;min-width:0!important;overflow-wrap:anywhere!important;"+(style==="sash"?"min-block-size:4.5rem!important;":"")+"\n}\n"+selector+" .cell-vote-playlist-artist {\n  min-width:0!important;max-width:100%!important;overflow-wrap:anywhere!important;\n}\n"+selector+" img {\n  flex-shrink:0!important;\n}\n}";
}

function hasDynamicVotingLayout(styles){
 return styles.some(({content})=>/\.rf_menu__item\b/.test(content)&&/\.content__body\b/.test(content)&&/\.cell-vote-playlist\s*\{[^{}]*\bdisplay\s*:\s*flex\b/i.test(content));
}

// Red & White and On Air render natural-size artwork outside the Jukebox row.
// Match their stock list declarations conservatively, and never claim an already
// used ::before slot. Modified or unfamiliar layouts retain the existing output.
function hasArtworkSashLayout(styles){
 const css=styles.map(s=>s.content).join("\n").replace(/\/\*[\s\S]*?\*\//g,"");
 if(/::?before\b/i.test(css))return false;
 const compact=css.replace(/\s+/g,"").toLowerCase();
 const list=compact.includes("#playlists_container{margin:auto;width:90%;");
 const red=compact.includes(".jukebox-list{width:100%;font-size:24px;border:none;cursor:pointer;}")&&compact.includes("font-family:'poppins';");
 const air=compact.includes(".jukebox-list{width:100%;font-size:24px;border:solidwhite;cursor:pointer;font-family:'rocksalt',cursive;font-weight:bold;border-width:2px2px1px2px;}");
 return list&&(red||air);
}

function artworkSashCSS(names,colour){
 // Keep the original Voting rules and the same reserved text space. Omit the
 // Jukebox overflow override; the gradient square and rotated text both fit
 // inside the row, even without a cover. No external assets or JS are needed.
 const voting=markerCSS(names,"sash",colour,true);
 const selector=".jukebox-list:is("+names.map(n=>'[data-key="'+escapeName(n)+'"]').join(",\n  ")+")";
 const shape="all:revert!important;content:\"\"!important;box-sizing:border-box!important;display:block!important;position:absolute!important;top:0!important;right:0!important;width:3.4rem!important;height:3.4rem!important;background:linear-gradient(45deg,transparent 50%,"+colour+" 50%,"+colour+" 76%,transparent 76%)!important;pointer-events:none!important;z-index:1!important;";
 const label="all:revert!important;content:\"NEW\"!important;box-sizing:border-box!important;display:block!important;position:absolute!important;top:.69rem!important;right:.115rem!important;width:2.25rem!important;height:1.1rem!important;line-height:1.1rem!important;transform:rotate(45deg)!important;transform-origin:center!important;text-align:center!important;white-space:nowrap!important;font-family:inherit!important;font-size:.72rem!important;font-weight:800!important;letter-spacing:.04em!important;background:transparent!important;color:"+badgeTextColour(colour)+"!important;pointer-events:none!important;z-index:2!important;";
 return voting+"\n"+selector+" {\n  position:relative!important;box-sizing:border-box!important;padding-inline-end:4.25rem!important;min-height:calc(3.4rem + 4px)!important;\n}\n"+selector+"::before {\n  "+shape+"\n}\n"+selector+"::after {\n  "+label+"\n}";
}

// Reviewed stock song-row CSS from the five compatible RF templates. The
// fingerprint covers the row, artwork, artist, native label and vote-cell
// rules, not theme settings, header content or template display names. It is
// a conservative recognition aid, not a security check or a full CSS parser.
const NATIVE_BADGE_PROFILES=Object.freeze({
 cc:Object.freeze({signature:"2868:48d68bb2",reserve:58,right:4,size:10,padding:"3px 9px",radius:"999px",font:"inherit"}),
 sn:Object.freeze({signature:"2810:0c8d11bd",reserve:58,right:4,size:11,padding:"2px 8px",radius:"8px",font:"'Nunito',sans-serif"}),
 sb:Object.freeze({signature:"2628:a88c0bee",reserve:58,right:4,size:10,padding:"3px 9px",radius:"999px",font:"inherit"}),
 pp:Object.freeze({signature:"2836:e17b87ba",reserve:58,right:4,size:10,padding:"3px 9px",radius:"999px",font:"inherit"}),
 wb:Object.freeze({signature:"2681:42ff913b",reserve:62,right:10,size:10,padding:"3px 9px",radius:"999px",font:"inherit"})
});
function nativeRowSignature(css){
 const normalise=value=>value.trim().replace(/\s+/g," ").replace(/\s*([,:;])\s*/g,"$1");
 const parts=css.split(/([{}])/),rules=[];
 let depth=0;
 for(let i=1;i<parts.length;i+=2){
  if(parts[i]==="}"){depth--;continue;}
  const selector=parts[i-1];
  if(/\[\s*data-key\b/i.test(selector))return null;
  if(/\.(?:jukebox-list(?:-artist)?|cell-vote-playlist(?:-artist)?|cell-vote-row|cell-vote)(?![\w-])/.test(selector)){
   // Do not adapt a stock-looking rule inside a new conditional or nested rule.
   if(depth!==0||parts[i+2]!=="}")return null;
   rules.push(normalise(selector)+"{"+normalise(parts[i+1])+"}");
  }
  depth++;
 }
 if(depth!==0)return null;
 const text=rules.join("\n");
 let hash=2166136261;
 for(let i=0;i<text.length;i++)hash=Math.imul(hash^text.charCodeAt(i),16777619);
 return text.length+":"+(hash>>>0).toString(16).padStart(8,"0");
}
function recogniseNativeBadgeLayout(styles,wrappers){
 const css=styles.map(s=>s.content).join("\n").replace(/\/\*[\s\S]*?\*\//g,"");
 // The supported setting may be on or off. Changes to the native wording or
 // theme variables do not affect recognition. Unknown row CSS falls back.
 if(!/--new-badge-display\s*:\s*(?:inline-block|none)\s*;/.test(css)||!/--new-badge-text\s*:/.test(css))return null;
 const signature=nativeRowSignature(css);
 const matches=Object.keys(NATIVE_BADGE_PROFILES).filter(key=>wrappers.has(key)&&NATIVE_BADGE_PROFILES[key].signature===signature);
 return matches.length===1?matches[0]:null;
}
function nativeBadgeCSS(names,colour,profile){
 const {reserve,right,size,padding,radius,font}=NATIVE_BADGE_PROFILES[profile];
 const selector="."+profile+" :is(.jukebox-list,.cell-vote-playlist):is("+names.map(n=>'[data-key="'+escapeName(n)+'"]').join(",\n  ")+")";
 const marker="all:revert!important;content:\"NEW\"!important;box-sizing:border-box!important;display:inline-block!important;background:"+colour+"!important;color:"+badgeTextColour(colour)+"!important;font-family:"+font+"!important;font-size:"+size+"px!important;font-weight:900!important;line-height:1.25!important;letter-spacing:.06em!important;text-align:center!important;white-space:nowrap!important;pointer-events:none!important;";
 // Use native geometry in both modes, including selected later-category rows.
 // Keep artwork/fallback ::before, count cells and native unticked labels intact.
 return selector+" {\n  padding-right:"+reserve+"px!important;overflow-wrap:anywhere!important;\n}\n"+selector+"::after {\n  "+marker+"\n  position:absolute!important;right:"+right+"px!important;top:50%!important;transform:translateY(-50%)!important;width:max-content!important;border-radius:"+radius+"!important;padding:"+padding+"!important;margin:0!important;\n}";
}

function buildBlock(names,style,colour=DEFAULT_COLOUR,dynamicVoting=false,artworkSash=false,nativeBadge=null){
 colour=normaliseColour(colour);
 if(artworkSash&&(style!=="sash"||dynamicVoting))throw Error("Invalid artwork sash configuration.");
 if(nativeBadge!==null&&(typeof nativeBadge!=="string"||!Object.hasOwn(NATIVE_BADGE_PROFILES,nativeBadge)||style!=="badge"||dynamicVoting||artworkSash))throw Error("Invalid native badge configuration.");
 let css=names.length&&nativeBadge?nativeBadgeCSS(names,colour,nativeBadge):artworkSash&&names.length?artworkSashCSS(names,colour):badgeCSS(names,style,colour);
 if(!css)return "";
 // Keep v1–v4 builders byte-identical. v5 records the recognised badge profile.
 if(dynamicVoting)css+="\n"+dynamicVotingCSS(names,style);
 const legacy=!dynamicVoting&&!artworkSash&&!nativeBadge&&colour===DEFAULT_COLOUR,mark=nativeBadge?MARK_NATIVE:artworkSash?MARK_ARTWORK:dynamicVoting?MARK_DYNAMIC:legacy?MARK:MARK_COLOUR;
 const config=nativeBadge?{style,names,colour,profile:nativeBadge}:legacy?{style,names}:{style,names,colour};
 return '<style id="'+ID+'">\n/* '+mark+encodeURIComponent(JSON.stringify(config))+' */\n'+css+'\n</style>';
}

// Only offer suppression for the known layout with one unambiguous stock
// setting in a leading :root rule. The original declaration is never edited.
function nativeLabelState(styles,profile,inlineSetting){
 if(!profile||inlineSetting)return null;
 const css=styles.map(s=>s.content.replace(/\/\*[\s\S]*?\*\//g,""));
 if((css.join("\n").match(/--new-badge-display\s*:/g)||[]).length!==1)return null;
 for(const block of css){
  const root=/^\s*:root\s*\{([^{}]*)\}/.exec(block);
  const setting=root&&/(?:^|;)\s*--new-badge-display\s*:\s*(inline-block|none)\s*;/.exec(root[1]);
  if(setting)return setting[1]==="none"?"disabled":"enabled";
 }
 return null;
}

function buildHiddenBlock(names,style,colour,profile){
 validateChoices(names,style);
 colour=normaliseColour(colour);
 if(typeof profile!=="string"||!Object.hasOwn(NATIVE_BADGE_PROFILES,profile)||!names.length)throw Error("Invalid automatic-label configuration.");
 // Restrict the override to the recognised template's song rows. Its native
 // pseudo-element reads this variable; our selected markers set display
 // explicitly. No root setting, category, padding or other label is changed.
 const suppression="."+profile+" :is(.jukebox-list,.cell-vote-playlist) {\n  --new-badge-display:none!important;\n}";
 const css=style==="badge"?nativeBadgeCSS(names,colour,profile):badgeCSS(names,style,colour);
 const config={style,names,colour,profile};
 return '<style id="'+ID+'">\n/* '+MARK_HIDDEN+encodeURIComponent(JSON.stringify(config))+' */\n'+suppression+'\n'+css+'\n</style>';
}

function scanHTML(html){
 // Never parse uploaded HTML into a browser document or load its resources.
 const tokens=/<!--[\s\S]*?-->|<![^>]*>|<\/?[A-Za-z][\w:-]*(?:"[^"]*"|'[^']*'|[^'">])*?>/g;
 const raw=new Set(["script","style","textarea","title","xmp","iframe","noembed","noframes"]);
 const styles=[],heads=[],headOpen=[],htmlOpen=[],htmlClose=[],wrappers=new Set();
 let last=0,hasPlaylist=false,inlineNativeSetting=false,m;
 const checkText=s=>{if(s.includes("<!--"))throw Error("An HTML comment is not closed.");if(/\{PLAYLISTS\}/i.test(s))hasPlaylist=true;};
 while((m=tokens.exec(html))){
  checkText(html.slice(last,m.index));
  last=tokens.lastIndex;
  if(m[0].startsWith("<!"))continue;
  const name=/^<\/?([A-Za-z][\w:-]*)/.exec(m[0])[1].toLowerCase();
  const close=m[0].startsWith("</");
  if(!close){
   const inline=/\sstyle\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(m[0]);
   if(inline&&/--new-badge-display\s*:/.test(inline[1]??inline[2]??inline[3]))inlineNativeSetting=true;
  }
  if(!close&&name==="div"){
   const attr=/\sclass\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(m[0]);
   if(attr)for(const token of (attr[1]??attr[2]??attr[3]).split(/\s+/))if(Object.hasOwn(NATIVE_BADGE_PROFILES,token))wrappers.add(token);
  }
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
 return {styles,wrappers,hasPlaylist,inlineNativeSetting,insertion:heads[0]??htmlClose[0]??html.length};
}

function inspectViewer(html){
 if(typeof html!=="string"||!html.trim()||html.length>MAX_HTML)throw Error("Paste or upload a viewer page smaller than 5 MB.");
 const parsed=scanHTML(html);
 if(!parsed.hasPlaylist)throw Error("This does not look like RF viewer code: the {PLAYLISTS} placeholder is missing. Copy the HTML from the RF Viewer Page editor, not the live page source.");
 const owned=parsed.styles.filter(s=>new RegExp("\\bid\\s*=\\s*(?:\""+ID+"\"|'"+ID+"'|"+ID+"(?=\\s|>))","i").test(s.tag)||s.content.includes("/* "+MARK)||s.content.includes("/* "+MARK_COLOUR)||s.content.includes("/* "+MARK_DYNAMIC)||s.content.includes("/* "+MARK_ARTWORK)||s.content.includes("/* "+MARK_NATIVE)||s.content.includes("/* "+MARK_HIDDEN));
 if(owned.length>1)throw Error("More than one NEW Badge Tool block was found. Restore an unmodified copy before continuing.");
 let original=html,names=[],style="badge",colour=DEFAULT_COLOUR,hiddenProfile=null;
 if(owned.length){
  const s=owned[0];
  try{
   const meta=/\/\* LOS NEW BADGE TOOL (v1|v2|v3|v4|v5|v6) ([^\s]+) \*\//.exec(s.content);
   if(!meta)throw Error();
   const config=JSON.parse(decodeURIComponent(meta[2]));
   validateChoices(config.names,config.style);
   const restoredColour=meta[1]==="v1"?DEFAULT_COLOUR:normaliseColour(config.colour);
   const expected=meta[1]==="v6"?buildHiddenBlock(config.names,config.style,restoredColour,config.profile):buildBlock(config.names,config.style,restoredColour,meta[1]==="v3",meta[1]==="v4",meta[1]==="v5"?config.profile:null);
   if(!config.names.length||html.slice(s.start,s.end).replace(/\r\n/g,"\n")!==expected)throw Error();
   if(meta[1]==="v6")hiddenProfile=config.profile;
   names=config.names;style=config.style;colour=restoredColour;original=html.slice(0,s.start)+html.slice(s.end);
  }catch{throw Error("The existing NEW Badge Tool block has been edited or is not recognised. Use an unmodified tool export or your original viewer code.");}
 }
 const base=scanHTML(original);
 const nativeBadge=recogniseNativeBadgeLayout(base.styles,base.wrappers);
 const dynamicVoting=hasDynamicVotingLayout(base.styles);
 const artworkSash=hasArtworkSashLayout(base.styles);
 const nativeLabels=dynamicVoting||artworkSash?null:nativeLabelState(base.styles,nativeBadge,base.inlineNativeSetting);
 const hideNative=hiddenProfile!==null&&hiddenProfile===nativeBadge&&nativeLabels==="enabled";
 const warnings=[];
 if(base.styles.some(s=>/(?:jukebox-list|cell-vote-playlist)[^{}]{0,1000}::after\b/i.test(s.content)))warnings.push("This viewer already styles song-card labels. The NEW treatment uses the same CSS label slot and may override an existing decoration on selected songs. Check both music modes in an RF draft.");
 if(!nativeLabels&&base.styles.some(s=>/--new-badge-display\s*:/i.test(s.content)))warnings.push("This template has its own category-based NEW labels. They remain unchanged on unselected songs; this tool only manages the songs you tick. Check your original template settings if you want to turn those labels off.");
 if(base.styles.some(s=>/NEW SONG ASSIGNMENTS|MOVING HEADS ASSIGNMENTS/i.test(s.content)))warnings.push("Existing template badges and category filters are not managed by this tool. Use your template customiser to change those settings.");
 if(hiddenProfile!==null&&!hideNative&&nativeLabels!=="disabled")warnings.push("This viewer's previous automatic-label override cannot be safely reapplied. Exporting will preserve the original template settings.");
 return {original,names,style,colour,warnings,insertion:base.insertion,dynamicVoting,artworkSash,nativeBadge,nativeLabels,hideNative};
}

function updateViewer(html,names,style,colour=DEFAULT_COLOUR,hideNative=false){
 validateChoices(names,style);
 colour=normaliseColour(colour);
 if(typeof hideNative!=="boolean")throw Error("Choose how to manage automatic labels.");
 const {original,insertion,dynamicVoting,artworkSash,nativeBadge,nativeLabels}=inspectViewer(html);
 if(names.length&&hideNative&&nativeLabels!=="enabled")throw Error("Automatic labels cannot be safely hidden for this viewer.");
 const block=names.length&&hideNative?buildHiddenBlock(names,style,colour,nativeBadge):buildBlock(names,style,colour,dynamicVoting,!dynamicVoting&&artworkSash&&style==="sash",!dynamicVoting&&style==="badge"?nativeBadge:null);
 const result=original.slice(0,insertion)+block+original.slice(insertion);
 if(result.length>MAX_HTML)throw Error("The updated viewer is larger than 5 MB.");
 return result;
}
export {LIMIT, MAX_HTML, DEFAULT_COLOUR, COLOUR_PRESETS, normaliseColour, badgeTextColour, badgeCSS, inspectViewer, updateViewer};
