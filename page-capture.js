/** DARAK — 지면 옮기기 (v1.24.0). 발췌 창이 쓰는 도구입니다.
 *
 * 고른 메시지를 숨은 iframe 안에 지금 테마 그대로 다시 그린 뒤, 계산된 모양을 태그마다 style로 새겨 넣습니다.
 * 결과는 style 시트 없이도 같은 모양이라 게시판에 붙이는 코드로도, SVG를 거친 이미지로도 씁니다.
 * 채팅 화면과 채팅 파일은 바꾸지 않습니다.
 */
const XHTML = 'http://www.w3.org/1999/xhtml', SVG = 'http://www.w3.org/2000/svg';
const sleep = ms => new Promise(r => setTimeout(r, ms));
/** 아이폰의 모든 브라우저와 사파리. SVG 안의 그림과 글꼴을 첫 번째 그리기에 빠뜨리는 일이 있어 여러 번 그린다. */
export const isWebKit = () => /AppleWebKit/i.test(navigator.userAgent) && !/Chrom(?:e|ium)\//i.test(navigator.userAgent);

// ---- 1. 숨은 화면 ----
// 발췌에 넣지 않는 것: 버튼·스와이프·책장·편집칸·사유·번역 줄
const DROP = '.ttk-stage-menu,.ttk-stage-film,.ttk-foot,.ttk-shelf,.ttk-shelf-toggle,.ttk-tr-bar,.ttk-tr-edit,.ttk-more,.ttk-bm,.ttk-reply-time,.mes_buttons,.mes_edit_buttons,.swipe_left,.swipe_right,.swipeRightBlock,.mes_reasoning_details,.mes_timer,.tokenCounterDisplay,.mesIDDisplay,.mes_bias,.for_checkbox,.del_checkbox,.mes_ghost,.mes_prompt,script,textarea,input,select';
const FRAME_CSS = `*,*::before,*::after{animation:none!important;transition:none!important;content-visibility:visible!important;caret-color:transparent!important}
html,body{position:static!important;width:auto!important;height:auto!important;min-height:0!important;max-height:none!important;overflow:hidden!important;margin:0!important;padding:0!important}
#sheld{position:static!important;display:block!important;width:auto!important;max-width:none!important;min-width:0!important;height:auto!important;max-height:none!important;margin:0!important;padding:0!important;inset:auto!important;transform:none!important}
#chat{position:static!important;display:flex!important;flex-direction:column!important;width:auto!important;max-width:none!important;height:auto!important;max-height:none!important;overflow:visible!important;padding:14px!important;margin:0!important;border-radius:0!important;box-sizing:border-box!important}
#chat .mes{flex:none!important}
html[data-ttk-cap-photo=off] #chat .mesAvatarWrapper,html[data-ttk-cap-photo=off] #chat .ttk-face{display:none!important}`;

const settled = node => new Promise(done => { node.addEventListener('load', done, { once: true }); node.addEventListener('error', done, { once: true }); });
/** 지금 페이지의 스타일을 그대로 가진 빈 화면을 만든다. */
export async function makeFrame(host) {
    const frame = document.createElement('iframe');
    frame.setAttribute('sandbox', 'allow-same-origin'); frame.setAttribute('aria-label', '발췌 미리보기'); frame.tabIndex = -1;
    host.append(frame);
    const doc = frame.contentDocument; doc.open(); doc.write('<!doctype html><html><head></head><body></body></html>'); doc.close();
    const base = doc.createElement('base'); base.href = document.baseURI; doc.head.append(base);
    const waits = [];
    for (const node of document.querySelectorAll('link[rel~=stylesheet],style')) {
        if (node.disabled || node.sheet?.disabled || node.closest('svg')) continue;
        const copy = doc.importNode(node, true);
        if (copy.tagName === 'LINK' || /@import/.test(copy.textContent)) waits.push(settled(copy));
        doc.head.append(copy);
    }
    const own = doc.createElement('style'); own.textContent = FRAME_CSS; doc.head.append(own);
    await Promise.race([Promise.all(waits), sleep(8000)]);
    return frame;
}
const copyAttrs = (from, to) => { for (const a of [...to.attributes]) to.removeAttribute(a.name); for (const a of from.attributes) to.setAttribute(a.name, a.value); };

