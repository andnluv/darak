/** DARAK — 내 입력 중 카드 (v1.26.0): 저장 형식 · 그리기 · 공유 코드.
 *
 * 카드 하나는 「코드 없이」 고른 값(easy)과 「코드로」 쓴 HTML·CSS를 함께 갖고, mode가 가리키는 쪽만 화면에 씁니다.
 * easy도 먼저 HTML·CSS로 바꾼 뒤 같은 길로 그립니다. 그래서 「코드로 바꾸기」로 꺼낸 코드와 화면이 늘 같습니다.
 *
 * 남에게 받은 코드도 넣는 자리라 세 겹으로 막습니다.
 *  - HTML: 허용한 태그만 남기고 스크립트·이벤트 속성·링크·입력칸을 뺍니다.
 *  - CSS: 섀도 루트 안에만 넣어 카드 밖(SillyTavern 화면)에는 닿지 않습니다. @import는 글꼴 선언만 골라 씁니다.
 *  - 자리: 바깥 틀이 눌리지 않고(pointer-events:none), 화면에 고정하는 배치도 카드 안에 묶입니다.
 */
export const TYPING_CARD_MAX = 30;
export const TYPING_NAME_MAX = 24;
export const TYPING_HTML_MAX = 20000;
export const TYPING_CSS_MAX = 40000;
export const TYPING_TEXT_MAX = 80;
const SHARE_PREFIX = 'DARAK-TYPING-1:';
const SHARE_JSON_MAX = 300000;

export const PIC_SOURCES = [['avatar', '캐릭터 프로필'], ['user', '내 프로필'], ['file', '내 그림 올리기'], ['url', '그림 주소'], ['none', '숨기기']];
export const PIC_SHAPES = [['portrait', '세로'], ['square', '네모'], ['round', '동그라미'], ['free', '원본 비율']];
export const LAYOUTS = [['row', '그림 왼쪽'], ['column', '그림 위'], ['reverse', '그림 오른쪽']];
export const LOADERS = [['dots', '점 세 개'], ['lines', '원고 줄'], ['frames', '필름 칸'], ['type', '활자'], ['shimmer', '흐르는 막대'], ['none', '없음']];
export const EASY_COLORS = [['bg', '바탕'], ['text', '글자'], ['accent', '강조'], ['border', '테두리']];

