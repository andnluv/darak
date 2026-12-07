// 입력창 아이콘 크기 맞춤·보일 버튼 고르기 (v1.12.0)
// - 입력창 양옆 아이콘(#leftSendForm·#rightSendForm)을 상단 메뉴 아이콘의 실제 크기에 맞춥니다.
//   상단 아이콘이 작아지면 입력창 아이콘도 같이 작아집니다. 버튼 칸의 너비·정렬은 그대로 두고 아이콘 크기만 바꿉니다.
// - 입력창 버튼 중 줄에 둘 것을 고릅니다. 끈 버튼은 확장 메뉴(요술봉) 안으로 들어갑니다(메뉴 항목을 누르면 원래 버튼을 누른 것과 같음).
// - 확장 메뉴(요술봉) 항목을 골라 입력창 줄에 꺼내 둘 수 있습니다. 꺼낸 버튼을 누르면 원래 메뉴 항목을 누른 것과 같습니다.
import {keyOf} from './message-buttons.js';
const STYLE_ID='darak-composer-fit-style';
const MAX_SEEN=60;
const clean=s=>String(s||'').replace(/\s+/g,' ').trim().slice(0,40);
// 다락방 입력창 버튼 묶음(#ttk_composer_tools)은 display:contents 그릇이므로 그릇이 아니라 안의 버튼을 하나씩 다룹니다.
const GROUP='#ttk_composer_tools';
const SCOPE=':is(#leftSendForm,#rightSendForm) > :not(#ttk_composer_tools), #ttk_composer_tools > *';
const ROWS=`#send_form :is(${SCOPE})`;
// 숨기면 안 되는 것(보내기·생성 중단 — 숨기면 채팅을 못 함).
const KEEP=new Set(['#send_but','#mes_stop']);
let on=false,cfg=null,ro=null,mo=null,timer=0;

export function normalizeComposerButtons(raw){
 const seen={};
 if(raw?.seen&&typeof raw.seen==='object'&&!Array.isArray(raw.seen))for(const [k,v] of Object.entries(raw.seen).slice(0,MAX_SEEN)){if(typeof k==='string'&&k.length<=120&&!KEEP.has(k)&&k!==GROUP)seen[k]={label:clean(v?.label)||k};}
 const hidden=Array.isArray(raw?.hidden)?[...new Set(raw.hidden.filter(k=>typeof k==='string'&&k.length<=120&&!KEEP.has(k)&&k!==GROUP))].slice(0,MAX_SEEN):[];
 const pinned=Array.isArray(raw?.pinned)?[...new Set(raw.pinned.filter(k=>typeof k==='string'&&k.length<=120))].slice(0,20):[];
 return {seen,hidden,pinned,fit:raw?.fit!==false};
}
function sfKey(n){if(n.dataset.ttkPin)return '';return n.id?'#'+CSS.escape(n.id):keyOf(n);}