/** @param {{ids:number[], text:'ko'|'orig'|'both', width:number, photo:boolean, names:[string,string][], swapNames?:(root:Element, list)=>void}} o */
export async function drawFrame(frame, o) {
    const doc = frame.contentDocument;
    copyAttrs(document.documentElement, doc.documentElement); doc.documentElement.classList.remove('ttk-win-open'); doc.documentElement.dataset.ttkCapPhoto = o.photo ? 'on' : 'off';
    // 비주얼노벨 테마의 좁은 배치는 지금 채팅 폭이 아니라 발췌할 폭을 따른다.
    if (doc.documentElement.dataset.ttkTheme) doc.documentElement.toggleAttribute('data-ttk-vn-narrow', o.width < 600);
    copyAttrs(document.body, doc.body); delete doc.body.dataset.generating;
    frame.style.setProperty('border', '0', 'important'); frame.style.width = `${o.width}px`;
    const sheld = doc.createElement('div'); sheld.id = 'sheld'; const chat = doc.createElement('div'); chat.id = 'chat'; sheld.append(chat);
    for (const svg of document.querySelectorAll('svg')) if (svg.querySelector('filter[id]')) sheld.append(doc.importNode(svg, true)); // 나전의 자개 색 필터
    for (const id of o.ids) {
        const live = document.querySelector(`#chat .mes[mesid="${id}"]`); if (!live) continue;
        const mes = doc.importNode(live, true);
        mes.querySelectorAll(DROP).forEach(n => n.remove());
        mes.classList.remove('last_mes', 'swipes_visible', 'last_swipe', 'ttk-enter', 'ttk-flash', 'ttk-cv', 'ttk-tr-busy', 'ttk-tr-original', 'ttk-tr-folded', 'ttk-tr-editing');
        let tr = mes.querySelector('.ttk-tr'); const text = mes.querySelector('.mes_text'), made = !tr && text && o.text !== 'orig' ? o.translation?.(id) : null;
        if (made) { tr = doc.importNode(made, true); text.after(tr); text.dataset.ttkOriginalLabel = live.getAttribute('is_user') === 'true' ? '보낸 문장' : '원문'; mes.classList.add('ttk-tr-on'); }
        if (tr) {
            mes.classList.toggle('ttk-tr-replace', o.text === 'ko'); mes.classList.toggle('ttk-tr-below', o.text === 'both');
            if (o.text === 'orig') { mes.classList.remove('ttk-tr-on'); tr.remove(); }
        }
        mes.querySelectorAll('details').forEach(d => { d.open = true; });
        mes.querySelectorAll('img').forEach(i => { i.loading = 'eager'; });
        if (!o.photo) mes.querySelector(':scope > .ttk-stage')?.remove(); // 사진을 빼면 장면 없이 이름표와 본문만
        if (o.names?.length) o.swapNames?.(mes, o.names);
        const label = mes.querySelector(':scope > .ttk-now > .ttk-now-name[data-t]'); if (label) label.dataset.t = label.textContent; // 잘린 글자 장식도 바꾼 이름으로
        chat.append(mes);
    }
    doc.body.replaceChildren(sheld);
    await Promise.race([Promise.all([...doc.images].map(i => i.complete ? null : settled(i))), sleep(6000)]);
    void doc.body.offsetHeight; await Promise.race([doc.fonts?.ready, sleep(6000)]);
    frame.style.height = `${Math.ceil(chat.getBoundingClientRect().height)}px`;
    return chat.querySelectorAll('.mes').length;
}