const keys = list => list.map(([v]) => v);
const HEX = /^#[0-9a-f]{6}$/i;
const uid = () => `t${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
const num = (v, min, max, d) => { const n = Number(v); return v === null || v === '' || v === undefined || !Number.isFinite(n) ? d : Math.min(max, Math.max(min, Math.round(n))); };
const pick = (v, list, d) => keys(list).includes(v) ? v : d;
const oneLine = (v, max) => String(v ?? '').replace(/[\r\n\t]+/g, ' ').slice(0, max);
/** 그림 주소로 쓸 수 있는 것: http(s), 이 서버의 경로, 이미지 data. */
const SAFE_IMG = /^(https?:\/\/|\/(?![/\\])|data:image\/(?:png|gif|jpe?g|webp|avif)[;,]|(?:user|characters|backgrounds|img|thumbnail)\b)/i;
export const safeImageUrl = v => { const s = String(v ?? '').trim(); return s.length <= 2000 && SAFE_IMG.test(s) ? s : ''; };

export const DEFAULT_EASY = Object.freeze({ pic: 'avatar', url: '', shape: 'portrait', picSize: 48, layout: 'row', eyebrow: '{{theme_text}}', text: '{{char}}', textSize: 16, loader: 'dots', width: 100, radius: 16, line: 1, colors: 'theme', bg: '#fbf8ef', color: '#2a2824', accent: '#7a5c44', border: '#e0dacb' });

function normalizeEasy(raw = {}) {
    const r = raw && typeof raw === 'object' ? raw : {}, d = DEFAULT_EASY, hex = (v, x) => HEX.test(v) ? v.toLowerCase() : x;
    return {
        pic: pick(r.pic, PIC_SOURCES, d.pic), url: safeImageUrl(r.url), shape: pick(r.shape, PIC_SHAPES, d.shape), picSize: num(r.picSize, 24, 320, d.picSize), layout: pick(r.layout, LAYOUTS, d.layout),
        eyebrow: oneLine(r.eyebrow ?? d.eyebrow, TYPING_TEXT_MAX), text: oneLine(r.text ?? d.text, TYPING_TEXT_MAX), textSize: num(r.textSize, 11, 28, d.textSize), loader: pick(r.loader, LOADERS, d.loader),
        width: num(r.width, 30, 100, d.width), radius: num(r.radius, 0, 40, d.radius), line: num(r.line, 0, 6, d.line),
        colors: r.colors === 'custom' ? 'custom' : 'theme', bg: hex(r.bg, d.bg), color: hex(r.color, d.color), accent: hex(r.accent, d.accent), border: hex(r.border, d.border),
    };
}
export function normalizeTypingCard(raw) {
    const r = raw && typeof raw === 'object' ? raw : {};
    return {
        id: typeof r.id === 'string' && /^[\w-]{1,40}$/.test(r.id) ? r.id : uid(),
        name: oneLine(r.name, 200).replace(/\s+/g, ' ').trim().slice(0, TYPING_NAME_MAX) || '이름 없음',
        mode: r.mode === 'code' ? 'code' : 'easy', easy: normalizeEasy(r.easy),
        html: String(r.html ?? '').slice(0, TYPING_HTML_MAX), css: String(r.css ?? '').slice(0, TYPING_CSS_MAX),
    };
}
export function normalizeTypingCards(raw) {
    const items = [], seen = new Set();
    for (const x of Array.isArray(raw?.items) ? raw.items : []) {
        const it = normalizeTypingCard(x); if (seen.has(it.id)) it.id = uid(); seen.add(it.id); items.push(it);
        if (items.length >= TYPING_CARD_MAX) break;
    }
    return { active: seen.has(raw?.active) ? raw.active : '', items };
}
export const activeCard = s => s?.items.find(x => x.id === s.active) || null;

const escapeHtml = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// ---- 코드 없이 꾸민 값을 HTML·CSS로 ----
const LOADER_PARTS = { dots: 3, lines: 3, frames: 6, type: 5, shimmer: 1, none: 0 };
const LOADER_CSS = {
    dots: `.loader { display: flex; gap: 6px; }
.loader i { width: 7px; height: 7px; border-radius: 50%; background: var(--accent); animation: card-dot 1.2s ease-in-out infinite; }
.loader i:nth-child(2) { animation-delay: .15s; }
.loader i:nth-child(3) { animation-delay: .3s; }
@keyframes card-dot { 0%, 60%, 100% { transform: none; opacity: .4; } 30% { transform: translateY(-5px); opacity: 1; } }`,
    lines: `.loader { display: grid; gap: 7px; width: 100%; max-width: 260px; }
.loader i { height: 2px; border-radius: 2px; background: var(--accent); transform-origin: left; animation: card-line 3.6s ease-in-out infinite; }
.loader i:nth-child(2) { animation-delay: .35s; }
.loader i:nth-child(3) { width: 82%; animation-delay: .7s; }
@keyframes card-line { 0% { transform: scaleX(0); opacity: .2; } 35%, 80% { transform: none; opacity: 1; } 100% { transform: none; opacity: 0; } }`,
    frames: `.loader { display: flex; gap: 6px; }
.loader i { box-sizing: border-box; width: 22px; height: 16px; border: 1.5px solid var(--accent); border-radius: 2px; opacity: .3; animation: card-frame 1.8s steps(1, end) infinite; }
.loader i:nth-child(2) { animation-delay: .3s; }
.loader i:nth-child(3) { animation-delay: .6s; }
.loader i:nth-child(4) { animation-delay: .9s; }
.loader i:nth-child(5) { animation-delay: 1.2s; }
.loader i:nth-child(6) { animation-delay: 1.5s; }
@keyframes card-frame { 0% { opacity: 1; background: var(--accent); } 16.6%, 100% { opacity: .3; background: transparent; } }`,
    type: `.loader { display: flex; gap: 6px; }
