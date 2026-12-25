/** DARAK: typing indicator (design module ON, theme set).
 *  While the AI is writing and its message has not appeared yet, a message-shaped card sits at the bottom of the chat
 *  (cover + name + a motif that belongs to the current theme). It disappears as soon as the real message shows up,
 *  or when generation is stopped / fails / the chat changes. It only listens to events and adds one temporary node
 *  to #chat; it never touches SillyTavern's own elements.
 *  v1.26.0: 내가 만든 카드(typing-cards.js)를 골라 두었으면 그 카드를 같은 자리에 대신 띄운다. */
import {renderTypingCard,clearTypingFonts} from './typing-cards.js';
const EYEBROW={paper:'NOW WRITING',nocturne:'COMING UP',porcelain:'조판 중',studio:'IN PRODUCTION',mukun:'먹을 가는 중',yuanchuang:'붓을 드는 중',najeon:'자개를 붙이는 중',onebit:'WRITING…',neon:'INCOMING',yeobaek:'붓끝을 고르는 중',stamp:'편지를 쓰는 중',journal:'오려 붙이는 중',mirror:'거울이 비추는 중',veil:'베일을 여미는 중',nightcap:'NOW MIXING',instant:'사진을 현상하는 중',film:'필름을 감는 중',digicam:'사진을 저장하는 중',viewfinder:'초점을 맞추는 중',hkplate:'주문을 받는 중',hkprint:'목판을 찍는 중',advent:'오늘 창문을 여는 중',xstitch:'한 땀씩 놓는 중',xcard:'카드를 쓰는 중'};
const SKIP=new Set(['quiet','impersonate']);
let pickCard=()=>null,userPic=()=>'';
let on=false,node=null,handlers=[],observer=null,failsafe=0;
const ctx=()=>window.SillyTavern?.getContext?.();

function coverUrl(c){
 const img=[...document.querySelectorAll('#chat .mes[is_user="false"] .mesAvatarWrapper .avatar img')].pop();
 const src=img?.currentSrc||img?.getAttribute('src');
 if(src)return src;
 const file=c?.characters?.[c?.characterId]?.avatar;
 return file?`/thumbnail?type=avatar&file=${encodeURIComponent(file)}`:'';
}
// 메시지에 뜬 사진은 작은 미리보기라 크게 쓰면 흐리다. 내 카드에서는 원본 파일로 바꿔 쓴다.
function fullPic(src){
 const m=/\/thumbnail\?(.*)$/.exec(src||'');if(!m)return src||'';
 const q=new URLSearchParams(m[1]),file=q.get('file'),dir={avatar:'/characters/',persona:'/User Avatars/'}[q.get('type')];
 return file&&dir?dir.replace(' ','%20')+encodeURIComponent(file):src;
}
export function typingVars(theme=document.documentElement.dataset.ttkTheme){
 const c=ctx();
 const mine=userPic()||[...document.querySelectorAll('#chat .mes[is_user="true"] .avatar img')].pop()?.getAttribute('src')||'';
 return {char:c?.name2||'',user:c?.name1||'',charAvatar:fullPic(coverUrl(c)),userAvatar:fullPic(mine),themeText:EYEBROW[theme]||''};
}
function buildCustom(card,theme){
 const el=renderTypingCard(card,typingVars(theme)).node;el.setAttribute('role','status');el.setAttribute('aria-live','polite');
 const sr=document.createElement('span');sr.className='ttk-typing-sr';sr.textContent='응답을 쓰는 중입니다';el.append(sr);return el;
}
function build(){
 const el=document.createElement('div');el.className='ttk-typing';el.setAttribute('role','status');el.setAttribute('aria-live','polite');
 const cover=document.createElement('div');cover.className='ttk-typing-cover';
 const main=document.createElement('div');main.className='ttk-typing-main';
 const eyebrow=document.createElement('span');eyebrow.className='ttk-typing-eyebrow';
 const name=document.createElement('b');name.className='ttk-typing-name';
 const motif=document.createElement('div');motif.className='ttk-typing-motif';
 for(let i=0;i<6;i++)motif.append(document.createElement('i'));
 const sr=document.createElement('span');sr.className='ttk-typing-sr';sr.textContent='응답을 쓰는 중입니다';
 main.append(eyebrow,name,motif,sr);el.append(cover,main);return el;
}
function buildThemed(c,theme){
 const el=build();
 const url=coverUrl(c);if(url)el.firstChild.style.backgroundImage=`url("${url.replace(/["\\]/g,'\\$&')}")`;
 el.querySelector('.ttk-typing-eyebrow').textContent=EYEBROW[theme]||'';
 el.querySelector('.ttk-typing-name').textContent=c?.name2||'';
 return el;
}
function show(){
 const chat=document.getElementById('chat');const theme=document.documentElement.dataset.ttkTheme;
 if(!chat||!theme||node?.isConnected)return;
 const c=ctx(),card=pickCard();node=null;
 // 내 카드에서 오류가 나도 기본 카드는 떠야 한다.
 if(card)try{node=buildCustom(card,theme);}catch(e){console.error('[DARAK] 입력 중 카드 오류',e);}
 if(!node)node=buildThemed(c,theme);
 chat.append(node);
 const sc=document.getElementById('chat');if(sc&&sc.scrollHeight-sc.scrollTop-sc.clientHeight<220)sc.scrollTop=sc.scrollHeight;
 clearTimeout(failsafe);failsafe=setTimeout(hide,10*60*1000);
}
function hide(){clearTimeout(failsafe);if(node){node.remove();node=null;}}
/** card: 지금 쓸 내 카드를 돌려주는 함수(없으면 null → 테마 기본). picture: 내 프로필 사진 주소. */
export function syncTyping(enabled,{card,picture}={}){
 if(card)pickCard=card;if(picture)userPic=picture;
 const c=ctx(),es=c?.eventSource,T=c?.eventTypes||c?.event_types||{};
 if(!enabled){
  if(on){for(const [t,f] of handlers)es?.removeListener?.(t,f);handlers=[];observer?.disconnect();observer=null;}
  on=false;hide();clearTypingFonts();return;
 }
 if(on||!es)return;
 on=true;
 handlers=[
  [T.GENERATION_STARTED,(type,_p,dry)=>{if(dry||SKIP.has(type))return;show();}],
  [T.GENERATION_STOPPED,hide],[T.GENERATION_ENDED,hide],[T.MESSAGE_RECEIVED,hide],[T.CHARACTER_MESSAGE_RENDERED,hide],[T.CHAT_CHANGED,hide],
 ].filter(([t])=>t);
 for(const [t,f] of handlers)es.on(t,f);
 // The real message appearing (streaming starts) also ends the indicator.
 const chat=document.getElementById('chat');
 if(chat){observer=new MutationObserver(recs=>{if(!node)return;for(const r of recs)for(const n of r.addedNodes)if(n.nodeType===1&&n.matches?.('.mes'))return hide();});observer.observe(chat,{childList:true});}
}
