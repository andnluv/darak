/** DARAK — 비주얼노벨 테마의 장면 (v1.27.0): ST.exe · 바다 신호.
 *
 * 메시지마다 .ttk-stage를 하나 두고 배경 위에 스탠딩을 세웁니다. 프로필 사진 칸은 숨기고, 스탠딩이 없으면 그 사진으로 장면을 채웁니다.
 * message-footer.js의 head()가 메시지를 다시 그릴 때마다 부르며, 값이 같으면 아무것도 바꾸지 않습니다.
 */
import { placeArt, paintFace } from './standing.js';
import { fullUrl } from './hires-avatars.js';

export const VN_THEMES = new Set(['dotsim', 'lace', 'circuit', 'holo']);
/** 작은 초상 칸에 본인 대신 상대를 띄우는 테마. */
export const VN_PARTNER = new Set(['circuit', 'holo']);
const LABELS = { dotsim: [['play', '장면'], ['look', '모습'], ['line', '대사'], ['save', '저장']], circuit: [['play', 'PLAY'], ['look', 'LOOK'], ['line', 'LINE'], ['save', 'SAVE']], get holo() { return this.circuit; }, get lace() { return this.dotsim; } };
// 메시지 정보 줄. 순서는 syncStage의 values와 같다: 번호 · 날짜 · 시각 · 토큰 수 · 응답 시간
const ROWS = { dotsim: ['번호', '날짜', '시각', '글자', '응답'], circuit: ['NO.', 'DATE', 'TIME', 'TOKENS', 'REPLY'], get holo() { return this.circuit; }, get lace() { return this.dotsim; } };
/** 이름마다 다른 인장(7x7 좌우 대칭 무늬). 같은 이름이면 늘 같은 모양이다. */
const seals = new Map();
export function sealOf(name) {
    if (!seals.has(name)) {
        let h = 2166136261; for (const c of String(name)) h = Math.imul(h ^ c.codePointAt(0), 16777619) >>> 0;
        let d = ''; for (let y = 0; y < 7; y++) for (let x = 0; x < 4; x++) { h = Math.imul(h ^ h >>> 13, 1540483477) >>> 0; if ((h >>> 7) % 100 < 52) { d += `M${x} ${y}h1v1h-1z`; if (x < 3) d += `M${6 - x} ${y}h1v1h-1z`; } }
        seals.set(name, `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 7 7' shape-rendering='crispEdges'><path d='${d}'/></svg>`)}")`);
    }
    return seals.get(name);
}
const ARIA = { play: '이 메시지부터 전체 화면으로 보기', look: '이 메시지의 모습 고르기', line: '한마디 쓰기', save: '책갈피에 저장' };
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };
const put = (n, v) => { if (n && n.textContent !== v) n.textContent = v; };
export const photoPic = src => src ? { url: fullUrl(src) || src, back: src, photo: true, w: 1, h: 1 } : null;
/** 스탠딩 하나를 무대에 세운다. 불러오지 못하면 프로필 사진의 작은 그림으로 물러난다. */
export function setArt(img, pic) {
    if (!pic) { img.hidden = true; img.removeAttribute('src'); delete img.dataset.k; return; }
    img.hidden = false; placeArt(img, pic); if (img.dataset.k === pic.url) return; img.dataset.k = pic.url;
    img.onerror = () => { img.onerror = null; if (pic.back && img.getAttribute('src') !== pic.back) img.src = pic.back; else img.hidden = true; };
    img.src = pic.url;
}
export function setFace(node, pic) {
    node.hidden = !pic; if (!pic) { delete node.dataset.k; return; }
    if (node.dataset.k === pic.url) return; node.dataset.k = pic.url; paintFace(node, pic);
    if (pic.back && pic.back !== pic.url) { const t = new Image(); t.onerror = () => { if (node.dataset.k === pic.url) node.style.backgroundImage = `url("${pic.back}")`; }; t.src = pic.url; }
}
// 채팅 폭이 좁으면 루트에 표시한다. 카드의 격자 자체를 바꿔야 하는데, @container는 자기 자신에게 걸 수 없고 화면 폭(@media)은 PC에서 채팅 폭만 줄인 경우를 모른다.
let widthWatch = null, watched = null;
function watchWidth() {
    const chat = document.getElementById('chat'); if (!chat || watched === chat) return; widthWatch?.disconnect(); watched = chat;
    const mark = w => document.documentElement.toggleAttribute('data-ttk-vn-narrow', w > 0 && w < 600);
    mark(chat.clientWidth); widthWatch = new ResizeObserver(() => mark(chat.clientWidth)); widthWatch.observe(chat);
}
function build(th, act) {
    const s = el('div', 'ttk-stage'); s.dataset.th = th;
    const view = el('div', 'ttk-stage-view'), scene = el('div', 'ttk-stage-scene'), mate = el('img', 'ttk-stage-art ttk-stage-mate'), art = el('img', 'ttk-stage-art'), line = el('div', 'ttk-stage-line'); art.alt = mate.alt = ''; line.append(el('span')); scene.append(mate, art); view.append(scene, el('i', 'ttk-stage-rim'), line);
    const menu = el('div', 'ttk-stage-menu'); for (const [k, label] of LABELS[th]) { const b = el('button', '', label); b.type = 'button'; b.dataset.act = k; b.setAttribute('aria-label', ARIA[k]); b.addEventListener('click', e => { e.stopPropagation(); act(k, Number(s.closest('.mes')?.getAttribute('mesid'))); }); menu.append(b); }
    const side = el('div', 'ttk-stage-side'), who = el('div', 'ttk-stage-face'), label = el('span', 'ttk-stage-role'), no = el('span', 'ttk-stage-no'), bars = el('dl', 'ttk-stage-bars');
    for (const k of ROWS[th]) { const row = el('div'); row.append(el('dt', '', k), el('dd')); bars.append(row); }
    const film = el('div', 'ttk-stage-film'); side.append(no, who, label, bars, ...[1, 2, 3, 4].map(n => { const i = el('i', 'ttk-stage-deco'); i.dataset.d = n; if (n === 2) i.append(el('span')); return i; })); s.append(view, menu, side, film); return s;
}
/** @param {{main:object, mate:object|null, face:object|null, role:string, line:string, film:object[], now:object|null}} o 스탠딩 쪽 값
 *  @param {{name:string, code:string, no:string, date:string, clock:string, tok:string, took:number|null}} v 메시지 쪽 값 */