.loader i { box-sizing: border-box; width: 15px; height: 15px; border: 1.5px solid var(--accent); transform-origin: bottom; animation: card-type 2.4s ease-in-out infinite; }
.loader i:nth-child(2) { animation-delay: .25s; }
.loader i:nth-child(3) { animation-delay: .5s; }
.loader i:nth-child(4) { animation-delay: .75s; }
.loader i:nth-child(5) { animation-delay: 1s; }
@keyframes card-type { 0%, 40%, 100% { transform: none; background: transparent; } 20% { transform: scaleY(.55); background: var(--accent); } }`,
    shimmer: `.loader { width: 100%; max-width: 220px; }
.loader i { display: block; height: 6px; border-radius: 3px; background: linear-gradient(90deg, transparent, var(--accent), transparent) 0 0 / 200% 100%, var(--border); animation: card-shimmer 1.6s linear infinite; }
@keyframes card-shimmer { from { background-position: 200% 0, 0 0; } to { background-position: 0 0, 0 0; } }`,
};
/** @returns {{html:string, css:string}} 그대로 고쳐 쓸 수 있게 읽기 좋은 모양으로 낸다. */
export function easyToCode(raw) {
    const e = normalizeEasy(raw), themed = e.colors === 'theme';
    const src = { avatar: '{{char_avatar_url}}', user: '{{user_avatar_url}}', file: e.url, url: e.url, none: '' }[e.pic];
    const html = [];
    if (src) html.push(`<img class="picture" src="${e.url === src ? escapeHtml(src) : src}" alt="">`);
    const main = [];
    if (e.eyebrow.trim()) main.push(`  <span class="small">${escapeHtml(e.eyebrow)}</span>`);
    if (e.text.trim()) main.push(`  <b class="big">${escapeHtml(e.text)}</b>`);
    if (LOADER_PARTS[e.loader]) main.push(`  <div class="loader">${'<i></i>'.repeat(LOADER_PARTS[e.loader])}</div>`);
    if (main.length) html.push('<div class="main">', ...main, '</div>');
    const col = e.layout === 'column', css = [`.typing_indicator {
  --bg: ${themed ? 'var(--ttk-ai)' : e.bg};
  --text: ${themed ? 'var(--ttk-text)' : e.color};
  --accent: ${themed ? 'var(--ttk-accent)' : e.accent};
  --border: ${themed ? 'var(--ttk-border)' : e.border};
  display: flex;
  flex-direction: ${{ row: 'row', column: 'column', reverse: 'row-reverse' }[e.layout]};
  align-items: center;
  gap: 14px;
  width: ${e.width}%;
  margin: 0 auto;
  padding: 14px 18px;
  border: ${e.line}px solid var(--border);
  border-radius: ${e.radius}px;
  background: var(--bg);
  color: var(--text);
}`];
    if (src) css.push(`.picture {
  flex: none;
  width: ${e.picSize}px;
  max-width: ${col ? '100%' : '50%'};
  ${{ portrait: 'aspect-ratio: 3 / 4;\n  object-fit: cover;\n  border-radius: 4px;', square: 'aspect-ratio: 1;\n  object-fit: cover;\n  border-radius: 4px;', round: 'aspect-ratio: 1;\n  object-fit: cover;\n  border-radius: 50%;', free: 'height: auto;' }[e.shape]}
}`);
    if (main.length) css.push(`.main { display: flex; flex-direction: column; gap: 4px; min-width: 0; ${col ? 'max-width: 100%; align-items: center; text-align: center;' : 'flex: 1; align-items: flex-start;'} }`);
    if (e.eyebrow.trim()) css.push('.small { font-size: 11px; line-height: 1.4; letter-spacing: .12em; color: var(--accent); overflow-wrap: anywhere; }');
    if (e.text.trim()) css.push(`.big { font-size: ${e.textSize}px; line-height: 1.35; overflow-wrap: anywhere; }`);
    if (LOADER_CSS[e.loader]) css.push('.loader { margin-top: 6px; }', LOADER_CSS[e.loader]);
    return { html: html.join('\n'), css: css.join('\n') };
}
export const codeOf = card => card.mode === 'code' ? { html: card.html, css: card.css } : easyToCode(card.easy);

// ---- 변수 ----
/** vars = { char, user, charAvatar, userAvatar, themeText } */
export function fillHtml(html, vars) {
    const v = { char: vars.char, user: vars.user, char_avatar_url: vars.charAvatar, user_avatar_url: vars.userAvatar, theme_text: vars.themeText };
    const img = url => url ? `<img class="typing-indicator-avatar" src="${escapeHtml(url)}" alt="">` : '';
    // 한 번에 바꾼다. 이름에 {{user}} 같은 글자가 들어 있어도 다시 풀리지 않는다.
    return String(html).replace(/\{\{\s*(\w+)\s*\}\}/g, (all, k) => { k = k.toLowerCase(); return k === 'char_avatar' ? img(vars.charAvatar) : k === 'user_avatar' ? img(vars.userAvatar) : Object.hasOwn(v, k) ? escapeHtml(v[k]) : all; });
}
export function fillCss(css, vars) {
    const v = { char_avatar_url: vars.charAvatar, user_avatar_url: vars.userAvatar };
    return String(css).replace(/\{\{\s*(\w+)\s*\}\}/g, (all, k) => { k = k.toLowerCase(); return Object.hasOwn(v, k) ? String(v[k] || '').replace(/["'()\\\s<>]/g, encodeURIComponent).replace(/'/g, '%27').replace(/\(/g, '%28').replace(/\)/g, '%29') : all; });
}

// ---- HTML 거르기 ----
const TAGS = new Set('div span p b i em strong small br hr img ul ol li section article header footer figure figcaption h1 h2 h3 h4 h5 h6 ruby rt rp s u sub sup mark pre code table tbody thead tr td th svg g path circle ellipse rect line polyline polygon defs lineargradient radialgradient stop clippath mask pattern text tspan symbol use animate animatetransform animatemotion'.split(' '));
const DROP = new Set('script style iframe frame frameset object embed applet template link meta base noscript title head form input button select textarea option audio video source track canvas foreignobject set portal dialog'.split(' '));
const URL_ATTR = new Set('href xlink:href action formaction srcset srcdoc poster background ping data cite longdesc usemap'.split(' '));
/** @returns {{nodes:DocumentFragment, style:string, removed:string[]}} removed: 뺀 것의 이름(설정 창 안내용) */
export function cleanHtml(html) {
    const doc = new DOMParser().parseFromString(`<body>${html}`, 'text/html'), removed = new Set(); let style = '';
    const walk = parent => {
        for (const n of [...parent.childNodes]) {
            if (n.nodeType === 3) continue;
            if (n.nodeType !== 1) { n.remove(); continue; }
            const tag = n.localName.toLowerCase();
            if (tag === 'style') { style += `\n${n.textContent}`; n.remove(); continue; }
            if (DROP.has(tag)) { removed.add(`<${tag}>`); n.remove(); continue; }
            walk(n);
            if (!TAGS.has(tag)) { removed.add(`<${tag}>`); n.replaceWith(...n.childNodes); continue; }
            if (tag.startsWith('animate') && /href/i.test(n.getAttribute('attributeName') || '')) { n.remove(); continue; }
            for (const a of [...n.attributes]) {
                const k = a.name.toLowerCase();
                if (k.startsWith('on')) { removed.add(k); n.removeAttribute(a.name); }
                else if (k === 'src') { if (tag !== 'img' || !safeImageUrl(a.value) && !/^data:image\/(png|gif|jpe?g|webp|avif)[;,]/i.test(a.value)) n.removeAttribute(a.name); }
                else if ((k === 'href' || k === 'xlink:href') && tag === 'use' && /^#[\w-]+$/.test(a.value)) continue;
                else if (URL_ATTR.has(k)) { removed.add(k); n.removeAttribute(a.name); }
                else if (k === 'contenteditable' || k === 'tabindex' || k === 'autofocus' || k === 'accesskey') n.removeAttribute(a.name);
            }
        }
    };
    walk(doc.head); walk(doc.body);
    const nodes = document.createDocumentFragment();
    for (const n of [...doc.body.childNodes]) nodes.append(document.importNode(n, true));
    return { nodes, style, removed: [...removed] };
}

// ---- CSS 나누기 ----
const FONT_FACE = /@font-face\s*\{[^{}]*\}/gi;
const IMPORT = /@import\s+(?:url\(\s*(?:"([^"]*)"|'([^']*)'|([^"')\s]+))\s*\)|"([^"]*)"|'([^']*)')[^;]*;?/gi;
/** 섀도 루트에서는 글꼴 선언이 듣지 않아 따로 꺼낸다. :root는 카드의 바깥 틀(:host)로 바꾼다. */
export function splitCss(css) {
    const faces = [], imports = [], bare = String(css).replace(/\/\*[\s\S]*?\*\//g, '');
    const rules = bare.replace(FONT_FACE, m => { faces.push(m); return ''; })
        .replace(IMPORT, (_m, a, b, c, d, e) => { const u = String(a ?? b ?? c ?? d ?? e ?? '').replace(/^<|>$/g, '').trim(); if (/^https:\/\//i.test(u)) imports.push(u); return ''; })
        .replace(/:root\b/g, ':host');
    return { rules, faces, imports };
}
const fontJobs = new Map();
function fontHolder() { let s = document.getElementById('ttk-typing-fonts'); if (!s) { s = document.createElement('style'); s.id = 'ttk-typing-fonts'; document.head.append(s); } return s; }
const addFaces = list => { const s = fontHolder(); for (const f of list) if (!s.textContent.includes(f)) s.textContent += `${f}\n`; };
/** @import로 부른 파일은 문서에 그대로 붙이지 않는다. 받아서 @font-face만 골라 넣는다. */
function loadFonts({ faces, imports }) {
    if (faces.length) addFaces(faces);
    for (const url of imports.slice(0, 5)) {
        if (fontJobs.has(url)) continue;
        fontJobs.set(url, fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer' }).then(r => { if (!r.ok) throw Error(String(r.status)); return r.text(); }).then(text => {
            addFaces((text.slice(0, 2_000_000).replace(/\/\*[\s\S]*?\*\//g, '').match(FONT_FACE) || []).map(f => f.replace(/url\(\s*(["']?)(.*?)\1\s*\)/gi, (m, _q, u) => { try { return `url("${new URL(u, url).href.replace(/"/g, '%22')}")`; } catch { return m; } })));
        }).catch(e => { fontJobs.delete(url); console.warn('[DARAK] 입력 중 카드의 글꼴을 받지 못했습니다', e); }));
    }
}
export function clearTypingFonts() { document.getElementById('ttk-typing-fonts')?.remove(); fontJobs.clear(); }

