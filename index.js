import { translationGlossary, translationScope, INPUT_STYLE } from './translation-voice.js';
import { buildVoicePanel } from './translation-voice-panel.js';
import {PromptNameTranslator,normalizePromptTranslation} from './prompt-localization.js';
import {normalizeLocalization,startReasoningLocalization,stopReasoningLocalization} from './localization.js';
import {UiTranslator,normalizeUiTranslation} from './ui-localization.js';
import {buildUiTranslationPanel} from './ui-localization-panel.js';
import {MessageTranslator,normalizeTranslation,normalizeGlossary,GLOSSARY_MAX,GLOSSARY_PRESET_MAX,normalizeGlossaryPresets,sameGlossaryText,encodeGlossaryPreset,decodeGlossaryPresets,INPUT_LANGUAGES,KOREAN_STYLE,CUSTOM_PROMPT_MAX,PROMPT_PRESET_MAX,normalizePromptPresets,samePromptText,encodePromptPreset,decodePromptPresets} from './translation.js';
import {Ghostwriter,normalizeGhostwrite} from './ghostwrite.js';
import {QrVault,normalizeQrVault} from './qr-vault.js';
import {Inventory} from './inventory.js';
import {MobileOptimizer,normalizeOptimization,OFFSCREEN_DISTANCE,clampDistance} from './optimization.js';
import {Avatars,normalizeAvatars,MAX_PER_OWNER} from './avatars.js';
import {Faces,normalizeFaces} from './faces.js';
import {ThemeImages,normalizeThemeImages} from './theme-images.js';
import {Gallery,normalizeGallery} from './gallery.js';
import {Weather,normalizeWeather} from './weather.js';
import {fxDiagRow} from './fx-diag.js';
import {confirmAsk,inputAsk,ask,pickAsk} from './dialogs.js';
import {SettingsWindow} from './settings-window.js';
import {CssDrawer,normalizeCssDrawer} from './css-drawer.js';
import {botKey,botLabel,normalizeBotThemes,lookOf,withLook,withBaseLook} from './bot-theme.js';
import {renameBot,renamePersona,renameChat,renameInMessages} from './renames.js';
import {buildBackupBox} from './backup.js';
import {Pages} from './pages.js';
import {Snippets,normalizeSnippets} from './snippets.js';
import {Names,normalizeNames} from './names.js';
import {syncMessageFooters,toggleBookmark,bookmarkIds} from './message-footer.js';
import {Standing,normalizeStanding} from './standing.js';
import {VN_THEMES,VN_PARTNER,photoPic} from './vn-stage.js';
import {pairOf} from './vn-pair.js';
import {openPlayer,closePlayer} from './vn-player.js';
import {buildVnPanel} from './vn-panel.js';
import {normalizeMsgButtons,scanButtons,syncMessageButtons,isFront,setFront,resetFront,syncEditRow} from './message-buttons.js';
import {syncTyping} from './typing.js';
import {normalizeTypingCards} from './typing-cards.js';
import {TypingCards} from './typing-panel.js';
import {subPanel} from './sub-panel.js';
import {BrowserTab,normalizeBrowserTab} from './browser-tab.js';
import {GRAD_PARTS,gradientTargets,gradientCss,resolveStop,weakestContrast,contrast,mixHex} from './gradient.js';
import {normalizeComposerButtons,scanComposerButtons,isComposerShown,setComposerShown,listMenuItems,isPinned,setPinned,syncComposerFit} from './composer-fit.js';
import {prefetchThemes} from './theme-css.js';
import {syncComposerIcons} from './composer-icons.js';
import {markDropcap} from './dropcap.js';
import {applyDesign,teardownDesign,setThemeHooks,displayedTheme,normalizeDesign,selectTheme,resetPalette,fontPreviewNode,THEMES,FONTS,FONT_GROUPS,PHOTO_SIZES,USER_FONT_MAX,normalizeUserFonts,setUserFonts,sanitizeFontFaceCode,userFontId,WEIGHT_STEPS,UNDERLINES,fontWeights,resolveWeight,emphasisOf,DIALOGUE_FOLLOW,followDialogue,MY_PALETTE_MAX,presetFromDesign,applyPreset,samePreset,MARKER_PCT_DEFAULT,MARKER_PCT_MIN,MARKER_PCT_MAX,encodePreset,planPresetImport,normalizeSavedPalettes} from './design.js';

// v1.9.2: 컬러 피커 옆에 색 코드(#RRGGBB) 입력칸을 붙인다. 코드로 넣으면 피커의 input 이벤트를 그대로 흘려 저장·미리보기가 같은 길을 탄다.
// 코드에서 input.value를 바꿔도(테마 전환 등) 입력칸이 따라오도록 이 피커의 value 설정만 감싼다.
const HEX_VALUE=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value');
function parseHex(t){const m=String(t||'').trim().replace(/^#/,'').match(/^([0-9a-f]{3}|[0-9a-f]{6})$/i);if(!m)return null;let h=m[1].toLowerCase();if(h.length===3)h=h.replace(/./g,c=>c+c);return '#'+h;}
function withHex(color,label){const box=el('span','ttk-color-pair');const hex=el('input','ttk-color-hex');hex.type='text';hex.maxLength=7;hex.spellcheck=false;hex.autocomplete='off';hex.placeholder='#RRGGBB';hex.setAttribute('aria-label',`${label} 색 코드`);
 Object.defineProperty(color,'value',{configurable:true,get(){return HEX_VALUE.get.call(this);},set(v){HEX_VALUE.set.call(this,v);if(document.activeElement!==hex)hex.value=HEX_VALUE.get.call(this);}});
 hex.value=HEX_VALUE.get.call(color);
 color.addEventListener('input',()=>{if(document.activeElement!==hex)hex.value=color.value;});
 hex.addEventListener('input',()=>{const v=parseHex(hex.value);hex.classList.toggle('ttk-color-hex-bad',!v&&hex.value.trim()!=='');if(v&&v!==color.value){HEX_VALUE.set.call(color,v);color.dispatchEvent(new Event('input',{bubbles:true}));}});
 hex.addEventListener('blur',()=>{hex.classList.remove('ttk-color-hex-bad');hex.value=color.value;});
 hex.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();hex.blur();}});
 hex.addEventListener('click',e=>e.preventDefault()); // label 안에서 눌러도 피커가 열리지 않게
 box.append(color,hex);return box;}

const KEY='darak';
const LEGACY_KEY='tavern_toolkit_independent'; // 이전 이름의 설정 키 — 첫 실행 때 한 번 옮겨 옵니다.
const VERSION = '1.29.5';
const SELF_FOLDER=decodeURIComponent(new URL(import.meta.url).pathname.split('/third-party/')[1]?.split('/')[0]||'');
const DEFAULT_MODULES={design:true,localization:true,translation:false,qr:false,inventory:false,ghostwrite:false,optimization:false,avatars:false,faces:false,themeImages:false,gallery:false,weather:false,cssDrawer:false,names:false,snippets:false,pages:false};
let settings,save,promptTranslator,uiTranslator,messageTranslator,ghostwriter,qrVault,inventory,optimizer,avatars,faces,themeImages,gallery,weather,cssDrawer,names,snippets,pages,typingCards,browserTab,standing,conflictToastShown=false,settingsWindow,committed,ctxRef,hold=false,pending=false,inWindow=false;
// v0.23: 확장 목록 제목의 작은 다락창(지붕 + 십자 창) 아이콘.
const ATTIC_SVG='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11 12 3.5 21 11"/><path d="M5.5 9v11.5h13V9"/><rect x="9" y="10.5" width="6" height="6" rx=".6"/><path d="M12 10.5v6M9 13.5h6"/></svg>';
const el=(tag,cls='',text='')=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n;};
const btn=(label,action,cls='')=>{const n=el('button',`ttk-button ${cls}`,label);n.type='button';n.addEventListener('click',action);return n;};
function merge(raw){const userFonts=normalizeUserFonts(raw?.userFonts);setUserFonts(userFonts);const modules={...DEFAULT_MODULES,...(raw?.modules||{})};const old=raw?.design||{};const migrated=old.theme==='midnight'?'nocturne':old.theme==='sage'?'studio':old.theme;return {modules,userFonts,design:normalizeDesign({...old,theme:migrated}),localization:normalizeLocalization(raw?.localization),promptTranslation:normalizePromptTranslation(raw?.promptTranslation),uiTranslation:normalizeUiTranslation(raw?.uiTranslation),translation:normalizeTranslation(raw?.translation),glossary:normalizeGlossary(raw?.glossary),glossaryPresets:normalizeGlossaryPresets(raw?.glossaryPresets),ghostwrite:normalizeGhostwrite(raw?.ghostwrite),qr:normalizeQrVault(raw?.qr),optimization:normalizeOptimization(raw?.optimization),avatars:normalizeAvatars(raw?.avatars),faces:normalizeFaces(raw?.faces),themeImages:normalizeThemeImages(raw?.themeImages),gallery:normalizeGallery(raw?.gallery),weather:normalizeWeather(raw?.weather),msgButtons:normalizeMsgButtons(raw?.msgButtons),composerButtons:normalizeComposerButtons(raw?.composerButtons),cssDrawer:normalizeCssDrawer(raw?.cssDrawer),names:normalizeNames(raw?.names),snippets:normalizeSnippets(raw?.snippets),botThemes:normalizeBotThemes(raw?.botThemes),typingCards:normalizeTypingCards(raw?.typingCards),browserTab:normalizeBrowserTab(raw?.browserTab),standing:normalizeStanding(raw?.standing)};}
// One module failing must never stop the others: every module start/stop/apply runs inside guard().
const failed=new Map();
function guard(name,fn,cleanup){try{return fn();}catch(e){console.error(`[DARAK] ${name} 오류`,e);try{cleanup?.();}catch{}if(!failed.has(name)){failed.set(name,String(e?.message||e).slice(0,160));globalThis.toastr?.error?.(`${name}에서 오류가 나 이 모듈만 멈췄습니다. 다른 모듈은 계속 동작합니다. 자세한 내용은 다락방 설정 맨 위에 있습니다.`,'다락방',{timeOut:9000});}showFailures();}}
function showFailures(){const lf=document.getElementById('ttk-launcher-fail');if(lf){lf.hidden=!failed.size;lf.textContent=failed.size?`멈춘 모듈 ${failed.size}개. 설정 창을 열면 맨 위에 자세한 내용이 있습니다.`:'';}const box=document.getElementById('ttk-failures');if(!box)return;box.hidden=!failed.size;if(!failed.size)return;box.replaceChildren(el('strong','','멈춘 모듈이 있습니다'),...[...failed].map(([n,m])=>el('p','',`${n}: ${m}`)),el('p','','나머지 모듈은 그대로 동작합니다. 브라우저 콘솔(F12)의 [DARAK] 줄에 자세한 오류가 있습니다. 페이지를 새로고침하면 다시 시도합니다.'));}
// v1.23.0: 봇에 저장한 테마가 있으면 공통 디자인 위에 겹쳐 보여 준다. 설정 창이 열려 있을 때는 편집 중인 디자인을 그대로 보여 준다.
let shownEntry=null;
const nowCtx=()=>window.SillyTavern?.getContext?.();
function shownDesign(){if(hold)return settings.design;shownEntry=settings.botThemes.cards[botKey(nowCtx())]||null;return withLook(settings.design,shownEntry);}
function followBot(){if(hold||!settings.modules.design)return;if((settings.botThemes.cards[botKey(nowCtx())]||null)===shownEntry)return;guard('디자인',()=>applyDesign(true,shownDesign()));if(settings.modules.cssDrawer)guard('CSS 서랍',syncCssDrawer);}
const pairEnabled=()=>settings.modules.design&&settings.design.replyPair&&settings.design.photoSize!=='off';
const footerHooks={
 duration:()=>settings.design.replyDuration,
 persona:id=>pairEnabled()&&avatars?.replyPhoto(id,settings.modules.avatars),
 shelf:id=>(settings?.modules?.avatars&&avatars)?avatars.shelfFor(id):null,btnPos:()=>settings?.msgButtons?.position==='top'?'top':'bottom',stage:vnScene,act:vnAct};
// v1.27.0: 비주얼노벨 테마의 장면. 봇 메시지에는 봇이, 내 메시지에는 페르소나가 선다. 작은 인물 칸에는 ST.exe는 본인, 바다 신호 · 홀로그램 98은 상대가 나온다.
const vnOn=()=>!!settings?.modules.design&&VN_THEMES.has(displayedTheme())&&shownDesign().photoSize!=='off';
function vnScene(id,mes,th=displayedTheme()){
 const c=nowCtx(),msg=c?.chat?.[id];if(!standing||!vnOn()||!msg||msg.is_system)return null;
 const key=standing.keyOf(msg),me=!!msg.is_user,own=standing.pictureOf(msg,key),src=mes?.querySelector('.mesAvatarWrapper > .avatar img')?.getAttribute('src');
 const ch=c.characters?.[c.characterId]?.avatar,other=me?(ch?`char:${ch}`:''):standing.personaKey(),mateStand=other?standing.defaultOf(other):null;
 const otherSrc=!other?'':c.getThumbnailUrl?.(me?'avatar':'persona',other.slice(other.indexOf(':')+1))||`/thumbnail?type=${me?'avatar':'persona'}&file=${encodeURIComponent(other.slice(other.indexOf(':')+1))}`;
 const main=own||photoPic(src),partner=mateStand||photoPic(otherSrc);
 return {me,main,mate:!me&&pairEnabled()?mateStand:null,face:VN_PARTNER.has(th)?partner:main,role:VN_PARTNER.has(th)?(me?'PARTNER':'MAIN CHARACTER'):'',line:standing.lineOf(key,id),film:standing.list(key),now:own};
}
// 저장: 책갈피에 꽂거나 뺀다. 책갈피 줄은 마지막 메시지에만 나와서, 누른 자리에서 알 수 있게 알려 준다.
function saveMark(id){const on=toggleBookmark(id);globalThis.toastr?.success?.(on?`No.${id} 메시지를 책갈피에 꽂았습니다. 마지막 메시지의 책갈피 줄에서 바로 돌아올 수 있습니다.`:`No.${id} 메시지를 책갈피에서 뺐습니다.`,'다락방',{timeOut:2600});return on;}
function vnAct(kind,id,extra){
 const msg=nowCtx()?.chat?.[id];if(!msg||!standing)return;
 if(kind==='look')standing.open(id);
 else if(kind==='line')standing.editLines(standing.keyOf(msg));
 else if(kind==='save')saveMark(id);
 else if(kind==='wear'){(msg.extra||={}).ttk_standing={id:extra,hand:true};nowCtx().saveChat?.();redrawStage();}
 else if(kind==='play')openPlayer({from:id,scene:n=>vnScene(n,document.querySelector(`#chat .mes[mesid="${n}"]`)),name:n=>nowCtx()?.chat?.[n]?.name||'',saved:n=>bookmarkIds().includes(n),save:saveMark,poses:(n,bits)=>{const m=nowCtx()?.chat?.[n];return m?standing.poses(m,bits):null;}});
}
const redrawStage=()=>{if(settings?.modules.design)syncMessageFooters(true,footerHooks);};
const typingHooks={card:()=>typingCards?.active()||null,picture:()=>{const k=avatars?.personaKey()||'';return k?`/thumbnail?type=persona&file=${encodeURIComponent(k.slice(8))}`:'';}};
function applyModules(){guard('디자인',()=>{applyDesign(settings.modules.design,shownDesign());syncDialogueHighlights(settings.modules.design||!!settings.modules.faces);syncStyleMarks();if(!VN_THEMES.has(displayedTheme()))closePlayer();if(standing)settings.modules.design?standing.start():standing.stop();syncMessageFooters(settings.modules.design,footerHooks);syncMessageButtons(settings.modules.design,settings.msgButtons);syncEditRow(settings.modules.design,settings.msgButtons);syncComposerFit(settings.modules.design,settings.composerButtons);syncTyping(settings.modules.design&&settings.design.typing!==false,typingHooks);syncComposerIcons(settings.modules.design);},()=>{teardownDesign();syncMessageFooters(false);syncMessageButtons(false);syncEditRow(false);syncComposerFit(false);syncTyping(false);syncComposerIcons(false);});guard('한글화',syncLocalization);guard('화면 전체 한국어',syncUiTranslation);guard('번역',syncTranslation);guard('대필',syncGhostwrite);guard('QR 보관함',syncQr);guard('통합 조회',syncInventory);guard('모바일 최적화',syncOptimization);guard('프로필 사진',syncAvatars);guard('인물 프로필',syncFaces);guard('테마 이미지 교체',syncThemeImages);guard('이미지 모아보기',syncGallery);guard('날씨·분위기',syncWeather);guard('CSS 서랍',syncCssDrawer);guard('이름 치환',syncNames);guard('조각 프롬프트',syncSnippets);guard('찾기 · 발췌',syncPages);guard('입력 중 표시',()=>typingCards?.repaint());guard('탭 · 앱 아이콘',()=>{browserTab?.apply();});}
function changed(){applyModules();save();}
// v1.22.5: 디자인 파일 가져오기. 파일에 든 항목을 보여 주고 고른 것만 넣는다. 인물 목록은 남의 파일일 수 있어 처음에는 꺼 둔다.
const IMPORT_MAX=10*1024*1024;
const faceCount=f=>Object.values(f.cards).reduce((n,c)=>n+c.entries.length,0);
function designFileParts(value){
 const parts=[{id:'design',label:'디자인',note:'테마 · 색 · 글꼴 선택 · 본문 서식 · 화면 효과'}];
 const fonts=normalizeUserFonts(value.userFonts);if(fonts.length)parts.push({id:'fonts',label:`내 글꼴 ${fonts.length}개`,note:'지금 목록에 더합니다.'});
 if(value.msgButtons||value.composerButtons)parts.push({id:'buttons',label:'메시지 버튼 · 입력창 버튼'});
 const f=normalizeFaces(value.faces),n=faceCount(f);if(n)parts.push({id:'faces',label:`인물 목록 · 봇 ${Object.keys(f.cards).length}개, 인물 ${n}명`,note:'지금 목록에 더합니다. 사진 파일은 들어 있지 않아 다른 서버에서 만든 파일이면 사진이 보이지 않습니다.',checked:false});
 return parts;}
/** @returns {string} 한도를 넘어 넣지 못한 것(없으면 빈 문자열) */
function applyDesignFile(value,parts){
 const lost=[],alias=new Map(); // alias: 이미 있는 글꼴이면 파일의 글꼴 번호를 내 번호로 바꿔 읽는다
 if(parts.has('fonts')){const mine=settings.userFonts,body=u=>JSON.stringify([u.kind,u.family,u.url,u.code]),add=[];for(const u of normalizeUserFonts(value.userFonts)){const same=mine.find(m=>m.id===u.id||body(m)===body(u));if(same)alias.set(userFontId(u),userFontId(same));else add.push(u);}settings.userFonts=normalizeUserFonts([...mine,...add]);const miss=mine.length+add.length-settings.userFonts.length;if(miss>0)lost.push(`글꼴 ${miss}개`);setUserFonts(settings.userFonts);}
 if(parts.has('buttons')){if(value.msgButtons&&typeof value.msgButtons==='object')settings.msgButtons=normalizeMsgButtons(value.msgButtons);if(value.composerButtons&&typeof value.composerButtons==='object')settings.composerButtons=normalizeComposerButtons(value.composerButtons);}
 if(parts.has('faces')){const theirs=normalizeFaces(value.faces),cards={...settings.faces.cards};let want=0;
  for(const [key,card] of Object.entries(theirs.cards)){const mine=cards[key]?.entries||[],fresh=card.entries.filter(e=>!mine.some(m=>m.id===e.id));cards[key]={entries:[...mine,...fresh]};}
  want=faceCount({cards});settings.faces=normalizeFaces({...settings.faces,cards});const miss=want-faceCount(settings.faces);if(miss>0)lost.push(`인물 ${miss}명`);}
 if(parts.has('design')){const keep=settings.design.savedPalettes||[],next=normalizeDesign({...value.design,font:alias.get(value.design.font)||value.design.font,dialogueFont:alias.get(value.design.dialogueFont)||value.design.dialogueFont});next.savedPalettes=normalizeSavedPalettes([...next.savedPalettes,...keep.filter(p=>!next.savedPalettes.some(q=>samePreset(q,p)))]);
  if(botEdit){const look=lookOf(settings.design);settings.design=withLook(next,look);globalThis.toastr?.info?.('이 봇에는 따로 저장한 테마가 있어 화면의 테마는 그대로입니다. 가져온 테마는 다른 채팅에 쓰입니다.','다락방',{timeOut:7000});}else settings.design=next;
  editBase=JSON.parse(JSON.stringify(next));}
 return lost.join(', ');}
// v1.22.3: 새 테마 파일이 준비되면 최신 설정으로 다시 적용하고, 못 받으면 지금 테마를 그대로 둔다.
let themeRetries=0;
setThemeHooks({
 ready:()=>{themeRetries=0;if(settings)applyModules();prefetchSoon();},
 failed:(id,shown)=>{
  if(!settings?.modules.design||shownDesign().theme!==id)return;
  if(shown===id){if(themeRetries++<3)setTimeout(()=>applyModules(),6000);return;} // 접속 직후라 돌아갈 테마가 없으면 조금 뒤 다시 받는다.
  globalThis.toastr?.warning?.(`「${THEMES[id].name.split(' · ')[0]}」 테마를 받지 못해 지금 테마를 그대로 둡니다. 연결을 확인하고 잠시 뒤 다시 골라 주세요.`,'다락방',{timeOut:7000});
 }});
// 첫 화면을 다 띄운 뒤 한가할 때 나머지 테마 파일을 뒤에서 받아 둔다. 디자인을 껐거나 기기가 데이터 절약 중이면 받지 않는다.
let prefetchTimer=null;
function prefetchSoon(){
 const allowed=()=>!!settings?.modules.design&&!navigator.connection?.saveData;
 if(prefetchTimer||!allowed())return;
 const start=()=>{prefetchTimer=setTimeout(()=>{prefetchTimer=null;prefetchThemes({allowed,wait:()=>document.body.dataset.generating==='true'||!!document.getElementById('loader')});},4000);};
 prefetchTimer=true;if(document.readyState==='complete')start();else addEventListener('load',start,{once:true});
}
function syncCssDrawer(){if(!cssDrawer)return;if(settings.modules.cssDrawer)cssDrawer.start();else cssDrawer.stop();}
function syncSnippets(){if(!snippets)return;if(settings.modules.snippets)snippets.start();else snippets.stop();}
function syncPages(){if(!pages)return;if(settings.modules.pages)pages.start();else pages.stop();}
// v1.24.0: 번역문을 고치며 찾은 표기를 지금 봇에 적용되는 용어집에 한 줄 더한다.
function addGlossaryLine(line){
 const preset=settings.glossaryPresets.find(p=>p.id===settings.translation.voices.links[translationScope(nowCtx()).bot]),cur=preset?preset.text:settings.glossary,where=preset?`용어집 「${preset.name}」`:'공용 용어집';
 if(cur.split('\n').some(l=>l.trim()===line))throw Error(`이미 ${where}에 있습니다.`);
 const next=(cur.trim()?cur.trimEnd()+'\n':'')+line;if(next.length>GLOSSARY_MAX)throw Error(`${where}이 가득 찼습니다(최대 ${GLOSSARY_MAX}자).`);
 if(preset)preset.text=next;else settings.glossary=next;save();return where;}
