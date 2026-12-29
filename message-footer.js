/** DARAK: per-message layout helpers (design module ON only).
 *  1) Footer row: swipe controls (‹ 1/3 ›), token counter, bookmark button and action buttons are gathered into one
 *     row at the bottom of the message block. Nodes only move within the same .mes (SillyTavern's handlers are
 *     delegated) and are put back when the design is turned off.
 *  2) Head: every message gets the same head — photo, then eyebrow / name / byline / time (".ttk-now"), typeset by
 *     each theme. The original name/time elements are not touched.
 *  3) Bookmark shelf (v0.21): messages the user bookmarked stand on a shelf as books. The shelf appears only on the
 *     last message (SillyTavern marks it "last_mes"), scrolls sideways when full and disappears at zero books.
 *     Bookmarks are stored per chat in chat metadata (key darak_bookmarks), matched by the message's send date so
 *     deleting or inserting messages does not shift them. Messages always read top to bottom — no pages. */
import {VN_THEMES,syncStage} from './vn-stage.js';
import {shownUrl} from './hires-avatars.js';
const MOVES=[['nav','.swipe_left'],['nav','.swipeRightBlock'],['tok','.tokenCounterDisplay'],['btn','.mes_buttons']];
const OWN='.ttk-stage,.ttk-cap,.ttk-stub,.ttk-poster,.ttk-now,.ttk-shelf,.ttk-bm,.ttk-more';
const BM_KEY='darak_bookmarks';
const SHELF_KEY='darak-shelf';
let hooks={};
let observer=null,themeObserver=null,timer=null;
const dirty=new Set();
const txt=node=>(node?.textContent||'').replace(/\s+/g,' ').trim();
// v1.17.0 새 테마 5종: 머리 정보를 테마마다 다르게 채운다.
const NEW_THEMES=new Set(['mukun','yuanchuang','najeon','onebit','neon','yeobaek','stamp','journal','mirror','veil','instant','film','digicam','viewfinder','hkplate','hkprint','xstitch','advent','xcard','dotsim','lace','circuit','holo']);
// v1.22.0 카메라 테마: 이름 칸 폭에 맞춰 CSS가 글자 크기를 정하도록, 한 줄로 쓸 때와 두 줄로 나눌 때의 글자 폭(em)을 알려 준다.
const CAMERA=new Set(['instant','film','digicam','viewfinder']);
const emOf=s=>[...s].reduce((w,ch)=>w+(ch===' '?.28:/[\u0000-\u024f]/.test(ch)?(/[A-ZMW@%&]/.test(ch)?.76:/[iljtfr.,'|!I1]/.test(ch)?.38:.6):1),0);
function nameWidths(name){
 const words=String(name||'').trim().split(/\s+/),one=emOf(words.join(' '));let two=one;
 for(let i=1;i<words.length;i++)two=Math.min(two,Math.max(emOf(words.slice(0,i).join(' ')),emOf(words.slice(i).join(' '))));
 return [Math.max(one,1),Math.max(two,1)].map(v=>v.toFixed(2));
}
// v1.21.0: 사진 옆에 이름·번호를 새기는 테마가 CSS attr()로 읽는 값. 같은 값이면 다시 쓰지 않아 관찰자가 되돌아오지 않는다.
const dataSet=(el,k,v)=>{if(!el)return;if(v){if(el.dataset[k]!==v)el.dataset[k]=v;}else if(k in el.dataset)delete el.dataset[k];};
// '오후 10:17' · '10:17 PM' · '22:17' → '22:17'
function hhmm(s){s=String(s||'');const t=s.match(/(\d{1,2}):(\d{2})(?::(\d{2}))?/);if(!t)return s;let h=Number(t[1]);const pm=/오후|pm/i.test(s),am=/오전|am/i.test(s);if(pm&&h<12)h+=12;if(am&&h===12)h=0;return `${String(h).padStart(2,'0')}:${t[2]}${t[3]?':'+t[3]:''}`;}
const theme=()=>document.documentElement.dataset.ttkTheme||'';
const ctx=()=>window.SillyTavern?.getContext?.();

// ── message date ──
// SillyTavern은 화면 언어의 형식으로 날짜를 적습니다. 한국어·중국어·일본어는 연도가 먼저(2026년 12월 22일 오후 3:25)지만
// 영어 등은 연도가 뒤(December 22, 2026 3:25 PM)라서 숫자를 앞에서부터 읽으면 시각을 월·일로 잘못 읽습니다.
const EN_MONTH=['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];
/** @returns {string[]|null} [전체, 연, 월, 일, 시각 글자] */
export function whenParts(text,sendDate){
 const t=String(text||'').trim();
 const lead=t.match(/^\D{0,3}(\d{4})\D+(\d{1,2})\D+(\d{1,2})\D*?\s+(.+)$/);if(lead)return lead;
 const clock=t.match(/\d{1,2}[:.]\d{2}(?:\s*[ap]\.?m\.?)?\s*$/i);if(!clock)return null;
 const n=typeof sendDate==='number'||/^\d{12,}$/.test(sendDate||'')?Number(sendDate):sendDate,d=n?new Date(n):null;
 if(d&&!isNaN(d))return [t,String(d.getFullYear()),String(d.getMonth()+1),String(d.getDate()),clock[0].trim()];
 const en=t.match(/([a-z]{3})[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})/i),mo=en?EN_MONTH.indexOf(en[1].toLowerCase()):-1;
 return mo<0?null:[t,en[3],String(mo+1),en[2],clock[0].trim()];
}
// ── bookmarks (chat metadata) ──
const dateKey=(m,i)=>String(m?.send_date||`#${i}`);
// 예전 채팅·가져온 채팅은 시각이 분 단위라 여러 메시지가 같은 값을 가집니다. 두 번째부터는 순번을 붙여 구분합니다.
function keyOf(i){
 const chat=ctx()?.chat,m=chat?.[i];if(!m)return '';
 const d=dateKey(m,i);let n=0;for(let j=0;j<i;j++)if(chat[j]&&dateKey(chat[j],j)===d)n++;
 return n?`${d}|${n}`:d;
}
function bmList(){const l=ctx()?.chatMetadata?.[BM_KEY];return Array.isArray(l)?l:[];}
function bmSave(list){const c=ctx();if(!c?.chatMetadata)return;c.chatMetadata[BM_KEY]=list;try{c.saveMetadata?.();}catch{}}
function firstWords(s){return String(s||'').replace(/<[^>]*>/g,' ').replace(/[*_`#>~\[\]|]/g,'').replace(/\s+/g,' ').trim().slice(0,12);}
function books(){
 const chat=ctx()?.chat||[];const out=[];
 const l=bmList();if(!l.length)return out;
 const at=new Map(),seen=new Map();
 chat.forEach((m,i)=>{const d=dateKey(m,i),n=seen.get(d)||0;seen.set(d,n+1);at.set(n?`${d}|${n}`:d,i);});
 for(const b of l){
  const i=at.get(b.d)??-1;
  if(i>=0)out.push({i,text:firstWords(chat[i].mes)});
 }
 return out.sort((a,b)=>a.i-b.i);
}
function toggleBm(i){
 const k=keyOf(i);if(!k)return;
 const l=bmList().slice();const j=l.findIndex(b=>b.d===k);
 if(j>=0)l.splice(j,1);else l.push({d:k});
 bmSave(l);refresh();
}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
/** 북마크한 메시지 번호(앞에서부터). */
export const bookmarkIds=()=>books().map(b=>b.i);
export const jumpTo=i=>jump(i);
/** 책갈피를 켜거나 끄고, 켜졌는지 돌려준다. */
export const toggleBookmark=i=>{toggleBm(i);return bookmarkIds().includes(i);};
async function jump(i){
 const find=()=>document.querySelector(`#chat .mes[mesid="${i}"]`);
 let el=find();
 if(!el){try{await ctx()?.executeSlashCommandsWithOptions?.(`/chat-jump ${i}`);}catch{}for(let n=0;n<20&&!(el=find());n++)await sleep(150);}
 if(!el)return;
 el.scrollIntoView({block:'start',behavior:'smooth'});
 el.classList.add('ttk-flash');setTimeout(()=>el.classList.remove('ttk-flash'),1800);
}

// ── shelf pref (◆ / ◇) ──
function shelfOff(){try{return localStorage.getItem(SHELF_KEY)==='off';}catch{return false;}}
function applyShelfPref(){document.documentElement.dataset.ttkShelf=shelfOff()?'off':'on';}

// ── head ──
function nowBlock(mes,vals){
 let now=mes.querySelector(':scope > .ttk-now');
 if(!now){
  now=document.createElement('div');now.className='ttk-now';
  for(const [tag,cls] of [['span','ttk-now-eyebrow'],['b','ttk-now-name'],['span','ttk-now-by'],['span','ttk-now-meta'],['span','ttk-now-kind'],['span','ttk-now-tok'],['span','ttk-now-tag'],['span','ttk-now-orn']]){const e=document.createElement(tag);e.className=cls;now.append(e);}
  const t=document.createElement('button');t.type='button';t.className='ttk-shelf-toggle';t.setAttribute('aria-label','책장 접기/펼치기');
  t.addEventListener('click',e=>{e.stopPropagation();try{localStorage.setItem(SHELF_KEY,shelfOff()?'on':'off');}catch{}applyShelfPref();});
  now.append(t);mes.append(now);
 }
 const set=(e,v)=>{if(e&&e.textContent!==v)e.textContent=v;};
 set(now.children[0],vals.eyebrow);
 // 이름표의 바탕과 아이콘을 유지한 채 글자에만 그라데이션을 입힌다.
 const label=now.children[1];
 let ink=label.querySelector('.ttk-name-ink');
 if(!ink){ink=document.createElement('span');ink.className='ttk-name-ink';label.replaceChildren(ink);}
 set(ink,vals.name);
 set(now.children[2],vals.by);set(now.children[3],vals.meta);
 // v1.17.0: 새 테마(1비트 목록·네온 태그)용 칸. 기존 테마에서는 CSS로 숨긴다.
 const ex=now.querySelector(':scope > .ttk-now-kind');
 if(ex){set(ex,vals.kind||'');set(ex.nextElementSibling,vals.tok||'');set(ex.nextElementSibling.nextElementSibling,vals.tag||'');}
 // 이름이 9자 이상이면 새 테마에서 글자를 한 단계 줄인다.
 const long=[...(vals.name||'')].length>=9?'1':'0';if(now.dataset.long!==long)now.dataset.long=long;
 // v1.17.1 여백: 낙관에 이름 첫 글자를 넣는다(CSS attr(data-initial)).
 const ini=[...String(vals.name||'').trim()][0]||'';if(now.dataset.initial!==ini)now.dataset.initial=ini;
}
function shelfBlock(mes,list){
 let shelf=mes.querySelector(':scope > .ttk-shelf');
 if(!list.length){shelf?.remove();delete mes.dataset.ttkBooks;return;}
 mes.dataset.ttkBooks=String(list.length);
 const sig=list.map(b=>`${b.i}|${b.text}`).join(';');
 if(shelf&&shelf.dataset.sig===sig)return;
 if(!shelf){shelf=document.createElement('div');shelf.className='ttk-shelf';mes.append(shelf);}
 shelf.dataset.sig=sig;shelf.replaceChildren();
 const row=document.createElement('div');row.className='ttk-shelf-row';
 list.forEach((b,n)=>{
  const s=document.createElement('button');s.type='button';s.className='ttk-spine';
  s.style.setProperty('--h',`${76+((n*7+3)%5)*5}px`);s.dataset.c=String(n%5);
  const l=document.createElement('i');l.textContent=String(b.i);s.append(l);
  s.setAttribute('aria-label',`북마크 ${b.i}번 메시지로 이동`);
  s.addEventListener('click',e=>{e.stopPropagation();jump(b.i);});
  row.append(s);
 });
 const deco=document.createElement('span');deco.className='ttk-shelf-deco';for(let i=0;i<3;i++)deco.append(document.createElement('i'));row.append(deco);
 shelf.append(row);
}
let detachEvents, generating=false;
function watchReplies(){
 const c=ctx(), events=c?.eventTypes||{}, bus=c?.eventSource;
 const subscriptions=[];
 const update=()=>{if(observer)scan();};
 const listen=(type,fn)=>{
  if(type&&bus?.on){bus.on(type,fn);subscriptions.push([type,fn]);}
 };
 const last=()=>{const mes=document.querySelector('#chat .mes.last_mes');if(observer&&mes)head(mes);};
 listen(events.GENERATION_STARTED,(type,options,dryRun)=>{
  if(dryRun||type==='quiet'||type==='impersonate'||!hooks.duration?.())return;
  generating=true;
  if(type==='continue'||type==='swipe')last();
 });
 const finish=()=>{generating=false;last();};
 listen(events.GENERATION_ENDED,finish);
 listen(events.GENERATION_STOPPED,finish);
 listen(events.CHAT_CHANGED,()=>{generating=false;update();});
 listen(events.PERSONA_CHANGED,update);
 for(const type of [events.MESSAGE_SWIPED,events.CHARACTER_MESSAGE_RENDERED]){
  listen(type,id=>{
   const mes=Number.isInteger(Number(id))&&document.querySelector('#chat .mes[mesid="'+Number(id)+'"]');
   if(observer&&mes)head(mes);
  });
 }
 document.addEventListener('ttk-persona-ready',update);
 detachEvents=()=>{
  generating=false;
  for(const [type,fn] of subscriptions)bus.removeListener?.(type,fn);
  document.removeEventListener('ttk-persona-ready',update);
 };
}
// 나이트캡 펍 메뉴판의 POUR 칸: 글자 타일에 맞게 숫자와 영문만 쓴다(15 SEC · 2M 05S · <1 SEC).
function pourOf(msg){
 const ms=new Date(msg?.gen_finished)-new Date(msg?.gen_started);
 if(!Number.isFinite(ms)||ms<0)return '';
 if(ms<1000)return '<1 SEC';
 const s=Math.round(ms/1000);
 return s<60?`${s} SEC`:`${Math.floor(s/60)}M ${String(s%60).padStart(2,'0')}S`;
}
function elapsed(msg){
 if(!msg?.gen_started||!msg.gen_finished)return '';
 const ms=new Date(msg.gen_finished)-new Date(msg.gen_started);
 if(!Number.isFinite(ms)||ms<0)return '';
 const seconds=Math.round(ms/1000);
 if(ms<1000)return '1초 미만';
 if(seconds<60)return seconds+'초';
 return Math.floor(seconds/60)+'분'+(seconds%60?' '+seconds%60+'초':'');
}
function replyDetails(mes,wrap,id){
 const c=ctx(), msg=id!==''&&c?.chat?.[id];
 const reply=msg&&!msg.is_user&&!msg.is_system&&mes.getAttribute('is_user')!=='true'&&mes.getAttribute('is_system')!=='true';
 const block=mes.querySelector(':scope > .mes_block');
 let time=mes.querySelector(':scope > .mes_block > .ttk-reply-time');
 const duration=reply&&hooks.duration?.()&&!(generating&&mes.classList.contains('last_mes'))&&elapsed(msg);
 if(duration&&block){
  if(!time){time=document.createElement('div');time.className='ttk-reply-time';}
  if(block.firstElementChild!==time)block.prepend(time);
  const label='응답 '+duration;
  if(time.textContent!==label)time.textContent=label;
 }else time?.remove();
 // 비주얼노벨은 장면 안에서 두 번째 인물을 처리한다. 일반 테마에서 남은 사진 틀도 아래에서 치운다.
 const photo=reply&&!VN_THEMES.has(theme())&&hooks.persona?.(Number(id));
 let frame=wrap.querySelector(':scope > .ttk-persona-frame');
 if(!photo||!wrap.querySelector(':scope > .avatar img')){frame?.remove();return;}
 if(frame?.dataset.source===photo.url&&frame.dataset.original===photo.original){dataSet(frame,'ttkName',photo.name||'');dataSet(frame,'ttkNo',id);return;}
 frame?.remove();
 frame=document.createElement('span');frame.className='ttk-persona-frame';
 frame.dataset.source=photo.url;frame.dataset.original=photo.original;dataSet(frame,'ttkName',photo.name||'');dataSet(frame,'ttkNo',id);
 const img=new Image();img.alt='페르소나';
 // 네온의 색수차 레이어는 각 사진의 실제 주소를 사용한다.
 img.onload=()=>setPhotoUrl(frame,img.currentSrc||img.src);
 img.onerror=()=>{
  if(img.getAttribute('src')!==photo.original)img.src=photo.original;
  else frame.hidden=true;
 };
 img.src=photo.url;frame.append(img);wrap.append(frame);
}

function setPhotoUrl(node,src){
 const url=src?`url("${src.replace(/["\\]/g,'\\$&')}")`:'none';
 if(node.style.getPropertyValue('--ttk-av-url')!==url)node.style.setProperty('--ttk-av-url',url);
}
function head(mes){
 const wrap=mes.querySelector(':scope > .mesAvatarWrapper');if(!wrap)return;
 // Poster overlay (Nocturne): lives inside the photo box so it always matches the photo's size.
 const box=wrap.querySelector(':scope > .avatar');
 let poster=box?.querySelector(':scope > .ttk-poster');
 if(box&&!poster){poster=document.createElement('div');poster.className='ttk-poster';poster.setAttribute('aria-hidden','true');for(const k of ['top','title','bill']){const s=document.createElement('span');s.className=`ttk-poster-${k}`;poster.append(s);}box.append(poster);}
 const img=box?.querySelector('img');
 setPhotoUrl(wrap,shownUrl(img));
 const no=mes.getAttribute('mesid')??'';
 replyDetails(mes,wrap,no);
 const name=txt(mes.querySelector('.ch_name .name_text'))||mes.getAttribute('ch_name')||'';
 const time=txt(mes.querySelector('.ch_name .timestamp'));
 const m=whenParts(time,no===''?'':ctx()?.chat?.[no]?.send_date);
 const when=m?`${m[1]}.${m[2].padStart(2,'0')}.${m[3].padStart(2,'0')} ${m[4]}`:time;
 if(poster){const set=(el,v)=>{if(el&&el.textContent!==v)el.textContent=v;};set(poster.children[0],'');set(poster.children[1],no===''?'':`S#${no}`);set(poster.children[2],'');}
 const c=ctx();const isUser=mes.getAttribute('is_user')==='true';
 const th=theme();
 if(th!=='hkplate'&&th!=='hkprint')hkHead(mes,'');
 const byline=isUser?(c?.name2?`to ${c.name2}`:''):(c?.name1?`with ${c.name1}`:'');
 const eyebrow=th==='paper'?(isUser?'MY PAGE':'NOW READING'):no===''?'':th==='nocturne'?`S#${no}`:`No. ${no}`;
 stage(mes,th,no,m,time,name);
 // v1.21.0 나이트캡: 세 스타일이 같은 칸을 쓰고 CSS가 스타일마다 필요한 칸만 보여 준다.
 // 펍 메뉴판 = ORDER NO.(tag) · DATE(kind) · TIME(meta) · TOKENS(tok) · POUR(by, 봇 답변의 응답 시간).
 if(th==='nightcap'){
  const clock=hhmm(m?m[4]:time),tok=(txt(mes.querySelector('.tokenCounterDisplay')).match(/\d[\d,]*/)||[''])[0].replace(/,/g,'');
  const msg=no!==''&&c?.chat?.[no];const pour=!isUser&&msg&&hooks.duration?.()?pourOf(msg):'';
  nowBlock(mes,{eyebrow:isUser?'ORDER UP':'NOW POURING',name,by:pour,meta:clock,kind:m?`${m[2].padStart(2,'0')}.${m[3].padStart(2,'0')}`:'',tok,tag:no});
  // 펍 메뉴판은 글자 하나가 타일 한 칸이다. 값이 바뀌어 글자만 남았을 때 다시 칸으로 나눈다(글자 내용은 그대로).
  const now=mes.querySelector(':scope > .ttk-now');
  if(now)for(const cls of ['ttk-now-tag','ttk-now-kind','ttk-now-meta','ttk-now-tok','ttk-now-by']){const e=now.querySelector(':scope > .'+cls);if(e&&e.textContent&&!e.firstElementChild)e.replaceChildren(...[...e.textContent].map(ch=>{const i=document.createElement('i');i.textContent=ch;return i;}));}
  return;
 }
 if(NEW_THEMES.has(th)){
  const clock=hhmm(m?m[4]:time),tok=(txt(mes.querySelector('.tokenCounterDisplay')).match(/\d[\d,]*/)||[''])[0].replace(/,/g,'');
  const join=(...a)=>a.filter(Boolean).join(' · ');
  const md=m?`${+m[2]}월 ${+m[3]}일`:'',dot=m?`${m[2].padStart(2,'0')}.${m[3].padStart(2,'0')}`:'';
  const v={name,by:'',kind:isUser?'User':'Character',tok:'',tag:'',eyebrow:'',meta:''};
  if(th==='mukun'||th==='yuanchuang')v.meta=join(no===''?'':`No.${no}`,clock);
  else if(th==='najeon')v.meta=join(no===''?'':`제${no}장`,clock);
  else if(th==='yeobaek')v.meta=[no===''?'':`제${no}장`,clock].filter(Boolean).join('\u2003');
  else if(th==='stamp'){v.meta=join(md,clock);v.tag=[dot,clock].filter(Boolean).join('\n');v.tok=no===''?'':String(no).padStart(5,'0');v.by=(isUser?c?.name2:c?.name1)||'';}
  else if(th==='journal'){v.meta=[no===''?'':`No. ${no}`,join(dot,clock)].filter(Boolean).join('\n');}
  else if(th==='mirror'){v.eyebrow=no===''?'':`No.${no}`;v.meta=join(md,clock);v.by=name;}
  else if(th==='xstitch'){v.meta=join(no===''?'':`No.${no}`,md,clock);}
  else if(th==='advent'){v.meta=join(no===''?'':`No.${no}`,md,clock);v.tok=Array.from({length:24},(_,i)=>i+1).join('');}
  else if(th==='xcard'){v.by=(isUser?c?.name2:c?.name1)||'';v.meta=[no===''?'':`No.${no}`,join(md,clock)].filter(Boolean).join('\n');}
  else if(VN_THEMES.has(th)){v.meta=join(no===''?'':`No.${no}`,md,clock);}
  else if(th==='veil'){v.eyebrow=no;v.meta=join(no===''?'':`No.${no}`,[md,clock].filter(Boolean).join(' '));}
  else if(th==='onebit'){v.eyebrow=no===''?'':`No.${no}`;v.meta=clock;v.tok=tok?`${tok} tok`:'';}
  else if(th==='neon'){v.eyebrow=isUser&&no!==''?`ENTRY ${no}`:'ENTRY';v.by=isUser?'':no;v.meta=clock;v.tok=tok;v.tag=no===''?'':`MSG-${no}`;}
  else if(CAMERA.has(th)){
   const d=m?`${m[2].padStart(2,'0')}.${m[3].padStart(2,'0')}`:'';
   v.kind='';
   if(th==='instant'){v.meta=[d,clock].filter(Boolean).join(' ');v.tag=no;}
   else if(th==='film'){v.meta=[m?`'${m[1].slice(-2)} ${m[2].padStart(2,'0')}\u00a0${m[3].padStart(2,'0')}`:'',clock].filter(Boolean).join(' ');v.tok=tok;v.eyebrow=no;}
   else if(th==='viewfinder'){v.eyebrow=no===''?'':String(no).padStart(4,'0');v.tag=d;v.meta=clock;v.tok=tok;}
   else{v.eyebrow=no===''?'':`100-${String(no).padStart(4,'0')}`;v.meta=[m?`${m[1]}.${d}`:'',clock].filter(Boolean).join(' ');v.tok=tok?`ISO ${tok}`:'';}
  }
  // 홍콩 두 테마: 목판 첩 티켓은 날짜(eyebrow) · 번호(tok) · 시각(meta) 세 줄, 접시 티켓은 이름 아래에 날짜와 시각(meta) 한 줄. 칸으로 나눈 글자는 아래 split이 <i>로 만든다.
  const hk=th==='hkplate'||th==='hkprint';
  if(hk){v.eyebrow=th==='hkprint'?hkMeta(no,m,clock)[1]:'';v.tok=String(no);v.kind=th==='hkplate'?'KOWLOON WALLED CITY':'';v.meta=(th==='hkplate'?hkMeta(no,m,clock):clock.split(/(:)/)).join('');}
  nowBlock(mes,v);
  if(CAMERA.has(th)){const now=mes.querySelector(':scope > .ttk-now');if(now&&now.dataset.nw!==name){const [a,b]=nameWidths(name);now.dataset.nw=name;now.style.setProperty('--n1',a);now.style.setProperty('--n2',b);}}
  // 필름통 라벨의 토큰 수는 가운데 칸에 넣는다(글자 내용은 그대로).
  if(th==='film'){const e=mes.querySelector(':scope > .ttk-now > .ttk-now-tok');if(e&&e.textContent&&!e.firstElementChild){const i=document.createElement('i');i.textContent=e.textContent;e.replaceChildren(i);}}
  if(hk)hkHead(mes,th,name,th==='hkplate'?hkMeta(no,m,clock):clock.split(/(:)/));
  // v1.21.0 우표: 번호는 우편번호 칸 하나에 한 글자씩(글자 내용은 그대로).
  if(th==='stamp'){const e=mes.querySelector(':scope > .ttk-now > .ttk-now-tok');if(e&&e.textContent&&!e.firstElementChild)e.replaceChildren(...[...e.textContent].map(ch=>{const i=document.createElement('i');i.textContent=ch;return i;}));}
  // 어드벤트: 창 24개. 메시지 날짜(일)까지 열리고, 그날 창에는 화환이 걸린다. 사진 창의 번호패도 그날 숫자.
  if(th==='advent'){const e=mes.querySelector(':scope > .ttk-now > .ttk-now-tok'),day=m?+m[3]:0;if(e){if(!e.firstElementChild)e.replaceChildren(...Array.from({length:24},(_,k)=>{const i=document.createElement('i');i.textContent=k+1;return i;}));[...e.children].forEach((i,k)=>{const s=k+1===day?'today':k<day?'open':'';if((i.dataset.s||'')!==s)i.dataset.s=s;});}dataSet(box,'ttkDay',day?String(day):'');dataSet(wrap.querySelector(':scope > .ttk-persona-frame'),'ttkDay','♥');}
  // v1.27.0 비주얼노벨: 이름 폭에 따라 글자 크기를 세 단계로 고른다. 도트 글꼴은 정해진 배수로만 써야 해서 이어지는 크기로 줄이지 않는다.
  if(VN_THEMES.has(th)){const now=mes.querySelector(':scope > .ttk-now'),w=emOf(name);dataSet(now,'size',w>7.5?'s':w>4.2?'m':'');dataSet(now?.querySelector(':scope > .ttk-now-name'),'t',name);setWave(now,th==='holo'?ctx()?.chat?.[no]?.mes||'':null);}
  // v1.21.0: 사진 칸에 새길 이름·번호와 두 장일 때 짝 이름(베일의 '봇 & 페르소나').
  dataSet(box,'ttkName',name);dataSet(box,'ttkNo',no);
  const mate=wrap.querySelector(':scope > .ttk-persona-frame:not([hidden])')?.dataset.ttkName||'';
  dataSet(mes.querySelector(':scope > .ttk-now > .ttk-now-name'),'mate',mate);
  return;
 }
 nowBlock(mes,{eyebrow,name,by:th==='paper'?byline:'',meta:th==='paper'?[no===''?'':`#${no}`,when].filter(Boolean).join(' · '):when});
}
// 메시지를 소리 결로: 글을 80칸으로 나눠 문장이 길수록 높게, 문장이 끝나는 곳은 낮게. 메시지마다 모양이 다르다(홀로그램 98의 이름 밑 줄).
function waveOf(raw){
 const t=String(raw||'').replace(/<[^>]*>/g,'').replace(/[*_`#>~]+/g,'').trim(),N=80,env=[];
 for(const p of t.split(/(?<=[.!?…。？！])|\n+/)){const k=[...p].length;for(let i=0;i<k;i++)env.push(Math.sin((i+.5)/k*Math.PI)**.6*Math.min(1,.34+k/44));}
 let d='';for(let i=0;i<N;i++){const a=env[Math.floor(i/N*env.length)]||0,c=t.charCodeAt(Math.floor(i/N*t.length))||0,h=Math.max(1,13*a*(.42+(c*37%59)/100));d+=`M${i*10+5} ${(14-h).toFixed(1)}V${(14+h).toFixed(1)}`;}
 return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 800 28' preserveAspectRatio='none'><path d='${d}' stroke='#fff' stroke-width='2' vector-effect='non-scaling-stroke'/></svg>`)}")`;
}
const waves=new WeakMap();
function setWave(now,raw){if(!now||(waves.get(now)??null)===raw)return;waves.set(now,raw);if(raw===null)now.style.removeProperty('--ttk-wave');else now.style.setProperty('--ttk-wave',waveOf(raw));}
const plainText=s=>String(s||'').replace(/<[^>]*>/g,'').replace(/[\s*_`#>~"“”]+/g,'');
// v1.27.0 비주얼노벨 테마: 메시지 맨 앞에 장면을 둔다. 다른 테마로 바꾸면 치운다.
function stage(mes,th,no,m,time,name){
 const o=VN_THEMES.has(th)&&no!==''?hooks.stage?.(Number(no),mes,th)||null:null;
 if(!o){syncStage(mes,th,null);return;}
 const msg=ctx()?.chat?.[no],ms=hooks.duration?.()&&msg&&!msg.is_user?new Date(msg.gen_finished)-new Date(msg.gen_started):NaN;
 const clock=hhmm(m?m[4]:time),tok=(txt(mes.querySelector('.tokenCounterDisplay')).match(/\d[\d,]*/)||[''])[0].replace(/,/g,'');
 // 부호 줄: 이 메시지 글자의 유니코드 값. 꾸밈이지만 메시지마다 실제로 다르다.
 const code=[...plainText(msg?.mes)].slice(0,24).map(ch=>ch.codePointAt(0).toString(16).toUpperCase().padStart(4,'0').slice(-4)).join(' ');
 syncStage(mes,th,o,{name,code,no,date:m?`${m[1]}.${m[2].padStart(2,'0')}.${m[3].padStart(2,'0')}`:'',clock,tok,took:Number.isFinite(ms)&&ms>=0?Math.max(1,Math.round(ms/1000)):null},(...a)=>hooks.act?.(...a));
}
// 홍콩 두 테마의 머리: 이름 길이(--ttk-nc)에 맞춰 CSS가 글자를 줄이고, 목판 첩은 그림 칸 8개를 orn 안에 둔다.
const hkMeta=(no,m,clock)=>[no===''?'':`NO.${no}`,m?`${m[2].padStart(2,'0')}.${m[3].padStart(2,'0')}`:'',clock];
const HK_WIDE=/[\u1100-\u11ff\u2e80-\u9fff\ua960-\ua97f\uac00-\ud7ff\uf900-\ufaff\uff00-\uffef]|\p{Extended_Pictographic}/u;
function hkHead(mes,th,name,meta){
 const now=mes.querySelector(':scope > .ttk-now');if(!now)return;
 const orn=now.querySelector(':scope > .ttk-now-orn'),panels=th==='hkprint'?8:0;
 if(orn&&orn.childElementCount!==panels)orn.replaceChildren(...Array.from({length:panels},()=>document.createElement('i')));
 if(!th){if(now.style.getPropertyValue('--ttk-nc')){now.style.removeProperty('--ttk-nc');now.style.removeProperty('--ttk-nl');}delete now.dataset.n;delete now.dataset.fit;delete now.dataset.latin;for(const s of now.querySelectorAll(':scope > [data-l]'))delete s.dataset.l;return;}
 const e=now.querySelector(':scope > .ttk-now-meta');
 if(e&&e.textContent&&!e.firstElementChild)e.replaceChildren(...meta.map(t=>{const i=document.createElement('i');i.textContent=t;return i;}));
 const d=now.querySelector(':scope > .ttk-now-eyebrow');
 if(th==='hkprint'&&d&&d.textContent&&!d.firstElementChild)d.replaceChildren(...d.textContent.split(/(\.)/).map(t=>{const i=document.createElement('i');i.textContent=t;return i;}));
 // 티켓 숫자의 오른쪽 선: 끝 글자가 1이면 CSS가 빈 만큼 더 민다.
 for(const k of ['eyebrow','tok','meta']){const s=now.querySelector(':scope > .ttk-now-'+k);dataSet(s,'l',th==='hkprint'?(s?.textContent||'').slice(-1):'');}
 const chars=[...String(name||'').trim()],wide=chars.some(c=>HK_WIDE.test(c));
 const em=t=>[...t].reduce((s,c)=>s+(HK_WIDE.test(c)?1:c===' '?.3:/[A-Z0-9mw]/.test(c)?.7:.56),0);
 // 이름 폭(글자 크기의 몇 배인지)과, 두 줄로 나눌 때 긴 쪽 줄의 폭
 const words=String(name||'').trim().split(/\s+/),nc=Math.max(1,em(words.join(' ')));
 const nl=words.length>1?Math.min(...words.slice(1).map((_,i)=>Math.max(em(words.slice(0,i+1).join(' ')),em(words.slice(i+1).join(' '))))):em(chars.slice(0,Math.ceil(chars.length/2)).join(''));
 for(const [k,v] of [['--ttk-nc',nc],['--ttk-nl',Math.max(1,nl)]])if(now.style.getPropertyValue(k)!==v.toFixed(2))now.style.setProperty(k,v.toFixed(2));
 // 한글 8자 폭을 넘으면 두 줄로 나눈다.
 dataSet(now,'fit',nc>8?'2':'');dataSet(now,'n',String(chars.length));dataSet(now,'latin',wide?'':'1');
}
function footer(mes){
 const block=mes.querySelector(':scope > .mes_block');if(!block)return;
 let foot=block.querySelector(':scope > .ttk-foot:not(.ttk-topbar)');
 if(!foot){
  foot=document.createElement('div');foot.className='ttk-foot';
  const slots={nav:document.createElement('div'),tok:document.createElement('div'),btn:document.createElement('div')};
  slots.nav.className='ttk-foot-nav';slots.tok.className='ttk-foot-tok';slots.btn.className='ttk-foot-btn';
  foot._home=[];
  for(const [slot,sel] of MOVES){
   const node=mes.querySelector(sel);if(!node||node.closest('.ttk-foot'))continue;
   foot._home.push({node,parent:node.parentNode,next:node.nextSibling});
   slots[slot].append(node);
  }
  foot.append(slots.nav,slots.tok,slots.btn);
  block.append(foot);
 }
 // bookmark button — leftmost of the action buttons
 const btn=block.querySelector(':scope > .ttk-foot > .ttk-foot-btn');
 if(btn&&!btn.querySelector(':scope > .ttk-bm')){
  const b=document.createElement('button');b.type='button';b.className='ttk-bm';b.setAttribute('aria-label','북마크');
  b.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();toggleBm(Number(mes.getAttribute('mesid')));});
  btn.prepend(b);
 }
 // fold button — everything that is not bookmark/basic stays hidden until it is pressed
 if(btn&&!btn.querySelector(':scope > .ttk-more')){
  const m=document.createElement('button');m.type='button';m.className='ttk-more';m.setAttribute('aria-label','더 보기');m.setAttribute('aria-expanded','false');
  m.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();const o=btn.classList.toggle('ttk-open');m.setAttribute('aria-expanded',String(o));});
  btn.append(m);
 }
 placeButtons(mes,block,foot,btn);
}
// v1.8.1: 버튼 줄 위치. 'top'이면 버튼 칸(.ttk-foot-btn: 북마크·메시지 버튼·⋯)을 본문 위 줄(.ttk-foot.ttk-topbar)로 옮긴다.
// 같은 .mes 안에서만 옮기므로 SillyTavern의 위임된 클릭 처리는 그대로 동작한다. 이미 제자리면 아무것도 하지 않는다(관찰 루프 방지).
function placeButtons(mes,block,foot,btn){
 if(!btn)return;
 const top=(hooks.btnPos?.()||'bottom')==='top';
 let bar=block.querySelector(':scope > .ttk-topbar');
 if(top){
  if(!bar){bar=document.createElement('div');bar.className='ttk-foot ttk-topbar';const name=block.querySelector(':scope > .ch_name');if(name)name.after(bar);else block.prepend(bar);}
  if(btn.parentNode!==bar)bar.append(btn);
 }else{
  if(btn.parentNode!==foot)foot.append(btn);
  bar?.remove();
 }
}
function restore(foot){
 for(const {node,parent,next} of (foot._home||[]).reverse()){
  if(!parent?.isConnected)continue;
  if(next&&next.parentNode===parent)parent.insertBefore(node,next);else parent.append(node);
 }
 foot.remove();
}
// Bookmark states + the shelf (last message only). Cheap: runs after every layout pass.
function refresh(){
 const all=document.querySelectorAll('#chat .mes');
 const list=books(),on=new Set(list.map(b=>b.i)); // v1.23.0: 북마크된 번호는 한 번만 센다
 for(const mes of all){
  const i=Number(mes.getAttribute('mesid'));
  const b=mes.querySelector(':scope > .mes_block .ttk-bm');
  if(b){const v=String(on.has(i));if(b.getAttribute('aria-pressed')!==v)b.setAttribute('aria-pressed',v);const s=mes.querySelector(':scope > .ttk-stage [data-act=save]');if(s&&s.getAttribute('aria-pressed')!==v){s.setAttribute('aria-pressed',v);const ko=/[가-힣]/.test(s.textContent);s.textContent=v==='true'?(ko?'저장됨':'SAVED'):(ko?'저장':'SAVE');}}
  shelfBlock(mes,mes.classList.contains('last_mes')?list:[]);
 }
}
function scan(){
 for(const mes of document.querySelectorAll('#chat .mes')){footer(mes);head(mes);}
 refresh();
}
function flush(){
 timer=null;
 const list=[...dirty].filter(m=>m.isConnected&&m.matches?.('.mes'));dirty.clear();
 for(const mes of list){footer(mes);head(mes);}
 refresh();
}
export function syncMessageFooters(enabled,h){hooks=h||hooks;
 if(!enabled){
  detachEvents?.();detachEvents=null;
  delete document.documentElement.dataset.ttkShelf; // 디자인을 끄면 책장 표시 속성도 남기지 않습니다.
  observer?.disconnect();observer=null;themeObserver?.disconnect();themeObserver=null;if(timer){clearTimeout(timer);timer=null;}dirty.clear();
  document.querySelectorAll('#chat .ttk-foot:not(.ttk-topbar)').forEach(restore);document.querySelectorAll('#chat .ttk-topbar').forEach(n=>n.remove());
  document.querySelectorAll('#chat .ttk-stage,#chat .ttk-persona-frame,#chat .ttk-reply-time,#chat .ttk-cap,#chat .ttk-stub,#chat .ttk-poster,#chat .ttk-now,#chat .ttk-shelf,#chat .ttk-bm,#chat .ttk-more').forEach(n=>n.remove());
  document.querySelectorAll('#chat .mesAvatarWrapper').forEach(w=>w.style.removeProperty('--ttk-av-url'));
  document.querySelectorAll('#chat .mes[data-ttk-books]').forEach(m=>delete m.dataset.ttkBooks);
  return;
 }
 applyShelfPref();
 const chat=document.querySelector('#chat');if(!chat)return;
 scan();
 if(observer)return;
 watchReplies();
 // New messages, streamed text, swipes and edits: only the touched messages are refreshed (debounced).
 observer=new MutationObserver(records=>{
  for(const r of records){
   const el=r.target.nodeType===1?r.target:r.target.parentElement;
   if(!el||el.closest?.(OWN))continue;
   if(r.type==='attributes'){
    if(el.matches('.mesAvatarWrapper > .avatar img'))setPhotoUrl(el.closest('.mesAvatarWrapper'),el.getAttribute('src')||'');
    continue;
   }
   if(r.target===chat){for(const n of r.addedNodes)if(n.nodeType===1&&n.matches?.('.mes'))dirty.add(n);if(r.removedNodes.length)dirty.add(chat);continue;}
   const mes=el.closest?.('.mes');if(mes)dirty.add(mes);
  }
  if(dirty.size&&!timer)timer=setTimeout(flush,150);
 });
 observer.observe(chat,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['src']});
 // 테마가 바뀌면 머리·바닥 글자(번호·시간 자리)를 새 테마 형식으로 다시 채운다.
 themeObserver?.disconnect();
 themeObserver=new MutationObserver(()=>{if(observer)scan();});
 themeObserver.observe(document.documentElement,{attributes:true,attributeFilter:['data-ttk-theme']});
}