// ---- 그리기 ----
const BASE_CSS = `:host{display:block}
:where(.typing_indicator){box-sizing:border-box;max-width:100%;color:var(--ttk-text);font-family:var(--ttk-font);font-size:14px;line-height:1.5}
:where(.typing_indicator *){box-sizing:border-box}
:where(.typing_indicator img){max-width:100%}
:where(.typing-indicator-avatar){width:40px;height:40px;object-fit:cover}`;
// 맨 바깥을 fixed·absolute로 두면 높이가 0이 되어 보이지 않으므로 늘 제자리에 놓는다. 안쪽 장식은 자유롭게 겹칠 수 있다.
const LAST_CSS = '.typing_indicator{position:relative!important}@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}}';
/** 카드 하나를 그린 노드. @returns {{node:HTMLElement, removed:string[]}} */
export function renderTypingCard(card, vars) {
    const code = codeOf(card), { nodes, style, removed } = cleanHtml(fillHtml(code.html, vars)), css = splitCss(fillCss(`${code.css}${style}`, vars));
    loadFonts(css);
    const node = document.createElement('div'); node.className = 'ttk-typing-custom';
    const host = document.createElement('div'); host.className = 'ttk-typing-host'; host.setAttribute('aria-hidden', 'true');
    const root = host.attachShadow({ mode: 'open' }), box = document.createElement('div'); box.className = 'typing_indicator'; box.append(nodes);
    // 닫는 괄호가 빠진 CSS가 뒤의 규칙까지 망가뜨리지 않게 style을 나눈다.
    for (const text of [BASE_CSS, css.rules, LAST_CSS]) { const s = document.createElement('style'); s.textContent = text; root.append(s); }
    root.append(box); node.append(host);
    return { node, removed };
}