function syncNames(){if(!names)return;if(settings.modules.names)names.start();else names.stop();}
function syncWeather(){if(!weather)return;if(settings.modules.weather)weather.start();else weather.stop();}
function syncFaces(){if(!faces)return;if(settings.modules.faces)faces.start();else faces.stop();}
function syncAvatars(){if(!avatars)return;if(settings.modules.avatars)avatars.start();else avatars.stop();}
function syncThemeImages(){if(!themeImages)return;if(settings.modules.themeImages)themeImages.start();else themeImages.stop();}
function syncGallery(){if(!gallery)return;if(settings.modules.gallery)gallery.start();else gallery.stop();}
function syncOptimization(){if(!optimizer)return;if(settings.modules.optimization)optimizer.start();else optimizer.stop();}
function syncInventory(){if(!inventory)return;if(settings.modules.inventory)inventory.start();else inventory.stop();}
function syncQr(){if(!qrVault)return;if(settings.modules.qr)qrVault.start();else qrVault.stop();}
function syncGhostwrite(){if(!ghostwriter)return;if(settings.modules.ghostwrite)ghostwriter.start();else ghostwriter.stop();}
function syncTranslation(){if(!messageTranslator)return;if(settings.modules.translation)messageTranslator.start();else messageTranslator.stop();}
function syncUiTranslation(){if(!uiTranslator)return;if(settings.modules.localization&&settings.uiTranslation.enabled)uiTranslator.start();else uiTranslator.stop();}
function syncLocalization(){if(settings.modules.localization){startReasoningLocalization(settings.localization);promptTranslator?.start();}else{stopReasoningLocalization();promptTranslator?.stop();}}
let dialogueObserver=null, dialogueTimer=null, activeChat=null;
const QUOTES=/(“[^”\n]+”|「[^」\n]+」|『[^』\n]+』|\"[^\"\n]+\")/g;
function highlightDialogue(container){
 // Only wraps complete quotation pairs within a single text node. Never edits message data.
 const walker=document.createTreeWalker(container,NodeFilter.SHOW_TEXT);
 const targets=[];let node;
 while((node=walker.nextNode())){
   if(!node.nodeValue || !/[“「『\"]/.test(node.nodeValue))continue;
   if(node.parentElement?.closest('span.ttk-dialogue,pre,code,kbd,script,style,textarea,button,a,[contenteditable="true"],.mes_edit'))continue;
   if(!QUOTES.test(node.nodeValue)){QUOTES.lastIndex=0;continue;}QUOTES.lastIndex=0;
   targets.push(node);
 }
 for(const textNode of targets){
   if(!textNode.isConnected)continue;
   const text=textNode.nodeValue,fragment=document.createDocumentFragment();let cursor=0,m;
   QUOTES.lastIndex=0;
   while((m=QUOTES.exec(text))){
     if(m.index>cursor)fragment.append(document.createTextNode(text.slice(cursor,m.index)));
     const span=document.createElement('span');span.className='ttk-dialogue';span.textContent=m[0];fragment.append(span);
     cursor=m.index+m[0].length;
   }
   if(!cursor)continue;
   if(cursor<text.length)fragment.append(document.createTextNode(text.slice(cursor)));
   textNode.replaceWith(fragment);
 }
 QUOTES.lastIndex=0;
}
// v1.1.0: 지문 밑줄·강조 서식을 위한 표시. 메시지 데이터는 건드리지 않고 화면의 글자만 감싼다.
// 밑줄(text-decoration)은 자식 글자에서 끌 수 없어서, 지문 밑줄을 켰을 때만 지문 글자를 span.ttk-narr로 감싸 대사와 분리한다.
const OBSERVE={childList:true,characterData:true,subtree:true};
const SKIP_WRAP='span.ttk-dialogue,span.ttk-narr,q,pre,code,kbd,script,style,textarea,button,a,[contenteditable="true"],.mes_edit,.mes_reasoning';
function unwrapNarration(host){host.querySelectorAll('span.ttk-narr').forEach(n=>n.replaceWith(document.createTextNode(n.textContent)));host.normalize();}
function wrapNarration(host){
 const walker=document.createTreeWalker(host,NodeFilter.SHOW_TEXT),targets=[];let node;
 while((node=walker.nextNode())){if(!node.nodeValue||!node.nodeValue.trim())continue;if(node.parentElement?.closest(SKIP_WRAP))continue;targets.push(node);}
 for(const t of targets){if(!t.isConnected)continue;const s=document.createElement('span');s.className='ttk-narr';t.replaceWith(s);s.append(t);}
}
// 지문 글자 수(대사 제외). 한 문단의 지문 80% 이상이 *…*로 감싸져 있으면 강조가 아니라 지문 서식으로 보고 강조 처리에서 뺀다.
function narrationChars(node){let c=0;const w=document.createTreeWalker(node,NodeFilter.SHOW_TEXT);let t;while((t=w.nextNode())){if(t.parentElement?.closest('.ttk-dialogue,q'))continue;c+=t.nodeValue.replace(/\s+/g,'').length;}return c;}
function markEmphasis(host){
 const seen=new Set();
 for(const em of host.querySelectorAll('em,i')){
  const block=em.closest('p,li,blockquote')||host;if(seen.has(block))continue;seen.add(block);
  const all=[...block.querySelectorAll('em,i')];
  const total=narrationChars(block),part=all.filter(e=>!e.parentElement?.closest('em,i')).reduce((n,e)=>n+narrationChars(e),0);
  const skip=total>0&&part/total>=.8;
  for(const e of all)skip?e.setAttribute('data-ttk-emph-skip',''):e.removeAttribute('data-ttk-emph-skip');
 }
}
function processHost(host){
 const d=settings?.design;
 // v1.8.0: 이름 치환 칸은 대사·지문 처리 전에 풀고 끝난 뒤 다시 감싼다(따옴표 한 쌍이 한 글자 덩어리 안에 있어야 대사로 잡힌다).
 names?.revert(host);
 if(host.querySelector('span.ttk-narr'))unwrapNarration(host);
 highlightDialogue(host);
 // v1.8.1: 디자인 모듈이 꺼져 있고 인물 프로필만 켜진 경우에는 대사 인식(얼굴 붙이기)만 하고 지문·강조·드롭캡 처리는 하지 않는다.
 const styled=!!settings?.modules?.design;
 if(styled&&d?.narrationStyle?.underline&&d.narrationStyle.underline!=='none')wrapNarration(host);
 if(styled&&d?.emphasis)markEmphasis(host);
 if(settings?.modules?.faces&&faces)faces.process(host);
 if(styled)markDropcap(host);
 if(settings?.modules?.names&&names)names.apply(host);
}
let styleMarkKey='';
// 설정이 바뀌면 이미 그려진 메시지에도 다시 반영한다(관찰을 잠시 멈춰 자기 변경에 반응하지 않게).
function syncStyleMarks(){
 const on=!!settings?.modules?.design,d=settings?.design;
 const key=on?`${d?.narrationStyle?.underline!=='none'}|${!!d?.emphasis}`:'off';
 if(key===styleMarkKey)return;styleMarkKey=key;
 const chat=document.querySelector('#chat');if(!chat||!dialogueObserver)return;
 dialogueObserver.disconnect();
 chat.querySelectorAll('.mes_text,.ttk-tr-text').forEach(host=>{if(!on||!d.emphasis)host.querySelectorAll('[data-ttk-emph-skip]').forEach(e=>e.removeAttribute('data-ttk-emph-skip'));processHost(host);});
 dialogueObserver.observe(chat,OBSERVE);
}
function syncDialogueHighlights(enabled){
 if(enabled && dialogueObserver && activeChat===document.querySelector('#chat'))return;
 if(dialogueObserver){dialogueObserver.disconnect();dialogueObserver=null;}
 if(dialogueTimer){clearTimeout(dialogueTimer);dialogueTimer=null;}
 if(!enabled){activeChat=null;faces?.cleanup();document.querySelectorAll('#chat .ttk-dialogue,#chat .ttk-narr').forEach(node=>node.replaceWith(document.createTextNode(node.textContent)));document.querySelectorAll('#chat [data-ttk-emph-skip]').forEach(e=>e.removeAttribute('data-ttk-emph-skip'));styleMarkKey='';return;}
 const chat=document.querySelector('#chat');if(!chat)return;activeChat=chat;
 chat.querySelectorAll('.mes_text,.ttk-tr-text').forEach(processHost);
 // v0.3.14: only messages that actually changed are rescanned (streaming used to rescan the whole chat every 100ms).
 const dirty=new Set();
 const options=OBSERVE;
 dialogueObserver=new MutationObserver(records=>{
  for(const record of records){
   const origin=record.target.nodeType===1?record.target:record.target.parentElement;
   const host=origin?.closest?.('.mes_text,.ttk-tr-text');
   if(host)dirty.add(host);
   else for(const node of record.addedNodes)if(node.nodeType===1){if(node.matches?.('.mes_text,.ttk-tr-text'))dirty.add(node);node.querySelectorAll?.('.mes_text,.ttk-tr-text').forEach(x=>dirty.add(x));}
  }
  if(!dirty.size||dialogueTimer)return;
  dialogueTimer=setTimeout(()=>{dialogueTimer=null;const batch=[...dirty];dirty.clear();dialogueObserver?.disconnect();for(const host of batch)if(host.isConnected)processHost(host);dialogueObserver?.observe(chat,options);},100);
 });
 dialogueObserver.observe(chat,options);
}

function info(label,detail){const n=el('span','ttk-option-label');n.append(el('strong','',label));if(detail)n.append(el('small','',detail));return n;}
// v1.18.0: 디자인 창의 켜고 끄는 줄. 스위치 + 제목 + (있으면) 한 줄 설명. 설명은 괄호 대신 제목 아래 작은 글씨로 둔다.
function checkRow(label,desc,cls=''){const row=el('label',`ttk-field ttk-check-row${cls?' '+cls:''}`);const box=el('input');box.type='checkbox';const text=info(label,desc);row.append(box,text);return {row,box,text};}
function openDrawer(r){r.classList.add('open');const c=r.querySelector(':scope > .inline-drawer-content');if(c)c.style.display='block';const i=r.querySelector('.inline-drawer-icon');if(i){i.classList.remove('down','fa-circle-chevron-down');i.classList.add('up','fa-circle-chevron-up');}}
function syncGlossaryVisibility(){const g=document.getElementById('ttk-glossary-section');if(g)g.hidden=!(settings.modules.translation||settings.modules.ghostwrite);}
function switchRow(parent,label,desc,key,disabled=false){const row=el('label','ttk-module-row');row.dataset.module=key;row.append(info(label,desc));const check=el('input');check.type='checkbox';check.checked=!!settings.modules[key];check.disabled=disabled;check.addEventListener('change',()=>{settings.modules[key]=check.checked;changed();if(key==='design')document.getElementById('ttk-theme-section').hidden=!check.checked;if(key==='pages')document.getElementById('ttk-pages-section').hidden=!check.checked;if(key==='localization')document.getElementById('ttk-localization-section').hidden=!check.checked;if(key==='translation')document.getElementById('ttk-translation-section').hidden=!check.checked;if(key==='ghostwrite')document.getElementById('ttk-ghostwrite-section').hidden=!check.checked;if(key==='qr')document.getElementById('ttk-qr-section').hidden=!check.checked;if(key==='faces')document.getElementById('ttk-faces-section').hidden=!check.checked;if(key==='inventory')document.getElementById('ttk-inventory-section').hidden=!check.checked;if(key==='optimization')document.getElementById('ttk-optimization-section').hidden=!check.checked;if(key==='avatars')document.getElementById('ttk-avatars-section').hidden=!check.checked;if(key==='themeImages')document.getElementById('ttk-themeimg-section').hidden=!check.checked;if(key==='gallery')document.getElementById('ttk-gallery-section').hidden=!check.checked;if(key==='weather')document.getElementById('ttk-weather-section').hidden=!check.checked;if(key==='cssDrawer')document.getElementById('ttk-cssdrawer-section').hidden=!check.checked;if(key==='names')document.getElementById('ttk-names-section').hidden=!check.checked;if(key==='snippets')document.getElementById('ttk-snippets-section').hidden=!check.checked;if(key==='translation'||key==='ghostwrite')syncGlossaryVisibility();});row.append(check);parent.append(row);return row;}
function slider(parent,label,key,min,max,step,fmt,onUpdate){const row=el('label','ttk-slider');const line=el('span','ttk-slider-label');const out=el('output','',fmt(settings.design[key]));line.append(el('strong','',label),out);const input=el('input');input.type='range';Object.assign(input,{min,max,step,value:settings.design[key]});input.addEventListener('input',()=>{settings.design[key]=Number(input.value);out.textContent=fmt(settings.design[key]);onUpdate?.();changed();});row.append(line,input);parent.append(row);}
function build(){
 const root=el('div','inline-drawer ttk-settings');root.id='ttk-panel';if(inWindow)root.classList.add('ttk-in-window');const sum=el('div','inline-drawer-toggle inline-drawer-header');const title=el('b','ttk-panel-title');const mark=el('span','ttk-panel-mark');mark.setAttribute('aria-hidden','true');mark.innerHTML=ATTIC_SVG;title.append(mark,el('span','ttk-panel-name','다락방'),el('small','ttk-panel-version',`v${VERSION}`));sum.append(title,el('div','inline-drawer-icon fa-solid fa-circle-chevron-down down'));root.append(sum);
 const drawer=el('div','inline-drawer-content');root.append(drawer);const body=el('div','ttk-settings-body');drawer.append(body);
 const failBox=el('div','ttk-failures');failBox.id='ttk-failures';failBox.hidden=true;failBox.setAttribute('role','alert');body.append(failBox);
 body.append(el('p','ttk-note','모듈별 ON/OFF를 지원합니다. 디자인을 끄면 확장 스타일이 제거되고 원래 SillyTavern 테마가 표시됩니다.'));
 const modules=el('section','ttk-module-list');const rowOf={};const addModule=(...a)=>{rowOf[a[a.length-1]]=switchRow(modules,...a);};addModule('디자인','테마 30종 · 글꼴 · 색 · 화면 효과','design');addModule('한글화','추론 제목 · 프롬프트 토글 표시명 · 화면 전체 한국어','localization');addModule('번역','AI 응답 한국어 번역 · 입력 번역 · 다른 번역 확장과는 하나만 켜기','translation');addModule('QR 보관함','버튼 하나로 여는 서랍에서 QR 실행 · 세트 켜기/가져오기/내보내기/백업','qr');addModule('통합 조회','테마·프롬프트·확장을 한 창에서 확인하고 오류·충돌을 점검합니다','inventory');addModule('유저 인풋 대필','현재 RP 연결로 내 다음 메시지를 입력창에 써 줍니다','ghostwrite');addModule('프로필 사진','봇·내 페르소나에 사진을 여러 장 등록하고 메시지마다 고릅니다','avatars');addModule('인물 프로필','여러 인물이 나오는 봇에서 대사 옆에 말한 인물의 사진을 보여 줍니다','faces');addModule('테마 이미지 교체','테마 CSS 속 이미지와 다락방 아이콘을 내 파일로 바꾸고 프리셋으로 저장합니다','themeImages');addModule('이미지 모아보기','이 채팅과 서버 폴더의 생성 이미지를 한 창에서 봅니다','gallery');addModule('날씨·분위기','비·눈·안개와 꽃잎·반딧불 같은 효과를 채팅 내용에 맞춰 띄웁니다','weather');addModule('CSS 서랍','내 CSS를 여러 개 넣어 두고 전체 · SillyTavern 테마 · 다락방 테마 · 봇별로 켜고 끕니다','cssDrawer');addModule('이름 치환','채팅 화면에 보이는 이름만 바꿉니다 · 원문과 AI에 보내는 내용은 그대로','names');addModule('조각 프롬프트','짧은 지시문을 여러 개 넣어 두고 켜고 끕니다 · RP 응답과 대필에 함께 보냅니다','snippets');addModule('찾기 · 발췌','채팅에서 원문과 번역문을 함께 찾고, 고른 메시지를 테마 그대로 이미지나 코드로 만듭니다','pages');addModule('모바일 최적화','독립 성능 모듈 · 긴 채팅과 무거운 효과의 부담을 줄입니다','optimization');
 const locPanel=el('details','ttk-section');locPanel.id='ttk-localization-section';locPanel.append(el('summary','ttk-section-summary','한글화 · 추론 제목 / 토글 이름 / 화면 전체'));
 const locBody=el('div','ttk-controls');locPanel.append(locBody);
 locBody.append(el('p','ttk-note','추론(Thought) 제목만 화면에서 변경합니다. 접기·펼치기 상태, 추론 원문, 채팅 저장 데이터는 변경하지 않습니다.'));
 const nameRow=el('label','ttk-field');nameRow.append(el('strong','','추론 제목'));const nameInput=el('input');nameInput.type='text';nameInput.maxLength=30;nameInput.placeholder='비우면 제목 없이 표시';nameInput.value=settings.localization.reasoningLabel;
 nameInput.addEventListener('change',()=>{settings.localization=normalizeLocalization({...settings.localization,reasoningLabel:nameInput.value});nameInput.value=settings.localization.reasoningLabel;changed();});nameRow.append(nameInput);locBody.append(nameRow);
 const timeRow=el('label','ttk-module-row');timeRow.append(info('소요 시간 표시','ON일 때 사유 · 1분 형태로 표시'));const timeCheck=el('input');timeCheck.type='checkbox';timeCheck.checked=settings.localization.showReasoningTime;
 timeCheck.addEventListener('change',()=>{settings.localization.showReasoningTime=timeCheck.checked;changed();});timeRow.append(timeCheck);locBody.append(timeRow);
 const transSection=el('details','ttk-subsection');transSection.append(el('summary','','프롬프트 토글 이름 자동 번역'));
 transSection.append(el('p','ttk-note','기본 번역 사전 없이 선택한 저장 연결 프로필로 이름만 번역합니다. RP 연결·프롬프트 데이터·활성화 상태는 변경하지 않습니다. 요청에 모델 비용이 발생할 수 있습니다.'));
 const profRow=el('label','ttk-field');profRow.append(el('strong','','번역용 연결 프로필'));const profileSelect=el('select');profRow.append(profileSelect);transSection.append(profRow);
 const profStatus=el('small','ttk-font-status');transSection.append(profStatus);
 const refreshProfiles=()=>{const profiles=promptTranslator.getProfiles();profileSelect.replaceChildren();const blank=el('option','','프로필 선택');blank.value='';profileSelect.append(blank);for(const profile of profiles){const o=el('option','',profile.name);o.value=profile.id;profileSelect.append(o);}profileSelect.value=profiles.some(p=>p.id===settings.promptTranslation.profileId)?settings.promptTranslation.profileId:'';profStatus.textContent=profiles.length?`연결 프로필 ${profiles.length}개`:'지원되는 저장 연결 프로필이 없습니다. 연결 관리자를 확인하세요.';};
 profileSelect.addEventListener('change',()=>{settings.promptTranslation.profileId=profileSelect.value;save();promptTranslator.refresh();});
 const autoRow=el('label','ttk-module-row');autoRow.append(info('새 토글 이름 자동 번역','프롬프트를 전환하면 새 이름만 번역합니다.'));const autoCheck=el('input');autoCheck.type='checkbox';autoCheck.checked=settings.promptTranslation.autoTranslate;autoCheck.addEventListener('change',()=>{settings.promptTranslation.autoTranslate=autoCheck.checked;save();promptTranslator.refresh();});autoRow.append(autoCheck);transSection.append(autoRow);
 const status=el('p','ttk-note','번역용 프로필을 골라 주세요.');status.setAttribute('aria-live','polite');transSection.append(status);
 const actionsRow=el('div','ttk-actions');actionsRow.append(btn('프로필 목록 새로고침',refreshProfiles));actionsRow.append(btn('현재 토글 번역',()=>promptTranslator.translateMissing(true)));transSection.append(actionsRow);
 const edits=el('details','ttk-subsection');edits.append(el('summary','','번역 결과 수정 및 캐시'));const editsBody=el('div','ttk-controls');edits.append(editsBody);transSection.append(edits);
 function renderEdits(){editsBody.replaceChildren();const items=Object.entries(settings.promptTranslation.cache).sort((a,b)=>a[0].localeCompare(b[0]));editsBody.append(el('p','ttk-note',`저장된 번역 ${items.length}개 · 원문 유지 ${settings.promptTranslation.kept.length}개 · 수정은 프롬프트 원본에 영향 없음`));for(const [original,value] of items){const row=el('label','ttk-field ttk-translation-edit');row.append(el('small','',original));const input=el('input');input.type='text';input.maxLength=100;input.value=value;const controls=el('div','ttk-actions');controls.append(btn('저장',()=>promptTranslator.setOverride(original,input.value)),btn('삭제',()=>promptTranslator.setOverride(original,'')));row.append(input,controls);editsBody.append(row);}editsBody.append(btn('번역 캐시 전체 삭제',async()=>{if(await confirmAsk('저장된 토글 번역을 모두 삭제할까요?',{ok:'삭제',danger:true}))promptTranslator.clearCache();}));}
 locBody.append(transSection);
 const uiPanel=uiTranslator?buildUiTranslationPanel({el,btn,info,confirmAsk,translator:uiTranslator,getSettings:()=>settings.uiTranslation,save:()=>save(),changed,toast:globalThis.toastr}):null;if(uiPanel)locBody.append(uiPanel.section);
 locPanel.hidden=!settings.modules.localization;body.append(locPanel);
 // Readonly rendering/translation controller; never writes the native preset.
 promptTranslator.onStatus=message=>{status.textContent=message;};promptTranslator.onCacheChanged=()=>{if(edits.open)renderEdits();};
 edits.addEventListener('toggle',()=>{if(edits.open)renderEdits();});refreshProfiles();uiPanel?.refreshProfiles();

 // ---- 번역 ----
 const trPanel=el('details','ttk-section');trPanel.id='ttk-translation-section';trPanel.hidden=!settings.modules.translation;trPanel.append(el('summary','ttk-section-summary','번역 · AI 응답 / 내 입력'));
 const trBody=el('div','ttk-controls');trPanel.append(trBody);
 const conflictBox=el('div','ttk-conflict');conflictBox.setAttribute('role','alert');conflictBox.hidden=true;trBody.append(conflictBox);
 trBody.append(el('p','ttk-note','저장된 연결 프로필로 번역합니다. RP 연결은 바꾸지 않습니다. AI 응답의 번역은 화면에만 표시되고 모델에는 원문을 보냅니다. 입력 번역을 쓰면 번역한 문장이 모델에 전달됩니다. 번역 결과는 채팅 파일에 함께 저장해 두고 다시 요청하지 않습니다.'));
 const T=()=>settings.translation;const trChanged=()=>{save();messageTranslator?.refresh();};
 const trProfRow=el('label','ttk-field');trProfRow.append(el('strong','','번역용 연결 프로필'));const trProfile=el('select');trProfRow.append(trProfile);trBody.append(trProfRow);
 const fillTrProfiles=()=>{const list=promptTranslator.getProfiles();trProfile.replaceChildren();const blank=el('option','','프로필 선택');blank.value='';trProfile.append(blank);for(const pf of list){const o=el('option','',pf.name);o.value=pf.id;trProfile.append(o);}trProfile.value=list.some(pf=>pf.id===T().profileId)?T().profileId:'';};
 trProfile.addEventListener('change',()=>{T().profileId=trProfile.value;trChanged();});
 const radioGroup=(title,name,options,key)=>{const box=el('fieldset','ttk-choice');box.append(el('legend','',title));for(const [value,label,desc] of options){const row=el('label','ttk-choice-row');const r=el('input');r.type='radio';r.name=name;r.value=value;r.checked=T()[key]===value;r.addEventListener('change',()=>{if(r.checked){T()[key]=value;trChanged();}});const text=el('span','ttk-option-label');text.append(el('strong','',label));if(desc)text.append(el('small','',desc));row.append(r,text);box.append(row);}trBody.append(box);return box;};
 radioGroup('AI 응답 표시','ttk-tr-display',[['replace','번역으로 교체','메시지에 번역만 보이고, 원문 보기로 전환합니다.'],['below','원문 아래에 번역 추가','원문을 테마에 맞춘 원문 칸에 두고 그 아래에 번역을 붙입니다.']],'display');
 const trAutoRow=el('label','ttk-module-row');trAutoRow.append(info('새 응답 자동 번역','끄면 메시지의 번역 버튼으로만 번역합니다. 지난 메시지는 자동 번역하지 않습니다.'));const autoBox=el('input');autoBox.type='checkbox';autoBox.checked=T().autoOutput;autoBox.addEventListener('change',()=>{T().autoOutput=autoBox.checked;trChanged();});trAutoRow.append(autoBox);trBody.append(trAutoRow);
 const trNoReasonRow=el('label','ttk-module-row');trNoReasonRow.append(info('번역할 때 추론 끄기','번역 요청에만 추론(생각 과정)을 끕니다. 비용과 대기 시간이 줄어듭니다. 사용자 지정(OpenAI 호환) 연결용입니다. 번역이 오류로 실패하면 끄세요.'));const noReasonBox=el('input');noReasonBox.type='checkbox';noReasonBox.checked=T().noReasoning;noReasonBox.addEventListener('change',()=>{T().noReasoning=noReasonBox.checked;trChanged();});trNoReasonRow.append(noReasonBox);trBody.append(trNoReasonRow);
 radioGroup('내 입력 번역','ttk-tr-input',[['auto','보낼 때 자동','한국어로 쓴 메시지를 보내기 직전에 번역해 모델에 전달합니다.'],['button','버튼으로만','입력창 왼쪽 번역 버튼을 눌렀을 때만 번역합니다.'],['off','끔','']],'inputMode');
 const langRow=el('label','ttk-field');langRow.append(el('strong','','입력을 번역할 언어'));const langSel=el('select');for(const [value,l] of Object.entries(INPUT_LANGUAGES)){const o=el('option','',l.label);o.value=value;langSel.append(o);}langSel.value=T().inputLang;langSel.addEventListener('change',()=>{T().inputLang=langSel.value;trChanged();});langRow.append(langSel);trBody.append(langRow);
 trBody.append(buildVoicePanel({el,btn,settings,change:trChanged,ctx:window.SillyTavern.getContext(),confirmAsk}));
 trBody.append(el('p','ttk-note','이전 공통 지시문은 응답에 남습니다. 내 입력에도 쓰려면 해당 칸에서 따로 선택하세요.'));
 const presetViews=[];
 for (const input of [false,true]) {
 const modeKey=input?'inputPromptMode':'promptMode', textKey=input?'inputCustomPrompt':'customPrompt';
 const insBox=el('fieldset','ttk-choice');insBox.append(el('legend','',input?'내 입력 지시문 · 한국어 → 선택 언어':'응답 지시문 · 외국어 → 한국어'));const insRadios={};
 const insField=el('div','ttk-field ttk-tr-instruction');const insText=el('textarea');insText.rows=8;insText.maxLength=CUSTOM_PROMPT_MAX;insText.id=input?'ttk-input-instruction':'ttk-response-instruction';insText.setAttribute('aria-label',input?'내 입력 지시문':'응답 지시문');insText.placeholder=input?'예: 인물의 무심한 반말을 유지하고 원문에 없는 존칭을 붙이지 않는다.':'예: 대사는 반말을 유지하고, 지문은 현재형으로. 사투리는 표준어로 바꾸지 말 것.';insText.value=T()[textKey];
 const insCount=el('small','ttk-font-status');const updateInsCount=()=>{insCount.textContent=`${insText.value.length} / ${CUSTOM_PROMPT_MAX}자`;};updateInsCount();
 const setInsMode=mode=>{T()[modeKey]=mode;for(const [v,r] of Object.entries(insRadios))r.checked=v===mode;insField.hidden=mode!=='custom';trChanged();};
 for(const [value,label,desc] of [['default','기본값','이 방향의 내장 번역 지침을 씁니다.'],['custom','직접 입력','이 방향에만 적용합니다. 빈칸이면 내장 지침을 씁니다.']]){const row=el('label','ttk-choice-row');const r=el('input');r.type='radio';r.name='ttk-tr-'+modeKey;r.value=value;r.checked=T()[modeKey]===value;r.addEventListener('change',()=>{if(r.checked)setInsMode(value);});insRadios[value]=r;const text=el('span','ttk-option-label');text.append(el('strong','',label),el('small','',desc));row.append(r,text);insBox.append(row);}
 insText.addEventListener('input',updateInsCount);
 insText.addEventListener('change',()=>{settings.translation=normalizeTranslation({...T(),[textKey]:insText.value});insText.value=T()[textKey];updateInsCount();trChanged();});
 const insActions=el('div','ttk-actions');insActions.append(btn('기본 지침 불러오기',async()=>{if(insText.value.trim()&&!(await confirmAsk('칸에 쓴 지시문을 기본 지침으로 바꿀까요?',{ok:'바꾸기'})))return;insText.value=input?INPUT_STYLE:KOREAN_STYLE;insText.dispatchEvent(new Event('change'));}),btn('기본값 복원',()=>setInsMode('default')));
 insField.append(insText,insCount,el('small','ttk-font-status','줄바꿈·마크다운·따옴표·HTML을 그대로 두라는 형식 규칙과 용어집은 어느 쪽이든 항상 함께 전달됩니다. "기본값 복원"은 기본값으로 돌아가며 칸의 내용은 지우지 않습니다.'),insActions);insField.hidden=T()[modeKey]!=='custom';
 // v1.10.0: 번역 지시문 프리셋 — 직접 입력 지시문을 이름 붙여 저장해 두고 눌러서 갈아끼운다. 공유 코드(한 줄 글자)로 주고받는다.
 {const pr=el('div','ttk-prompt-presets');pr.append(el('strong','','내 지시문 프리셋'),el('small','ttk-note','아래 칸의 지시문을 이름 붙여 저장하고, 눌러서 바로 갈아끼웁니다. 목록은 두 방향이 공유하며 적용은 이 칸에만 됩니다.'));
  const prRow=el('div','ttk-prompt-preset-chips');const prEmpty=el('small','ttk-note');const prCount=el('small','ttk-note');let prSel=null;
  const toast=(kind,msg)=>globalThis.toastr?.[kind]?.(msg,'다락방');
  const list=()=>T().promptPresets||(T().promptPresets=[]);const selected=()=>list().find(p=>p.id===prSel)||null;
  const commit=()=>{settings.translation=normalizeTranslation(T());for(const render of presetViews)render();trChanged();};
  const unsaved=()=>insText.value.trim()&&!list().some(p=>samePromptText(p.text,insText.value));
  const selBtns=[];const selBtn=(label,action,cls)=>{const b=btn(label,()=>{const p=selected();if(p)action(p);},cls);selBtns.push(b);return b;};
  const acts=el('div','ttk-actions ttk-prompt-preset-actions');
  acts.append(btn('지금 지시문 저장',async()=>{
   if(!insText.value.trim()){toast('info','칸에 지시문을 먼저 적어 주세요.');return;}
   if(list().length>=PROMPT_PRESET_MAX){toast('error',`지시문 프리셋은 ${PROMPT_PRESET_MAX}개까지 저장할 수 있습니다. 안 쓰는 것을 지운 뒤 다시 저장해 주세요.`);return;}
   const dup=list().find(p=>samePromptText(p.text,insText.value));if(dup){prSel=dup.id;renderPr();toast('info',`이미 같은 지시문으로 저장된 프리셋이 있습니다: ${dup.name}`);return;}
   const name=await inputAsk('프리셋 이름을 적어 주세요. (24자까지)',`지시문 ${list().length+1}`,{ok:'저장'});if(name===null)return;
   const item=normalizePromptPresets([{name,text:insText.value}])[0];if(!item)return;list().push(item);prSel=item.id;commit();toast('success',`「${item.name}」 저장됨 · 공유하려면 「공유 코드 복사」를 누르세요.`);
  }),btn('공유 코드 붙여넣기',async()=>{
   const text=await inputAsk('받은 공유 코드(DARAK-PROMPT-1:로 시작)를 붙여 넣어 주세요.\n여러 개를 한꺼번에 넣어도 되고, 앞뒤에 다른 글이 섞여 있어도 코드만 찾아 읽습니다.','',{ok:'가져오기'});if(text===null||!text.trim())return;
   const {presets,bad}=decodePromptPresets(text);
   if(!presets.length){toast('error',bad?'공유 코드를 읽지 못했습니다. 코드가 잘리지 않았는지 확인해 주세요.':'공유 코드를 찾지 못했습니다. DARAK-PROMPT-1:로 시작하는 글자를 통째로 붙여 넣어 주세요.');return;}
   let added=0,dup=0,full=0;
   for(const p of presets){if(list().some(q=>samePromptText(q.text,p.text))){dup++;continue;}if(list().length>=PROMPT_PRESET_MAX){full++;continue;}const item=normalizePromptPresets([{name:p.name,text:p.text}])[0];list().push(item);prSel=item.id;added++;}
   const parts=[];if(added)parts.push(`${added}개 추가 · 칩을 누르면 적용됩니다`);if(dup)parts.push(`이미 있는 지시문 ${dup}개는 건너뜀`);if(full)parts.push(`${PROMPT_PRESET_MAX}개가 차서 ${full}개는 못 넣음`);if(bad)parts.push(`읽지 못한 코드 ${bad}개`);
   if(added)commit();toast(added?'success':'info',parts.join(' · '));
  }));
  const selActs=el('div','ttk-actions ttk-prompt-preset-actions');
  selActs.append(selBtn('공유 코드 복사',async p=>{
   const code=encodePromptPreset(p);let copied=false;try{await navigator.clipboard.writeText(code);copied=true;}catch{}
   if(copied)toast('success',`「${p.name}」 공유 코드를 복사했습니다. 게시판이나 메신저에 붙여 넣으면 됩니다.`);
   else await ask(`이 브라우저에서는 자동 복사가 막혀 있습니다. 아래 칸을 길게 눌러(또는 Ctrl+C) 직접 복사해 주세요.\n「${p.name}」`,{input:code,ok:'닫기',cancel:'닫기'});
  }),selBtn('지금 지시문으로 덮어쓰기',async p=>{
   if(!insText.value.trim()){toast('info','칸이 비어 있어 덮어쓸 수 없습니다.');return;}
   if(!await confirmAsk(`「${p.name}」을(를) 지금 칸의 지시문으로 바꿀까요?`,{ok:'덮어쓰기'}))return;
   const other=list().find(q=>q.id!==p.id&&samePromptText(q.text,insText.value));if(other){toast('info',`같은 지시문이 이미 「${other.name}」에 있습니다.`);return;}
   p.text=insText.value;commit();
  }),selBtn('이름 바꾸기',async p=>{const name=await inputAsk('새 이름 (24자까지)',p.name,{ok:'바꾸기'});if(name===null)return;p.name=normalizePromptPresets([{...p,name}])[0].name;commit();}),
  selBtn('삭제',async p=>{if(!await confirmAsk(`「${p.name}」 프리셋을 지울까요? 지금 칸의 지시문은 그대로 둡니다.`,{ok:'삭제',danger:true}))return;T().promptPresets=list().filter(q=>q.id!==p.id);prSel=null;commit();},'ttk-danger'));
  function renderPr(){
   const items=list();if(prSel&&!items.some(p=>p.id===prSel))prSel=null;if(!prSel)prSel=items.find(p=>samePromptText(p.text,insText.value))?.id||null;
   prRow.replaceChildren();prRow.hidden=!items.length;
   for(const p of items){const chip=btn(p.name,async()=>{
     if(unsaved()&&!samePromptText(p.text,insText.value)&&!(await confirmAsk(`칸에 저장하지 않은 지시문이 있습니다. 「${p.name}」(으)로 바꿀까요?`,{ok:'바꾸기'})))return;
     prSel=p.id;insText.value=p.text;settings.translation=normalizeTranslation({...T(),[textKey]:p.text});updateInsCount();if(T()[modeKey]!=='custom')setInsMode('custom');else trChanged();renderPr();
    },'ttk-prompt-preset-chip');
    chip.title=p.text.length>300?p.text.slice(0,300)+'…':p.text;chip.setAttribute('aria-label',`${p.name} 지시문 프리셋 적용`);chip.setAttribute('aria-pressed',String(samePromptText(p.text,insText.value)));if(p.id===prSel)chip.dataset.selected='true';prRow.append(chip);}
   prEmpty.hidden=!!items.length;prEmpty.textContent='저장한 지시문 프리셋이 아직 없습니다. 칸에 지시문을 적고 「지금 지시문 저장」을 눌러 주세요.';
   prCount.hidden=!items.length;prCount.textContent=`저장된 프리셋 ${items.length}/${PROMPT_PRESET_MAX}`;
   const sel=selected();selActs.hidden=!sel;for(const b of selBtns)b.disabled=!sel;
  }
  insText.addEventListener('change',renderPr);
  presetViews.push(renderPr);pr.append(prRow,prEmpty,prCount,acts,selActs);renderPr();insField.prepend(pr);}
 trBody.append(insBox,insField);
 }
 const tokRow=el('label','ttk-field');tokRow.append(el('strong','','최소 출력 토큰'),el('small','ttk-font-status','0이면 자동입니다. 추론 모델에서 빈 응답이 나오면 4000~8000으로 올려 보세요.'));const tok=el('input');tok.type='number';tok.min='0';tok.max='16000';tok.step='500';tok.value=String(T().minTokens);tok.addEventListener('change',()=>{settings.translation=normalizeTranslation({...T(),minTokens:tok.value});tok.value=String(T().minTokens);trChanged();});tokRow.append(tok);trBody.append(tokRow);
 const trStatus=el('p','ttk-note ttk-tr-status','');trStatus.setAttribute('aria-live','polite');trBody.append(trStatus);
 const trActions=el('div','ttk-actions');trActions.append(btn('프로필 목록 새로고침',fillTrProfiles),btn('보이는 응답 모두 번역',()=>{const n=messageTranslator.translateVisible();if(n)trStatus.textContent=`${n}개 응답 번역을 시작합니다.`;}),btn('이 채팅 번역 기록 삭제',async()=>{if(await confirmAsk('이 채팅에 저장된 번역을 모두 지울까요? 보낸 메시지의 번역 전 문장도 지워집니다.',{ok:'삭제',danger:true}))messageTranslator.clearChat();}));trBody.append(trActions);
 messageTranslator.onStatus=m=>{trStatus.textContent=m;};
 messageTranslator.onConflict=list=>{conflictBox.hidden=!list.length;if(!list.length)return;const ul=el('ul','');conflictBox.replaceChildren(el('strong','','다른 번역 확장이 켜져 있습니다'),el('p','',`감지됨: ${list.join(', ')}`),el('p','','두 확장이 같은 메시지를 번역하지 않도록 자동 번역을 멈췄습니다. 메시지의 번역 버튼은 계속 쓸 수 있습니다.'),ul);ul.append(el('li','','번역 모듈을 쓰려면 위 확장을 끄고 페이지를 새로고침하세요. 기본 번역은 자동 모드를 "없음"으로 바꾸면 됩니다.'),el('li','','다른 번역 확장을 계속 쓰려면 위의 모듈 목록에서 번역을 끄세요.'));const recheck=btn('다시 확인',()=>messageTranslator.checkConflicts());conflictBox.append(recheck);if(!conflictToastShown){conflictToastShown=true;globalThis.toastr?.warning?.(`${list.join(', ')}이(가) 켜져 있어 다락방의 자동 번역을 멈췄습니다. 하나만 켜 두세요. 자세한 안내는 다락방 › 번역에 있습니다.`,'번역 확장 중복',{timeOut:9000});}};
 fillTrProfiles();
 body.append(trPanel);

 // ---- 대필 ----
 const gwPanel=el('details','ttk-section');gwPanel.id='ttk-ghostwrite-section';gwPanel.hidden=!settings.modules.ghostwrite;gwPanel.append(el('summary','ttk-section-summary','대필 · 내 다음 메시지 쓰기'));
 const gwBody=el('div','ttk-controls');gwPanel.append(gwBody);
 gwBody.append(el('p','ttk-note','입력창 왼쪽의 깃펜 버튼을 누르면 지금 쓰는 RP 연결과 프리셋으로 내 캐릭터의 다음 메시지를 써서 입력창에 넣습니다. 자동으로 보내지 않으니 고친 뒤 직접 보내세요. 입력창에 메모나 대사를 적어 두면 그 방향대로 풀어 씁니다. 한 번 더 누르면 같은 방향으로 다시 쓰고, 되돌리기 버튼으로 대필 전 입력으로 돌아갑니다. 분량은 RP 연결의 프리셋(분량·출력 지침)을 그대로 따릅니다. 요청마다 RP 모델 사용량이 발생합니다.'));
 const G=()=>settings.ghostwrite;
 const gwLangRow=el('label','ttk-field');gwLangRow.append(el('strong','','쓰는 언어'));const gwLang=el('select');for(const [value,label] of [['ko','한국어 (번역 모듈의 입력 번역과 함께 쓰기 좋음)'],['chat','내 이전 메시지와 같은 언어']]){const o=el('option','',label);o.value=value;gwLang.append(o);}gwLang.value=G().language;gwLang.addEventListener('change',()=>{G().language=gwLang.value;save();});gwLangRow.append(gwLang);gwBody.append(gwLangRow);
 const gwInsRow=el('label','ttk-field');gwInsRow.append(el('strong','','항상 적용할 요청 (선택)'),el('small','ttk-font-status','예: 1인칭 현재형으로, 대사는 짧게, 속마음을 한 줄 넣기'));const gwIns=el('textarea');gwIns.rows=3;gwIns.maxLength=1000;gwIns.value=G().instruction;gwIns.addEventListener('change',()=>{settings.ghostwrite=normalizeGhostwrite({...G(),instruction:gwIns.value});save();});gwInsRow.append(gwIns);gwBody.append(gwInsRow);
 body.append(gwPanel);

 // ---- 용어집 (번역·대필 공용) ----
 const glPanel=el('details','ttk-section');glPanel.id='ttk-glossary-section';glPanel.hidden=!(settings.modules.translation||settings.modules.ghostwrite);glPanel.append(el('summary','ttk-section-summary','용어집 · 이름과 고유명사 (번역·대필 공용)'));
 const glBody=el('div','ttk-controls');glPanel.append(glBody);
 glBody.append(el('p','ttk-note','번역과 대필이 같은 이름·고유명사를 쓰도록 맞춰 두는 칸입니다. 한 줄에 하나씩 "원어 = 한국어"로 적으세요. 예: Northwatch = 북방 감시대, The Guild = 길드, Captain = 대장. 순서는 뒤바뀌어도 되고 메모도 적을 수 있습니다(예: 대장과는 반말 쓰는 사이). 번역과 대필 요청마다 함께 전달되어 토큰이 조금 더 듭니다.'));
 const glRow=el('label','ttk-field');glRow.append(el('strong','','용어집'),el('small','ttk-font-status',`최대 ${GLOSSARY_MAX}자`));const glText=el('textarea');glText.rows=7;glText.maxLength=GLOSSARY_MAX;glText.placeholder='Northwatch = 북방 감시대\nThe Guild = 길드';glText.value=settings.glossary;glText.addEventListener('change',()=>{settings.glossary=normalizeGlossary(glText.value);glText.value=settings.glossary;save();});glRow.append(glText);
 // v1.13.0: 용어집 프리셋 — 지금 용어집을 이름 붙여 저장해 두고 눌러서 갈아끼운다. 공유 코드(한 줄 글자)로 주고받는다.
 {const gp=el('div','ttk-prompt-presets ttk-glossary-presets');gp.append(el('strong','','내 용어집 프리셋'),el('small','ttk-note','아래 칸의 용어집을 이름 붙여 저장하고, 눌러서 바로 갈아끼웁니다. 작품·봇마다 용어집을 따로 두고 바꿔 쓸 때 편합니다.'));
  const gpRow=el('div','ttk-prompt-preset-chips');const gpEmpty=el('small','ttk-note');const gpCount=el('small','ttk-note');let gpSel=null;
  const toast=(kind,msg)=>globalThis.toastr?.[kind]?.(msg,'다락방');
  const list=()=>settings.glossaryPresets||(settings.glossaryPresets=[]);const selected=()=>list().find(p=>p.id===gpSel)||null;
  const commit=()=>{settings.glossaryPresets=normalizeGlossaryPresets(list());renderGp();trPanel.querySelector('.ttk-voice-links')?.dispatchEvent(new Event('refresh'));save();};
  const unsaved=()=>glText.value.trim()&&!list().some(p=>sameGlossaryText(p.text,glText.value));
  const selBtns=[];const selBtn=(label,action,cls)=>{const b=btn(label,()=>{const p=selected();if(p)action(p);},cls);selBtns.push(b);return b;};
  const acts=el('div','ttk-actions ttk-prompt-preset-actions');
  acts.append(btn('지금 용어집 저장',async()=>{
   if(!glText.value.trim()){toast('info','칸에 용어집을 먼저 적어 주세요.');return;}
   if(list().length>=GLOSSARY_PRESET_MAX){toast('error',`용어집 프리셋은 ${GLOSSARY_PRESET_MAX}개까지 저장할 수 있습니다. 안 쓰는 것을 지운 뒤 다시 저장해 주세요.`);return;}
   const dup=list().find(p=>sameGlossaryText(p.text,glText.value));if(dup){gpSel=dup.id;renderGp();toast('info',`이미 같은 용어집으로 저장된 프리셋이 있습니다: ${dup.name}`);return;}
   const name=await inputAsk('프리셋 이름을 적어 주세요. (24자까지)',`용어집 ${list().length+1}`,{ok:'저장'});if(name===null)return;
   const item=normalizeGlossaryPresets([{name,text:glText.value}])[0];if(!item)return;list().push(item);gpSel=item.id;commit();toast('success',`「${item.name}」 저장됨 · 공유하려면 「공유 코드 복사」를 누르세요.`);
  }),btn('공유 코드 붙여넣기',async()=>{
   const text=await inputAsk('받은 공유 코드(DARAK-GLOSSARY-1:로 시작)를 붙여 넣어 주세요.\n여러 개를 한꺼번에 넣어도 되고, 앞뒤에 다른 글이 섞여 있어도 코드만 찾아 읽습니다.','',{ok:'가져오기'});if(text===null||!text.trim())return;
   const {presets,bad}=decodeGlossaryPresets(text);
   if(!presets.length){toast('error',bad?'공유 코드를 읽지 못했습니다. 코드가 잘리지 않았는지 확인해 주세요.':'공유 코드를 찾지 못했습니다. DARAK-GLOSSARY-1:로 시작하는 글자를 통째로 붙여 넣어 주세요.');return;}
   let added=0,dup=0,full=0;
   for(const p of presets){if(list().some(q=>sameGlossaryText(q.text,p.text))){dup++;continue;}if(list().length>=GLOSSARY_PRESET_MAX){full++;continue;}const item=normalizeGlossaryPresets([{name:p.name,text:p.text}])[0];list().push(item);gpSel=item.id;added++;}
   const parts=[];if(added)parts.push(`${added}개 추가 · 칩을 누르면 적용됩니다`);if(dup)parts.push(`이미 있는 용어집 ${dup}개는 건너뜀`);if(full)parts.push(`${GLOSSARY_PRESET_MAX}개가 차서 ${full}개는 못 넣음`);if(bad)parts.push(`읽지 못한 코드 ${bad}개`);
   if(added)commit();toast(added?'success':'info',parts.join(' · '));
  }));
  const selActs=el('div','ttk-actions ttk-prompt-preset-actions');
  selActs.append(selBtn('공유 코드 복사',async p=>{
   const code=encodeGlossaryPreset(p);let copied=false;try{await navigator.clipboard.writeText(code);copied=true;}catch{}
   if(copied)toast('success',`「${p.name}」 공유 코드를 복사했습니다. 게시판이나 메신저에 붙여 넣으면 됩니다.`);
   else await ask(`이 브라우저에서는 자동 복사가 막혀 있습니다. 아래 칸을 길게 눌러(또는 Ctrl+C) 직접 복사해 주세요.\n「${p.name}」`,{input:code,ok:'닫기',cancel:'닫기'});
  }),selBtn('지금 용어집으로 덮어쓰기',async p=>{
   if(!glText.value.trim()){toast('info','칸이 비어 있어 덮어쓸 수 없습니다.');return;}
   if(!await confirmAsk(`「${p.name}」을(를) 지금 칸의 용어집으로 바꿀까요?`,{ok:'덮어쓰기'}))return;
   const other=list().find(q=>q.id!==p.id&&sameGlossaryText(q.text,glText.value));if(other){toast('info',`같은 용어집이 이미 「${other.name}」에 있습니다.`);return;}
   p.text=glText.value;commit();
  }),selBtn('이름 바꾸기',async p=>{const name=await inputAsk('새 이름 (24자까지)',p.name,{ok:'바꾸기'});if(name===null)return;p.name=normalizeGlossaryPresets([{...p,name}])[0].name;commit();}),
  selBtn('삭제',async p=>{if(!await confirmAsk(`「${p.name}」 프리셋을 지울까요? 지금 칸의 용어집은 그대로 둡니다.`,{ok:'삭제',danger:true}))return;settings.glossaryPresets=list().filter(q=>q.id!==p.id);for(const [key,id] of Object.entries(T().voices.links))if(id===p.id)delete T().voices.links[key];gpSel=null;commit();},'ttk-danger'));
  function renderGp(){
   const items=list();if(gpSel&&!items.some(p=>p.id===gpSel))gpSel=null;if(!gpSel)gpSel=items.find(p=>sameGlossaryText(p.text,glText.value))?.id||null;
   gpRow.replaceChildren();gpRow.hidden=!items.length;
   for(const p of items){const chip=btn(p.name,async()=>{
     if(unsaved()&&!sameGlossaryText(p.text,glText.value)&&!(await confirmAsk(`칸에 저장하지 않은 용어집이 있습니다. 「${p.name}」(으)로 바꿀까요?`,{ok:'바꾸기'})))return;
     gpSel=p.id;settings.glossary=normalizeGlossary(p.text);glText.value=settings.glossary;save();renderGp();
    },'ttk-prompt-preset-chip');
    chip.title=p.text.length>300?p.text.slice(0,300)+'…':p.text;chip.setAttribute('aria-label',`${p.name} 용어집 프리셋 적용`);chip.setAttribute('aria-pressed',String(sameGlossaryText(p.text,glText.value)));if(p.id===gpSel)chip.dataset.selected='true';gpRow.append(chip);}
   gpEmpty.hidden=!!items.length;gpEmpty.textContent='저장한 용어집 프리셋이 아직 없습니다. 칸에 용어집을 적고 「지금 용어집 저장」을 눌러 주세요.';
   gpCount.hidden=!items.length;gpCount.textContent=`저장된 프리셋 ${items.length}/${GLOSSARY_PRESET_MAX}`;
   const sel=selected();selActs.hidden=!sel;for(const b of selBtns)b.disabled=!sel;
  }
  glText.addEventListener('change',renderGp);
  gp.append(gpRow,gpEmpty,gpCount,acts,selActs);renderGp();glBody.append(gp);}
 glBody.append(glRow);
 body.append(glPanel);

 // ---- QR 보관함 ----
 const qrPanel=el('details','ttk-section');qrPanel.id='ttk-qr-section';qrPanel.hidden=!settings.modules.qr;qrPanel.append(el('summary','ttk-section-summary','QR 보관함'));
 const qrBody=el('div','ttk-controls');qrPanel.append(qrBody);
 qrBody.append(el('p','ttk-note','입력창의 QR 버튼(상자 모양)으로 보관함을 엽니다. "QR 실행"에서 세트별로 찾아 눌러 실행하고, "세트 관리"에서 세트를 전역·채팅별로 켜고 끄거나 가져오기·내보내기·전체 백업을 합니다. QR 자체는 SillyTavern의 Quick Reply 확장에 그대로 저장되며, 만들기와 편집은 확장 › Quick Reply에서 합니다.'));
 const qrOpt=(label,desc,key)=>{const row=el('label','ttk-module-row');row.append(info(label,desc));const c=el('input');c.type='checkbox';c.checked=settings.qr[key];c.addEventListener('change',()=>{settings.qr[key]=c.checked;save();qrVault.applyBar();});row.append(c);qrBody.append(row);};
 qrOpt('입력창 위 QR 바 숨기기','보관함으로 대신 쓰고 화면을 넓힙니다. 끄면 원래 QR 바도 함께 보입니다.','hideBar');
 qrOpt('실행하면 보관함 닫기','끄면 여러 QR을 이어서 누를 수 있습니다.','closeOnRun');
 body.append(qrPanel);

 // ---- 통합 조회 ----
 const invPanel=el('details','ttk-section');invPanel.id='ttk-inventory-section';invPanel.hidden=!settings.modules.inventory;invPanel.append(el('summary','ttk-section-summary','통합 조회 · 테마 / 프롬프트 / 확장 점검'));
 const invBody=el('div','ttk-controls');invPanel.append(invBody);
 invBody.append(el('p','ttk-note','설치된 UI 테마, 채팅 완성 프리셋(프롬프트), 확장을 한 창에서 확인하고 오류와 충돌을 점검합니다. 점검은 읽기만 합니다. 프롬프트 탭에서는 프리셋을 골라 한 번에 지울 수 있습니다. 확장의 스크립트 오류는 이 모듈을 켠 뒤에 발생한 것만 기록됩니다.'));
 const invActions=el('div','ttk-actions');invActions.append(btn('통합 조회 열기',()=>inventory.open()));invBody.append(invActions);
 body.append(invPanel);

 // ---- 프로필 사진 ----
 const avPanel=el('details','ttk-section');avPanel.id='ttk-avatars-section';avPanel.hidden=!settings.modules.avatars;avPanel.append(el('summary','ttk-section-summary','프로필 사진'));
 const avBody=el('div','ttk-controls');avPanel.append(avBody);
 avBody.append(el('p','ttk-note',`봇과 내 페르소나마다 사진을 최대 ${MAX_PER_OWNER}장까지 등록합니다. SillyTavern의 원래 아바타 파일은 바꾸지 않고, 채팅에 보이는 사진만 바꿉니다. 사진은 서버의 사용자 파일로 올라가며 긴 변 512px로 줄입니다.`));
 if(inWindow&&avatars){
  avBody.append(el('p','ttk-note','여기서 바로 사진을 올리고 기본 사진을 고릅니다. 사진 변경은 즉시 저장되며 「취소」로 되돌리지 않습니다. 새 메시지는 그 시점의 기본 사진을 기억하므로 이전 메시지는 바뀌지 않습니다. 메시지마다 바꾸려면 메시지의 ⋯ 메뉴에 생기는 ID 아이콘을 쓰세요.'));
  const avBox=el('div','ttk-av-inline');avBody.append(avBox);avatars.mountInline(avBox);
 }else{
  avBody.append(el('p','ttk-note','입력창 옆 "프로필 사진" 버튼에서 등록하고 기본 사진을 고릅니다. 새 메시지는 그 시점의 기본 사진을 기억하므로 이전 메시지는 바뀌지 않습니다. 메시지마다 바꾸려면 메시지의 ⋯ 메뉴에 생기는 ID 아이콘을 쓰세요.'));
  const avActions=el('div','ttk-actions');avActions.append(btn('프로필 사진 열기',()=>avatars.open()));avBody.append(avActions);
 }
 body.append(avPanel);

 // ---- 인물 프로필 (구 화자 얼굴) ----
 const faPanel=el('details','ttk-section');faPanel.id='ttk-faces-section';faPanel.hidden=!settings.modules.faces;faPanel.append(el('summary','ttk-section-summary','인물 프로필'));
 if(faces)faPanel.append(faces.buildPanel(btn));
 body.append(faPanel);

 // ---- 테마 이미지 교체 ----
 const tiPanel=el('details','ttk-section');tiPanel.id='ttk-themeimg-section';tiPanel.hidden=!settings.modules.themeImages;tiPanel.append(el('summary','ttk-section-summary','테마 이미지 교체'));
 const tiBody=el('div','ttk-controls');tiPanel.append(tiBody);
 tiBody.append(el('p','ttk-note','현재 테마의 사용자 CSS에서 이미지 주소를 찾아, 항목마다 내 파일로 바꿉니다. 테마 파일은 건드리지 않고 이 브라우저에만 저장되며 테마별로 따로 기억합니다. 다른 기기에서는 다시 지정해야 합니다.'));
 tiBody.append(el('p','ttk-note','「아이콘」 탭에서는 다락방이 정한 아이콘(상단 메뉴·입력창·메시지 버튼·설정 창·다른 확장 버튼)을 내 파일, SVG 코드, 내장 Lucide 아이콘으로 바꿉니다. 모든 테마 공통으로 바꾸거나 테마마다 따로 덮어쓸 수 있습니다.'));
 tiBody.append(el('p','ttk-note','"테마 이미지 교체"가 만든 스타일은 사용자 CSS 뒤에 덧붙여 적용됩니다. 끄면 바로 원래대로 돌아갑니다.'));
 const tiActions=el('div','ttk-actions');tiActions.append(btn('테마 이미지 교체 열기',()=>themeImages.open()));tiBody.append(tiActions);
 body.append(tiPanel);

 // ---- v1.24.0: 찾기 · 발췌 ----
 const pgPanel=el('details','ttk-section');pgPanel.id='ttk-pages-section';pgPanel.hidden=!settings.modules.pages;pgPanel.append(el('summary','ttk-section-summary','찾기 · 발췌'));
 {const pgBody=el('div','ttk-controls');pgPanel.append(pgBody);
  pgBody.append(el('p','ttk-note','요술봉 메뉴에 「채팅에서 찾기」와 「지면 발췌」가 생깁니다. 설정 창을 닫은 뒤 채팅을 열고 쓰세요. 자주 쓰면 디자인의 「입력창 버튼」에서 입력창 옆으로 꺼낼 수 있습니다.'),
   el('p','ttk-note','채팅에서 찾기: 이 채팅 전체의 원문과 저장된 번역문을 함께 찾고, 누르면 그 메시지로 갑니다. 모델을 부르지 않습니다.'),
   el('p','ttk-note','지면 발췌: 고른 메시지를 지금 테마 그대로 이미지나 HTML 코드로 만듭니다. 이름을 바꿔 넣을 수 있고, 채팅 파일은 바뀌지 않습니다. 코드에는 사진과 장식 그림이 들어가 크기가 커질 수 있습니다.'));}
 body.append(pgPanel);

 // ---- 이미지 모아보기 ----
 const galPanel=el('details','ttk-section');galPanel.id='ttk-gallery-section';galPanel.hidden=!settings.modules.gallery;galPanel.append(el('summary','ttk-section-summary','이미지 모아보기'));
 const galBody=el('div','ttk-controls');galPanel.append(galBody);
 galBody.append(el('p','ttk-note','이 채팅의 메시지에 붙은 이미지와, 서버에 저장된 이미지 폴더를 한 창에서 봅니다. 읽기 전용이라 아무것도 바꾸거나 지우지 않습니다.'));
 const galActions=el('div','ttk-actions');galActions.append(btn('이미지 모아보기 열기',()=>gallery.open()));galBody.append(galActions);
 body.append(galPanel);

 // ---- 날씨·분위기 ----
 const wxPanel=el('details','ttk-section');wxPanel.id='ttk-weather-section';wxPanel.hidden=!settings.modules.weather;wxPanel.append(el('summary','ttk-section-summary','날씨 · 분위기'));
 if(weather)wxPanel.append(weather.buildPanel(btn),fxDiagRow(el,btn));
 body.append(wxPanel);

 // ---- v1.8.0: CSS 서랍 ----
 const cdPanel=el('details','ttk-section');cdPanel.id='ttk-cssdrawer-section';cdPanel.hidden=!settings.modules.cssDrawer;cdPanel.append(el('summary','ttk-section-summary','CSS 서랍'));
 if(cssDrawer)cdPanel.append(cssDrawer.buildPanel({btn,confirmAsk}));
 body.append(cdPanel);
 // ---- v1.14.0: 조각 프롬프트 ----
 const snPanel=el('details','ttk-section');snPanel.id='ttk-snippets-section';snPanel.hidden=!settings.modules.snippets;snPanel.append(el('summary','ttk-section-summary','조각 프롬프트'));
 if(snippets)snPanel.append(snippets.buildPanel({btn,confirmAsk}));
 body.append(snPanel);
 // ---- v1.8.0: 이름 치환 ----
 const nmPanel=el('details','ttk-section');nmPanel.id='ttk-names-section';nmPanel.hidden=!settings.modules.names;nmPanel.append(el('summary','ttk-section-summary','이름 치환 · 화면 표시만'));
 if(names)nmPanel.append(names.buildPanel({btn,confirmAsk}));
 body.append(nmPanel);

 // ---- 모바일 최적화 ----
 const optPanel=el('details','ttk-section');optPanel.id='ttk-optimization-section';optPanel.hidden=!settings.modules.optimization;optPanel.append(el('summary','ttk-section-summary','모바일 최적화'));
 const optBody=el('div','ttk-controls');optPanel.append(optBody);
 optBody.append(el('p','ttk-note','다른 모듈과 따로 동작하는 성능 모듈입니다. 디자인·번역 등을 꺼도 켤 수 있고, 이 모듈을 꺼도 다른 모듈은 그대로입니다. SillyTavern 설정은 바꾸지 않으며 끄면 즉시 원래대로 돌아갑니다.'));
 const optState=el('p','ttk-note ttk-opt-state','');optState.setAttribute('aria-live','polite');optBody.append(optState);
 const O=()=>settings.optimization;const optChanged=()=>{save();optimizer.apply();};
 const optScope=el('fieldset','ttk-choice');optScope.append(el('legend','','적용 대상'));for(const [value,label,desc] of [['mobile','모바일에서만','화면 폭 1000px 이하이거나 터치 기기일 때만 적용합니다.'],['always','항상','PC에서도 적용합니다. 사양이 낮은 PC에 유용합니다.']]){const row=el('label','ttk-choice-row');const r=el('input');r.type='radio';r.name='ttk-opt-scope';r.value=value;r.checked=O().scope===value;r.addEventListener('change',()=>{if(r.checked){O().scope=value;optChanged();}});const text=el('span','ttk-option-label');text.append(el('strong','',label),el('small','',desc));row.append(r,text);optScope.append(row);}optBody.append(optScope);
 const optRow=(label,desc,key)=>{const row=el('label','ttk-module-row');row.append(info(label,desc));const c=el('input');c.type='checkbox';c.checked=O()[key];c.addEventListener('change',()=>{O()[key]=c.checked;optChanged();});row.append(c);optBody.append(row);};
 optRow('화면 밖 메시지 그리기 건너뛰기','화면에서 멀리 떨어진 메시지의 배치와 그리기를 미뤄 긴 채팅의 스크롤과 입력 반응을 가볍게 합니다. 화면에 보이는 메시지는 그대로 그리므로 테마 장식이 잘리지 않습니다. 마지막 메시지와 편집 중인 메시지는 제외합니다. 메시지 이미지는 비동기로 디코딩합니다.','offscreen');
 {const row=el('label','ttk-slider ttk-opt-distance');const line=el('span','ttk-slider-label');const out=el('output','',`화면 ${O().distance}개`);line.append(el('strong','','건너뛰기 시작 거리'),out);const input=el('input');input.type='range';Object.assign(input,{min:OFFSCREEN_DISTANCE.min,max:OFFSCREEN_DISTANCE.max,step:1,value:O().distance});input.addEventListener('input',()=>{O().distance=clampDistance(input.value);out.textContent=`화면 ${O().distance}개`;});input.addEventListener('change',()=>{O().distance=clampDistance(input.value);optChanged();});row.append(line,input,el('small','ttk-note','화면 위아래로 이만큼 떨어진 메시지부터 건너뜁니다. 크게 하면 빠르게 스크롤할 때 빈 자리가 덜 보이고, 작게 하면 더 가볍습니다. 기본은 2입니다.'));optBody.append(row);}
 optRow('블러·그림자 효과 끄기','배경 흐림(blur)과 글자·상자 그림자를 끕니다. 모바일에서 부담이 큰 효과입니다.','effects');
 optRow('입력할 때 화면 확대 방지','입력칸 글자를 16px 이상으로 맞춰 iOS가 입력할 때 화면을 확대하지 않게 합니다.','zoom');
 optRow('요술봉 메뉴 잘림 방지 (모바일)','긴 글 입력 중에도 요술봉 메뉴의 높이와 위치를 화면 안에 맞추고, 모든 항목을 스크롤로 볼 수 있게 합니다. 입력창의 크기는 그대로 유지하며 PC에는 적용하지 않습니다.','wandMenu');
 optRow('장문 입력창 높이 조절 (모바일)','긴 글은 화면에 보이는 높이의 약 40%까지 자동으로 늘고 그 이상은 입력창 안에서 스크롤합니다. 짧은 글의 높이와 PC 동작은 그대로 유지합니다.','longInput');
 optRow('애니메이션 줄이기','전환·움직임 효과를 없앱니다. 로딩 표시 회전은 유지합니다. 화면이 딱딱하게 느껴질 수 있어 기본은 꺼짐입니다.','motion');
 optBody.append(el('p','ttk-note','함께 보면 좋은 SillyTavern 설정: 사용자 설정의 "불러올 메시지 수"를 50~100으로 두면 긴 채팅을 여는 속도가 가장 크게 좋아집니다. 이 값은 다락방이 바꾸지 않습니다.'));
 body.append(optPanel);
 optimizer.onState=st=>{optState.textContent=!st.enabled?'':st.active?`적용 중 · ${st.mobile?'모바일 화면':'PC 화면'} · 현재 표시된 메시지 ${st.messages}개`:'대기 중 · 지금은 PC 화면이라 적용하지 않습니다. PC에서도 쓰려면 적용 대상을 "항상"으로 바꾸세요.';};

 const section=el('details','ttk-section');section.id='ttk-theme-section';section.hidden=!settings.modules.design;section.append(el('summary','ttk-section-summary','테마 및 가독성 설정'));
 const controls=el('div','ttk-controls');section.append(controls);body.append(section);
 // v0.23.6: 미리보기는 기본이 고정 해제 — 필요할 때만 머리말의 '고정'으로 화면 위에 붙입니다(기기별 저장).
 const preview=el('div','ttk-mini-preview');preview.setAttribute('aria-label','테마 미리보기');
 const previewHead=el('div','ttk-preview-header');previewHead.append(el('span','','미리보기 · 실시간'));
 const PIN_KEY='darak-preview-pin';const pinned=()=>{try{return localStorage.getItem(PIN_KEY)==='on';}catch{return false;}};
 const pinBtn=el('button','ttk-preview-pin','고정');pinBtn.type='button';
 const syncPin=()=>{const on=pinned();preview.dataset.pinned=on?'true':'false';pinBtn.setAttribute('aria-pressed',String(on));};
 pinBtn.addEventListener('click',()=>{try{localStorage.setItem(PIN_KEY,pinned()?'off':'on');}catch{}syncPin();});
 previewHead.append(pinBtn);syncPin();
 const previewBox=el('div','ttk-preview-message');
 const previewName=el('strong','ttk-preview-name','CHARACTER');
 const narration=el('p','ttk-preview-narration','그는 창밖을 바라보다 천천히 고개를 돌렸다. 비에 젖은 유리창 너머로 가로등 불빛이 번지고, 방 안에는 식어 가는 ');narration.append(el('em','','찻잔의 김'),document.createTextNode('만 희미하게 남아 있었다.'));
 const dialogue=el('p','ttk-preview-dialogue');dialogue.append(el('span','ttk-preview-dlg-text','“오늘은 여기까지 이야기해도 괜찮아. 나머지는 내일 다시 듣고 싶어.”'));
 const narration2=el('p','ttk-preview-narration','소리 없이 책장이 넘어갔다. 짧은 침묵이 이어지는 동안 누구도 먼저 입을 열지 않았고, 시계 초침 소리만 또렷하게 들렸다.');
 previewBox.append(previewName,narration,dialogue,narration2);preview.append(previewHead,previewBox);controls.append(preview);
 // v0.23: 테마는 한 줄 4칸 칩(색 견본 + 이름), 설명은 고른 테마 하나만 아래에.
 const themes=el('div','ttk-theme-chips');themes.setAttribute('role','group');themes.setAttribute('aria-label','테마');const themeButtons=[];
 for(const [id,t] of Object.entries(THEMES)){
   if(id==='nightcap')continue;
   const b=btn('',()=>{settings.design=selectTheme(settings.design,id);syncControls();changed();},'ttk-theme-chip');b.style.setProperty('--ttk-sample-bg',t.bg);b.style.setProperty('--ttk-sample-surface',t.surface);b.style.setProperty('--ttk-sample-text',t.text);b.style.setProperty('--ttk-sample-accent',t.accent);
   const sw=el('span','ttk-theme-swatch');sw.append(el('span','ttk-theme-swatch-line'),el('span','ttk-theme-swatch-chip'));
   b.append(sw,el('strong','',t.name.split(' · ')[0]));themes.append(b);themeButtons.push([id,b]);
 }
 const themeDesc=el('p','ttk-theme-desc');
 // v1.23.0: 테마 지정. 「이 봇만」으로 저장한 봇만 따로 보이고 나머지는 공통 테마를 쓴다.
 const scopeBox=el('div','ttk-field ttk-theme-scope');
 {const ctx=nowCtx(),key=botKey(ctx),name=botLabel(ctx);
  const seg=el('div','ttk-seg');seg.setAttribute('role','group');seg.setAttribute('aria-label','테마 지정');
  const note=el('p','ttk-note ttk-scope-note');const saved=el('details','ttk-subsection');const savedSum=el('summary'),savedBody=el('div','ttk-controls ttk-scope-list');saved.append(savedSum,savedBody);
  const pick=on=>{setBotOnly(on);syncControls();changed();paint();};
  const bAll=el('button','ttk-seg-btn','모든 채팅'),bBot=el('button','ttk-seg-btn',key?`이 봇만 · ${name}`:'이 봇만');for(const b of [bAll,bBot])b.type='button';
  bAll.addEventListener('click',()=>pick(false));bBot.addEventListener('click',()=>pick(true));bBot.disabled=!key;seg.append(bAll,bBot);
  const paint=()=>{const on=!!botEdit;bAll.setAttribute('aria-pressed',String(!on));bBot.setAttribute('aria-pressed',String(on));
   note.textContent=!key?'봇의 채팅을 연 뒤 설정 창을 열면 그 봇에만 쓸 테마를 저장할 수 있습니다.':on?`아래에서 고르는 테마와 색은 「저장 후 닫기」를 누르면 ${name}에만 저장됩니다. 다른 채팅의 테마는 바뀌지 않습니다. 글꼴 · 글자 크기 · 사진 크기는 모든 채팅에 함께 적용됩니다.`:'고르는 테마를 모든 채팅에 씁니다. 따로 저장한 봇은 그 봇의 테마로 보입니다.';
   const cards=Object.entries(settings.botThemes.cards).filter(([k])=>k!==key);saved.hidden=!cards.length;savedSum.textContent=`따로 저장한 다른 봇 ${cards.length}개`;
   savedBody.replaceChildren(...cards.map(([k,v])=>{const row=el('div','ttk-scope-item');const t=v.look.theme==='nightcap'?{club:'칵테일 바',pub:'아메리칸 펍',late:'심야 주점'}[v.nightcap]:THEMES[v.look.theme].name.split(' · ')[0];row.append(el('span','',`${v.label||k.replace(/^\w+:/,'')} · ${t}`),btn('공통 테마로',()=>{delete settings.botThemes.cards[k];changed();paint();}));return row;}));};
  paint();scopeBox.append(el('strong','','테마 지정'),seg,note,saved);}
 controls.append(scopeBox,themes,themeDesc);
 // v1.21.0 나이트캡: 바 스타일 세 가지를 테마 칩 줄에 각각 칩으로 둔다(테마는 나이트캡 하나, 스타일만 다름).
 // 팔레트가 나이트캡 기본 컬러칩 그대로면 스타일에 맞는 칩으로 같이 바꾸고, 직접 고친 색은 그대로 둔다.
 const NC_STYLES=[['club','칵테일 바','로제'],['pub','아메리칸 펍','버번'],['late','심야 주점','블루문']];const ncBtns={};
 const ncChip=name=>{const [,o]=variantDefs.nightcap.find(([n])=>n===name)||[,{}];return Object.fromEntries(['bg','surface','raised','text','muted','accent','border','user','ai'].map(k=>[k,o[k]||THEMES.nightcap[k]]));};
 for(const [value,label,chip] of NC_STYLES){
   const b=btn('',()=>{
     const pal=settings.design.palettes.nightcap||{};const stock=variantDefs.nightcap.some(([n])=>{const v=ncChip(n);return Object.keys(v).every(k=>String(pal[k]||'').toLowerCase()===v[k].toLowerCase());});
     settings.design=selectTheme(settings.design,'nightcap');settings.design.nightcap=value;
     if(stock){settings.design.palettes.nightcap=ncChip(chip);settings.design.custom=settings.design.palettes.nightcap;}
     syncControls();changed();},'ttk-theme-chip');
   const sw=el('span','ttk-theme-swatch');sw.append(el('span','ttk-theme-swatch-line'),el('span','ttk-theme-swatch-chip'));
   b.append(sw,el('strong','',label));themes.append(b);ncBtns[value]=b;}
 const NC_DESC={club:'칵테일 바 · 병 선반 아래 황동 아치 사진과 네온 마티니 간판',pub:'아메리칸 펍 · 전구 테두리 간판, 사진 패널과 레터보드 메뉴판',late:'심야 주점 · 벽돌 벽의 네온 링과 카운터'};
 const ncPaint=()=>{const on=settings.design.theme==='nightcap',st=settings.design.nightcap||'club';
   // 칩 견본색은 컬러칩 목록(variantDefs)이 만들어진 뒤에 채운다.
   for(const [value,,chip] of NC_STYLES){const b=ncBtns[value];if(b.dataset.sample)continue;let c;try{c=ncChip(chip);}catch{break;}for(const k of ['bg','surface','text','accent'])b.style.setProperty(`--ttk-sample-${k}`,c[k]);b.dataset.sample='1';}
   for(const [v,b] of Object.entries(ncBtns))b.setAttribute('aria-pressed',String(on&&st===v));
   // syncControls가 테마 설명을 쓴 다음에 스타일 설명으로 바꾼다.
   if(on)queueMicrotask(()=>{if(settings.design.theme==='nightcap')themeDesc.textContent=`나이트캡 · Nightcap · ${NC_DESC[settings.design.nightcap||'club']||''}`;});};
 controls.append(el('p','ttk-note','테마를 바꾸면 팔레트와 레이아웃만 바뀌고, 폰트와 가독성 설정은 그대로입니다.'));
 // v0.23: 글꼴 목록의 각 이름을 그 글꼴로 표시합니다. 목록을 열었을 때 화면에 보이는 글꼴만 불러옵니다.
 let openPicker=null;
 // 패널을 다시 만들어도(설정 가져오기 등) 리스너가 쌓이지 않게, 이전 것을 떼고 새로 붙입니다.
 if(globalThis.__ttkFontPickerDown)document.removeEventListener('pointerdown',globalThis.__ttkFontPickerDown,true);
 globalThis.__ttkFontPickerDown=e=>{if(openPicker&&!openPicker.contains(e.target))openPicker.close();};
 document.addEventListener('pointerdown',globalThis.__ttkFontPickerDown,true);
 function makeFontRow(title,key){
  const row=el('div','ttk-field ttk-font-field');const label=el('strong','',title);const labelId=`ttk-font-label-${key}`;label.id=labelId;row.append(label);
  const wrap=el('div','ttk-font-picker');
  const trigger=el('button','ttk-font-trigger');trigger.type='button';trigger.setAttribute('aria-haspopup','listbox');trigger.setAttribute('aria-expanded','false');trigger.setAttribute('aria-labelledby',labelId);
  const list=el('div','ttk-font-list');list.setAttribute('role','listbox');list.hidden=true;
  const options=new Map();let io=null,current=settings.design[key];
  const build=()=>{list.replaceChildren();options.clear();io?.disconnect?.();io=null;
  for(const [category,groupLabel] of Object.entries(FONT_GROUPS)){
    const ids=Object.keys(FONTS).filter(id=>FONTS[id].category===category);if(!ids.length)continue;
    list.append(el('div','ttk-font-group',groupLabel));list.lastChild.setAttribute('role','presentation');
    for(const id of ids){const f=FONTS[id];const o=el('div','ttk-font-option',f.name);o.tabIndex=-1;o.setAttribute('role','option');o.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();o.click();}});o.dataset.font=id;o.style.setProperty('font-family',f.family,'important');o.addEventListener('click',()=>{api.close();if(current===id)return;api.value=id;settings.design[key]=id;syncPreview();changed();updateStatus();trigger.focus();});options.set(id,o);list.append(o);}
  }};build();
  const note=el('small','ttk-font-status');
  const paint=()=>{const f=FONTS[current];trigger.textContent=f?.name||'';if(f?.family)trigger.style.setProperty('font-family',f.family,'important');else trigger.style.removeProperty('font-family');for(const [id,o] of options)o.setAttribute('aria-selected',String(id===current));};
  const api={
   get value(){return current;},set value(v){current=FONTS[v]?v:current;paint();},
   contains:n=>wrap.contains(n),
   open(){if(openPicker&&openPicker!==api)openPicker.close();openPicker=api;list.hidden=false;trigger.setAttribute('aria-expanded','true');fontPreviewNode(current);
    if(!io&&typeof IntersectionObserver!=='undefined')io=new IntersectionObserver(entries=>{for(const en of entries)if(en.isIntersecting){fontPreviewNode(en.target.dataset.font);io.unobserve(en.target);}},{root:list,rootMargin:'80px 0px'});
    if(io)for(const o of options.values())io.observe(o);else for(const id of options.keys())fontPreviewNode(id);
    const sel=options.get(current);if(sel){list.scrollTop=Math.max(0,sel.offsetTop-list.clientHeight/2);sel.focus({preventScroll:true});}},
   close(){if(list.hidden)return;list.hidden=true;trigger.setAttribute('aria-expanded','false');if(openPicker===api)openPicker=null;},
  };
  trigger.addEventListener('click',()=>list.hidden?api.open():api.close());
  list.addEventListener('keydown',e=>{const items=[...options.values()],i=items.indexOf(document.activeElement);if(e.key==='Escape'){e.preventDefault();api.close();trigger.focus();}else if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();const n=items[Math.min(items.length-1,Math.max(0,i+(e.key==='ArrowDown'?1:-1)))];n?.focus();}});
  const updateStatus=async()=>{
    const id=current,f=FONTS[id];if(!f)return;
    if(f.source==='web'){
      note.textContent='웹폰트 불러오는 중…';
      const first=[].concat(f.face||[])[0]?.family?`'${[].concat(f.face)[0].family}'`:f.family.split(',')[0];
      try{
        await new Promise(r=>setTimeout(r,60));
        await document.fonts?.load?.(`16px ${first}`,'가나다 Abc');
        if(current!==id)return;
        note.textContent=document.fonts?.check?.(`16px ${first}`,'가나다 Abc')?'웹폰트 적용됨 · 선택한 글꼴만 인터넷에서 불러옵니다':'웹폰트를 불러오지 못했습니다 · 인터넷 연결을 확인하세요. 기기 기본 글꼴로 표시됩니다';
      }catch{if(current===id)note.textContent='웹폰트를 불러오지 못했습니다 · 기기 기본 글꼴로 표시됩니다';}
    }else{note.textContent='시스템 기본 글꼴';}
  };
  api.updateStatus=updateStatus;api.rebuild=()=>{build();paint();};paint();
  wrap.append(trigger,list);row.append(wrap,note);controls.append(row);return api;
 }
 // ---- 지문·대사 서식 (v1.1.0) ---- 굵기 · 기울임 · 밑줄. 안내 문구는 화면에 항상 보이는 글로 두고, 마우스를 올려야 뜨는 설명은 쓰지 않는다.
 let narrStyle=null,dlgStyle=null,emphPaint=null;
 function makeStyleRow(title,styleKey,fontKey,isDialogue){
  const box=el('div','ttk-field ttk-style-field');box.append(el('strong','',`${title} 서식`));
  const seg=(label,items,onPick)=>{const wrap=el('div','ttk-style-line');wrap.append(el('small','ttk-style-sub',label));const g=el('div','ttk-seg');g.setAttribute('role','group');g.setAttribute('aria-label',`${title} ${label}`);const map={};for(const [value,text] of items){const b=el('button','ttk-seg-btn',text);b.type='button';b.addEventListener('click',()=>onPick(value));map[value]=b;g.append(b);}wrap.append(g);box.append(wrap);return map;};
  const wBtns=seg('굵기',WEIGHT_STEPS,v=>{settings.design[styleKey].weight=v;syncPreview();changed();});
  const iLine=el('div','ttk-style-line');
  const iRow=el('label','ttk-style-check');const iBox=el('input');iBox.type='checkbox';iBox.addEventListener('change',()=>{settings.design[styleKey].italic=iBox.checked;syncPreview();changed();});iRow.append(iBox,el('span','','기울임체'));iLine.append(iRow);box.append(iLine);
  const uBtns=seg('밑줄',UNDERLINES,v=>{settings.design[styleKey].underline=v;syncPreview();changed();});
  const note=el('small','ttk-note ttk-style-note');box.append(note);
  controls.append(box);
  return {paint(){
   const st=settings.design[styleKey],fid=settings.design[fontKey];
   for(const [v,b] of Object.entries(wBtns)){b.setAttribute('aria-pressed',String(st.weight===v));b.dataset.dim=String(v!=='auto'&&!resolveWeight(fid,v).exact);}
   iBox.checked=!!st.italic;
   const overlap=isDialogue&&settings.design.theme==='nocturne';
   for(const [v,b] of Object.entries(uBtns)){b.setAttribute('aria-pressed',String(st.underline===v));b.dataset.dim=String(overlap&&v==='marker');}
   const ws=fontWeights(fid);
   const lines=[ws?`이 글꼴이 가진 굵기는 ${ws.join('·')}입니다. 흐리게 보이는 단계는 이 글꼴에 없는 굵기라 가까운 굵기로 표시됩니다.`:'이 글꼴이 가진 굵기를 알 수 없어서 모든 단계를 고를 수 있습니다.'];
   lines.push(isDialogue?'굵기 \'기본\'은 테마 기본 그대로입니다(페이퍼·녹턴의 대사는 굵게).':'굵기 \'기본\'은 테마 기본 그대로입니다.');
   if(overlap)lines.push('녹턴 대사는 자막식 배경이 이미 깔려 있어서 형광펜이 흐리게 보이지만, 고르면 그 위에 연하게 겹쳐 적용됩니다.');
   note.textContent=lines.join(' ');
  }};
 }
 const font=makeFontRow('지문 폰트','font');
 narrStyle=makeStyleRow('지문','narrationStyle','font',false);
 const dialogueFont=makeFontRow('대사 폰트','dialogueFont');
 dlgStyle=makeStyleRow('대사','dialogueStyle','dialogueFont',true);
 {const {row,box}=checkRow('강조 서식','*강조*를 기울임 + 한 단계 굵게로 구분','ttk-emph-row');box.addEventListener('change',()=>{settings.design.emphasis=box.checked;syncPreview();changed();});
  const note=el('small','ttk-note ttk-emph-note');controls.append(row,note);
  emphPaint=()=>{box.checked=settings.design.emphasis===true;const m=emphasisOf(settings.design.font,settings.design.narrationStyle.weight);note.textContent=`지문 전체를 *별표*로 감싸 쓰는 봇이면 끄는 편이 좋습니다. 한 문단의 지문 80% 이상이 별표면 자동으로 뺍니다. 지금 글꼴·굵기에서는 ${m.mode==='weight'?'한 단계 굵게':'포인트 색(더 굵게 할 수 없어서)'}로 구분합니다.`;};}
 // ---- 내 글꼴 추가 (v0.24.0) ----
 const ufSection=el('details','ttk-subsection');ufSection.append(el('summary','','내 글꼴 추가'));
 ufSection.append(el('p','ttk-note',`웹폰트를 세 칸으로 추가합니다. 세 번째 칸에는 CSS 주소(Google Fonts 등), 글꼴 파일 주소(woff2·woff·ttf·otf), @font-face 코드 중 아무거나 붙여 넣으면 알아서 구분합니다. 최대 ${USER_FONT_MAX}개, https 주소만 쓸 수 있고 고른 글꼴만 불러옵니다.`));
 const ufField=(title,node)=>{const r=el('label','ttk-field ttk-uf-field');r.append(el('strong','',title),node);return r;};
 const ufName=el('input');ufName.type='text';ufName.placeholder='예: 부크크 명조';ufName.maxLength=60;
 const ufFamily=el('input');ufFamily.type='text';ufFamily.placeholder='예: BookkMyungjo (@font-face 코드면 비워도 됩니다)';ufFamily.maxLength=60;
 const ufSrc=el('textarea');ufSrc.rows=5;ufSrc.placeholder="https://…  또는  @font-face{font-family:'이름';src:url('https://…/font.woff2') format('woff2');}";ufSrc.maxLength=20000;
 const ufMsg=el('small','ttk-note');ufMsg.setAttribute('role','status');
 const ufList=el('div','ttk-uf-list');
 const ufAdd=btn('추가',()=>addUserFont());
 function refreshFontRows(){for(const r of [font,dialogueFont]){r.rebuild();}}
 function renderUf(){ufList.replaceChildren();const n=settings.userFonts.length;ufAdd.disabled=n>=USER_FONT_MAX;
  if(!n){ufList.append(el('small','ttk-note','추가한 글꼴이 없습니다.'));return;}
  ufList.append(el('small','ttk-note',`추가한 글꼴 ${n}/${USER_FONT_MAX}`));
  for(const u of settings.userFonts){const r=el('div','ttk-uf-item');const nm=el('span','',u.name);nm.style.setProperty('font-family',FONTS[userFontId(u)]?.family||'inherit','important');
   const del=btn('삭제',async()=>{if(!await confirmAsk(`"${u.name}" 글꼴을 목록에서 지울까요?`))return;settings.userFonts=settings.userFonts.filter(x=>x.id!==u.id);setUserFonts(settings.userFonts);settings.design=normalizeDesign(settings.design);refreshFontRows();syncControls();renderUf();changed();});
   r.append(nm,del);ufList.append(r);}}
 async function addUserFont(){
  ufMsg.textContent='';
  if(settings.userFonts.length>=USER_FONT_MAX){ufMsg.textContent=`글꼴은 최대 ${USER_FONT_MAX}개까지 추가할 수 있습니다.`;return;}
  const src=ufSrc.value.trim();
  if(!src){ufMsg.textContent='세 번째 칸에 주소나 @font-face 코드를 넣어 주세요.';return;}
  const kind=/@font-face/i.test(src)?'face':/^https:\/\/[^\s]+$/i.test(src)?(/\.(woff2|woff|ttf|otf)$/i.test(src.split(/[?#]/)[0])?'file':'css'):'';
  if(!kind){ufMsg.textContent='https:// 로 시작하는 주소 한 줄이거나 @font-face 코드여야 합니다. (http 주소, @import는 쓸 수 없습니다)';return;}
  if(kind==='face'&&!sanitizeFontFaceCode(src)){ufMsg.textContent='@font-face 코드를 읽지 못했습니다. font-family와 https 주소의 src가 있는지 확인해 주세요.';return;}
  if(kind!=='face'&&!ufFamily.value.trim()){ufMsg.textContent='글꼴 이름(font-family)을 적어 주세요. 주소 안의 CSS에 적힌 font-family 이름과 같아야 합니다.';return;}
  const next=normalizeUserFonts([...settings.userFonts,{kind,name:ufName.value,family:ufFamily.value,url:src,code:src}]);
  if(next.length!==settings.userFonts.length+1){ufMsg.textContent='추가하지 못했습니다. 입력한 값을 확인해 주세요.';return;}
  settings.userFonts=next;setUserFonts(next);const added=next[next.length-1];
  ufName.value='';ufFamily.value='';ufSrc.value='';
  refreshFontRows();renderUf();save();
  const id=userFontId(added);ufMsg.textContent=`"${added.name}" 추가됨 · 불러오는지 확인 중…`;
  try{fontPreviewNode(id);await new Promise(r=>setTimeout(r,80));const fam=FONTS[id].family.split(',')[0];await document.fonts?.load?.(`16px ${fam}`,'가나다 Abc');
   ufMsg.textContent=document.fonts?.check?.(`16px ${fam}`,'가나다 Abc')?`"${added.name}" 추가됨 · 불러오기 확인됨. 위 글꼴 목록의 "내 글꼴"에서 고르세요.`:`"${added.name}" 추가됨 · 하지만 지금은 불러오지 못했습니다. 주소와 글꼴 이름을 확인해 주세요. (목록에서 지울 수 있습니다)`;
  }catch{ufMsg.textContent=`"${added.name}" 추가됨 · 불러오기를 확인하지 못했습니다. 주소와 글꼴 이름을 확인해 주세요.`;}
 }
 const ufActions=el('div','ttk-actions');ufActions.append(ufAdd);
 ufSection.append(ufField('표시명',ufName),ufField('글꼴 이름 (font-family)',ufFamily),ufField('주소 또는 CSS 코드',ufSrc),ufActions,ufMsg,ufList);
 renderUf();controls.append(ufSection);
 // v1.6.0: 대사 글자색도 형광펜처럼 '강조색과 같게'(기본)를 두어 컬러칩을 바꾸면 함께 바뀐다. v1.15.2: Nocturne도 켤 수 있다(기본은 꺼짐·흰 대사).
 const dialogueRow=el('div','ttk-marker-row ttk-dialogue-color-wrap');
 const dialogueColorRow=el('label','ttk-color-field ttk-dialogue-color-row');dialogueColorRow.append(el('strong','','대사 글자색'));
 const dialogueColorInput=el('input');dialogueColorInput.type='color';dialogueColorInput.setAttribute('aria-label','현재 테마의 대사 색상');
 const dialogueFollowRow=el('label','ttk-style-check');const dialogueFollow=el('input');dialogueFollow.type='checkbox';const dialogueFollowText=el('span','','강조색과 같게 (기본)');dialogueFollowRow.append(dialogueFollow,dialogueFollowText);
 dialogueColorInput.addEventListener('input',()=>{settings.design.dialogueColors[settings.design.theme]=dialogueColorInput.value;dialogueFollow.checked=false;syncPreview();changed();});
 dialogueFollow.addEventListener('change',()=>{const id=settings.design.theme;settings.design.dialogueColors[id]=dialogueFollow.checked?null:(dialogueColorInput.value||settings.design.custom.accent);if(dialogueFollow.checked)dialogueColorInput.value=followDialogue(id,settings.design.custom.accent);syncPreview();changed();});
 const dialoguePaint=()=>{const d=settings.design,own=d.dialogueColors?.[d.theme]||null;dialogueFollow.checked=!own;dialogueColorInput.value=own||followDialogue(d.theme,d.custom.accent);dialogueFollowText.textContent=d.theme==='neon'?'강조색을 밝게 따라가기 (기본)':'강조색과 같게 (기본)';};
 dialogueColorRow.append(withHex(dialogueColorInput,'대사 글자색'));dialogueRow.append(dialogueColorRow,dialogueFollowRow);controls.append(dialogueRow);
 // v1.8.1: 대사 배경(Nocturne 자막 띠·Paper 옅은 배경)을 끌 수 있다. 밑줄 '형광펜'과는 별개. 전 테마 공통.
 const {row:dlgBgRow,box:dlgBgBox}=checkRow('대사 배경 칠하기','녹턴은 자막 띠, 페이퍼는 옅은 배경');dlgBgBox.addEventListener('change',()=>{settings.design.dialogueBg=dlgBgBox.checked;changed()});controls.append(dlgBgRow);
 // v1.17.0: 1비트(사진 흑백)·네온(사진 색수차) 사진 처리 토글. 그 테마일 때만 보인다.
 const {row:pfxRow,box:pfxBox,text:pfxText}=checkRow('','끄면 원본 색 그대로','ttk-photofx-row');pfxBox.addEventListener('change',()=>{const t=settings.design.theme;const fx={...(settings.design.photoFx||{})};if(t==='onebit')fx.onebit=pfxBox.checked?'mono':'orig';else if(t==='neon')fx.neon=pfxBox.checked?'glitch':'orig';else if(t==='journal')fx.journal=pfxBox.checked?'fade':'orig';settings.design.photoFx=fx;changed();});controls.append(pfxRow);
 let vnPanel=null;
 const pfxPaint=()=>{const t=settings.design.theme,fx=settings.design.photoFx||{};pfxRow.hidden=!(t==='onebit'||t==='neon'||t==='journal');pfxText.querySelector('strong').textContent=t==='onebit'?'사진 흑백':t==='journal'?'사진 바랜 색':'사진 색수차';pfxBox.checked=t==='onebit'?fx.onebit!=='orig':t==='journal'?fx.journal!=='orig':fx.neon!=='orig';vnPanel?.paint();};
 // v1.4.0: 형광펜 색. 강조색(테마 컬러의 '강조색')과 따로 고를 수 있고, '강조색과 같게'를 켜면 예전처럼 강조색을 따라간다. 테마별로 저장된다.
 const markerRow=el('div','ttk-marker-row');
 const markerField=el('label','ttk-color-field');markerField.append(el('strong','','형광펜 색'));
 const markerInput=el('input');markerInput.type='color';markerInput.setAttribute('aria-label','형광펜 색');
 markerField.append(withHex(markerInput,'형광펜'));
 const markerFollowRow=el('label','ttk-style-check');const markerFollow=el('input');markerFollow.type='checkbox';markerFollowRow.append(markerFollow,el('span','','강조색과 같게 (기본)'));
 const markerNote=el('small','ttk-note','밑줄을 \'형광펜\'으로 고른 지문·대사에 쓰이는 색과 농도입니다. 강조색과 따로 정할 수 있고, 현재 테마에만 적용됩니다. 녹턴 대사는 자막 띠와 겹치지 않게 절반 농도로 칠합니다.');
 // v1.18.0: 형광펜 농도. 테마별로 저장하고, 비우면(기본) 16%.
 const markerPct=()=>settings.design.markerStrength?.[settings.design.theme]??MARKER_PCT_DEFAULT;
 const markerPctRow=el('label','ttk-slider ttk-marker-pct');const markerPctLine=el('span','ttk-slider-label');const markerPctOut=el('output','');markerPctLine.append(el('strong','','형광펜 농도'),markerPctOut);const markerPctInput=el('input');markerPctInput.type='range';Object.assign(markerPctInput,{min:MARKER_PCT_MIN,max:MARKER_PCT_MAX,step:1});markerPctInput.setAttribute('aria-label','형광펜 농도');markerPctRow.append(markerPctLine,markerPctInput);
 const markerPctReset=btn('기본 16%로',()=>{settings.design.markerStrength[settings.design.theme]=null;markerPctPaint();paintMarkerSample();syncPreview();changed();});markerPctReset.classList.add('ttk-marker-pct-reset');
 // v1.7.10: 실제 농도를 입힌 미리보기(채팅 테마의 AI 메시지 바탕 위). Nocturne은 대사 8%도 함께 보여 준다.
 const markerSample=el('div','ttk-marker-sample');const markerSampleMain=el('span','');const markerSampleDlg=el('span','');markerSample.append(markerSampleMain,markerSampleDlg);
 const markerPctPaint=()=>{const v=markerPct();markerPctInput.value=v;markerPctOut.textContent=`${v}%`;markerPctReset.disabled=v===MARKER_PCT_DEFAULT&&settings.design.markerStrength?.[settings.design.theme]==null;};
 markerPctInput.addEventListener('input',()=>{const v=Number(markerPctInput.value);settings.design.markerStrength[settings.design.theme]=v===MARKER_PCT_DEFAULT?null:v;markerPctPaint();paintMarkerSample();syncPreview();changed();});
 const paintMarkerSample=()=>{const d=settings.design,c=d.custom;markerSample.style.setProperty('--ms-bg',c.ai);markerSample.style.setProperty('--ms-text',c.text);markerSample.style.setProperty('--ms-line',c.border);markerSample.style.setProperty('--ms-mark',d.markerColors?.[d.theme]||c.accent);const v=markerPct(),h=Math.round(v/2);markerSample.style.setProperty('--ms-pct',`${v}%`);markerSampleDlg.style.setProperty('--ms-pct',`${h}%`);markerSampleMain.textContent=`형광펜 미리보기 · ${v}%`;markerSampleDlg.textContent=`녹턴 대사 · ${h}%`;markerSampleDlg.hidden=d.theme!=='nocturne';};
 markerInput.addEventListener('input',()=>{settings.design.markerColors[settings.design.theme]=markerInput.value;markerFollow.checked=false;markerInput.dataset.follow='false';paintMarkerSample();syncPreview();changed();});
 markerFollow.addEventListener('change',()=>{const id=settings.design.theme;if(markerFollow.checked){settings.design.markerColors[id]=null;markerInput.value=settings.design.custom.accent;}else{settings.design.markerColors[id]=markerInput.value||settings.design.custom.accent;}markerInput.dataset.follow=String(markerFollow.checked);paintMarkerSample();syncPreview();changed();});
 const markerPaint=()=>{const d=settings.design,own=d.markerColors?.[d.theme]||null;markerFollow.checked=!own;markerInput.value=own||d.custom.accent;markerInput.dataset.follow=String(!own);markerPctPaint();paintMarkerSample();};
 const markerPctWrap=el('div','ttk-marker-pct-wrap');markerPctWrap.append(markerPctRow,markerPctReset);markerRow.append(markerField,markerFollowRow,markerPctWrap,markerSample,markerNote);controls.append(markerRow);

 controls.append(el('p','ttk-note','“큰따옴표” 또는 「낫표」로 묶인 대사를 화면에서만 구분합니다. HTML 서식으로 끊긴 대사, 따옴표 없는 대사는 지문 폰트가 유지될 수 있습니다.'));
 const sliders=el('div','ttk-slider-grid');slider(sliders,'글자 크기','size',10,23,1,v=>`${v}px`,syncPreview);slider(sliders,'줄간격','lineHeight',1.4,2.4,.05,v=>Number(v).toFixed(2),syncPreview);slider(sliders,'자간','letterSpacing',-.6,1.8,.1,v=>`${Number(v).toFixed(1)}px`,syncPreview);slider(sliders,'문단 간격','paragraphSpacing',0,32,1,v=>`${v}px`,syncPreview);controls.append(sliders);
 const photoRow=el('div','ttk-field ttk-photo-row');photoRow.append(el('strong','','메시지 프로필 사진'));const photoSeg=el('div','ttk-seg');photoSeg.setAttribute('role','group');photoSeg.setAttribute('aria-label','메시지 프로필 사진');const photoBtns={};for(const [value,label] of PHOTO_SIZES){const b=el('button','ttk-seg-btn',label);b.type='button';b.addEventListener('click',()=>{settings.design.photoSize=value;syncPhoto();changed();});photoBtns[value]=b;photoSeg.append(b);}photoRow.append(photoSeg,el('small','ttk-note','끄면 사진 없이 이름과 시간만 표시합니다. 작게·크게는 테마 기본 크기를 기준으로 사진만 줄이거나 키웁니다.'));controls.append(photoRow);
 if(standing){vnPanel=buildVnPanel({section,design:()=>settings.design,changed,standing,withHex,btn});controls.append(...vnPanel.nodes);}
 const durationRow=checkRow('응답 소요 시간','봇 답변 상단에 생성 시작부터 완료까지 걸린 시간을 표시합니다.');
 const pairRow=checkRow('응답에 프로필 사진 두 장 표시','모든 테마의 봇 답변에 두 사진을 나란히 표시합니다. 왼쪽은 봇, 오른쪽은 페르소나입니다.');
 // v1.21.0: 두 장일 때 사진 좌우 바꾸기. 두 장 표시가 켜져 있을 때만 보이고, 사진을 껐다 켜도 고른 값은 남는다.
 const swapRow=checkRow('사진 좌우 바꾸기','두 장일 때 페르소나 사진을 앞쪽에 둡니다. 사진 원본과 누르는 곳은 그대로입니다.');
 controls.append(durationRow.row,pairRow.row,swapRow.row);
 swapRow.box.onchange=()=>{settings.design.replyPersonaFirst=swapRow.box.checked;changed();};
 durationRow.box.onchange=()=>{settings.design.replyDuration=durationRow.box.checked;changed();};
 pairRow.box.onchange=()=>{settings.design.replyPair=pairRow.box.checked;syncPhoto();changed();};
 const syncPhoto=()=>{
  durationRow.box.checked=settings.design.replyDuration;
  pairRow.box.checked=settings.design.replyPair;
  pairRow.box.disabled=settings.design.photoSize==='off';
  swapRow.box.checked=settings.design.replyPersonaFirst===true;swapRow.row.hidden=!(settings.design.replyPair&&settings.design.photoSize!=='off');ncPaint();
  for(const [v,b] of Object.entries(photoBtns))b.setAttribute('aria-pressed',String(settings.design.photoSize===v));};syncPhoto();
 let gradPaint=null;
 const colors=el('details','ttk-subsection');colors.open=true;colors.append(el('summary','','테마 컬러 변경 · 컬러칩')); const grid=el('div','ttk-color-grid');const colorInputs={};const paletteLabels={bg:'전체 배경',surface:'패널',raised:'보조 패널',text:'본문 글자',muted:'보조 글자',accent:'강조색',border:'테두리',user:'사용자 메시지',ai:'AI 메시지'};
 for(const [key,label] of Object.entries(paletteLabels)){const cell=el('label','ttk-color-field');cell.append(el('span','',label));const input=el('input');input.type='color';input.addEventListener('input',()=>{settings.design.palettes[settings.design.theme][key]=input.value;settings.design.custom=settings.design.palettes[settings.design.theme];markerPaint();gradPaint?.();syncPreview();renderMyPalettes();changed();});cell.append(withHex(input,label));grid.append(cell);colorInputs[key]=input;}
 colors.append(grid);
 // Per-theme palette chips: clicking changes the entire palette rather than only accent.
 const chips=el('div','ttk-accent-chip-wrap');chips.append(el('strong','','테마 컬러 조합'));
 const chipRow=el('div','ttk-palette-chips');
 // v0.12.0: four chips per theme; the first/default-named chip of each theme is the base palette (override {}).
 const variantDefs={paper:[['상아',{}],['세피아',{bg:'#EBDFC6',surface:'#F3EAD6',raised:'#E6D9BC',text:'#3A2E20',muted:'#6A5A44',accent:'#7A4F2A',border:'#D2C3A2',user:'#EFE4CC',ai:'#F3EAD6'}],['한지',{bg:'#F2EFE3',surface:'#FAF8F0',raised:'#EAE6D6',text:'#262622',muted:'#66655A',accent:'#8A3A3A',border:'#DCD8C6',user:'#F0EDDF',ai:'#FAF8F0'}],['로즈',{bg:'#F6ECEA',surface:'#FCF6F5',raised:'#F0E3E1',text:'#302628',muted:'#6E5A5E',accent:'#96506A',border:'#E8D6D6',user:'#F7EAE8',ai:'#FCF6F5'}]],nocturne:[['은빛',{}],['골드 시네마',{bg:'#12100C',surface:'#1E1A13',raised:'#26211A',text:'#F0E9DA',muted:'#B3A890',accent:'#D3B46D',border:'#5F513B',user:'#26211A',ai:'#1E1A13'}],['필름 느와르',{bg:'#0F0F10',surface:'#1A1A1B',raised:'#232324',text:'#F0F0F0',muted:'#ABABAB',accent:'#DADADA',border:'#444444',user:'#232324',ai:'#1A1A1B'}],['보랏빛 밤',{bg:'#161226',surface:'#221C36',raised:'#2A2342',text:'#F3EDFB',muted:'#BBAFD0',accent:'#C6AEEC',border:'#52477A',user:'#2A2342',ai:'#221C36'}]],porcelain:[['클래식',{}],['로얄',{bg:'#FBFBF8',surface:'#FFFFFF',raised:'#E8EEF9',text:'#142346',muted:'#4F5C7C',accent:'#1B3A7A',border:'#8EA3CC',user:'#F0F4FB',ai:'#FFFFFF'}],['청자',{bg:'#F8FBF9',surface:'#FFFFFF',raised:'#E6F1EE',text:'#1C3531',muted:'#4F6A65',accent:'#3E7F78',border:'#AFCFC8',user:'#F0F7F5',ai:'#FFFFFF'}],['트림',{bg:'#FDFCF6',surface:'#FFFFFF',raised:'#F3F0E3',text:'#1E2A4A',muted:'#5A6683',accent:'#2F4F8F',border:'#B8964F',user:'#F8F6EC',ai:'#FFFFFF'}]],studio:[['세이지',{bg:'#F2F5F1',surface:'#FFFFFF',raised:'#E7EDE6',text:'#1F2A22',muted:'#5C6B5F',accent:'#4F6F5A',border:'#D4DED3',user:'#F4F7F3',ai:'#FFFFFF'}],['블루 그레이',{}],['피치',{bg:'#FAF4F1',surface:'#FFFFFF',raised:'#F3E7E1',text:'#2E2420',muted:'#6E5C54',accent:'#A5614B',border:'#EBD6CC',user:'#FCF7F4',ai:'#FFFFFF'}],['라벤더',{bg:'#F6F4FA',surface:'#FFFFFF',raised:'#ECE8F4',text:'#25203A',muted:'#625B7A',accent:'#66588F',border:'#DDD7EC',user:'#F9F7FC',ai:'#FFFFFF'}]],mukun:[['선지',{}],['청묵',{bg:'#E6E9E8',surface:'#F4F6F5',raised:'#EBEEED',text:'#24292B',muted:'#69716F',accent:'#4E6470',border:'#D3D8D7',user:'#EBEEED',ai:'#F4F6F5'}],['주묵',{accent:'#A8402F',muted:'#7A706A'}],['담묵',{bg:'#E3E1DB',surface:'#EEEDE8',raised:'#E6E4DD',text:'#26241F',muted:'#6E6A61',accent:'#5E5A52',border:'#CFCCC3',user:'#E6E4DD',ai:'#EEEDE8'}]],yuanchuang:[['주홍',{}],['석록',{bg:'#ECEFE8',surface:'#F8FAF6',raised:'#E6EEE8',text:'#26302C',muted:'#6E7A74',accent:'#2F6B62',border:'#D5DED7',user:'#EEF3EF',ai:'#F8FAF6'}],['쪽빛',{bg:'#ECEEF2',surface:'#F8F9FB',raised:'#E7EBF2',text:'#242A35',muted:'#6C7484',accent:'#2D4E7A',border:'#D6DCE6',user:'#EEF1F6',ai:'#F8F9FB'}],['야경',{bg:'#191513',surface:'#221C19',raised:'#2B2320',text:'#EDE4D8',muted:'#A99C8C',accent:'#D0675C',border:'#4A3C34',user:'#2B2320',ai:'#221C19'}]],najeon:[['흑칠',{}],['주칠',{bg:'#160B09',surface:'#2A1512',raised:'#341B17',text:'#EADCD2',muted:'#B39E92',accent:'#E8C9B0',border:'#4E2C25',user:'#26130F',ai:'#22110E'}],['청칠',{bg:'#080B10',surface:'#121A24',raised:'#1A2430',text:'#D6DCE4',muted:'#98A4B3',accent:'#C9D9F0',border:'#2E3B4C',user:'#111821',ai:'#0F151D'}],['녹칠',{bg:'#080D0B',surface:'#122019',raised:'#1A2A22',text:'#D5DED8',muted:'#97A69D',accent:'#D9E7C8',border:'#2C3F35',user:'#101C16',ai:'#0E1813'}]],onebit:[['베이지',{}],['백지',{bg:'#C0C0C0',surface:'#FFFFFF',raised:'#DCDCDC',text:'#000000',muted:'#4A4A4A',accent:'#000000',border:'#000000',user:'#FFFFFF',ai:'#FFFFFF'}],['반전',{bg:'#3A3936',surface:'#161616',raised:'#2A2A28',text:'#EDEADF',muted:'#B5B2A8',accent:'#EDEADF',border:'#EDEADF',user:'#161616',ai:'#161616'}],['앰버',{bg:'#2A1F0A',surface:'#140E04',raised:'#241A08',text:'#FFB43A',muted:'#C98E2E',accent:'#FFB43A',border:'#FFB43A',user:'#140E04',ai:'#140E04'}]],neon:[['라임',{}],['마젠타',{accent:'#FF5C9A'}],['시안',{accent:'#4FE3FF'}],['앰버',{accent:'#FFB547'}]],yeobaek:[['옥빛',{}],['쪽빛',{accent:'#2D4A6E',muted:'#7C8088'}],['먹빛',{accent:'#3A3A38',muted:'#7E7C78'}],['연지',{accent:'#8E3B46',muted:'#857A7A'}]],stamp:[['아이보리',{}],['세피아',{bg:'#E9E0D0',surface:'#F8F1E4',raised:'#E2D9C9',text:'#3A2E22',muted:'#72675A',accent:'#7A5638',border:'#D7CEBF',user:'#EFE6D6',ai:'#F8F1E4'}],['블루 잉크',{bg:'#EBECEC',surface:'#FBFBFA',raised:'#E4E6E6',text:'#2C3440',muted:'#696F77',accent:'#3F5C7A',border:'#D8DADB',user:'#F2F3F2',ai:'#FBFBFA'}],['로즈',{bg:'#F0E9E7',surface:'#FDF8F7',raised:'#EAE2E1',text:'#3D2F30',muted:'#776B6B',accent:'#9A5E62',border:'#DFD7D5',user:'#F7F0EE',ai:'#FDF8F7'}]],journal:[['크림',{}],['바닐라',{bg:'#F0EAD8',surface:'#FBF6E8',raised:'#E9E3D1',text:'#33291C',muted:'#706758',accent:'#A08440',border:'#DED7C6',user:'#F7F1DF',ai:'#FBF6E8'}],['더스티 블루',{bg:'#E7EAEC',surface:'#F7F9FA',raised:'#E0E3E6',text:'#273038',muted:'#656C72',accent:'#6F8799',border:'#D4D8DB',user:'#EEF1F3',ai:'#F7F9FA'}],['세이지',{bg:'#E8EAE3',surface:'#F8F9F4',raised:'#E1E4DC',text:'#2B3127',muted:'#686D63',accent:'#7C8C66',border:'#D6D8D1',user:'#EFF1EA',ai:'#F8F9F4'}]],mirror:[['천국과 지옥',{}],['은과 흑',{bg:'#111214',surface:'#18191C',raised:'#26272A',text:'#E6E7EA',muted:'#999A9D',accent:'#C9CED6',border:'#5C6270',user:'#1D1E22',ai:'#18191C'}],['진주와 자주',{bg:'#150F17',surface:'#1D1520',raised:'#2C242E',text:'#EEE6EE',muted:'#A099A1',accent:'#E6D8E4',border:'#6E2A62',user:'#231625',ai:'#1D1520'}],['장미',{bg:'#171012',surface:'#201618',raised:'#2F2426',text:'#F0E4E4',muted:'#A29898',accent:'#E7B4A8',border:'#8E2B44',user:'#28171B',ai:'#201618'}]],veil:[['아이보리 베일',{}],['블러시',{bg:'#F1E9E7',surface:'#FCF6F4',raised:'#EBE2E1',text:'#3B2F2F',muted:'#766B6A',accent:'#C38E8A',border:'#DFD7D5',user:'#F8F0EE',ai:'#FCF6F4'}],['세이지',{bg:'#EAECE5',surface:'#F8F9F4',raised:'#E3E6DE',text:'#2F342B',muted:'#6B6F67',accent:'#8C9B7C',border:'#D8DAD3',user:'#F1F3EC',ai:'#F8F9F4'}],['라벤더',{bg:'#EDEAEF',surface:'#FAF8FB',raised:'#E6E3E9',text:'#322E38',muted:'#6E6A73',accent:'#9B8CB2',border:'#DBD8DD',user:'#F4F1F6',ai:'#FAF8FB'}]],nightcap:[['로제',{}],['블루문',{bg:'#090F1B',surface:'#111D30',raised:'#1E2E47',text:'#E1ECFA',muted:'#A1B7D4',accent:'#7DDCFB',border:'#2A425D',user:'#162339',ai:'#101B2D'}],['버번',{bg:'#DAC5A7',surface:'#F8EAD2',raised:'#E8D5B7',text:'#332219',muted:'#624B3E',accent:'#952E21',border:'#BC9170',user:'#F8E7CB',ai:'#FFF2D9'}],['민트 줄렙',{bg:'#0A1415',surface:'#132223',raised:'#203333',text:'#E4F1EC',muted:'#AAC3BD',accent:'#7CE5C4',border:'#2D4846',user:'#192C2C',ai:'#102020'}]],instant:[['핑크',{}],['민트',{bg:'#E2EFE7',surface:'#F6F8F1',raised:'#FBEAC4',text:'#2F403B',muted:'#5F756E',accent:'#2B8773',border:'#C9DED4',user:'#FAFBF7',ai:'#F6F8F1'}],['버터',{bg:'#F6EBD0',surface:'#FCF7EA',raised:'#D3E9F0',text:'#453823',muted:'#7D6C50',accent:'#A8700F',border:'#E6D7B4',user:'#FEFBF3',ai:'#FCF7EA'}],['페리윙클',{bg:'#E6E8F7',surface:'#F7F6FC',raised:'#FADCE6',text:'#34365A',muted:'#696C90',accent:'#525DBE',border:'#D1D4EC',user:'#FBFAFE',ai:'#F7F6FC'}]],film:[['크림 종이',{}],['흑백 필름',{bg:'#D5D5D1',surface:'#F0F0ED',raised:'#E1E1DD',text:'#1F1F1E',muted:'#65645F',accent:'#33332F',border:'#C6C6C0',user:'#F4F4F2',ai:'#F0F0ED'}],['올리브',{bg:'#D2D3BC',surface:'#EFEFDF',raised:'#DEDFC8',text:'#282A1C',muted:'#66694F',accent:'#5B6A24',border:'#C3C5A7',user:'#F3F3E6',ai:'#EFEFDF'}],['암실',{bg:'#170E0C',surface:'#2A1916',raised:'#3A2420',text:'#F1DED2',muted:'#BC9F92',accent:'#FF7650',border:'#53332B',user:'#301D19',ai:'#2A1916'}]],digicam:[['실버',{}],['핑크',{bg:'#EDD3DE',surface:'#FBEDF3',raised:'#F3DCE6',text:'#40293A',muted:'#7F6073',accent:'#C22E6C',border:'#DDB9C8',user:'#F8E6ED',ai:'#F5E0E9'}],['스카이',{bg:'#C8D9EA',surface:'#EAF1F9',raised:'#D8E5F2',text:'#22303F',muted:'#566A7F',accent:'#246AB0',border:'#B3C8DC',user:'#E3EDF7',ai:'#DCE8F4'}],['블랙',{bg:'#15161B',surface:'#24262E',raised:'#32353F',text:'#E8EAF1',muted:'#A3A8B7',accent:'#FF8AB4',border:'#3D414D',user:'#2B2E37',ai:'#262830'}]],viewfinder:[['화이트',{}],['블랙',{bg:'#0E0E0F',surface:'#19191B',raised:'#262628',text:'#F0F0F0',muted:'#A3A3A8',accent:'#FF5A4F',border:'#3A3A3E',user:'#202022',ai:'#19191B'}],['나이트 비전',{bg:'#0A1410',surface:'#12201A',raised:'#1C2E26',text:'#B9F5C8',muted:'#7FAE90',accent:'#7CFF9B',border:'#2C4638',user:'#16271F',ai:'#12201A'}],['크림',{bg:'#E2DACB',surface:'#F6F1E6',raised:'#EAE2D2',text:'#2A211B',muted:'#756A5D',accent:'#C2371F',border:'#D3C8B4',user:'#FAF6ED',ai:'#F6F1E6'}]],hkplate:[['홍콩 레드',{}],['비취 식탁',{bg:'#E5E6D8',surface:'#FAF9F0',raised:'#ECEDDF',text:'#1B211D',muted:'#616A60',accent:'#0F6B52',border:'#D6A23E',user:'#F3F4E7',ai:'#FAF9F0'}],['남색 타일',{bg:'#E2E4EA',surface:'#F9F8F4',raised:'#E9EAEE',text:'#1B1E27',muted:'#626776',accent:'#27457F',border:'#DE8374',user:'#F1F2F4',ai:'#F9F8F4'}],['심야 빙셧',{bg:'#120E0D',surface:'#211A18',raised:'#2F2623',text:'#EFE6D8',muted:'#B5A798',accent:'#E2524A',border:'#1E9C82',user:'#271F1C',ai:'#1D1715'}]],hkprint:[['목판 주홍',{}],['보라 포스터',{bg:'#DED6DE',surface:'#F4EEEA',raised:'#E7DEE3',text:'#211A24',muted:'#6B6070',accent:'#7B4593',border:'#D9A23C',user:'#EDE5E8',ai:'#F4EEEA'}],['쪽빛 인쇄',{bg:'#D8DCDF',surface:'#F2EEE3',raised:'#E2E2DD',text:'#1A1E24',muted:'#5F666E',accent:'#B8482F',border:'#4B83B5',user:'#EAE8DF',ai:'#F2EEE3'}],['야시장',{bg:'#110F0D',surface:'#211C18',raised:'#2F2822',text:'#EFE6D6',muted:'#B7AA97',accent:'#E0604F',border:'#1E9C82',user:'#282119',ai:'#1D1915'}]],advent:[['핑크 하우스',{}],['민트 하우스',{bg:'#E9F1F1',surface:'#F7FCFA',raised:'#E5EFEC',text:'#2F3F3C',muted:'#647A75',accent:'#3E8F7C',border:'#D3E3DE',user:'#EEF6F3',ai:'#F7FCFA'}],['진저브레드',{bg:'#F1EADF',surface:'#FFF9F0',raised:'#F3E8DA',text:'#46342A',muted:'#7C685A',accent:'#A8642F',border:'#E8D8C5',user:'#FAF0E3',ai:'#FFF9F0'}],['눈 오는 밤',{bg:'#141A2B',surface:'#1E2639',raised:'#2A344B',text:'#E9ECF5',muted:'#A5AEC6',accent:'#E59BAF',border:'#38435E',user:'#242D44',ai:'#1E2639'}]],xstitch:[['빨간 실',{}],['초록 실',{bg:'#E9EADC',surface:'#F9F8EE',raised:'#ECECDD',text:'#2E3329',muted:'#6B705F',accent:'#2F6B45',border:'#D9DBC6',user:'#F2F2E4',ai:'#F9F8EE'}],['남색 실',{bg:'#E8E7E4',surface:'#F9F7F2',raised:'#EBE9E4',text:'#2A2E38',muted:'#686D79',accent:'#2F4C86',border:'#D8D7D3',user:'#F1F0EC',ai:'#F9F7F2'}],['밤 담요',{bg:'#1D1514',surface:'#2A1F1D',raised:'#382B28',text:'#F3E9DD',muted:'#BBA798',accent:'#E0736E',border:'#4A3833',user:'#322522',ai:'#2A1F1D'}]],xcard:[['빨간 체크',{}],['분홍 체크',{bg:'#F1E4E1',surface:'#FFF8F4',raised:'#F6E9E5',text:'#38302E',muted:'#776864',accent:'#C95B6E',border:'#E8D3CE',user:'#FBEEE9',ai:'#FFF8F4'}],['남색 체크',{bg:'#E4E4E0',surface:'#FAF8F1',raised:'#ECEAE2',text:'#282B33',muted:'#666A72',accent:'#2F4A7E',border:'#D6D5CD',user:'#F2F0E8',ai:'#FAF8F1'}],['밤 카드',{bg:'#171513',surface:'#23201D',raised:'#302C28',text:'#F2EADC',muted:'#B7AB9A',accent:'#E0685C',border:'#443E37',user:'#2A2622',ai:'#23201D'}]],dotsim:[['솜사탕',{}],['라일락',{bg:'#E9E1DF',surface:'#F4EEEE',raised:'#D9CDD8',text:'#2D2A45',muted:'#625C7C',accent:'#7A6699',border:'#BBA9BB',user:'#F1EAEB',ai:'#F8F3F2'}],['페리윙클',{bg:'#F1F5FE',surface:'#FFFFFF',raised:'#E2EAFC',text:'#343C5E',muted:'#5F6A94',accent:'#5F76C4',border:'#C1D3FE',user:'#F5F8FF',ai:'#FFFFFF'}],['민트',{bg:'#EFF8F1',surface:'#FFFFFF',raised:'#DDF4E2',text:'#28463A',muted:'#4F7564',accent:'#3F8A68',border:'#B7E4C7',user:'#F4FBF6',ai:'#FFFFFF'}]],lace:[['페리윙클',{}],['오션',{bg:'#CAF0F8',surface:'#F2FCFD',raised:'#E8F9FC',text:'#03045E',muted:'#0170AC',accent:'#0077B6',border:'#90E0EF',user:'#EFFBFD',ai:'#F9FDFE'}],['민트',{bg:'#D8F3DC',surface:'#F5FCF6',raised:'#EDFAEF',text:'#081C15',muted:'#2D6A4F',accent:'#40916C',border:'#95D5B2',user:'#F2FCF4',ai:'#FAFEFB'}],['로즈우드',{bg:'#FFE0E9',surface:'#FFF7FA',raised:'#FFF1F5',text:'#522E38',muted:'#8A2846',accent:'#B9375E',border:'#FF9EBB',user:'#FFF5F8',ai:'#FFFBFC'}]],circuit:[['보라 형광',{}],['심해',{bg:'#00121A',surface:'#04202A',raised:'#0B303B',text:'#DDF1EC',muted:'#86AEB0',accent:'#7FE0CB',border:'#17505A',user:'#03202A',ai:'#011820'}],['네온 핑크',{bg:'#0D0720',surface:'#180F33',raised:'#261A4A',text:'#F1E8F5',muted:'#AC9FC6',accent:'#FF7DBB',border:'#46316E',user:'#180F31',ai:'#110A28'}],['붉은 경보',{bg:'#0C0D12',surface:'#171920',raised:'#23262F',text:'#ECEBED',muted:'#A2A4AE',accent:'#FF5F66',border:'#43464F',user:'#16181F',ai:'#101218'}]],holo:[['오로라',{}],['자정',{bg:'#08080F',surface:'#12131E',raised:'#1D1F2E',text:'#E9EAF4',muted:'#9DA1BB',accent:'#A9A0FF',border:'#38395C',user:'#101119',ai:'#0C0D14'}],['네온 시티',{bg:'#0B0810',surface:'#17121F',raised:'#241C30',text:'#F2EAF1',muted:'#AF9FB3',accent:'#FF8FBF',border:'#51365A',user:'#140F1B',ai:'#0F0B15'}],['달빛',{bg:'#07090F',surface:'#11151F',raised:'#1C2231',text:'#E8EDF6',muted:'#9AA5BC',accent:'#B9CDF2',border:'#33405C',user:'#0F131C',ai:'#0B0E15'}]]};
 function renderPaletteChips(){chipRow.replaceChildren();const id=settings.design.theme;chipRow.dataset.theme=id;for(const [name,override] of variantDefs[id]){const base=THEMES[id];const palette=Object.fromEntries(['bg','surface','raised','text','muted','accent','border','user','ai'].map(k=>[k,override[k]||base[k]]));const chip=btn('',()=>{settings.design.palettes[id]={...palette};settings.design.custom=settings.design.palettes[id];syncControls();changed();},'ttk-palette-chip');chip.setAttribute('aria-label',`${name} 색상 조합`);const sw=el('span','ttk-palette-chip-swatch');sw.style.cssText=`--c-bg:${palette.bg};--c-surf:${palette.surface};--c-acc:${(id==='porcelain'&&name==='트림')?'#B8964F':palette.accent};--c-pair:${pairOf(id,palette.accent)||palette.accent};--c-bd:${palette.border};--c-tx:${palette.text}`;chip.append(sw);chip.append(el('small','',name));chipRow.append(chip);}}
 chips.append(chipRow);colors.append(chips);
 // v1.9.0: 내 컬러 프리셋 — 지금 색을 이름 붙여 저장해 두고 눌러서 갈아끼운다. 공유 코드(한 줄 글자)로 주고받는다.
 const mine=el('div','ttk-accent-chip-wrap ttk-my-palettes');mine.append(el('strong','','내 컬러 프리셋'));
 mine.append(el('small','ttk-note','테마 컬러 9색과 대사 글자색, 형광펜, 그라데이션을 함께 저장합니다. 프리셋은 원본 테마를 선택하면 보입니다.'));
 const myRow=el('div','ttk-palette-chips ttk-my-palette-chips');const myEmpty=el('small','ttk-note ttk-my-palette-empty');const myOther=el('small','ttk-note');
 let mySel=null;
 const toast=(kind,msg)=>globalThis.toastr?.[kind]?.(msg,'다락방');const tName=id=>THEMES[id].name.split(' · ')[0];
 const myList=()=>settings.design.savedPalettes||(settings.design.savedPalettes=[]);
 const selected=()=>myList().find(p=>p.id===mySel)||null;
 const selBtns=[];const selBtn=(label,action,cls)=>{const b=btn(label,()=>{const p=selected();if(p)action(p);},cls);selBtns.push(b);return b;};
 const palettePreview=text=>{
  if(!text.trim())return '';
  const {presets,bad,auto,full}=planPresetImport(text,myList());
  if(!presets.length)return '공유 코드를 확인해 주세요.';
  const lines=presets.slice(0,MY_PALETTE_MAX).map(p=>`[${tName(p.theme)}] ${p.name}`);
  if(presets.length>lines.length)lines.push(`외 ${presets.length-lines.length}개`);
  if(auto.length)lines.unshift(`부분 그라데이션 프리셋 자동 적용 · ${auto.map(p=>tName(p.theme)).join(' / ')}`);
  if(full)lines.push(`저장 공간 부족 · ${full}개 제외`);
  if(bad)lines.push(`읽지 못한 코드 ${bad}개`);
  return lines.join('\n');
 };
 const myActs=el('div','ttk-actions ttk-my-palette-actions');
 myActs.append(btn('지금 색 저장',async()=>{
  const list=myList();if(list.length>=MY_PALETTE_MAX){toast('error',`프리셋은 ${MY_PALETTE_MAX}개까지 저장할 수 있습니다. 안 쓰는 것을 지운 뒤 다시 저장해 주세요.`);return;}
  const probe=presetFromDesign(settings.design,'');const dup=list.find(p=>samePreset(p,probe));if(dup){mySel=dup.id;renderMyPalettes();toast('info',`이미 같은 색으로 저장된 프리셋이 있습니다: ${dup.name}`);return;}
  const n=list.filter(p=>p.theme===settings.design.theme).length+1;const name=await inputAsk('프리셋 이름을 적어 주세요. (24자까지)',`${tName(settings.design.theme)} ${n}`,{ok:'저장'});if(name===null)return;
  const preset=presetFromDesign(settings.design,name);list.push(preset);mySel=preset.id;renderMyPalettes();changed();toast('success',`「${preset.name}」 저장됨 · 공유하려면 아래 「공유 코드 복사」를 누르세요.`);
 }),btn('공유 코드 붙여넣기',async()=>{
  const text=await inputAsk('DARAK-COLOR-1:로 시작하는 공유 코드를 붙여 넣으세요. 코드마다 원본 테마와 프리셋 이름이 표시됩니다.','',{ok:'가져오기',multiline:true,preview:palettePreview});
  if(!text?.trim())return;
  const list=myList(),{presets,bad,added,dup,full,auto}=planPresetImport(text,list);
  if(!presets.length){toast('error',bad?'공유 코드를 읽지 못했습니다. 코드가 잘리지 않았는지 확인해 주세요.':'공유 코드를 찾지 못했습니다. DARAK-COLOR-1:로 시작하는 글자를 통째로 붙여 넣어 주세요.');return;}
  const current=settings.design.theme;
  if(added.length||auto.length){
   list.push(...added);
   for(const p of added)if(p.theme===current)mySel=p.id;
   for(const p of auto){
    settings.design=applyPreset(settings.design,p);
    if(p.theme===current)mySel=p.id;
   }
   // 다른 테마로 받은 색은 그 테마에만 반영하고 보고 있던 화면은 유지한다.
   if(settings.design.theme!==current)settings.design=selectTheme(settings.design,current);
   syncControls();changed();
  }
  const themes=new Map();
  for(const p of presets)themes.set(p.theme,(themes.get(p.theme)||0)+1);
  const parts=[[...themes].map(([id,n])=>`${tName(id)} ${n}개`).join(' / ')];
  if(added.length)parts.push(`${added.length}개 추가`);
  if(auto.length)parts.push(`부분 그라데이션 자동 적용(${auto.map(p=>tName(p.theme)).join(' / ')})`);
  if(dup)parts.push(`이미 저장된 색 ${dup}개`);
  if(full)parts.push(`저장 공간 부족으로 ${full}개 제외`);
  if(bad)parts.push(`읽지 못한 코드 ${bad}개`);
  if(added.some(p=>p.theme!==current)||auto.some(p=>p.theme!==current))parts.push('해당 테마를 선택하면 프리셋이 보입니다.');
  toast(added.length||auto.length?'success':'info',parts.join(' · '));
 }));
 const mySelActs=el('div','ttk-actions ttk-my-palette-actions');
 mySelActs.append(selBtn('공유 코드 복사',async p=>{
  const code=encodePreset(p);let copied=false;try{await navigator.clipboard.writeText(code);copied=true;}catch{}
  if(copied)toast('success',`[${tName(p.theme)}] 「${p.name}」 공유 코드를 복사했습니다.`);
  else await ask(`이 브라우저에서는 자동 복사가 막혀 있습니다. 아래 칸을 길게 눌러(또는 Ctrl+C) 직접 복사해 주세요.\n「${p.name}」 · ${tName(p.theme)}`,{input:code,ok:'닫기',cancel:'닫기'});
 }),selBtn('지금 색으로 덮어쓰기',async p=>{if(!await confirmAsk(`「${p.name}」을(를) 지금 색으로 바꿀까요?`,{ok:'덮어쓰기'}))return;const next=presetFromDesign(settings.design,p.name);Object.assign(p,{palette:next.palette,dialogue:next.dialogue,marker:next.marker,gradient:next.gradient});renderMyPalettes();changed();}),
 selBtn('이름 바꾸기',async p=>{const name=await inputAsk('새 이름 (24자까지)',p.name,{ok:'바꾸기'});if(name===null)return;p.name=normalizeSavedPalettes([{...p,name}])[0].name;renderMyPalettes();changed();}),
 selBtn('삭제',async p=>{if(!await confirmAsk(`「${p.name}」 프리셋을 지울까요? 지금 화면 색은 그대로 둡니다.`,{ok:'삭제',danger:true}))return;settings.design.savedPalettes=myList().filter(q=>q.id!==p.id);mySel=null;renderMyPalettes();changed();},'ttk-danger'));
 function renderMyPalettes(){
  const d=settings.design,id=d.theme,list=myList(),here=list.filter(p=>p.theme===id),now=presetFromDesign(d,'');
  if(mySel&&!here.some(p=>p.id===mySel))mySel=null;if(!mySel)mySel=here.find(p=>samePreset(p,now))?.id||null;
  myRow.replaceChildren();myRow.dataset.theme=id;myRow.hidden=!here.length;
  for(const p of here){const c=p.palette;const chip=btn('',()=>{mySel=p.id;settings.design=applyPreset(settings.design,p);syncControls();changed();},'ttk-palette-chip');chip.setAttribute('aria-label',`${p.name} 프리셋 적용`);chip.setAttribute('aria-pressed',String(samePreset(p,now)));if(p.id===mySel)chip.dataset.selected='true';const sw=el('span','ttk-palette-chip-swatch');sw.style.cssText=`--c-bg:${c.bg};--c-surf:${c.surface};--c-acc:${c.accent};--c-pair:${pairOf(settings.design.theme,c.accent)||c.accent};--c-bd:${c.border};--c-tx:${c.text}`;chip.append(sw,el('small','',p.name));myRow.append(chip);}
  myEmpty.hidden=!!here.length;myEmpty.textContent=`${tName(id)}에 저장한 프리셋이 아직 없습니다. 색을 고른 뒤 「지금 색 저장」을 눌러 주세요.`;
  const otherN=list.length-here.length;myOther.hidden=!otherN;myOther.textContent=`다른 테마에 저장된 프리셋 ${otherN}개 · 전체 ${list.length}/${MY_PALETTE_MAX}`;
  const sel=selected();mySelActs.hidden=!sel;for(const b of selBtns)b.disabled=!sel;
 }
 mine.append(myRow,myEmpty,myActs,mySelActs,myOther);colors.append(mine);controls.append(colors);
 // v1.16.0: 그라데이션 (현재 테마). 켜고 끌 수 있고, 전체 적용(한 벌로 일괄)과 부분 적용(칸별)으로 나뉜다. 끄면 고른 색·각도는 남는다.
 {const sec=el('details','ttk-subsection ttk-grad-section');sec.append(el('summary','','그라데이션'));
  sec.append(el('p','ttk-note','테마 컬러 위에 그라데이션을 얹습니다. 현재 테마에만 적용되고, 꺼도 고른 색·각도는 남아 있어 다시 켜면 그대로 돌아옵니다. 본문 글자와 보조 글자는 읽기 쉽게 단색으로 둡니다.'));
  const G=()=>settings.design.gradients[settings.design.theme],pal=()=>settings.design.custom;
  const touched=()=>{paint();syncPreview();renderMyPalettes();changed();};
  const {row:onRow,box:onBox}=checkRow('그라데이션 켜기');sec.append(onRow);
  onBox.addEventListener('change',()=>{G().on=onBox.checked;touched();});
  const body=el('div','ttk-grad-body');sec.append(body);
  const modeRow=el('div','ttk-field ttk-photo-row');modeRow.append(el('strong','','적용 범위'));const seg=el('div','ttk-seg');seg.setAttribute('role','group');seg.setAttribute('aria-label','그라데이션 적용 범위');const modeBtns={};
  for(const [v,label] of [['all','전체 적용'],['part','부분 적용']]){const b=el('button','ttk-seg-btn',label);b.type='button';b.addEventListener('click',()=>{G().mode=v;touched();});modeBtns[v]=b;seg.append(b);}
  const modeNote=el('small','ttk-note');modeRow.append(seg,modeNote);body.append(modeRow);
  function editor(getStop,key){
   const node=el('div','ttk-grad-editor'),row=el('div','ttk-grad-colors');
   const mk=(label,field)=>{const cell=el('label','ttk-color-field');cell.append(el('span','',label));const input=el('input');input.type='color';input.setAttribute('aria-label',`그라데이션 ${label} 색`);input.addEventListener('input',()=>{getStop()[field]=input.value.toLowerCase();touched();});cell.append(withHex(input,`그라데이션 ${label}`));row.append(cell);return {cell,input};};
   const from=mk('시작','from'),mid=mk('가운데','mid'),to=mk('끝','to');
   const midRow=el('label','ttk-style-check'),midBox=el('input');midBox.type='checkbox';midRow.append(midBox,el('span','','가운데 색 넣기 (3색)'));
   midBox.addEventListener('change',()=>{const s=getStop(),r=resolveStop(s,key,pal());s.mid=midBox.checked?mixHex(r.from,r.to,.5):null;touched();});
   const strip=el('div','ttk-grad-strip');strip.setAttribute('aria-hidden','true');
   const angRow=el('label','ttk-field ttk-grad-angle');angRow.append(el('strong','','각도'));const ang=el('input');ang.type='range';ang.min='0';ang.max='355';ang.step='5';ang.setAttribute('aria-label','그라데이션 각도');const out=el('output');
   ang.addEventListener('input',()=>{getStop().angle=Number(ang.value);touched();});angRow.append(ang,out);
   const warn=el('small','ttk-note ttk-grad-warn');
   const acts=el('div','ttk-actions');acts.append(btn('색 기본값으로',()=>{const s=getStop();s.from=s.mid=s.to=null;touched();}));
   node.append(row,midRow,angRow,strip,warn,acts);
   const ink=key==='accent'?'bg':'text',base={all:'bg',bg:'bg',panel:'surface',user:'user',ai:'ai',accent:'accent'}[key];
   return {node,paint(){const p=pal(),r=resolveStop(getStop(),key,p);from.input.value=r.from;to.input.value=r.to;midBox.checked=!!r.mid;mid.cell.hidden=!r.mid;if(r.mid)mid.input.value=r.mid;ang.value=String(r.angle);out.textContent=`${r.angle}°`;
    if(key==='frame'){strip.classList.add('ttk-frame-sample');strip.style.setProperty('--ttk-frame-sample',gradientCss(r));}
    else strip.style.background=`linear-gradient(90deg, ${[r.from,r.mid,r.to].filter(Boolean).join(', ')})`;
    if(key==='border'||key==='frame'){warn.hidden=true;return;}
    if(key==='decor'){
     strip.style.background=gradientCss(r);
     const low=[r.from,r.mid,r.to].filter(Boolean).some(c=>Math.min(contrast(c,p.ai),contrast(c,p.user))<3);
     warn.hidden=!low;
     if(low)warn.textContent='선택한 색이 메시지 배경색과 비슷해 이름이 잘 보이지 않을 수 있습니다.';
     return;
    }
    const w=weakestContrast(r,key==='all'?'bg':key,p),solid=contrast(p[base],p[ink]);const low=w<4.5&&w<solid-.2;warn.hidden=!low;
    if(low)warn.textContent=`${key==='accent'?'강조색 면 위 글자':'본문 글자'}와의 대비가 ${w.toFixed(1)}:1까지 낮아져 읽기 어려울 수 있습니다. (단색일 때 ${solid.toFixed(1)}:1)`;}};
  }
  const allEd=editor(()=>G().all,'all');body.append(allEd.node);
  const partsBox=el('div','ttk-grad-parts');body.append(partsBox);
  const partEds=GRAD_PARTS.map(([k,label])=>{const wrap=el('div','ttk-grad-part'),{row,box}=checkRow(label);box.addEventListener('change',()=>{G().parts[k].on=box.checked;touched();});const ed=editor(()=>G().parts[k],k);wrap.append(row);if(k==='decor')wrap.append(el('small','ttk-note','사용자와 AI의 이름, 테마별 무늬와 장식선에 적용됩니다. 사진 바깥 선은 「이미지 프레임 테두리」에서 조절합니다.'));wrap.append(ed.node);partsBox.append(wrap);return {k,box,ed};});
  function paint(){const g=G();onBox.checked=g.on;body.hidden=!g.on;for(const [v,b] of Object.entries(modeBtns))b.setAttribute('aria-pressed',String(g.mode===v));
   modeNote.textContent=g.mode==='all'?'그라데이션 한 벌을 전체 배경 · 패널 · 사용자 메시지 · AI 메시지 · 테두리 · 이미지 프레임에 한꺼번에 깝니다. 테마 장식과 강조색 면은 부분 적용에서 따로 켭니다.':'칸마다 켜고 색을 따로 고릅니다. 테두리는 메시지와 패널, 입력창의 기존 외곽선과 메시지 하단 구분선에 적용됩니다. 이미지 프레임 테두리는 채팅의 프로필 사진에만 적용됩니다. 패널을 켜면 보조 패널(머리줄)은 패널 그라데이션 위에 반쯤 비치게 얹힙니다. 강조색 면은 선택된 버튼 · 체크 상자 · 북마크 표시입니다.';
   allEd.node.hidden=g.mode!=='all';partsBox.hidden=g.mode!=='part';if(g.mode==='all')allEd.paint();for(const p of partEds){p.box.checked=g.parts[p.k].on;p.ed.node.hidden=!g.parts[p.k].on;if(g.mode==='part'&&g.parts[p.k].on)p.ed.paint();}}
  gradPaint=paint;controls.append(sec);}

 const iconSection=el('details','ttk-subsection');iconSection.append(el('summary','','상단·하단 아이콘 디자인'));
 iconSection.append(el('p','ttk-note','위쪽 메뉴와 입력창 아이콘을 선 아이콘으로 바꿉니다. 윤곽형은 선만, 부드러운 버튼형은 옅은 바탕, 미니멀형은 작고 옅게 표시합니다. 버튼 기능과 클릭 동작은 유지합니다.'));
 const iconStyleRow=el('label','ttk-field');iconStyleRow.append(el('strong','','아이콘 스타일'));const iconStyle=el('select');for(const [value,label] of [['outline','윤곽형'],['soft','부드러운 버튼형'],['minimal','미니멀형']]){const o=el('option','',label);o.value=value;iconStyle.append(o)}iconStyle.addEventListener('change',()=>{settings.design.iconStyle=iconStyle.value;changed()});iconStyleRow.append(iconStyle);iconSection.append(iconStyleRow);
 const iconToneRow=el('label','ttk-field');iconToneRow.append(el('strong','','아이콘 색상'));const iconTone=el('select');for(const [value,label] of [['neutral','중립색 (기본)'],['accent','테마 강조색']]){const o=el('option','',label);o.value=value;iconTone.append(o)}iconTone.addEventListener('change',()=>{settings.design.iconTone=iconTone.value;changed()});iconToneRow.append(iconTone);iconSection.append(iconToneRow);
 // ---- 메시지 버튼 고르기 (v0.24.0) ----
 const mbSection=el('details','ttk-subsection');mbSection.append(el('summary','','메시지 버튼 고르기'));
 mbSection.append(el('p','ttk-note','메시지 버튼 중 앞줄에 둘 것을 고릅니다. 켜지 않은 버튼은 ⋯ 안에 접힙니다. 숨기거나 순서를 바꾸지는 않습니다.'));
 // v1.8.1: 버튼 줄 위치(아래/위). 위는 SillyTavern 기본 테마처럼 본문 위 오른쪽(이름·시간 아래)에 둔다. 스와이프·토큰 수는 아래 줄에 남는다.
 const mbPosRow=el('div','ttk-field ttk-photo-row');mbPosRow.append(el('strong','','버튼 줄 위치'));const mbPosSeg=el('div','ttk-seg');mbPosSeg.setAttribute('role','group');mbPosSeg.setAttribute('aria-label','버튼 줄 위치');const mbPosBtns={};
 const paintMbPos=()=>{for(const [v,b] of Object.entries(mbPosBtns))b.setAttribute('aria-pressed',String((settings.msgButtons.position||'bottom')===v));};
 for(const [v,label] of [['bottom','아래 (기본)'],['top','위']]){const b=el('button','ttk-seg-btn',label);b.type='button';b.addEventListener('click',()=>{settings.msgButtons.position=v;paintMbPos();changed();});mbPosBtns[v]=b;mbPosSeg.append(b);}
 mbPosRow.append(mbPosSeg,el('small','ttk-note','위로 두면 버튼 줄(북마크·⋯ 포함)이 본문 위 오른쪽, 이름·시간 바로 아래에 놓입니다. 스와이프와 토큰 수는 아래에 남습니다.'));mbSection.append(mbPosRow);paintMbPos();
 const mbList=el('div','ttk-chips');mbSection.append(mbList);
 function renderMb(){const cfg=settings.msgButtons;mbList.replaceChildren();const keys=Object.keys(cfg.seen);if(!keys.length){mbList.append(el('small','ttk-note','아직 읽은 버튼이 없습니다. 채팅을 연 뒤 "버튼 다시 읽기"를 눌러 주세요.'));return;}
  for(const k of keys){const b=el('button','ttk-chip',cfg.seen[k].label);b.type='button';const on=isFront(cfg,k);b.setAttribute('aria-pressed',String(on));b.addEventListener('click',()=>{setFront(cfg,k,!isFront(cfg,k));b.setAttribute('aria-pressed',String(isFront(cfg,k)));changed();});mbList.append(b);}}
 const mbActions=el('div','ttk-actions');mbActions.append(btn('버튼 다시 읽기',()=>{scanButtons(settings.msgButtons);renderMb();changed();}),btn('기본값으로',()=>{resetFront(settings.msgButtons);renderMb();changed();}));mbSection.append(mbActions);
 mbSection.addEventListener('toggle',()=>{if(mbSection.open){paintMbPos();if(scanButtons(settings.msgButtons))save();renderMb();}});
  // v1.12.0: 입력창 버튼 — 아이콘 크기를 상단 메뉴에 맞추고, 보일 버튼과 확장 메뉴에서 꺼낼 항목을 고른다.
 const sfSection=el('details','ttk-subsection');sfSection.append(el('summary','','입력창 버튼'));
 const {row:sfFitRow,box:sfFit}=checkRow('아이콘 크기를 상단 메뉴에 맞추기','상단 아이콘이 작아지면 같이 작아집니다. 버튼 칸의 너비와 정렬은 그대로입니다.');sfFit.addEventListener('change',()=>{settings.composerButtons.fit=sfFit.checked;changed();});sfSection.append(sfFitRow);
  sfSection.append(el('strong','','입력창 줄에 둘 버튼 (끄면 숨김)'));const sfList=el('div','ttk-chips');sfSection.append(sfList);
 sfSection.append(el('strong','','확장 메뉴(요술봉)에서 꺼내 둘 항목'));const sfPinList=el('div','ttk-chips');sfSection.append(sfPinList);
 function renderSf(){const cfg=settings.composerButtons;sfFit.checked=cfg.fit;sfList.replaceChildren();sfPinList.replaceChildren();
  const keys=Object.keys(cfg.seen);if(!keys.length)sfList.append(el('small','ttk-note','아직 읽은 버튼이 없습니다. "버튼 다시 읽기"를 눌러 주세요.'));
  for(const k of keys){const b=el('button','ttk-chip',cfg.seen[k].label);b.type='button';b.setAttribute('aria-pressed',String(isComposerShown(cfg,k)));b.addEventListener('click',()=>{setComposerShown(cfg,k,!isComposerShown(cfg,k));b.setAttribute('aria-pressed',String(isComposerShown(cfg,k)));changed();});sfList.append(b);}
  const items=listMenuItems();for(const k of cfg.pinned)if(!items.some(i=>i.key===k))items.push({key:k,label:k.replace(/^text:|^#/,'')});
  if(!items.length)sfPinList.append(el('small','ttk-note','확장 메뉴 항목을 찾지 못했습니다.'));
  for(const it of items){const b=el('button','ttk-chip',it.label);b.type='button';b.setAttribute('aria-pressed',String(isPinned(cfg,it.key)));b.addEventListener('click',()=>{setPinned(cfg,it.key,!isPinned(cfg,it.key));b.setAttribute('aria-pressed',String(isPinned(cfg,it.key)));changed();});sfPinList.append(b);}}
 const sfActions=el('div','ttk-actions');sfActions.append(btn('버튼 다시 읽기',()=>{scanComposerButtons(settings.composerButtons);renderSf();changed();}),btn('모두 줄에 꺼내기',()=>{settings.composerButtons.hidden=[];renderSf();changed();}));sfSection.append(sfActions);
 sfSection.addEventListener('toggle',()=>{if(sfSection.open){if(scanComposerButtons(settings.composerButtons))save();renderSf();}});
 // v1.18.0: 첫 글자 장식·화면 효과·입력 중 표시는 '입력창 버튼' 아래에 흩어져 있어 그 묶음처럼 보였다. '화면 효과' 묶음으로 따로 모은다.
 const fxSection=el('details','ttk-subsection ttk-fx-section');fxSection.append(el('summary','','화면 효과'));
 const {row:dropRow,box:dropCap}=checkRow('첫 글자 장식','스튜디오 테마에서 문단 첫 글자를 크게(드롭캡)');dropCap.addEventListener('change',()=>{settings.design.dropCap=dropCap.checked;changed()});fxSection.append(dropRow);
 const fxRow=el('div','ttk-field ttk-fx-row');
 const mkChk=(label,desc,key)=>{const {row:l,box:c}=checkRow(label,desc);c.addEventListener('change',()=>{settings.design[key]=c.checked;changed()});fxRow.append(l);return c;};
 const grainBox=mkChk('필름 그레인','화면 위에 아주 옅은 알갱이','grain'),vigBox=mkChk('비네트','화면 가장자리를 살짝 어둡게','vignette');
 const enterLine=el('label','ttk-field'),enterSel=el('select');enterSel.setAttribute('aria-label','새 응답 등장 효과');for(const [v,t] of [['off','없음'],['fade','서서히 나타나기'],['rise','아래에서 떠오르기']])enterSel.append(new Option(t,v));enterSel.addEventListener('change',()=>{settings.design.entrance=enterSel.value;changed()});enterLine.append(el('strong','','새 응답 등장 효과'),enterSel);fxRow.append(enterLine,fxDiagRow(el,btn));fxSection.append(fxRow);
  const {row:typeRow,box:typeBox}=checkRow('입력 중 표시','AI가 응답을 쓰는 동안 표시');typeBox.addEventListener('change',()=>{settings.design.typing=typeBox.checked;changed()});controls.append(fxSection);
 // v1.26.0: 아이콘과 버튼 설정은 자주 바꾸지 않아 하위 패널 하나로 모았다.
 const ib=subPanel({section,title:'아이콘 · 버튼',note:'상단·하단 아이콘 · 메시지 버튼 · 입력창 버튼',searchable:true,onOpen:()=>{for(const d of [iconSection,mbSection,sfSection])d.open=true;}});ib.sub.append(iconSection,mbSection,sfSection);controls.append(ib.entry,ib.sub);
 // v1.26.0: 입력 중 표시는 꾸미는 칸이 길어 하위 패널로 뺐다. 디자인 패널에는 들어가는 줄 하나만 둔다.
 if(typingCards)controls.append(...typingCards.buildPanel({section,switchRow:typeRow,isOn:()=>settings.design.typing!==false}));else fxSection.append(typeRow);
 if(browserTab)controls.append(...browserTab.buildPanel({section,checkRow}));
 function syncPreview(){const d=settings.design,c=d.custom;preview.dataset.theme=d.theme;preview.dataset.porcelainVariant=d.theme==='porcelain'?(c.border.toLowerCase()==='#c5b18a'?'trim':c.accent.toLowerCase()==='#153e82'?'royal':'classic'):'';for(const [key,value] of Object.entries(c))preview.style.setProperty(`--pv-${key}`,value);preview.style.setProperty('--pv-font',FONTS[d.font].family);preview.style.setProperty('--pv-dialogue-font',FONTS[d.dialogueFont].family);preview.style.setProperty('--pv-dialogue-color',d.dialogueColors[d.theme]||followDialogue(d.theme,c.accent));preview.style.setProperty('--pv-marker',d.markerColors?.[d.theme]||c.accent);{const mp=d.markerStrength?.[d.theme]??MARKER_PCT_DEFAULT;preview.style.setProperty('--pv-marker-pct',`${mp}%`);preview.style.setProperty('--pv-marker-dlg-pct',`${Math.round(mp/2)}%`);}preview.style.setProperty('--pv-size',`${d.size}px`);preview.style.setProperty('--pv-line',d.lineHeight);preview.style.setProperty('--pv-tracking',`${d.letterSpacing}px`);preview.style.setProperty('--pv-para',`${d.paragraphSpacing}px`);
  const ns=d.narrationStyle,ds=d.dialogueStyle,nw=resolveWeight(d.font,ns.weight),dw=resolveWeight(d.dialogueFont,ds.weight),em=emphasisOf(d.font,ns.weight);
  const setv=(k,v)=>v===null||v===undefined?preview.style.removeProperty(k):preview.style.setProperty(k,String(v));
  const gt=gradientTargets(d.gradients[d.theme],c);setv('--pv-g-bg',gt.bg);setv('--pv-g-ai',gt.ai);setv('--pv-g-border',gt.border);preview.toggleAttribute('data-grad-border',!!gt.border);
  setv('--pv-narr-w',nw.value);setv('--pv-dlg-w',dw.value);setv('--pv-emph-w',em.value);
  const flag=(k,on)=>{if(on)preview.setAttribute(k,typeof on==='string'?on:'on');else preview.removeAttribute(k);};
  flag('data-narr-w',nw.value!==null);flag('data-dlg-w',dw.value!==null);flag('data-narr-i',ns.italic);flag('data-dlg-i',ds.italic);flag('data-narr-u',ns.underline!=='none'&&ns.underline);flag('data-dlg-u',ds.underline!=='none'&&ds.underline);flag('data-emph',d.emphasis&&em.mode);
  narrStyle?.paint();dlgStyle?.paint();emphPaint?.();}
 
 const actions=el('div','ttk-actions');actions.append(btn('현재 테마 초기화',()=>{settings.design=resetPalette(settings.design,settings.design.theme);syncControls();changed();}));
 const exportDesign=withFaces=>{const payload={format:'darak-design',version:7,design:settings.design,userFonts:settings.userFonts,msgButtons:settings.msgButtons,composerButtons:settings.composerButtons,...(withFaces?{faces:settings.faces}:{})};const url=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}));const a=el('a');a.href=url;a.download=withFaces?'darak-design-faces-v7.json':'darak-design-v7.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);};
 actions.append(btn('디자인 내보내기 · 공유용',()=>exportDesign(false)),btn('인물 목록까지 내보내기 · 내 보관용',()=>exportDesign(true)));
 const upload=el('input');upload.type='file';upload.accept='.json,application/json';upload.hidden=true;actions.append(btn('설정 가져오기',()=>upload.click()),upload);upload.addEventListener('change',async()=>{const file=upload.files?.[0];if(!file)return;try{if(file.size>IMPORT_MAX)throw Error('10MB 이하 JSON만 지원합니다.');const value=JSON.parse(await file.text());if(!['darak-design','tavern-toolkit-design'].includes(value.format)||![1,2,3,4,5,6,7].includes(value.version)||!value.design||typeof value.design!=='object')throw Error('호환되지 않는 형식입니다.');
  const parts=await pickAsk('가져올 항목을 골라 주세요.\n내 글꼴과 인물 목록은 지금 것에 더하고, 나머지는 파일의 값으로 바꿉니다. 저장하기 전까지는 「취소」로 되돌릴 수 있습니다.',designFileParts(value),{ok:'가져오기'});if(!parts)return;
  const dropped=applyDesignFile(value,new Set(parts));if(dropped)globalThis.toastr?.warning?.(`한도를 넘어 ${dropped}은 넣지 못했습니다.`,'다락방');
  changed();const replacement=build();openDrawer(replacement);replacement.querySelector('#ttk-theme-section').open=true;root.replaceWith(replacement);}catch(error){globalThis.toastr?.error?.(`설정 가져오기 실패: ${error.message}`,'다락방');}finally{upload.value='';}});controls.append(actions);
 function syncControls(){syncPhoto();for(const [id,b] of themeButtons)b.setAttribute('aria-pressed',String(id===settings.design.theme));themeDesc.textContent=`${THEMES[settings.design.theme].name} · ${THEMES[settings.design.theme].description}`;font.value=settings.design.font;dialogueFont.value=settings.design.dialogueFont;dialoguePaint();markerPaint();font.updateStatus();dialogueFont.updateStatus();for(const [key,input] of Object.entries(colorInputs))input.value=settings.design.custom[key];iconStyle.value=settings.design.iconStyle;iconTone.value=settings.design.iconTone;dropCap.checked=settings.design.dropCap!==false;dlgBgBox.checked=settings.design.dialogueBg!==false;pfxPaint();grainBox.checked=settings.design.grain===true;vigBox.checked=settings.design.vignette===true;enterSel.value=settings.design.entrance||'off';typeBox.checked=settings.design.typing!==false;renderPaletteChips();renderMyPalettes();gradPaint?.();sliders.replaceChildren();slider(sliders,'글자 크기','size',10,23,1,v=>`${v}px`,syncPreview);slider(sliders,'줄간격','lineHeight',1.4,2.4,.05,v=>Number(v).toFixed(2),syncPreview);slider(sliders,'자간','letterSpacing',-.6,1.8,.1,v=>`${Number(v).toFixed(1)}px`,syncPreview);slider(sliders,'문단 간격','paragraphSpacing',0,32,1,v=>`${v}px`,syncPreview);syncPreview();}
 // ---- 묶음: 채팅 보조 / 화면 / 도구 ----
 {const groups=[['채팅 보조','번역 · 대필 · 프로필 사진 · 인물 프로필 · 이름 치환 · 조각 프롬프트',[['translation','ttk-translation-section'],['ghostwrite','ttk-ghostwrite-section'],['avatars','ttk-avatars-section'],['faces','ttk-faces-section'],['names','ttk-names-section'],['snippets','ttk-snippets-section']],['ttk-glossary-section']],['화면','디자인 · 한글화 · 날씨 · 테마 이미지 · CSS 서랍 · 모바일 최적화',[['design','ttk-theme-section'],['localization','ttk-localization-section'],['weather','ttk-weather-section'],['themeImages','ttk-themeimg-section'],['cssDrawer','ttk-cssdrawer-section'],['optimization','ttk-optimization-section']],[]],['도구','찾기 · 발췌 · QR 보관함 · 통합 조회 · 이미지 모아보기',[['pages','ttk-pages-section'],['qr','ttk-qr-section'],['inventory','ttk-inventory-section'],['gallery','ttk-gallery-section']],[]]];
  const holder=el('div','ttk-groups');
  for(const [name,sub,items,extra] of groups){const g=el('section','ttk-group');const h=el('div','ttk-group-head');h.append(el('strong','',name),el('small','',sub));g.append(h);
   for(const [key,secId] of items){const row=rowOf[key],sec=root.querySelector('#'+secId);if(row)g.append(row);if(sec){sec.dataset.module=key;g.append(sec);}}
   for(const id of extra){const sec=root.querySelector('#'+id);if(sec)g.append(sec);}
   holder.append(g);}
  body.append(holder);}
 syncControls();return root;
}
// ---- v1.7.0: 설정 창 ----
// 창을 여는 동안 설정은 복사본으로 편집합니다. 화면에는 바로 반영되지만 저장(확장 설정 파일 쓰기)은 [저장 후 닫기]에서만 합니다.
// 프로필 사진은 서버 파일과 채팅 기록을 바로 바꾸므로, 설정 창이 열려 있어도 「취소」 대상에서 빼고 즉시 저장합니다.
function saveStanding(){if(hold&&committed){committed.standing=settings.standing;ctxRef?.saveSettingsDebounced?.();return;}save();}
function saveAvatars(){if(hold&&committed){committed.avatars=settings.avatars;ctxRef?.saveSettingsDebounced?.();return;}save();}
// v1.23.0: 봇에 저장한 테마가 있는 채팅에서 창을 열면 그 테마를 편집한다(botEdit). 확정할 때 테마와 색은 그 봇에, 나머지는 공통 디자인에 넣는다.
let botEdit=null,editBase=null; // editBase: 봇만 바꿀 때 다른 채팅에 남길 공통 테마
function openBotEdit(){editBase=JSON.parse(JSON.stringify(settings.design));const ctx=nowCtx(),key=botKey(ctx),entry=settings.botThemes.cards[key];botEdit=entry?{key,label:botLabel(ctx)}:null;if(entry)settings.design=withLook(settings.design,entry);}
function closeBotEdit(s){if(!botEdit)return;s.botThemes.cards[botEdit.key]=lookOf(s.design,botEdit.label);s.design=withBaseLook(s.design,editBase);}
function setBotOnly(on){const ctx=nowCtx(),key=botKey(ctx);if(on===!!botEdit||on&&!key)return;
 if(on)botEdit={key,label:botLabel(ctx)};
 else{delete settings.botThemes.cards[botEdit.key];botEdit=null;settings.design=withBaseLook(settings.design,editBase);}}
/** 지금 편집 중인 내용을 저장한 모습 그대로의 복사본 */
function snapshot(){const s=JSON.parse(JSON.stringify(settings));closeBotEdit(s);return s;}
function restoreBackup(raw,keys){const from=merge(raw);closeBotEdit(settings);for(const k of keys)settings[k]=from[k];setUserFonts(settings.userFonts);settings.design=normalizeDesign(settings.design);openBotEdit();changed();const old=document.getElementById('ttk-panel');if(old){const r=build();openDrawer(r);old.replaceWith(r);}}
function beginEdit(){if(hold)return;committed=settings;settings=merge(JSON.parse(JSON.stringify(committed)));hold=true;pending=false;inWindow=true;openBotEdit();}
// v1.22.5: 모델에게 받은 화면 번역도 비용이 든 결과라 「취소」 대상에서 뺀다. 편집본과 확정본에 함께 적고 바로 저장한다.
const resultTargets=key=>hold&&committed?[settings[key],committed[key]]:[settings[key]];
const saveResults=()=>ctxRef?.saveSettingsDebounced?.();
function commitEdit(){if(!hold)return;closeBotEdit(settings);botEdit=null;hold=false;inWindow=false;const had=pending;pending=false;committed=null;ctxRef.extensionSettings[KEY]=settings;if(settings.modules.design)guard('디자인',()=>applyDesign(true,shownDesign()));if(had)ctxRef.saveSettingsDebounced();faces?.settle();typingCards?.settle();browserTab?.settle();}
function rollbackEdit(){if(!hold)return;botEdit=null;hold=false;inWindow=false;pending=false;settings=committed;committed=null;setUserFonts(settings.userFonts);ctxRef.extensionSettings[KEY]=settings;applyModules();faces?.settle();typingCards?.settle();browserTab?.settle();}
// 확장 설정 목록에는 시작 버튼만 둡니다. 설정 자체는 요술봉 메뉴의 「다락방」 또는 이 버튼으로 연 창에서 바꿉니다.
function buildLauncher(){
 const root=el('div','ttk-launcher');root.id='ttk-launcher';
 const head=el('div','ttk-launcher-head');const mark=el('span','ttk-panel-mark');mark.setAttribute('aria-hidden','true');mark.innerHTML=ATTIC_SVG;
 head.append(mark,el('b','ttk-launcher-name','다락방'),el('small','ttk-panel-version',`v${VERSION}`));
 const open=btn('다락방 열기',()=>{if(settingsWindow)settingsWindow.open();else globalThis.toastr?.error?.('설정 창을 열 수 없습니다. 페이지를 새로고침해 주세요.','다락방');},'menu_button ttk-launcher-open');
 const fail=el('p','ttk-launcher-fail');fail.id='ttk-launcher-fail';fail.hidden=true;fail.setAttribute('role','alert');
 open.title='설정은 별도 창에서 바꿉니다. 요술봉(확장) 메뉴의 「다락방」으로도 열 수 있어요.';
 const row=el('div','ttk-launcher-row');row.append(head,open);root.append(row,fail);return root;}
async function main(){
 const ctx=window.SillyTavern?.getContext?.();
 if(!ctx?.extensionSettings||!ctx?.saveSettingsDebounced){console.error('[DARAK] Initialization failed: SillyTavern context unavailable');return;}
 try{settings=merge(ctx.extensionSettings[KEY]??ctx.extensionSettings[LEGACY_KEY]);}catch(e){console.error('[DARAK] 저장된 설정을 읽지 못했습니다. 기본값으로 시작합니다.',e);settings=merge({});}
 ctx.extensionSettings[KEY]=settings;ctxRef=ctx;save=()=>{if(hold){pending=true;settingsWindow?.markDirty();return;}ctx.saveSettingsDebounced();};
 guard('프롬프트 이름 번역',()=>{promptTranslator=new PromptNameTranslator({getSettings:()=>settings.promptTranslation,save,getTargets:()=>resultTargets('promptTranslation'),saveResults});});
 guard('화면 전체 한국어',()=>{uiTranslator=new UiTranslator({getSettings:()=>settings.uiTranslation,getGlossary:()=>settings.glossary,getProfiles:()=>promptTranslator.getProfiles(),getFallbackProfile:()=>settings.translation.profileId||settings.promptTranslation.profileId,save:()=>save(),getTargets:()=>resultTargets('uiTranslation'),saveResults});});
 guard('번역',()=>{messageTranslator=new MessageTranslator({getSettings:()=>hold?{...settings.translation,voices:committed.translation.voices}:settings.translation,getGlossary:()=>translationGlossary(window.SillyTavern?.getContext?.(),hold?committed:settings),save,getProfiles:()=>promptTranslator.getProfiles(),selfFolder:SELF_FOLDER,addGlossary:addGlossaryLine,confirm:confirmAsk});});
 guard('찾기 · 발췌',()=>{pages=new Pages({koreanFor:m=>messageTranslator?.koreanFor(m)||'',decorate:host=>{if(settings.modules.design)highlightDialogue(host);if(settings.modules.names)names?.apply(host);}});});
 guard('조각 프롬프트',()=>{snippets=new Snippets({getSettings:()=>settings.snippets,save:()=>save()});});
 guard('대필',()=>{ghostwriter=new Ghostwriter({getSettings:()=>settings.ghostwrite,getGlossary:()=>translationGlossary(window.SillyTavern?.getContext?.(),hold?committed:settings),onBusy:b=>snippets?.setGhostwriting(b)});});
 guard('QR 보관함',()=>{qrVault=new QrVault({getSettings:()=>settings.qr,save:()=>save()});});
 guard('모바일 최적화',()=>{optimizer=new MobileOptimizer({getSettings:()=>settings.optimization});});
 guard('프로필 사진',()=>{avatars=new Avatars({pairEnabled,getSettings:()=>settings.avatars,save:saveAvatars});});
 guard('스탠딩',()=>{standing=new Standing({getSettings:()=>settings.standing,save:saveStanding,avatars:()=>avatars,changed:redrawStage,active:()=>vnOn()});});
 guard('인물 프로필',()=>{faces=new Faces({getSettings:()=>settings.faces,save:()=>save(),isHeld:()=>hold});});
 guard('테마 이미지 교체',()=>{themeImages=new ThemeImages({getSettings:()=>settings.themeImages,save:()=>save()});});
 guard('이미지 모아보기',()=>{gallery=new Gallery({getSettings:()=>settings.gallery,save:()=>save()});});
 guard('날씨·분위기',()=>{weather=new Weather({getSettings:()=>settings.weather,save:()=>save()});});
 guard('탭 · 앱 아이콘',()=>{browserTab=new BrowserTab({getSettings:()=>settings.browserTab,save:()=>save(),isHeld:()=>hold,isOn:()=>settings.modules.design,targets:()=>resultTargets('browserTab'),saveNow:saveResults});});
 guard('입력 중 표시',()=>{typingCards=new TypingCards({getSettings:()=>settings.typingCards,save:()=>save(),isHeld:()=>hold});});
 guard('CSS 서랍',()=>{cssDrawer=new CssDrawer({getSettings:()=>settings.cssDrawer,save:()=>save(),getDarakTheme:()=>settings.modules.design?displayedTheme()||shownDesign().theme:null,darakThemeNames:THEMES});});
 guard('이름 치환',()=>{names=new Names({getSettings:()=>settings.names,save:()=>save()});});
 guard('통합 조회',()=>{inventory=new Inventory({getToolkit:()=>({design:settings.modules.design,translation:settings.modules.translation}),selfFolder:SELF_FOLDER});});
 const target=document.querySelector('#extensions_settings2')||document.querySelector('#extensions_settings');
 guard('설정 창',()=>{settingsWindow=new SettingsWindow({version:VERSION,buildPanel:build,begin:beginEdit,commit:commitEdit,rollback:rollbackEdit,ask:confirmAsk,extra:()=>buildBackupBox({el,btn,pickAsk,version:VERSION,snapshot,restore:restoreBackup,toast:globalThis.toastr})});settingsWindow.registerMenu();},()=>settingsWindow?.unregister());
 if(target)guard('설정 패널',()=>{document.getElementById('ttk-launcher')?.remove();document.getElementById('ttk-panel')?.remove();target.append(buildLauncher());},()=>document.getElementById('ttk-launcher')?.remove());
 else console.error('[DARAK] 확장 설정 목록을 찾을 수 없습니다. 요술봉 메뉴의 「다락방」으로 설정 창을 열 수 있습니다.');
 // v1.23.0: 채팅을 옮기면 그 봇의 테마로, 이름을 바꾸면 저장한 설정도 새 이름으로 옮긴다.
 guard('봇 따라가기',()=>{const bus=ctx.eventSource,T=ctx.eventTypes||ctx.event_types||{};const on=(t,f)=>{if(t)bus?.on?.(t,(...a)=>guard('봇 따라가기',()=>f(...a)));};
  const move=fn=>{let n=0;for(const s of new Set([settings,committed]))if(s)n+=fn(s)||0;if(botEdit&&hold)botEdit.key=botKey(nowCtx())||botEdit.key;ctx.saveSettingsDebounced();if(n&&!hold)applyModules();};
  on(T.CHAT_CHANGED,()=>{closePlayer();standing?.close();followBot();});
  on(T.CHARACTER_RENAMED,(from,to)=>move(s=>renameBot(s,from,to)));
  on(T.CHARACTER_RENAMED_IN_PAST_CHAT,(chat,from,to)=>renameInMessages(chat,from,to));
  on(T.PERSONA_RENAMED,e=>move(s=>renamePersona(s,e?.avatarId,e?.oldName,e?.newName)));
  on(T.CHAT_RENAMED,e=>move(s=>renameChat(s,e?.oldFileName,e?.newFileName)));});
 applyModules();showFailures();prefetchSoon();
 console.info(`[DARAK] v${VERSION} ready`);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',main,{once:true});else main();
