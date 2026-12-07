// 메시지 버튼 고르기 (v0.24.0)
// - 메시지 아래 버튼 중 어떤 것을 앞줄에 두고 어떤 것을 ⋯ 안에 접어 둘지 고릅니다.
// - 접힌 버튼은 display:none 대신 "크기 0 + 투명"으로 숨깁니다. 다른 확장이
//   버튼을 수집할 때 display:none인 것만 건너뛰기 때문에, 이렇게 하면 접힌 버튼도 계속 수집됩니다.
const STYLE_ID='darak-msgbtn-style';
// 처음 상태(고르기 전)의 앞줄 버튼. 기존 동작과 같습니다.
export const DEFAULT_FRONT=['.mes_copy','.mes_edit','.mes_bookmark','.mes_delete','.ttk-tr-button','.mes_translate','[class*=translat i]','[title*=translat i]','[title*=번역]'];
// 항상 앞줄에 있어야 하는 것(다락방 자체 버튼, 컨테이너).
const ALWAYS=['.ttk-bm','.ttk-more','.extraMesButtons','.extraMesButtonsHint','.mes_edit_buttons'];
const GENERIC=/^(mes_button|interactable|fa|fa-.+|fas|far|fab|ttk-.+|extraMesButton|list-group-item|menu_button)$/;
const MAX_SEEN=60;
const clean=s=>String(s||'').replace(/\s+/g,' ').trim().slice(0,40);