export function syncStage(mes, th, o, v, act) {
    let s = mes.querySelector(':scope > .ttk-stage'); if (o) watchWidth();
    if (!o) { s?.remove(); return; }
    if (s && s.dataset.th !== th) { s.remove(); s = null; }
    if (!s) { s = build(th, act); mes.prepend(s); }
    const q = c => s.querySelector(c), [mate, art] = s.querySelectorAll('.ttk-stage-art');
    s.toggleAttribute('data-pair', !!o.mate); setArt(art, o.main); setArt(mate, o.mate); setFace(q('.ttk-stage-face'), o.face);
    put(q('.ttk-stage-line > span'), o.line); q('.ttk-stage-line').hidden = !o.line;
    put(q('.ttk-stage-role'), o.role); put(q('.ttk-stage-no'), v.no === '' ? '' : `No.${v.no}`);
    const min = /^(\d+):(\d+)/.exec(v.clock), rows = [[v.no, 1], [v.date, 1], [v.clock.slice(0, 5), min ? (min[1] * 60 + +min[2]) / 1440 : 0], [v.tok, v.tok ? Number(v.tok) / 1500 : 0], [v.took === null ? '' : VN_PARTNER.has(th) ? `${v.took} SEC` : `${v.took}초`, v.took === null ? 0 : v.took / 60]];
    [...q('.ttk-stage-bars').children].forEach((row, i) => { row.hidden = !rows[i][0]; put(row.lastChild, rows[i][0]); const w = `${Math.round(Math.min(1, Math.max(.04, rows[i][1])) * 100)}%`; if (row.style.getPropertyValue('--v') !== w) row.style.setProperty('--v', w); });
    { const box = q('.ttk-stage-view'); if (box.dataset.t !== v.name) box.dataset.t = v.name; } // 창 제목에 쓴다
    if (VN_PARTNER.has(th)) { put(q('[data-d="2"] > span'), v.code); if (s.dataset.seal !== v.name) { s.dataset.seal = v.name; s.style.setProperty('--seal', sealOf(v.name)); } }
    // 의상이 둘 이상이면 작은 필름으로 늘어놓고, 누르면 이 메시지의 모습을 바꾼다(바다 신호).
    const film = q('.ttk-stage-film'), sig = o.film.map(p => p.id + (p === o.now ? '*' : '')).join();
    if (film.dataset.sig !== sig) { film.dataset.sig = sig; film.replaceChildren(...(o.film.length < 2 ? [] : o.film.slice(0, 4)).map(p => { const b = el('button'); b.type = 'button'; b.setAttribute('aria-label', `모습 바꾸기 · ${p.name || '스탠딩'}`); b.setAttribute('aria-pressed', String(p === o.now)); paintFace(b, p); b.addEventListener('click', e => { e.stopPropagation(); act('wear', Number(mes.getAttribute('mesid')), p.id); }); return b; })); }
}
