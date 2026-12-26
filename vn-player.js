/** DARAK — 전체 화면으로 보기 (v1.27.0). 고른 메시지부터 대사를 한 토막씩 넘겨 봅니다.
 *
 * 화면에 그려진 글(번역을 켰으면 번역문)을 읽어 나눌 뿐, 채팅은 바꾸지 않습니다. 메시지에 든 그림은 장면을 가득 채우는 한 컷으로 보여 줍니다.
 */
import { setArt, setFace } from './vn-stage.js';

const SPEED = 26, AUTO_BASE = 1100, AUTO_CHAR = 62, LIMIT = 96;
/** 대사창에 들어가는 글자 수. 창 높이는 고정이고(늘었다 줄면 장면과 인물 크기가 따라 흔들린다) 글을 그만큼씩 나눈다. 한글 기준이라 조금 남겨 둔다. */
function roomOf(box, text) {
    const c = getComputedStyle(text), b = getComputedStyle(box), em = parseFloat(c.fontSize) || 16, line = parseFloat(c.lineHeight) || em * 1.7;
    const wide = box.clientWidth - parseFloat(b.paddingLeft) - parseFloat(b.paddingRight), high = box.clientHeight - parseFloat(b.paddingTop) - parseFloat(b.paddingBottom);
    const cells = Math.floor(wide / em) * Math.floor((high + 2) / line); return cells > 0 ? Math.max(24, Math.min(LIMIT, Math.floor(cells * .92))) : LIMIT;
}
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };
const SAY = /^[“"「『]/;
/** 긴 글을 문장 끝에서 나눈다. 대사와 지문은 따로 둔다. @returns {{text:string, say:boolean}[]} */
export function cutText(text, limit = LIMIT) {
    const out = [];
    for (const part of String(text || '').replace(/\s+/g, ' ').trim().split(/(“[^”]+”|「[^」]+」|『[^』]+』|"[^"]+")/)) {
        const s = part.trim(); if (!s) continue; const say = SAY.test(s);
        // 문장 속에 낀 짧은 인용(‘그 “말”은’)은 떼어 내지 않는다.
        if (say && s.length < 8 && !/[.!?…。！？~♪][”"」』]$/.test(s) && out.length) { out[out.length - 1].text += ` ${s}`; out[out.length - 1].open = true; continue; }
        if (out.length && out[out.length - 1].open && !say) { out[out.length - 1].text += /^[가-힣,.]/.test(s) ? s : ` ${s}`; delete out[out.length - 1].open; continue; }
        out.push({ text: s, say });
    }
    return out.flatMap(({ text: t, say }) => {
        if (t.length <= limit) return [{ text: t, say }];
        const bits = t.match(/[^.!?…。！？]+(?:[.!?…。！？]+[”"」』’)]*\s*|$)/g) || [t], got = []; let now = '';
        for (const b of bits) { if (now && (now + b).trim().length > limit) { got.push(now.trim()); now = ''; } now += b; while (now.trim().length > limit) { const at = Math.max(now.lastIndexOf(' ', limit), limit >> 1); got.push(now.slice(0, at).trim()); now = now.slice(at); } }
        if (now.trim()) got.push(now.trim()); return got.map(g => ({ text: g, say }));
    });
}
/** 메시지 하나를 토막으로. 상태창(코드·표)과 접힌 칸은 건너뛴다. */
export function cutMessage(mes, limit = LIMIT) {
    const host = mes.querySelector('.ttk-tr-text') || mes.querySelector('.mes_text'), out = []; if (!host) return out;
    const image = i => { const src = i.currentSrc || i.getAttribute('src'); if (src && !i.closest('.ttk-face') && (i.naturalWidth || 200) > 96) out.push({ cg: src }); };
    const walk = node => {
        let loose = ''; const flush = () => { out.push(...cutText(loose, limit)); loose = ''; };
        for (const n of node.childNodes) {
            if (n.nodeType === 3) { loose += n.nodeValue; continue; } if (n.nodeType !== 1) continue;
            if (n.matches('pre,table,details,iframe,style,script,button,textarea,.ttk-face,.ttk-ftag,.mes_edit_buttons')) { flush(); continue; }
            if (n.tagName === 'IMG') { flush(); image(n); continue; } if (n.tagName === 'BR') { flush(); continue; }
            if (n.matches('p,div,li,ul,ol,blockquote,section,article,h1,h2,h3,h4,h5,h6') || n.querySelector('img,br')) { flush(); walk(n); continue; }
            loose += n.textContent;
        }
        flush();
    };
    walk(host); if (host.matches('.ttk-tr-text')) mes.querySelectorAll('.mes_text img').forEach(image); mes.querySelectorAll('.mes_media_wrapper img,.mes_img_container img').forEach(image); return out;
}

let live = null;
export const closePlayer = () => live?.close();
/** @param {{from:number, scene:(id:number)=>object|null, save:(id:number)=>boolean, saved:(id:number)=>boolean, name:(id:number)=>string}} o */
export function openPlayer(o) {
    closePlayer(); const th = document.documentElement.dataset.ttkTheme, dot = th === 'dotsim' || th === 'lace', words = dot ? { skip: '넘김', auto: '자동', log: '기록', save: '저장', exit: '나가기' } : { skip: 'SKIP', auto: 'AUTO', log: 'LOG', save: 'SAVE', exit: 'EXIT' };
    const d = el('dialog', 'ttk-vn'), view = el('div', 'ttk-vn-view'), scene = el('div', 'ttk-vn-scene'), mate = el('img', 'ttk-stage-art ttk-stage-mate'), art = el('img', 'ttk-stage-art'), cg = el('img', 'ttk-vn-cg'); art.alt = mate.alt = cg.alt = ''; cg.hidden = true;
    d.setAttribute('aria-label', '전체 화면으로 보기'); scene.append(mate, art, cg); view.append(scene, el('i', 'ttk-stage-rim'));
    const box = el('div', 'ttk-vn-box'), who = el('b', 'ttk-vn-name'), text = el('p', 'ttk-vn-text'), next = el('i', 'ttk-vn-next'), live2 = el('p', 'ttk-vn-sr'); live2.setAttribute('aria-live', 'polite'); text.setAttribute('aria-hidden', 'true'); box.append(who, text, live2, next);
    const side = el('div', 'ttk-vn-side'), face = el('div', 'ttk-stage-face'), role = el('span', 'ttk-stage-role'), no = el('span', 'ttk-stage-no'); side.append(no, face, role, el('i', 'ttk-stage-deco'));
    const bar = el('div', 'ttk-vn-bar'), log = el('div', 'ttk-vn-log'); log.hidden = true; const keys = {};
    for (const [k, label, aria] of [['skip', words.skip, '다음 메시지로'], ['auto', words.auto, '자동으로 넘기기'], ['log', words.log, '지나온 대사 보기'], ['save', words.save, '책갈피에 저장'], ['exit', words.exit, '전체 화면 닫기']]) { const b = el('button', '', label); b.type = 'button'; b.setAttribute('aria-label', aria); keys[k] = b; bar.append(b); }
    d.append(view, side, box, bar, log);
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, order = () => [...document.querySelectorAll('#chat .mes')].filter(m => m.getAttribute('is_system') !== 'true').map(m => Number(m.getAttribute('mesid'))).filter(n => n >= o.from);
    let id = null, bits = [], at = -1, typing = null, wait = null, auto = false, ended = false; const seen = [];
    const stopTimers = () => { clearInterval(typing); typing = null; clearTimeout(wait); wait = null; };
    const settle = () => { stopTimers(); const b = bits[at]; if (b && !b.cg) text.textContent = b.text; next.hidden = false; if (auto && !ended) wait = setTimeout(() => step(1), AUTO_BASE + (b?.text?.length || 20) * AUTO_CHAR); };
    const dress = () => { const s = o.scene(id); if (!s) return; d.toggleAttribute('data-pair', !!s.mate); d.dataset.me = String(s.me); setArt(art, s.main); setArt(mate, s.mate); setFace(face, s.face); role.textContent = s.role; no.textContent = `No.${id}`; keys.save.setAttribute('aria-pressed', String(o.saved(id))); };
    const enter = (n, last = false) => { id = n; const mes = document.querySelector(`#chat .mes[mesid="${n}"]`); bits = mes ? cutMessage(mes, roomOf(box, text)) : []; at = last ? bits.length - 1 : 0; dress(); };
    const show = (instant = false) => {
        stopTimers(); ended = false; d.removeAttribute('data-end'); const b = bits[at]; cg.hidden = !b.cg; if (b.cg) { cg.src = b.cg; box.style.visibility = 'hidden'; next.hidden = false; settle(); return; } box.style.visibility = '';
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
        for (let j = i; j >= 0 && j < list.length; j += n > 0 ? 1 : -1) { const was = [id, bits, at]; enter(list[j], n < 0 && !skip); if (bits.length) { show(n < 0); return; } [id, bits, at] = was; }
        if (n > 0) finish();
    }
    const setAuto = on => { auto = on; keys.auto.setAttribute('aria-pressed', String(on)); if (!on) clearTimeout(wait); else if (!typing) settle(); };
    const openLog = on => { log.hidden = !on; keys.log.setAttribute('aria-pressed', String(on)); if (!on) return; setAuto(false); log.replaceChildren(...seen.map(x => { const p = el('p'); if (x.name) p.append(el('b', '', x.name)); p.append(el('span', '', x.text)); return p; })); log.scrollTop = log.scrollHeight; };
    function close() { stopTimers(); live = null; d.close(); d.remove(); document.querySelector(`#chat .mes[mesid="${id}"] .ttk-stage [data-act=play]`)?.focus({ preventScroll: true }); if (id !== o.from) document.querySelector(`#chat .mes[mesid="${id}"]`)?.scrollIntoView({ block: 'start' }); }
    keys.skip.addEventListener('click', () => step(1, true)); keys.auto.addEventListener('click', () => setAuto(!auto)); keys.log.addEventListener('click', () => openLog(log.hidden)); keys.save.addEventListener('click', () => keys.save.setAttribute('aria-pressed', String(o.save(id)))); keys.exit.addEventListener('click', close);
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