// ---- 2. 모양 새기기 ----
const INHERIT = /^(?:color|color-scheme|font(?:-.+)?|letter-spacing|line-height|line-break|text-(?:align|align-last|indent|transform|shadow|rendering|wrap|wrap-mode|wrap-style|emphasis.*|underline-.*|decoration-skip-ink|combine-upright|orientation|spacing-trim|autospace)|white-space(?:-collapse)?|word-(?:break|spacing)|overflow-wrap|hyphens|hyphenate-.+|visibility|list-style.*|quotes|direction|writing-mode|tab-size|border-collapse|border-spacing|caption-side|empty-cells|image-rendering|paint-order|-webkit-text-(?:fill-color|stroke.*)|fill.*|stroke.*)$/;
const IGNORE = /^(?:(?:min-|max-)?(?:inline|block)-size|(?:margin|padding|border|inset|scroll|overflow|overscroll-behavior|contain-intrinsic)(?:-.+)?-?(?:inline|block)(?:-.+)?|border-(?:start|end)-.+|contain-intrinsic-.+|scroll.*|overscroll.*|animation.*|transition.*|view-(?:transition|timeline).*|timeline.*|anchor-.*|position-(?:anchor|area|try.*|visibility)|cursor|pointer-events|user-select|-webkit-user-.+|will-change|content-visibility|contain|container.*|orphans|widows|break-.+|caret.*|touch-action|app-region|interactivity|interpolate-size|reading-.+|perspective-origin|speak|appearance|row-rule-.+|-webkit-border-image|-webkit-(?:border-(?:horizontal|vertical)-spacing|tap-highlight-color|locale|print-color-adjust|font-smoothing|rtl-ordering|user-modify|nbsp-mode|line-break|hyphens|perspective.*|transform-origin.*|app-region)|content|zoom|resize|width|height|top|left|right|bottom|transform-origin|field-sizing|dynamic-range-limit|math-.+|ruby-.+|x|y|r|rx|ry|cx|cy|d|shape-(?!outside).+|clip-rule|flood-.+|lighting-color|stop-.+|marker.*|mask-type|vector-effect|text-anchor|dominant-baseline|alignment-baseline|baseline-.+|color-(?:interpolation.*|rendering)|buffered-rendering|shape-rendering|object-view-box|offset.*|text-size-adjust|-webkit-text-size-adjust)$/;
const URLS = /url\((?:"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)'|([^)"']*))\)/g;
// 메시지의 뼈대. 이 태그들만 화면에서 잰 크기로 고정하고, 안쪽은 원래 지정한 크기(자동 · % · 1fr)로 옮긴다.
// 안쪽까지 고정하면 붙인 곳에 글꼴이 없을 때 상태창처럼 칸이 좁은 글이 줄바꿈되고 잘린다.
const FIXED = '.mes,.mes_block,.mes_text,.ttk-tr,.ttk-tr-text,#chat,#sheld';
// 코드에서는 본문의 폭도 고정하지 않는다. 화면이 좁으면 틀은 통째로 줄이고, 본문은 원래 글자 크기로 줄만 다시 나눈다.
const FIXED_CODE = '.mes,.mes_block,#chat,#sheld', FLUID = '.mes_text,.ttk-tr';
const fitScale = w => `min(1,tan(atan2(100cqw,${w}px)))`, fitBack = w => `max(1,tan(atan2(${w}px,100cqw)))`;
const SIZES = ['width', 'height', 'top', 'left', 'right', 'bottom', 'margin-top', 'margin-right', 'margin-bottom', 'margin-left', 'grid-template-columns', 'grid-template-rows', 'transform-origin'];
// 코드를 붙인 사이트가 태그 이름으로 거는 규칙(사진 여백, 문단 간격, 표 테두리 등)을 막는다.
// 바꿔도 모양이 같은 태그는 div·span으로 옮기고, 바꿀 수 없는 사진과 표는 기본값과 같아도 적는다.
const KEEP_TAG = /^(?:div|span|img|br|table|thead|tbody|tfoot|tr|td|th|caption|colgroup|col|ruby|rt|rp|rb|rtc|wbr|canvas)$/;
const HELD_TAG = /^(?:img|table|thead|tbody|tfoot|tr|td|th|caption|colgroup|col|rt)$/;
const HELD = /^(?:display|float|clear|position|opacity|box-sizing|box-shadow|vertical-align|table-layout|object-fit|object-position|filter|transform|aspect-ratio|(?:min|max)-(?:width|height)|(?:margin|padding)-(?:top|right|bottom|left)|border-(?:top|right|bottom|left)-(?:style|width)|border-(?:top|bottom)-(?:left|right)-radius|border-collapse|border-spacing|background-(?:color|image)|color|font-(?:family|size|style|weight)|letter-spacing|line-height|text-(?:align|indent|transform|decoration-line)|white-space(?:-collapse)?|word-break|overflow-wrap)$/;
const HELD_IMG = /^(?!color|font|letter|line|text|white|word|overflow-wrap|border-(?:collapse|spacing)|table)/;

class Inliner {
    constructor(doc, { code, art, width = 0 }) {
        this.fixed = code ? FIXED_CODE : FIXED; this.width = width;
        this.doc = doc; this.win = doc.defaultView; this.code = code; this.art = art;
        this.out = document.implementation.createHTMLDocument(''); this.defaults = new Map(); this.urls = new Set();
        this.blank = doc.createElement('iframe'); this.blank.style.cssText = 'position:absolute!important;width:300px!important;height:100px!important;visibility:hidden!important'; doc.body.append(this.blank);
        const b = this.blank.contentDocument; b.open(); b.write('<!doctype html><body></body>'); b.close();
    }
    done() { this.blank.remove(); }
    /** 화면에서 잰 값이 아니라 스타일에 적힌 크기를 모은다. 보이지 않는 태그의 계산값은 auto나 %로 남는 것을 쓴다. */
    measure(sheld) {
        this.sizes = new Map(); const boxed = new Set(), all = [...sheld.querySelectorAll('*')].filter(e => e.namespaceURI !== SVG && !e.matches(this.fixed));
        const keep = (el, k, get) => { const m = this.sizes.get(el) || {}; m[k] = Object.fromEntries(SIZES.map(p => [p, get(p)])); this.sizes.set(el, m); };
        // 컨테이너 쿼리 안쪽은 숨기면 다른 규칙이 걸린다. 숨기지 않고도 읽을 수 있는 브라우저에서만 따로 읽는다.
        for (const e of [sheld, ...sheld.querySelectorAll('*')]) if (boxed.has(e.parentElement) || !/^(?:normal)?$/.test(this.win.getComputedStyle(e.parentElement).containerType || '')) boxed.add(e);
        for (const e of all) if (boxed.has(e) && e.computedStyleMap) { const m = e.computedStyleMap(); keep(e, 'self', p => m.get(p)?.toString() || ''); }
        const was = sheld.getAttribute('style'); sheld.style.setProperty('display', 'none', 'important');
        try {
            for (const e of sheld.querySelectorAll('*')) {
                if (boxed.has(e) || e.namespaceURI === SVG) continue;
                for (const k of e.matches(this.fixed) ? ['::before', '::after'] : ['self', '::before', '::after']) { const cs = this.win.getComputedStyle(e, k === 'self' ? null : k); if (k === 'self' || !/^(?:none|normal|)$/.test(cs.content)) keep(e, k, p => cs.getPropertyValue(p)); }
            }
        } finally { if (was === null) sheld.removeAttribute('style'); else sheld.setAttribute('style', was); }
    }
    /** 아무 스타일도 없을 때 그 태그의 모양 */
    plain(tag) {
        if (!this.defaults.has(tag)) {
            const d = this.blank.contentDocument, e = d.createElement(tag), map = new Map(); d.body.append(e);
            const cs = d.defaultView.getComputedStyle(e); for (const p of cs) map.set(p, cs.getPropertyValue(p));
            e.remove(); this.defaults.set(tag, map);
        }
        return this.defaults.get(tag);
    }
    /** @param size 스타일에 적힌 크기. 없으면 화면에서 잰 크기로 고정한다. */
    css(cs, tag, parent, box, grows, size) {
        const plain = this.plain(tag), held = this.code && HELD_TAG.test(tag) ? p => HELD.test(p) && (tag !== 'img' || HELD_IMG.test(p)) : () => false, out = [], has = k => { const v = cs.getPropertyValue(k); return v && v !== 'none'; };
        // 쓰이지 않는 색(선이 없는 테두리의 색 등)은 적지 않는다
        const idle = p => { const m = /^border-(top|right|bottom|left)-color$/.exec(p); return m ? !has(`border-${m[1]}-style`) : p === 'outline-color' ? !has('outline-style') : p === 'column-rule-color' ? !has('column-rule-style') : p === 'text-decoration-color' ? !has('text-decoration-line') : p === 'text-emphasis-color' ? !has('text-emphasis-style') : /^(?:fill|stroke)/.test(p) && tag !== 'svg'; };
        for (const p of cs) {
            // 테마 변수(--…)는 이미 계산된 값에 들어 있다. 그대로 옮기면 같은 그림이 태그마다 복사된다.
            if (p.startsWith('--') || IGNORE.test(p) || idle(p)) continue;
            if (size && p.startsWith('grid-template-') && size[p] !== undefined) continue;
            let v = size?.[p] === 'auto' ? 'auto' : cs.getPropertyValue(p);
            const ref = INHERIT.test(p) ? (parent ? parent.getPropertyValue(p) : null) : plain.get(p);
            // 태그 자체가 바꾸는 상속 값(제목의 굵기 등)은 부모와 같아도 적어야 한다
            if (v === ref && !(INHERIT.test(p) && this.tagSets(tag, p)) && !held(p) && !(v === '0px' && /^border-(?:top|right|bottom|left)-width$/.test(p) && has(p.replace('width', 'style')))) continue; // 선 모양만 있고 굵기가 0인 변은 적지 않으면 3px로 되살아난다
            if (v.includes('url(')) v = this.noteUrls(v, p);
            if (v) out.push(`${p}:${v}`);
        }
        // 모든 태그의 크기 계산 방식을 바꾸는 사이트가 많다. 안쪽 여백이나 선이 있으면 기본값도 적는다.
        if (this.code && !HELD_TAG.test(tag) && cs.boxSizing === 'content-box' && ['top', 'right', 'bottom', 'left'].some(k => cs.getPropertyValue(`padding-${k}`) !== '0px' || cs.getPropertyValue(`border-${k}-width`) !== '0px')) out.push('box-sizing:content-box');
        // 테두리 그림은 네 변의 굵기를 모두 적어야 없는 변까지 번지지 않는다
        if (has('border-image-source')) for (const k of ['top', 'right', 'bottom', 'left']) { const none = !has(`border-${k}-style`); out.push(`border-${k}-width:${none ? '0px' : cs.getPropertyValue(`border-${k}-width`)}`); }
        const pos = cs.position, inline = cs.display === 'inline', px = v => /px$/.test(v), turned = ['transform', 'rotate', 'scale'].some(k => cs[k] && cs[k] !== 'none');
        if (size) {
            const put = k => { if (size[k] && size[k] !== 'auto' && size[k] !== 'none') out.push(`${k}:${size[k]}`); };
            if (pos !== 'static') ['top', 'left', 'right', 'bottom'].forEach(put);
            if (!inline) { put('width'); put('height'); }
            if (this.code && HELD_TAG.test(tag)) for (const k of ['width', 'height']) if (size[k] === 'auto') out.push(`${k}:auto`);
            put('grid-template-columns'); put('grid-template-rows'); if (turned) put('transform-origin');
            return out.join(';');
        }
        // 위아래를 꽉 채운 배경판은 높이 대신 양 끝을 적어, 본문이 길어지면 함께 늘어나게 한다
        const spans = this.code && tag !== 'img' && pos === 'absolute' && [cs.top, cs.bottom].every(v => px(v) && Math.abs(parseFloat(v)) <= 40);
        if (spans) out.push(`bottom:${cs.bottom}`);
        if (pos === 'absolute' || pos === 'fixed') { for (const k of ['top', 'left']) if (px(cs[k])) out.push(`${k}:${cs[k]}`); }
        else if (pos === 'relative' || pos === 'sticky') for (const k of ['top', 'left']) if (px(cs[k]) && cs[k] !== '0px') out.push(`${k}:${cs[k]}`);
        if (box && !inline) {
            if (px(cs.width)) out.push(`width:${cs.width}`);
            if (px(cs.height) && !spans) out.push(`${grows && this.code ? 'min-height' : 'height'}:${cs.height}`);
        }
        if (turned) out.push(`transform-origin:${cs.transformOrigin}`);
        if (this.code && /px/.test(cs.gridTemplateRows)) out.push(`grid-template-rows:${cs.gridTemplateRows.replace(/(?<![\w.(])([\d.]+px)/g, 'minmax($1,auto)')}`);
        // 사진 크기는 !important로 거는 사이트가 많아 같은 세기로 적는다
        return this.code && tag === 'img' ? out.map(d => `${d}!important`).join(';') : out.join(';');
    }
    tagSets(tag, p) {
        const key = `*${tag}`; if (!this.defaults.has(key)) { const a = this.plain(tag), b = this.plain('div'); this.defaults.set(key, new Set([...a].filter(([k, v]) => INHERIT.test(k) && b.get(k) !== v).map(([k]) => k))); }
        return this.defaults.get(key).has(p);
    }
    noteUrls(v) {
        let drop = false;
        const s = v.replace(URLS, (all, a, b, c) => {
            const u = (a ?? b ?? c ?? '').replace(/\\(.)/g, '$1');
            if (/^#|#[\w-]+$/.test(u) && !/^data:/.test(u)) return `url(#${u.split('#').pop()})`;
            if (this.code && !this.art) { drop = true; return 'none'; }
            this.urls.add(u); return `url("${u}")`;
        });
        return drop ? '' : s;
    }
    text(content, host) {
        let s = ''; for (const m of content.matchAll(/"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)'|attr\(\s*([\w-]+)[^)]*\)/g)) s += m[3] ? host.getAttribute(m[3]) || '' : (m[1] ?? m[2]).replace(/\\([0-9a-f]{1,6})\s?/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/\\(.)/g, '$1');
        return s;
    }
    pseudo(el, which, hostCs) {
        const cs = this.win.getComputedStyle(el, which), c = cs.content;
        if (!c || c === 'none' || c === 'normal' || cs.display === 'none') return null;
        const n = this.out.createElement('span'); n.setAttribute('style', this.css(cs, 'span', hostCs, true, false, cs.position === 'fixed' ? null : this.sizes.get(el)?.[which]));
        n.textContent = this.text(c, el);
        const u = /url\("([^"]+)"\)/.exec(c); if (u) { const i = this.out.createElement('img'); i.setAttribute('src', u[1]); i.alt = ''; if (this.code) i.setAttribute('style', 'display:inline!important;margin:0!important;padding:0!important;border:0!important;border-radius:0!important;box-shadow:none!important;max-width:none!important;vertical-align:baseline!important'); this.urls.add(u[1]); n.append(i); }
        return n;
    }
    walk(el, parentCs) {
        const cs = this.win.getComputedStyle(el);
        if (cs.display === 'none') return null;
        const name = el.localName;
        if (el.namespaceURI === SVG) { const s = this.out.importNode(el, true); if (el.querySelector('filter[id]')) s.setAttribute('style', 'position:absolute;width:0;height:0'); else s.setAttribute('style', this.css(cs, 'span', parentCs, true)); return s; }
        // 단추·링크·꺼내기 칸은 눌리지 않는 글자로 옮긴다
        const tag = ['button', 'label', 'a', 'q', 'summary', 'details', 'iframe', 'video', 'audio', 'font'].includes(name) || name.includes('-') || (this.code && !KEEP_TAG.test(name)) ? (cs.display.startsWith('inline') ? 'span' : 'div') : name;
        const n = this.out.createElement(tag);
        if (tag === 'img') {
            const src = el.currentSrc || el.src; if (!src) return null;
            n.setAttribute('src', src); n.setAttribute('alt', el.alt || ''); this.urls.add(src);
            n.dataset.w = String(Math.ceil(el.clientWidth || 0)); n.dataset.h = String(Math.ceil(el.clientHeight || 0));
        }
        if (['td', 'th'].includes(tag)) for (const a of ['colspan', 'rowspan']) if (el.hasAttribute(a)) n.setAttribute(a, el.getAttribute(a));
        const size = tag === 'img' || cs.position === 'fixed' ? null : this.sizes.get(el)?.self;
        let style = this.css(cs, tag, parentCs, true, el.matches(this.fixed), size);
        if (this.code && el.id === 'sheld') style += `;zoom:${fitScale(this.width)}`;
        if (this.code && el.matches(FLUID) && !el.parentElement.closest(FLUID) && /^auto$|%/.test(size?.width || '')) {
            style += `;zoom:${fitBack(this.width)}`;
            // 바깥 여백은 틀과 함께 줄인다. 계산식을 못 읽는 곳을 위해 원래 값 뒤에 덧붙인다.
            for (const k of ['padding', 'margin']) for (const d of ['top', 'right', 'bottom', 'left']) { const v = cs.getPropertyValue(`${k}-${d}`); if (/px$/.test(v) && v !== '0px' && size[`${k}-${d}`] !== 'auto') style += `;${k}-${d}:calc(${v}*${fitScale(this.width)})`; }
        }
        // 단추는 너비가 글자에 맞춰지고 글자가 세로 가운데에 온다. 다른 태그로 옮기면 사라지는 성질이라 적어 준다.
        if (name === 'button') { if (size?.width === 'auto' && !/flex|grid/.test(parentCs?.display || '')) style += ';width:fit-content'; if (/^(?:inline-)?block$/.test(cs.display)) style += ';align-content:center'; }
        n.setAttribute('style', style);
        if (tag === 'img' || tag === 'br' || tag === 'hr') return n;
        const before = this.pseudo(el, '::before', cs); if (before) n.append(before);
        if (name === 'p') { // 첫 글자는 기울임 같은 안쪽 태그에 들어 있을 수 있다
            const first = this.win.getComputedStyle(el, '::first-letter'); this.lead = null;
            if (first.fontSize !== cs.fontSize || first.float !== 'none') { const w = this.doc.createTreeWalker(el, NodeFilter.SHOW_TEXT); let t; while ((t = w.nextNode())) if (t.nodeValue.trim()) { this.lead = { node: t, css: first }; break; } }
        }
        for (const c of el.childNodes) {
            if (c.nodeType === 3) {
                let t = c.nodeValue;
                if (this.lead?.node === c) { const at = t.search(/\S/), ch = [...t.slice(at)][0], s = this.out.createElement('span'); s.setAttribute('style', this.css(this.lead.css, 'span', cs, false)); s.textContent = ch; n.append(s); t = t.slice(at + ch.length); this.lead = null; }
                n.append(this.out.createTextNode(t));
            } else if (c.nodeType === 1) { const k = this.walk(c, cs); if (k) n.append(k); }
        }
        const after = this.pseudo(el, '::after', cs); if (after) n.append(after);
        return n;
    }
}

const readData = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(r.error); r.readAsDataURL(blob); });
async function toData(url) {
    if (/^data:/.test(url)) return url;
    const r = await fetch(url, /^blob:/.test(url) || new URL(url, location.href).origin === location.origin ? {} : { credentials: 'omit' }); if (!r.ok) throw Error(String(r.status));
    return readData(await r.blob());
}
/** 사진은 화면 크기의 두 배까지만 남긴다(원본은 수 MB일 수 있다). */
async function photoData(url, w, h) {
    const data = await toData(url); if (!w || !h || /^data:image\/(?:svg|gif)/.test(data)) return data;
    const img = new Image(); img.src = data; await img.decode();
    const k = Math.max(w * 2 / img.naturalWidth, h * 2 / img.naturalHeight); if (k >= 1 && data.length < 300000) return data;
    const c = document.createElement('canvas'), s = Math.min(1, k); c.width = Math.max(1, Math.round(img.naturalWidth * s)); c.height = Math.max(1, Math.round(img.naturalHeight * s));
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const png = /^data:image\/(?:png|webp|avif)/.test(data), alpha = png && c.getContext('2d').getImageData(0, 0, c.width, c.height).data.some((v, i) => i % 4 === 3 && v < 250);
    return alpha ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', .88);
}

/** 화면에 그린 발췌를 style이 새겨진 요소로 바꾼다. @returns {{root:Element, width:number, height:number, lost:number}} */
export async function inlineFrame(frame, { code = false, art = true, only = null } = {}) {
    const doc = frame.contentDocument, win = doc.defaultView, sheld = doc.getElementById('sheld'), chat = doc.getElementById('chat');
    const all = [...chat.querySelectorAll(':scope > .mes')], hide = only ? all.filter((_, i) => !only.includes(i)) : [];
    hide.forEach(m => { m.style.setProperty('display', 'none', 'important'); });
    const box = chat.getBoundingClientRect(), work = new Inliner(doc, { code, art, width: Math.ceil(box.width) });
    try {
        const root = work.out.createElement('div'), bodyCs = win.getComputedStyle(doc.body), htmlCs = win.getComputedStyle(doc.documentElement);
        const paint = [bodyCs, htmlCs].find(c => c.backgroundImage !== 'none' || !/^(?:transparent|rgba\(\d+, \d+, \d+, 0\))$/.test(c.backgroundColor));
        const tint = htmlCs.getPropertyValue('--ttk-bg').trim() || htmlCs.getPropertyValue('--SmartThemeBlurTintColor').trim() || '#222';
        root.setAttribute('style', `position:relative;box-sizing:border-box;width:${Math.ceil(box.width)}px;${code ? `width:min(${Math.ceil(box.width)}px,100vw);max-width:100%;container-type:inline-size;overflow-x:auto;margin:0 auto;-webkit-text-size-adjust:100%;text-size-adjust:100%;` : `height:${Math.ceil(box.height)}px;overflow:hidden;`}background-color:${paint && !/rgba\(.*, 0\)|transparent/.test(paint.backgroundColor) ? paint.backgroundColor : tint};${paint && paint.backgroundImage !== 'none' ? `background-image:${work.noteUrls(paint.backgroundImage)};background-size:${paint.backgroundSize};background-repeat:${paint.backgroundRepeat};` : ''}`);
        work.measure(sheld); root.append(work.walk(sheld, null));
        const map = new Map(); let lost = 0;
        const photos = [...root.querySelectorAll('img')];
        await Promise.all(photos.map(async i => {
            const src = i.getAttribute('src');
            try { i.setAttribute('src', await photoData(src, +i.dataset.w, +i.dataset.h)); } catch { lost++; if (!code || !/^https?:/.test(src)) i.removeAttribute('src'); }
            i.removeAttribute('data-w'); i.removeAttribute('data-h');
        }));
        const styled = [...root.querySelectorAll('[style*="url("]'), root].filter(n => n.getAttribute('style').includes('url('));
        const need = new Set(); for (const n of styled) for (const m of n.getAttribute('style').matchAll(URLS)) { const u = (m[1] ?? m[2] ?? m[3]).replace(/\\(.)/g, '$1'); if (!/^#|^data:/.test(u)) need.add(u); }
        await Promise.all([...need].map(async u => { try { map.set(u, await toData(u)); } catch { lost++; map.set(u, 'data:,'); } }));
        for (const n of styled) n.setAttribute('style', n.getAttribute('style').replace(URLS, (all_, a, b, c) => { const u = (a ?? b ?? c).replace(/\\(.)/g, '$1'); return map.has(u) ? `url("${map.get(u)}")` : all_; }));
        if (code) shareImages(root);
        return { root, width: Math.ceil(box.width), height: Math.ceil(box.height), lost };
    } finally { work.done(); hide.forEach(m => m.style.removeProperty('display')); }
}

/** 같은 그림이 여러 번 들어가 코드가 아주 커질 때만(창 24개가 있는 어드벤트 하우스 등) 맨 바깥 태그에 한 번 적고 나눠 쓴다. */
function shareImages(root) {
    const count = new Map(), nodes = [...root.querySelectorAll('[style*="data:"]')];
    for (const n of nodes) for (const [all] of n.getAttribute('style').matchAll(URLS)) if (all.length > 2000) count.set(all, (count.get(all) || 0) + 1);
    const again = [...count].filter(([, n]) => n > 1); if (again.reduce((s, [u, n]) => s + u.length * (n - 1), 0) < 300000) return;
    const names = new Map(again.map(([u], i) => [u, `--dk${i + 1}`]));
    for (const n of nodes) n.setAttribute('style', n.getAttribute('style').replace(URLS, all => names.has(all) ? `var(${names.get(all)})` : all));
    root.setAttribute('style', `${root.getAttribute('style')}${[...names].map(([u, k]) => `${k}:${u}`).join(';')}`);
}

// ---- 3. 글꼴 ----
const bare = f => String(f).trim().replace(/^["']|["']$/g, '').toLowerCase(), sheets = new Map();
const range = r => String(r || '').replace(/\s+/g, '').toUpperCase().replace(/^U\+0-10FFFF$/, '').replace(/(U\+|-)0+(?=[0-9A-F])/g, '$1');
async function rulesOf(sheet) {
    try { return { rules: [...sheet.cssRules], base: sheet.href || document.baseURI, link: sheet.href }; }
    catch {
        const href = sheet.href; if (!href) return { rules: [], base: '' };
        if (!sheets.has(href)) sheets.set(href, fetch(href, { credentials: 'omit' }).then(r => r.ok ? r.text() : '').then(t => { const s = new CSSStyleSheet(); s.replaceSync(t); return [...s.cssRules]; }).catch(() => []));
        return { rules: await sheets.get(href), base: href, link: href };
    }
}
async function faceRules(doc) {
    const out = [], visit = async sheet => {
        const { rules, base, link } = await rulesOf(sheet);
        for (const r of rules) {
            if (r.type === 3 && r.styleSheet) await visit(r.styleSheet);
            else if (r.type === 5) out.push({ family: bare(r.style.getPropertyValue('font-family')), weight: r.style.getPropertyValue('font-weight') || '400', style: r.style.getPropertyValue('font-style') || 'normal', range: range(r.style.getPropertyValue('unicode-range')), raw: r.style.getPropertyValue('unicode-range'), src: r.style.getPropertyValue('src'), base, link });
        }
    };
    for (const s of doc.styleSheets) if (!s.disabled) await visit(s);
    return out;
}
const weightOf = w => String(w).replace(/\bnormal\b/g, '400').replace(/\bbold\b/g, '700');
/** 화면이 실제로 불러 쓴 글꼴 조각만 고른다. */
async function usedFaces(doc) {
    const rules = await faceRules(doc), out = new Set();
    for (const f of doc.fonts || []) {
        if (f.status !== 'loaded') continue;
        const hit = rules.filter(r => r.family === bare(f.family) && weightOf(r.weight) === weightOf(f.weight) && r.style === f.style && r.range === range(f.unicodeRange)).pop();
        if (hit) out.add(hit);
    }
    return [...out];
}
const srcUrl = f => { const all = [...f.src.matchAll(URLS)].map(m => m[1] ?? m[2] ?? m[3]); const u = all.find(x => /woff2/i.test(x)) || all[0]; return u ? (/^(?:data|blob):/.test(u) ? u : new URL(u, f.base).href) : ''; };
const FONT_CAP = 14 * 1024 * 1024;
async function embedFonts(doc) {
    let size = 0, lost = 0; const css = [];
    for (const f of await usedFaces(doc)) {
        const u = srcUrl(f); if (!u) continue;
        try { const data = await toData(u); size += data.length; if (size > FONT_CAP) { lost++; continue; } css.push(`@font-face{font-family:"${f.family}";font-weight:${f.weight};font-style:${f.style};${f.raw ? `unicode-range:${f.raw};` : ''}src:url("${data}")}`); } catch { lost++; }
    }
    return { css: css.join('\n'), lost };
}
/** 코드용: 글꼴 파일을 넣지 않고 공개 주소만 불러온다. */
async function linkFonts(doc) {
    const links = new Set(), faces = [];
    for (const f of await usedFaces(doc)) { if (f.link && /^https:/.test(f.link) && new URL(f.link).origin !== location.origin) links.add(f.link); else { const u = srcUrl(f); if (/^https:/.test(u) && new URL(u).origin !== location.origin) faces.push(`@font-face{font-family:"${f.family}";font-weight:${f.weight};font-style:${f.style};${f.raw ? `unicode-range:${f.raw};` : ''}src:url("${u}")}`); } }
    return [...[...links].map(l => `@import url("${l}");`), ...faces].join('\n');
}

// ---- 4. 결과 ----
export async function toCode(frame, { art = true } = {}) {
    const { root, lost } = await inlineFrame(frame, { code: true, art }), fonts = await linkFonts(frame.contentDocument);
    return { html: `${fonts ? `<style>${fonts.replace(/</g, '\\3c ')}</style>\n` : ''}${root.outerHTML}`, lost };
}
const AREA = 16000000, SIDE = 16000; // 아이폰 캔버스 한도(약 1,677만 화소)보다 조금 작게
/** 긴 발췌는 메시지 사이에서 나눠 여러 장으로 만든다. @returns {{blobs:Blob[], lost:number}} */
export async function toImages(frame, { scale = 2, onStep } = {}) {
    const doc = frame.contentDocument, mes = [...doc.querySelectorAll('#chat > .mes')], width = Math.ceil(doc.getElementById('chat').getBoundingClientRect().width);
    const max = Math.min(SIDE / scale, AREA / (width * scale * scale)), groups = [[]]; let sum = 28;
    mes.forEach((m, i) => { const h = m.getBoundingClientRect().height + 20; if (groups.at(-1).length && sum + h > max) { groups.push([]); sum = 28; } groups.at(-1).push(i); sum += h; });
    const fonts = await embedFonts(doc), blobs = []; let lost = fonts.lost;
    for (const only of groups) {
        onStep?.(blobs.length + 1, groups.length);
        const part = await inlineFrame(frame, { only: groups.length > 1 ? only : null }); lost += part.lost;
        blobs.push(await paint(part, fonts.css, scale));
    }
    return { blobs, lost };
}
async function paint({ root, width, height }, fontCss, scale) {
    const k = Math.min(scale, SIDE / height, Math.sqrt(AREA / (width * height)));
    if (k < .5) throw Error('메시지 하나가 너무 길어 이미지로 만들 수 없습니다. 코드로 저장해 주세요.');
    const body = new XMLSerializer().serializeToString(root).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '');
    // WebKit은 SVG를 키워 그릴 때 그림자를 함께 키우지 못해 딱딱하게 나온다. 처음부터 큰 크기로 배치(zoom)해서 그린다.
    const wk = isWebKit(), z = wk ? k : 1, w = Math.round(width * z), h = Math.round(height * z);
    const svg = `<svg xmlns="${SVG}" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><foreignObject x="0" y="0" width="${w}" height="${h}"><div xmlns="${XHTML}"${wk ? ` style="zoom:${z}"` : ''}><style>${fontCss.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</style>${body}</div></foreignObject></svg>`;
    const img = new Image(); img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    await new Promise((ok, no) => { img.onload = ok; img.onerror = () => no(Error('이미지로 그리지 못했습니다.')); });
    const c = document.createElement('canvas'); c.width = Math.round(width * k); c.height = Math.round(height * k); const g = c.getContext('2d');
    for (let n = isWebKit() ? 4 : 1; n > 0; n--) { g.clearRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height); if (n > 1) await sleep(250); }
    const blob = await new Promise((ok, no) => { try { c.toBlob(ok, 'image/png'); } catch (e) { no(e); } }); c.width = c.height = 0;
    if (!blob) throw Error('이미지를 저장하지 못했습니다.'); return blob;
}