export function normalizeMsgButtons(raw){
 const front=Array.isArray(raw?.front)?[...new Set(raw.front.filter(k=>typeof k==='string'&&k.length<=120).map(migrateKey))].slice(0,MAX_SEEN):null;
 const seen={};
 if(raw?.seen&&typeof raw.seen==='object'&&!Array.isArray(raw.seen))for(const [k,v] of Object.entries(raw.seen).slice(0,MAX_SEEN)){
  if(typeof k!=='string'||k.length>120||ALWAYS.includes(k))continue;
  if(LEGACY_KEYS[k]){if(!seen[LEGACY_KEYS[k]])seen[LEGACY_KEYS[k]]={label:'이 메시지 번역',def:true};continue;}
  seen[k]={label:clean(v?.label)||k,def:v?.def===true};
 }
 // v1.8.1: 버튼 줄 위치 — 'bottom'(기본, 메시지 아래 한 줄) / 'top'(본문 위, 이름·시간 아래 오른쪽).
 const position=raw?.position==='top'?'top':'bottom';
 return {front,seen,position,...normalizeEditRow(raw)};
}
// 버튼 하나를 안정적인 CSS 선택자로 바꿉니다. (클래스 → id → title 순서)
// v1.6.0: 다락방 번역 버튼은 마우스 안내(title)를 없애서 title로 찾을 수 없다. 클래스 이름으로 고정하고, 예전 title 키는 옮긴다.
const OWN_KEYS=['ttk-tr-button'];
const LEGACY_KEYS={'[title="이 메시지 번역"]':'.ttk-tr-button','[title="번역/원문 전환"]':'.ttk-tr-button'};
const migrateKey=k=>LEGACY_KEYS[k]||k;
export function keyOf(node){
 const own=OWN_KEYS.find(c=>node.classList.contains(c));if(own)return '.'+own;
 const cls=[...node.classList].filter(c=>!GENERIC.test(c));
 if(cls.length)return '.'+cls.slice(0,2).map(c=>CSS.escape(c)).join('.');
 if(node.id)return '#'+CSS.escape(node.id);
 const t=clean(node.getAttribute('title')||node.getAttribute('data-i18n')||node.getAttribute('aria-label'));
 if(t)return `[title="${t.replace(/["\\]/g,'')}"]`;
 return '';
}
const KNOWN={'.mes_edit':'편집','.mes_bookmark':'체크포인트 표시','.mes_copy':'복사','.mes_translate':'번역','.mes_narrate':'나레이션','.mes_hide':'메시지 숨기기','.mes_unhide':'메시지 보이기','.mes_create_bookmark':'체크포인트 만들기','.mes_create_branch':'분기 생성'};
const labelOf=(node,key)=>clean(node.getAttribute('title')||node.getAttribute('aria-label'))||clean(node.textContent)||KNOWN[key]||key.replace(/^[.#]/,'');
// 현재 화면에 있는 메시지 버튼을 훑어 목록(seen)에 더합니다. 바뀐 것이 있으면 true.
export function scanButtons(cfg){
 let dirty=false;
 const nodes=document.querySelectorAll('#chat .mes .mes_buttons > *, #chat .mes .extraMesButtons > *');
 for(const n of nodes){
  if(n.matches(ALWAYS.join(',')))continue;
  const key=keyOf(n);if(!key)continue;
  const def=DEFAULT_FRONT.some(s=>{try{return n.matches(s)}catch{return false}});
  const label=labelOf(n,key);
  const prev=cfg.seen[key];
  if(!prev){if(Object.keys(cfg.seen).length>=MAX_SEEN)continue;cfg.seen[key]={label,def};dirty=true;}
  else if(prev.label!==label&&label){prev.label=label;dirty=true;}
 }
 return dirty;
}
const validSel=s=>{try{document.createDocumentFragment().querySelector(s);return true}catch{return false}};
export function frontSelectors(cfg){
 return (cfg.front||DEFAULT_FRONT).filter(validSel);
}
export function isFront(cfg,key){
 return cfg.front?cfg.front.includes(key):!!cfg.seen[key]?.def;
}
export function setFront(cfg,key,on){
 if(!cfg.front)cfg.front=Object.entries(cfg.seen).filter(([,v])=>v.def).map(([k])=>k);
 const has=cfg.front.includes(key);
 if(on&&!has)cfg.front.push(key);
 if(!on&&has)cfg.front=cfg.front.filter(k=>k!==key);
}
export function resetFront(cfg){cfg.front=null;}

// 접힌 버튼을 숨기는 규칙. display:none 을 쓰지 않는 것이 핵심입니다.
export function syncMessageButtons(enabled,cfg){
 let style=document.getElementById(STYLE_ID);
 if(!enabled){style?.remove();return;}
 if(!style){style=document.createElement('style');style.id=STYLE_ID;document.head.append(style);}
 const keep=[...ALWAYS,...frontSelectors(cfg)].join(',');
 style.textContent=
  `html[data-ttk-theme] body #chat#chat .mes.mes .ttk-foot-btn:not(.ttk-open) :is(.mes_buttons,.extraMesButtons) > :not(${keep}){`+
  'position:absolute!important;width:0!important;min-width:0!important;height:0!important;max-width:0!important;max-height:0!important;'+
  'margin:0!important;padding:0!important;border:0!important;overflow:hidden!important;visibility:hidden!important;opacity:0!important;pointer-events:none!important;flex:0 0 0!important}';
}

// ---- 편집창 아래 버튼 줄 (v1.11.0) ----
// 다른 확장이 메시지 편집 중 취소·확인 등을 편집창 아래로 옮겨 놓은 줄을 찾아
// 1) 위쪽 편집 버튼(.mes_edit_buttons)과 같은 크기로 맞추고
// 2) 고른 버튼만 보이게 합니다. 정렬·줄 너비는 원래 줄의 flex 배치를 그대로 씁니다.
const EB_STYLE_ID='darak-editrow-style';
const EB_ROW='ttk-eb-row';
let ebObs=null,ebRo=null,ebCfg=null,ebOn=false,ebTimer=0;
export function normalizeEditRow(raw){
 const seen={};
 if(raw?.editSeen&&typeof raw.editSeen==='object'&&!Array.isArray(raw.editSeen))for(const [k,v] of Object.entries(raw.editSeen).slice(0,MAX_SEEN)){if(typeof k==='string'&&k.length<=120)seen[k]={label:clean(v?.label)||k};}
 const hidden=Array.isArray(raw?.editHidden)?[...new Set(raw.editHidden.filter(k=>typeof k==='string'&&k.length<=120))].slice(0,MAX_SEEN):[];
 return {editSeen:seen,editHidden:hidden};
}
// 편집 중 위쪽 버튼 묶음 밖에 있는 취소·확인 버튼의 부모 = 아래 버튼 줄.
function editRows(){
 const rows=new Set();
 for(const b of document.querySelectorAll('#chat .mes :is(.mes_edit_done,.mes_edit_cancel)')){
  if(b.closest('.mes_edit_buttons'))continue;
  const p=b.parentElement;if(p&&p.closest('#chat .mes'))rows.add(p);
 }
 return [...rows];
}
function topButton(mes){
 for(const b of mes.querySelectorAll('.mes_edit_buttons > *')){const r=b.getBoundingClientRect();if(r.width>0&&r.height>0)return b;}
 return null;
}
function fitRow(row){
 row.classList.add(EB_ROW);
 for(const c of row.children){const k=keyOf(c);if(k)c.dataset.ttkEbKey=k;}
 const top=topButton(row.closest('.mes'));if(!top)return;
 const r=top.getBoundingClientRect(),cs=getComputedStyle(top),pcs=getComputedStyle(top.parentElement);
 row.style.setProperty('--ttk-eb-w',r.width+'px');
 row.style.setProperty('--ttk-eb-h',r.height+'px');
 row.style.setProperty('--ttk-eb-fs',cs.fontSize);
 const gap=pcs.columnGap&&pcs.columnGap!=='normal'?pcs.columnGap:'';
 if(gap)row.style.setProperty('--ttk-eb-gap',gap);else row.style.removeProperty('--ttk-eb-gap');
 if(ebRo)ebRo.observe(top);
}
export function scanEditButtons(cfg){
 let dirty=false;
 for(const row of editRows())for(const c of row.children){
  const k=keyOf(c);if(!k)continue;
  const label=clean(c.getAttribute('title')||c.getAttribute('aria-label'))||clean(c.textContent)||k.replace(/^[.#]/,'');
  const prev=cfg.editSeen[k];
  if(!prev){if(Object.keys(cfg.editSeen).length>=MAX_SEEN)continue;cfg.editSeen[k]={label};dirty=true;}
  else if(label&&prev.label!==label){prev.label=label;dirty=true;}
 }
 return dirty;
}
export function isEditShown(cfg,k){return !cfg.editHidden.includes(k);}
export function setEditShown(cfg,k,on){cfg.editHidden=on?cfg.editHidden.filter(x=>x!==k):[...new Set([...cfg.editHidden,k])];}
function paintEditStyle(){
 let style=document.getElementById(EB_STYLE_ID);
 if(!style){style=document.createElement('style');style.id=EB_STYLE_ID;document.head.append(style);}
 const sel=`html body #chat#chat .mes .${EB_ROW}`;
 let css=`${sel}[style*="--ttk-eb-gap"]{gap:var(--ttk-eb-gap)!important}`+
  `${sel} > *{flex:0 0 auto!important;box-sizing:border-box!important;width:var(--ttk-eb-w)!important;min-width:var(--ttk-eb-w)!important;max-width:var(--ttk-eb-w)!important;height:var(--ttk-eb-h)!important;min-height:0!important;padding:0!important;font-size:var(--ttk-eb-fs)!important;aspect-ratio:auto!important;display:inline-flex;align-items:center;justify-content:center}`;
 // v1.12.4: 편집창 아래 버튼 고르기 메뉴를 없앴으므로 숨김은 적용하지 않는다(크기 맞춤만 유지).
 const hide=[].map(k=>`[data-ttk-eb-key="${k.replace(/["\\]/g,'\\$&')}"]`);
 if(hide.length)css+=`${sel} > :is(${hide.join(',')}){display:none!important}`;
 style.textContent=css;
}
function refreshRows(){ebTimer=0;if(!ebOn)return;for(const row of editRows())fitRow(row);}
const queue=()=>{if(!ebTimer)ebTimer=requestAnimationFrame(refreshRows);};
export function syncEditRow(enabled,cfg){
 ebOn=!!enabled;ebCfg=cfg;
 if(!enabled){
  document.getElementById(EB_STYLE_ID)?.remove();ebObs?.disconnect();ebObs=null;ebRo?.disconnect();ebRo=null;
  for(const row of document.querySelectorAll('.'+EB_ROW)){row.classList.remove(EB_ROW);for(const p of ['--ttk-eb-w','--ttk-eb-h','--ttk-eb-fs','--ttk-eb-gap'])row.style.removeProperty(p);}
  return;
 }
 paintEditStyle();
 const chat=document.getElementById('chat');
 if(chat&&!ebObs){ebObs=new MutationObserver(queue);ebObs.observe(chat,{childList:true,subtree:true});}
 if(!ebRo&&'ResizeObserver' in window)ebRo=new ResizeObserver(queue);
 queue();
}