// ---- 확장 메뉴 항목 꺼내기 ----
const PIN_CLS='ttk-sf-pin';
const TUCK_CLS='ttk-sf-tuck';
function menuItems(){
 const out=[];
 for(const n of document.querySelectorAll('#extensionsMenu > *, #extensionsMenu .list-group-item')){
  if(n.classList.contains(TUCK_CLS))continue;
  if(out.some(o=>o.node===n||o.node.contains(n)||n.contains(o.node)))continue;
  const label=clean(n.textContent)||clean(n.getAttribute('title'));if(!label)continue;
  const k=n.id?'#'+n.id:'text:'+label;
  const ic=n.querySelector('[class*="fa-"]'),icon=ic?[...ic.classList].filter(c=>/^fa/.test(c)).join(' '):'';
  out.push({key:k,label,icon,node:n});
 }
 return out;
}
export function listMenuItems(){return menuItems().map(({key,label})=>({key,label}));}
export const isPinned=(c,k)=>c.pinned.includes(k);
export function setPinned(c,k,pin){c.pinned=pin?[...new Set([...c.pinned,k])].slice(0,20):c.pinned.filter(x=>x!==k);}
// 끈 입력창 버튼을 확장 메뉴 항목으로 넣습니다.
function iconOf(n){const src=n.matches('[class*="fa-"]')?n:n.querySelector('[class*="fa-"]');return src?[...src.classList].filter(c=>/^fa/.test(c)).join(' '):'';}
function syncTucks(){
 const menu=document.getElementById('extensionsMenu');
 // v1.12.5: 끈 버튼은 요술봉 메뉴로 옮기지 않고 완전히 숨긴다(남아 있던 항목만 지움).
 const want=[];
 for(const t of document.querySelectorAll('.'+TUCK_CLS))if(!want.includes(t.dataset.ttkTuck))t.remove();
 if(!menu||!want.length)return;
 for(const k of want){
  let src=null;try{src=document.querySelector(`#send_form :is(${SCOPE}):is(${k})`);}catch{continue;}
  let item=menu.querySelector(`.${TUCK_CLS}[data-ttk-tuck="${CSS.escape(k)}"]`);
  if(!src){item?.remove();continue;}
  const label=cfg.seen[k]?.label||labelOf(src,k);
  if(!item){
   item=document.createElement('div');item.className=`${TUCK_CLS} list-group-item flex-container flexGap5 interactable`;item.tabIndex=0;item.dataset.ttkTuck=k;
   const ic=document.createElement('div');const sp=document.createElement('span');item.append(ic,sp);
   const fire=e=>{e.preventDefault();let cur=null;try{cur=document.querySelector(`#send_form :is(${SCOPE}):is(${k})`);}catch{}cur?.click();};
   item.addEventListener('click',fire);item.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' ')fire(e);});
   menu.append(item);
  }
  const ic=item.firstElementChild,cls=`extensionsMenuExtensionButton ${iconOf(src)||'fa-solid fa-circle'}`;
  if(ic.className!==cls)ic.className=cls;
  if(item.lastElementChild.textContent!==label)item.lastElementChild.textContent=label;
 }
}
function syncPins(){
 const host=document.getElementById('leftSendForm');
 const want=on?cfg.pinned:[];
 for(const p of document.querySelectorAll('.'+PIN_CLS))if(!want.includes(p.dataset.ttkPin))p.remove();
 if(!host||!want.length)return;
 const items=menuItems();
 for(const k of want){
  const it=items.find(i=>i.key===k);
  let b=host.querySelector(`.${PIN_CLS}[data-ttk-pin="${CSS.escape(k)}"]`);
  if(!it){b?.remove();continue;}
  if(!b){
   b=document.createElement('div');b.className=`${PIN_CLS} interactable`;b.tabIndex=0;b.setAttribute('role','button');b.dataset.ttkPin=k;
   const fire=e=>{e.preventDefault();e.stopPropagation();const cur=menuItems().find(i=>i.key===k);cur?.node.click();};
   b.addEventListener('click',fire);b.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' ')fire(e);});
   host.append(b);
  }
  const cls=`${PIN_CLS} interactable ${it.icon||'fa-solid fa-puzzle-piece'}`;if(b.className!==cls)b.className=cls;
  if(b.title!==it.label){b.title=it.label;b.setAttribute('aria-label',it.label);}
 }
}
const KNOWN={'#options_button':'옵션','#extensionsMenuButton':'확장'};
// 칩에는 짧은 이름만: 다락방 버튼은 data-label, 그 외는 설명의 ' · ' 앞부분을 쓰고 길면 자른다.
function short(t){t=clean(t);if(!t)return '';t=t.split(/\s+·\s+/)[0].split(/[.。]\s/)[0];return t.length>18?t.slice(0,17)+'…':t;}
function labelOf(n,k){return KNOWN[k]||short(n.dataset?.label)||short(n.getAttribute('title')||n.getAttribute('aria-label'))||short(n.textContent)||k.replace(/^[.#]/,'');}
export function scanComposerButtons(c){
 let dirty=false;
 for(const n of document.querySelectorAll(ROWS)){
  const k=sfKey(n);if(!k||KEEP.has(k))continue;
  const label=labelOf(n,k),prev=c.seen[k];
  if(!prev){if(Object.keys(c.seen).length>=MAX_SEEN)continue;c.seen[k]={label};dirty=true;}
  else if(label&&prev.label!==label){prev.label=label;dirty=true;}
 }
 return dirty;
}
export const isComposerShown=(c,k)=>!c.hidden.includes(k);
export function setComposerShown(c,k,show){c.hidden=show?c.hidden.filter(x=>x!==k):[...new Set([...c.hidden,k])];}

// 상단 메뉴 아이콘이 실제로 그려지는 크기(px). 마스크 아이콘이면 ::before 너비, 글꼴 아이콘이면 글자 크기.
function topIcon(){
 for(const n of document.querySelectorAll('#top-settings-holder .drawer-toggle > .drawer-icon')){if(n.getBoundingClientRect().width>0)return n;}
 return null;
}
function topIconPx(n){
 const b=getComputedStyle(n,'::before'),w=parseFloat(b.width);
 if(b.content&&b.content!=='none'&&w>0&&b.display!=='inline')return w;
 return parseFloat(getComputedStyle(n).fontSize)*1.18;
}
function paint(){
 timer=0;if(!on)return;
 let style=document.getElementById(STYLE_ID);
 if(!style){style=document.createElement('style');style.id=STYLE_ID;document.head.append(style);}
 const t=topIcon();if(t&&ro)ro.observe(t);
 const px=cfg.fit&&t?topIconPx(t):0;
 const pxs=px>0?px.toFixed(2):'';
 let css='';
 // 입력창 아이콘은 1.18em 마스크 또는 글꼴 글리프. 글자 크기를 (상단 크기 ÷ 1.18)로 두면 두 경우 모두 상단과 같은 크기가 됩니다.
 // 버튼 칸 너비·높이(--bottomFormIconSize)는 건드리지 않습니다.
 if(pxs)css+=`html[data-ttk-theme] body #send_form :is(${SCOPE}){--ttk-sf-ic:${pxs}px;font-size:calc(var(--ttk-sf-ic) / 1.18)!important}`+
  `html[data-ttk-theme] body #send_form :is(${SCOPE}) :is(i,span)[class*="fa-"]{font-size:inherit!important}`;
 const hide=cfg.hidden.filter(k=>!KEEP.has(k)).map(k=>{try{document.createDocumentFragment().querySelector(k);return k}catch{return ''}}).filter(Boolean);
 if(hide.length)css+=`html[data-ttk-theme] body #send_form :is(${SCOPE}):is(${hide.join(',')}){display:none!important}`;
 if(style.textContent!==css)style.textContent=css;
 syncPins();syncTucks();
}
const queue=()=>{if(!timer)timer=requestAnimationFrame(paint);};
export function syncComposerFit(enabled,c){
 on=!!enabled;cfg=c;
 if(!enabled){document.getElementById(STYLE_ID)?.remove();ro?.disconnect();ro=null;mo?.disconnect();mo=null;window.removeEventListener('resize',queue);syncPins();syncTucks();return;}
 if(!ro&&'ResizeObserver' in window)ro=new ResizeObserver(queue);
 if(!mo){mo=new MutationObserver(queue);mo.observe(document.documentElement,{attributes:true,attributeFilter:['data-ttk-icon-style','data-ttk-theme','style']});const m=document.getElementById('extensionsMenu');if(m)mo.observe(m,{childList:true,subtree:true});}
 window.addEventListener('resize',queue);
 queue();setTimeout(queue,1500);
}
