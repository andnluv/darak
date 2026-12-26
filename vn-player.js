/** DARAK — 전체 화면으로 보기 (v1.27.0). 고른 메시지부터 대사를 한 토막씩 넘겨 봅니다.
 *
 * 화면에 그려진 글(번역을 켰으면 번역문)을 읽어 나눌 뿐, 채팅은 바꾸지 않습니다. 메시지에 든 그림은 장면을 가득 채우는 한 컷으로 보여 줍니다.
 */
import { setArt, setFace, VN_PARTNER } from './vn-stage.js';

const SPEED = 26, AUTO_BASE = 1100, AUTO_CHAR = 62, LIMIT = 150;
/** 대사창에 들어가는 글자 수. 창 높이는 고정이고(늘었다 줄면 장면과 인물 크기가 따라 흔들린다) 글을 그만큼씩 나눈다. 글꼴마다 폭이 달라서, 이 메시지의 글을 실제 글꼴로 재어 정한다. */
function roomOf(box, text, sample) {
    const c = getComputedStyle(text), b = getComputedStyle(box), em = parseFloat(c.fontSize) || 16, line = parseFloat(c.lineHeight) || em * 1.7;
    const wide = box.clientWidth - parseFloat(b.paddingLeft) - parseFloat(b.paddingRight), high = box.clientHeight - parseFloat(b.paddingTop) - parseFloat(b.paddingBottom) - 4, rows = Math.max(1, Math.floor((high + 1) / line)); // 4: .ttk-vn-text의 max-height
    const probe = text.cloneNode(false); probe.style.cssText = `position:absolute;visibility:hidden;left:0;top:0;width:${wide}px;max-height:none;height:auto;overflow:visible`; box.append(probe);
    const tall = t => { probe.textContent = t; return probe.scrollHeight; };
    // 가장 긴 줄 수가 창에 맞는 만큼까지 늘려 본다
    const words = sample.slice(0, 1200).split(/\s+/).filter(Boolean); let limit = 24;
    if (words.length > 3 && wide > 0) { const full = words.join(' '), per = full.length / Math.max(1, Math.round(tall(full) / line)); limit = Math.floor(per * rows * (rows > 2 ? .97 : .9)); }
    else limit = Math.floor(Math.floor(wide / em) * rows * .92);
    return { limit: Math.max(24, Math.min(LIMIT, limit || LIMIT)), fits: t => tall(t) <= high + 1, done: () => probe.remove() };
}
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };
const SAY = /^[“"「『]/, QUOTE = /(“[^”]*”|「[^」]*」|『[^』]*』|"[^"]*")/;
const ENDS = /[.!?…。！？~♪:：—][”"」』’')\]]*$/;
// 따옴표 뒤에 띄어 쓰고도 앞말을 받는 말(“…” 하고, “…” 라며). 띄어 쓰지 않고 붙은 말은 모두 같은 문장이다. 영어는 소문자로 이어지면 같은 문장이다.
const CARRY = /^(?:(?:이?라(?:고|며|면서|는|던)|하(?:고|며|는|면서|더니|자)|고|며|면서)(?=[\s,.…]|$)|[,.、a-z])/;
const ABBR = /(?:^|[\s(“"])(?:Mr|Mrs|Ms|Dr|St|Jr|Sr|vs|etc|No|[A-Z])\.$/;
/** 글을 문장으로 나눈다. 소수점, Mr. 같은 줄임말, 문장 속 따옴표 안에서는 끊지 않는다. */
function sentences(text) {
    const out = []; let from = 0, open = '';
    for (let i = 0; i < text.length; i++) {
        const c = text[i];
        if (open) { if (c === open) open = ''; } else if ('“「『'.includes(c)) open = '”」』'['“「『'.indexOf(c)]; else if (c === '"') open = '"';
        const end = i + 1 === text.length || text[i + 1] === ' ';
        if (!end || open || !/[.!?…。！？][”"」』’')\]]*$/.test(text.slice(Math.max(from, i - 5), i + 1)) || ABBR.test(text.slice(from, i + 1))) continue;
        out.push(text.slice(from, i + 1).trim()); from = i + 1;
    }
    const rest = text.slice(from).trim(); if (rest) out.push(rest); return out;
}
/** 한 창에 안 들어가는 문장: 쉼표나 이어 주는 말 뒤처럼 숨 쉴 자리에서, 앞뒤 길이가 비슷하게 끊는다. */
function breathe(text, limit) {
    if (text.length <= limit) return [text];
    const parts = Math.ceil(text.length / (limit * .94)), want = text.length / parts, low = Math.max(1, text.length - limit * (parts - 1)); let best = -1, score = Infinity, quoted = false;
    for (let i = 0; i < Math.min(limit + 1, text.length); i++) {
        if (/[“”「」『』"]/.test(text[i])) quoted = text[i] === '"' ? !quoted : /[“「『]/.test(text[i]);
        if (text[i] !== ' ' || i < low * .7) continue; const head = text.slice(0, i);
        const cost = Math.abs(i - want) / limit + (/[.!?…。！？][”"」』’')]*$/.test(head) ? -.35 : /[,、;:—][”"」』’')]*$/.test(head) ? -.25 : /(?:[고며면서자니]|지만|는데|은데|던데|거나|도록|려고)$/.test(head) ? -.12 : .12) + (quoted ? .1 : 0);
        if (cost < score) { score = cost; best = i; }
    }
    if (best < 0) best = limit; // 띄어쓰기가 없는 글
    return [text.slice(0, best).trim(), ...breathe(text.slice(best).trim(), limit)];
}
/** 문장들을 창 하나씩에 고르게 담는다. 마지막 창에 짧은 문장 하나만 남지 않게 한다. */
function pack(list, limit) {
    const bits = list.flatMap(x => breathe(x, limit)), n = bits.length, size = (a, b) => bits.slice(a, b).join(' ').length, total = size(0, n);
    if (total <= limit) return total ? [bits.join(' ')] : [];
    const goal = total / Math.ceil(total / limit), cost = Array(n + 1).fill(Infinity), back = []; cost[0] = 0;
    for (let b = 1; b <= n; b++) for (let a = b - 1; a >= 0; a--) { const len = size(a, b); if (len > limit) break; const v = cost[a] + ((len - goal) / limit) ** 2 + .06; if (v < cost[b]) { cost[b] = v; back[b] = a; } }
    const out = []; for (let b = n; b > 0; b = back[b]) out.unshift(bits.slice(back[b], b).join(' ')); return out;
}
/** 긴 글을 창에 담을 토막으로. 홀로 선 대사는 따로 보여 주고, 문장 속에 낀 대사(그는 “…” 하고 웃었다)는 그 문장과 함께 둔다. @returns {{text:string, say:boolean}[]} */
export function cutText(text, limit = LIMIT) {
    const parts = String(text || '').replace(/\s+/g, ' ').trim().split(QUOTE).filter(Boolean), out = []; let prose = '';
    const flush = () => { const t = prose.trim(); prose = ''; if (t) out.push(...pack(sentences(t), limit).map(x => ({ text: x, say: SAY.test(t) && !QUOTE.test(t) }))); };
    parts.forEach((part, i) => {
        const next = parts[i + 1] || '', alone = QUOTE.test(part) && (!prose.trim() || ENDS.test(prose.trim())) && !CARRY.test(next.trimStart()) && (!next || /^[\s“"「『*(—]/.test(next));
        if (!alone) { prose += part; return; }
        flush(); out.push(...pack(sentences(part.slice(1, -1).trim()), Math.max(12, limit - 2)).map((x, k, all) => ({ text: (k ? '' : part[0]) + x + (k === all.length - 1 ? part.at(-1) : ''), say: true })));
    });
    flush(); return out;
}
// 화면에서 숨긴 표기([이름], [날씨:비])는 글에서 빼고, 표정 표기는 토막에 달아 둔다.
const HIDDEN = '.ttk-ftag,.ttk-wtag', MARK = /\uE000([^\uE001]*)\uE001/;
const wordsOf = n => { if (n.nodeType === 3) return n.nodeValue; if (n.nodeType !== 1 || n.matches(HIDDEN)) return ''; if (n.matches('.ttk-etag')) return n.dataset.mood ? `\uE000${n.dataset.mood}\uE001` : ''; let t = ''; for (const c of n.childNodes) t += wordsOf(c); return t; };
const hostOf = mes => mes.querySelector('.ttk-tr-text') || mes.querySelector('.mes_text');
/** 메시지 하나를 토막으로. 상태창(코드·표)과 접힌 칸은 건너뛴다. */
export function cutMessage(mes, limit = LIMIT, fits = null) {
    const host = hostOf(mes), out = []; if (!host) return out;
    const cut = (t, n) => cutText(t, n).flatMap(b => !fits || n <= 24 || fits(b.text) ? [b] : cut(b.text, Math.max(24, Math.floor(Math.min(n, b.text.length) * .86))).map(x => ({ text: x.text, say: b.say })));
    const image = i => { const src = i.currentSrc || i.getAttribute('src'); if (src && !i.closest('.ttk-face') && (i.naturalWidth || 200) > 96) out.push({ cg: src }); };
    let mood = '';
    const walk = node => {
        let loose = ''; const flush = () => { loose.split(MARK).forEach((t, k) => { if (k % 2) mood = t; else for (const b of cut(t, limit)) { if (mood) { b.mood = mood; mood = ''; } out.push(b); } }); loose = ''; };
        for (const n of node.childNodes) {
            if (n.nodeType === 3) { loose += n.nodeValue; continue; } if (n.nodeType !== 1) continue;
            if (n.matches('pre,table,details,iframe,style,script,button,textarea,.ttk-face,.mes_edit_buttons')) { flush(); continue; }
            if (n.tagName === 'IMG') { flush(); image(n); continue; } if (n.tagName === 'BR') { flush(); continue; }
            if (n.matches('p,div,li,ul,ol,blockquote,section,article,h1,h2,h3,h4,h5,h6') || n.querySelector('img,br')) { flush(); walk(n); continue; }
            loose += wordsOf(n);
        }
        flush();
    };
    walk(host); if (host.matches('.ttk-tr-text')) mes.querySelectorAll('.mes_text img').forEach(image); mes.querySelectorAll('.mes_media_wrapper img,.mes_img_container img').forEach(image); return out;
}

let live = null;
export const closePlayer = () => live?.close();
/** @param {{from:number, scene:(id:number)=>object|null, save:(id:number)=>boolean, saved:(id:number)=>boolean, name:(id:number)=>string}} o */
export function openPlayer(o) {
    closePlayer(); const th = document.documentElement.dataset.ttkTheme, dot = th === 'dotsim' || th === 'lace', words = dot ? { skip: '넘김', auto: '자동', log: '기록', save: '저장', saved: '저장됨', exit: '나가기' } : { skip: 'SKIP', auto: 'AUTO', log: 'LOG', save: 'SAVE', saved: 'SAVED', exit: 'EXIT' };
    const d = el('dialog', 'ttk-vn'), view = el('div', 'ttk-vn-view'), scene = el('div', 'ttk-vn-scene'), mate = el('img', 'ttk-stage-art ttk-stage-mate'), art = el('img', 'ttk-stage-art'), cg = el('img', 'ttk-vn-cg'); art.alt = mate.alt = cg.alt = ''; cg.hidden = true;
    d.setAttribute('aria-label', '전체 화면으로 보기'); scene.append(mate, art, cg); view.append(scene, el('i', 'ttk-stage-rim'));
    const box = el('div', 'ttk-vn-box'), who = el('b', 'ttk-vn-name'), text = el('p', 'ttk-vn-text'), next = el('i', 'ttk-vn-next'), live2 = el('p', 'ttk-vn-sr'); live2.setAttribute('aria-live', 'polite'); text.setAttribute('aria-hidden', 'true'); box.append(who, text, live2, next);
    const side = el('div', 'ttk-vn-side'), face = el('div', 'ttk-stage-face'), role = el('span', 'ttk-stage-role'), no = el('span', 'ttk-stage-no'); side.append(no, face, role, el('i', 'ttk-stage-deco'));
    const bar = el('div', 'ttk-vn-bar'), log = el('div', 'ttk-vn-log'); log.hidden = true; const keys = {};
    for (const [k, label, aria] of [['skip', words.skip, '다음 메시지로'], ['auto', words.auto, '자동으로 넘기기'], ['log', words.log, '지나온 대사 보기'], ['save', words.save, '책갈피에 저장'], ['exit', words.exit, '전체 화면 닫기']]) { const b = el('button', '', label); b.type = 'button'; b.setAttribute('aria-label', aria); keys[k] = b; bar.append(b); }
    d.append(view, side, box, bar, log);
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, order = () => [...document.querySelectorAll('#chat .mes')].filter(m => m.getAttribute('is_system') !== 'true').map(m => Number(m.getAttribute('mesid'))).filter(n => n >= o.from);
    let id = null, bits = [], poses = null, scenes = null, at = -1, typing = null, wait = null, auto = false, ended = false; const seen = [];
    const stopTimers = () => { clearInterval(typing); typing = null; clearTimeout(wait); wait = null; };
    const settle = () => { stopTimers(); const b = bits[at]; if (b && !b.cg) text.textContent = b.text; next.hidden = false; if (auto && !ended) wait = setTimeout(() => step(1), AUTO_BASE + (b?.text?.length || 20) * AUTO_CHAR); };
    const pose = still => { const p = poses?.[at]; if (!p || !scenes) return; const was = art.dataset.k; setArt(art, p); if (!still && was && was !== art.dataset.k && !calm) art.animate?.([{ opacity: .25 }, { opacity: 1 }], { duration: 240, easing: 'ease-out' }); if (!VN_PARTNER.has(th)) setFace(face, p); };
    const dress = () => { const s = scenes = o.scene(id); if (!s) return; d.toggleAttribute('data-pair', !!s.mate); d.dataset.me = String(s.me); setArt(art, s.main); setArt(mate, s.mate); setFace(face, s.face); role.textContent = s.role; no.textContent = `No.${id}`; mark(o.saved(id)); };
    const enter = (n, last = false) => { id = n; const mes = document.querySelector(`#chat .mes[mesid="${n}"]`); bits = []; if (mes) { const room = roomOf(box, text, hostOf(mes) ? wordsOf(hostOf(mes)).replace(/\uE000[^\uE001]*\uE001/g, '') : ''); bits = cutMessage(mes, room.limit, room.fits); room.done(); } at = last ? bits.length - 1 : 0; poses = o.poses?.(n, bits) || null; for (const u of new Set((poses || []).map(p => p.url))) new Image().src = u; dress(); pose(true); };
    const show = (instant = false) => {
        stopTimers(); ended = false; d.removeAttribute('data-end'); pose(); const b = bits[at]; cg.hidden = !b.cg; if (b.cg) { cg.src = b.cg; box.style.visibility = 'hidden'; next.hidden = false; settle(); return; } box.style.visibility = '';
        d.dataset.say = String(b.say); const name = o.name(id); who.textContent = b.say ? name : ''; who.hidden = !b.say; live2.textContent = (b.say ? `${name}: ` : '') + b.text;
        if (!instant && !seen.some(x => x.id === id && x.at === at)) seen.push({ id, at, name: b.say ? name : '', text: b.text });
        if (instant || calm) { settle(); return; } next.hidden = true; const chars = [...b.text]; let i = 0; text.textContent = ''; typing = setInterval(() => { i++; text.textContent = chars.slice(0, i).join(''); if (i >= chars.length) settle(); }, SPEED);
    };
    const finish = () => { stopTimers(); ended = true; auto = false; keys.auto.setAttribute('aria-pressed', 'false'); d.setAttribute('data-end', ''); box.style.visibility = ''; cg.hidden = true; who.hidden = true; next.hidden = true; text.textContent = live2.textContent = '여기까지가 지금까지의 이야기입니다. 한 번 더 누르면 채팅으로 돌아갑니다.'; };
    function step(n, skip = false) {
        if (n > 0 && typing && !skip) { settle(); return; }
        if (ended && n > 0) { const list = order(); if (list.some(x => x > id)) ended = false; else { close(); return; } }
        else if (ended) { ended = false; show(true); return; }
        if (!skip && at + n >= 0 && at + n < bits.length) { at += n; show(n < 0); return; }
        const list = order(), i = list.indexOf(id) + (n > 0 ? 1 : -1);
        for (let j = i; j >= 0 && j < list.length; j += n > 0 ? 1 : -1) { const was = [id, bits, at, poses, scenes]; enter(list[j], n < 0 && !skip); if (bits.length) { show(n < 0); return; } [id, bits, at, poses, scenes] = was; dress(); pose(true); }
        if (n > 0) finish();
    }
    const mark = on => { keys.save.setAttribute('aria-pressed', String(on)); keys.save.textContent = on ? words.saved : words.save; };
    const setAuto = on => { auto = on; keys.auto.setAttribute('aria-pressed', String(on)); if (!on) clearTimeout(wait); else if (!typing) settle(); };
    const openLog = on => { log.hidden = !on; keys.log.setAttribute('aria-pressed', String(on)); if (!on) return; setAuto(false); log.replaceChildren(...seen.map(x => { const p = el('p'); if (x.name) p.append(el('b', '', x.name)); p.append(el('span', '', x.text)); return p; })); log.scrollTop = log.scrollHeight; };
    function close() { stopTimers(); live = null; d.close(); d.remove(); document.querySelector(`#chat .mes[mesid="${id}"] .ttk-stage [data-act=play]`)?.focus({ preventScroll: true }); if (id !== o.from) document.querySelector(`#chat .mes[mesid="${id}"]`)?.scrollIntoView({ block: 'start' }); }
    keys.skip.addEventListener('click', () => step(1, true)); keys.auto.addEventListener('click', () => setAuto(!auto)); keys.log.addEventListener('click', () => openLog(log.hidden)); keys.save.addEventListener('click', () => mark(o.save(id))); keys.exit.addEventListener('click', close);
    // 누른 버튼에 초점이 남으면 Enter와 스페이스가 그 버튼을 다시 누르므로, 손가락·마우스로 눌렀을 때는 화면으로 돌려준다.
    bar.addEventListener('click', e => { if (e.detail && live) d.focus({ preventScroll: true }); });
    keys.auto.setAttribute('aria-pressed', 'false'); keys.log.setAttribute('aria-pressed', 'false');
    d.addEventListener('click', e => { if (e.target.closest('.ttk-vn-bar')) return; if (!log.hidden) { if (!e.target.closest('.ttk-vn-log')) openLog(false); return; } step(1); });
    d.addEventListener('cancel', e => { e.preventDefault(); if (!log.hidden) openLog(false); else close(); });
    d.addEventListener('keydown', e => { e.stopPropagation(); if (e.target.closest?.('button') && (e.key === 'Enter' || e.key === ' ')) return; if (['Enter', ' ', 'ArrowRight', 'ArrowDown'].includes(e.key)) { e.preventDefault(); if (log.hidden) step(1); } else if (['ArrowLeft', 'ArrowUp', 'Backspace'].includes(e.key)) { e.preventDefault(); if (log.hidden) step(-1); } });
    let turn = 0; d.addEventListener('wheel', e => { if (!log.hidden || Date.now() - turn < 220 || Math.abs(e.deltaY) < 8) return; turn = Date.now(); step(e.deltaY > 0 ? 1 : -1); }, { passive: true });
    document.body.append(d); d.showModal(); d.tabIndex = -1; d.focus(); live = { close };
    enter(o.from); if (bits.length) show(); else { at = 0; step(1, true); }
}