// ---- 공유 코드 ----
const toUrl64 = bytes => { let bin = ''; for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode(...bytes.subarray(i, i + 8192)); return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const fromUrl64 = str => Uint8Array.from(atob(str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4)), c => c.charCodeAt(0));
/** max를 넘으면 멈춘다. 작은 코드가 풀리면서 끝없이 커지는 것을 막는다. */
async function pipe(bytes, stream, max = Infinity) {
    const reader = new Blob([bytes]).stream().pipeThrough(stream).getReader(), parts = []; let size = 0;
    for (;;) { const { done, value } = await reader.read(); if (done) break; size += value.length; if (size > max) { reader.cancel().catch(() => {}); throw Error('너무 큰 코드'); } parts.push(value); }
    const out = new Uint8Array(size); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } return out;
}
const LOCAL_PIC = /(?:https?:\/\/(?:localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+)(?::\d+)?)?\/?(?:user\/(?:files|images)|characters|backgrounds)\/[^"'()\s<>]+/gi;
/** 남에게 줄 카드: 쓰는 쪽만 담고, 내 서버에만 있는 그림은 캐릭터 프로필로 바꾼다. */
export function shareableCard(card) {
    const c = normalizeTypingCard(card), out = { n: c.name, m: c.mode }; let localPic = false;
    const swap = text => text.replace(LOCAL_PIC, () => { localPic = true; return '{{char_avatar_url}}'; });
    if (c.mode === 'code') { out.h = swap(c.html); out.c = swap(c.css); }
    else {
        const e = { ...c.easy }; if (e.pic === 'file' || e.pic === 'url' && !/^https?:\/\//i.test(e.url) || e.pic === 'url' && swap(e.url) !== e.url) { localPic = true; e.pic = 'avatar'; }
        if (e.pic !== 'url') e.url = '';
        out.e = Object.fromEntries(Object.entries(e).filter(([k, v]) => v !== DEFAULT_EASY[k]));
    }
    return { data: out, localPic };
}
export async function encodeTypingCard(card) {
    const { data, localPic } = shareableCard(card), raw = new TextEncoder().encode(JSON.stringify(data));
    let body = null;
    if (typeof CompressionStream !== 'undefined') try { body = `z${toUrl64(await pipe(raw, new CompressionStream('deflate-raw')))}`; } catch { /* 줄이지 못하면 그대로 담는다 */ }
    return { code: SHARE_PREFIX + (body || `j${toUrl64(raw)}`), localPic };
}
/** 붙여 넣은 글 안의 공유 코드를 모두 찾아 읽는다. 읽지 못한 코드 수도 돌려준다. */
export async function decodeTypingCards(text) {
    const cards = []; let bad = 0;
    for (const m of String(text ?? '').matchAll(/DARAK-TYPING-1:([zj])([A-Za-z0-9_-]{4,200000})/g)) {
        try {
            let bytes = fromUrl64(m[2]); if (m[1] === 'z') bytes = await pipe(bytes, new DecompressionStream('deflate-raw'), SHARE_JSON_MAX);
            const v = JSON.parse(new TextDecoder().decode(bytes));
            if (!v || typeof v !== 'object' || (v.m === 'code' ? typeof v.h !== 'string' || typeof v.c !== 'string' : !v.e || typeof v.e !== 'object')) throw Error('형식');
            cards.push(normalizeTypingCard({ name: v.n, mode: v.m, easy: v.e, html: v.h, css: v.c }));
        } catch { bad++; }
        if (cards.length >= TYPING_CARD_MAX) break;
    }
    return { cards, bad };
}
/** 카드가 그림·글꼴을 받아 오는 바깥 사이트 이름. 받은 코드를 넣기 전에 보여 준다. */
export function outsideHosts(card) {
    const { html, css } = codeOf(card), hosts = new Set();
    for (const m of `${html}\n${css}`.matchAll(/(?:https?:)?\/\/([a-z0-9.-]+\.[a-z]{2,})/gi)) if (!/(^|\.)w3\.org$/i.test(m[1])) hosts.add(m[1].toLowerCase());
    return [...hosts];
}
export const sameCard = (a, b) => JSON.stringify(shareableCard({ ...a, name: '' }).data) === JSON.stringify(shareableCard({ ...b, name: '' }).data);

// ---- 파일 (v1.26.1) ----
// 공유 코드는 메신저의 글자 수 제한에 걸릴 수 있어 파일로도 주고받는다. 파일에는 내가 올린 그림도 함께 담는다.
const FILE_FORMAT = 'darak-typing', MY_PIC = /\/?user\/files\/ttk_typing_[\w.-]+/g, SLOT = /^\/user\/files\/ttk_typing_embed-\d+$/;
export const TYPING_FILE_MAX = 40 * 1024 * 1024, TYPING_FILE_PICS = 10;
/** 카드가 쓰는, 내가 올린 그림의 주소 */
export const picturesOf = card => [...new Set((JSON.stringify([card.easy?.url, card.html, card.css]).match(MY_PIC) || []).map(u => `/${u.replace(/^\//, '')}`))];
/** @param {(url:string)=>Promise<string>} read 그림 주소를 data URL로 읽는 함수. @returns {{text:string, lost:number}} lost: 담지 못한 그림 수 */
export async function cardToFile(card, read) {
    const pics = {}, slots = new Map(); let lost = 0;
    for (const url of picturesOf(card)) {
        try { if (slots.size >= TYPING_FILE_PICS) throw Error('개수 초과'); const data = await read(url), slot = `/user/files/ttk_typing_embed-${slots.size + 1}`; if (!/^data:image\//.test(data)) throw Error('그림이 아님'); slots.set(url, slot); pics[slot] = data; } catch { lost++; }
    }
    const keep = (text, fall) => text.replace(MY_PIC, u => slots.get(`/${u.replace(/^\//, '')}`) || fall), c = normalizeTypingCard(card), e = { ...c.easy };
    if (e.pic === 'file') { e.url = keep(e.url, ''); if (!e.url) e.pic = 'avatar'; }
    // 담은 그림은 남기고, 그 밖에 내 서버에만 있는 주소는 공유 코드와 같이 캐릭터 프로필로 바꾼다.
    const rest = text => keep(text, '{{char_avatar_url}}').replace(LOCAL_PIC, u => SLOT.test(`/${u.replace(/^\//, '')}`) ? u : '{{char_avatar_url}}');
    if (e.pic === 'url' && rest(e.url) !== e.url) { e.pic = 'avatar'; e.url = ''; lost++; }
    return { text: JSON.stringify({ format: FILE_FORMAT, version: 1, card: { name: c.name, mode: c.mode, easy: e, html: rest(c.html), css: rest(c.css) }, pics }), lost };
}
/** 파일 내용을 읽는다. 공유 코드를 그대로 담은 글 파일도 된다. put: data URL을 내 서버에 올리고 주소를 돌려주는 함수
 *  @returns {{cards:object[], bad:number, pics:()=>Promise<number>}} pics(): 가져오기로 정한 뒤 그림을 올려 카드에 채운다. 못 올린 수를 돌려준다. */
export async function readCardFile(text, put) {
    let v = null; try { v = JSON.parse(text); } catch { /* 글 파일일 수 있다 */ }
    if (v?.format !== FILE_FORMAT) return { ...await decodeTypingCards(text), pics: async () => 0 };
    if (v.version !== 1 || !v.card || typeof v.card !== 'object') return { cards: [], bad: 1, pics: async () => 0 };
    const card = normalizeTypingCard({ ...v.card, id: undefined }), all = v.pics && typeof v.pics === 'object' ? v.pics : {};
    return { cards: [card], bad: 0, pics: async () => {
        let lost = 0;
        for (const slot of picturesOf(card).slice(0, TYPING_FILE_PICS)) {
            let url = ''; const data = SLOT.test(slot) && Object.hasOwn(all, slot) ? all[slot] : '';
            try { if (!/^data:image\/(png|gif|jpeg|webp|avif);base64,/.test(data)) throw Error('그림 없음'); url = await put(data); } catch { lost++; }
            const swap = (t, fall) => t.replace(MY_PIC, u => `/${u.replace(/^\//, '')}` === slot ? url || fall : u);
            card.html = swap(card.html, '{{char_avatar_url}}'); card.css = swap(card.css, '{{char_avatar_url}}'); card.easy.url = swap(card.easy.url, '');
            if (card.easy.pic === 'file' && !card.easy.url) card.easy.pic = 'avatar';
        }
        return lost;
    } };
}
