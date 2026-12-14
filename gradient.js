// v1.16.0: 테마 컬러 그라데이션.
// 테마마다 따로 저장한다. 끄면 그라데이션만 빠지고 고른 색·각도는 남는다.
// 전체 적용: 그라데이션 한 벌을 전체 배경·패널·사용자 메시지·AI 메시지·테두리·이미지 프레임에 함께 깐다.
// 부분 적용: 전체 배경 / 패널 · 보조 패널 / 사용자 메시지 / AI 메시지 / 테두리 / 이미지 프레임 / 테마 장식 / 강조색 면을 칸마다 켜고 색을 따로 고른다.
// 색이 비어 있으면(null) 그 칸의 테마 색에서 만든 기본값을 쓰므로, 컬러칩을 바꾸면 기본 그라데이션도 따라 바뀐다.

export const GRAD_PARTS=[['bg','전체 배경'],['panel','패널 · 보조 패널'],['user','사용자 메시지'],['ai','AI 메시지'],['border','테두리'],['frame','이미지 프레임 테두리'],['decor','테마 장식'],['accent','강조색 면']];
export const GRAD_ALL_PARTS=['bg','panel','user','ai','border','frame'];
const PART_KEYS=GRAD_PARTS.map(([k])=>k);
// 칸마다 기본 시작색으로 쓰는 팔레트 색과, 끝색을 강조색(강조색 면은 배경색) 쪽으로 섞는 비율.
const BASE={all:['bg',.28],bg:['bg',.28],panel:['surface',.22],user:['user',.22],ai:['ai',.18],border:['border',.5],frame:['accent',.55],decor:['accent',.65],accent:['accent',.35]};
const DEFAULT_ANGLE={all:160,bg:160,panel:160,user:135,ai:135,border:135,frame:135,decor:135,accent:135};

const hexOk=v=>typeof v==='string'&&/^#[0-9a-fA-F]{6}$/.test(v);
const safeHex=v=>hexOk(v)?v.toLowerCase():null;
const angleOf=(v,fallback)=>{const n=Number(v);return Number.isFinite(n)?Math.round(((n%360)+360)%360):fallback;};

function normalizeStop(raw,key,withOn){
 const s={from:safeHex(raw?.from),mid:safeHex(raw?.mid),to:safeHex(raw?.to),angle:angleOf(raw?.angle,DEFAULT_ANGLE[key])};
 if(withOn)s.on=raw?.on===true;
 return s;
}
export function normalizeThemeGradient(raw){
 const parts={};for(const k of PART_KEYS)parts[k]=normalizeStop(raw?.parts?.[k],k,true);
 return {on:raw?.on===true,mode:raw?.mode==='part'?'part':'all',all:normalizeStop(raw?.all,'all',false),parts};
}
export function normalizeGradients(raw,themeIds){const out={};for(const id of themeIds)out[id]=normalizeThemeGradient(raw?.[id]);return out;}
export function defaultThemeGradient(){return normalizeThemeGradient(null);}

function rgb(h){return [1,3,5].map(i=>parseInt(h.slice(i,i+2),16));}
function toHex(a){return '#'+a.map(v=>Math.round(Math.min(255,Math.max(0,v))).toString(16).padStart(2,'0')).join('');}
export function mixHex(a,b,t){const x=rgb(a),y=rgb(b);return toHex(x.map((v,i)=>v+(y[i]-v)*t));}
function lum(h){return rgb(h).map(v=>v/255).map(c=>c<=.03928?c/12.92:((c+.055)/1.055)**2.4).reduce((s,c,i)=>s+c*[.2126,.7152,.0722][i],0);}
export function contrast(a,b){const [x,y]=[lum(a),lum(b)].sort((p,q)=>q-p);return (x+.05)/(y+.05);}

// 저장값 + 팔레트 → 실제로 쓸 색 3개(가운데는 없을 수 있음)와 각도.
export function resolveStop(stop,key,palette){
 const [baseKey,ratio]=BASE[key];const base=palette[baseKey];
 const toward=key==='decor'?palette.text:key==='frame'?palette.border:key==='accent'?palette.bg:palette.accent;
 return {from:stop.from||base.toLowerCase(),mid:stop.mid,to:stop.to||mixHex(base,toward,ratio),angle:stop.angle};
}
export function gradientCss(r){return `linear-gradient(${r.angle}deg, ${[r.from,r.mid,r.to].filter(Boolean).join(', ')})`;}

// 화면에 칠할 칸 목록과 CSS 변수. 꺼져 있으면 빈 목록.
export function gradientTargets(g,palette){
 const out={};if(!g?.on)return out;
 if(g.mode==='all'){const css=gradientCss(resolveStop(g.all,'all',palette));for(const k of GRAD_ALL_PARTS)out[k]=css;return out;}
 for(const k of PART_KEYS)if(g.parts?.[k]?.on)out[k]=gradientCss(resolveStop(g.parts[k],k,palette));
 return out;
}

// 글자와 바탕 색 사이 가장 낮은 대비. 강조색 면 위 글자는 배경색으로 칠해진다.
export function weakestContrast(r,key,palette){
 const ink=key==='accent'?palette.bg:palette.text;
 return Math.min(...[r.from,r.mid,r.to].filter(Boolean).map(c=>contrast(c,ink)));
}
