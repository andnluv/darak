/** DARAK — 채팅 찾기 · 발췌 (v1.24.0).
 *
 * 찾기: 이 채팅 전체에서 원문과 저장된 번역문을 함께 찾습니다. 모델을 부르지 않고 기기 안에서만 찾습니다.
 * 발췌: 고른 메시지를 지금 테마 그대로 이미지나 붙여 넣는 코드로 만듭니다. 채팅 파일은 바꾸지 않습니다.
 */
import { jumpTo, bookmarkIds } from './message-footer.js';
import { splitByNames } from './names.js';
import { makeFrame, drawFrame, toCode, toImages } from './page-capture.js';

const MODE_KEY = 'darak-window-mode', PICK_KEY = 'darak-excerpt';
export const EXCERPT_MAX = 30;
const PAGE = 60;
const el = (tag, cls = '', text = '') => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
/** 화면에 보이는 글에 가깝게: 태그와 꾸밈 기호를 빼고 빈칸을 하나로 줄인다. */
export const plain = s => String(s ?? '').replace(/<(style|script)[\s\S]*?<\/\1>/gi, ' ').replace(/<\/?[a-z][^>]*>/gi, ' ').replace(/[*_`~]+/g, '').replace(/\s+/g, ' ').trim();

/** @param {{chat:object[], koreanFor:(m:object)=>string}} o */
export function buildIndex({ chat, koreanFor }) {
    return (chat || []).map((m, i) => {
        const text = plain(m?.mes), ko = plain(koreanFor(m));
        return { i, name: String(m?.name || ''), me: !!m?.is_user, hidden: !!m?.is_system, text, ko: ko === text ? '' : ko };
    });
}
/** 번역문에서 먼저 찾고, 없으면 원문에서 찾는다. 결과마다 앞뒤 글을 함께 돌려준다. */
export function searchIndex(index, query, around = 40) {
    const q = plain(query).toLowerCase(); if (!q) return [];
    const out = [];
    for (const row of index) for (const [kind, text] of [['ko', row.ko], ['text', row.text]]) {
        const at = text.toLowerCase().indexOf(q); if (at < 0) continue;
        const from = Math.max(0, at - around), to = Math.min(text.length, at + q.length + around * 2);
        out.push({ ...row, kind, before: (from ? '…' : '') + text.slice(from, at), hit: text.slice(at, at + q.length), after: text.slice(at + q.length, to) + (to < text.length ? '…' : '') }); break;
    }
    return out;
}
export async function copyText(text) {
    // execCommand는 http 주소에서도 되지만 누른 직후에만 된다. 그래서 기다림이 생기는 clipboard보다 먼저 쓴다.
    const area = el('textarea'); area.value = text; area.readOnly = true; area.style.cssText = 'position:fixed;opacity:0;top:0;left:0;width:1px;height:1px'; (document.querySelector('dialog[open]') || document.body).append(area); area.focus({ preventScroll: true }); area.setSelectionRange(0, text.length);
    let ok = false; try { ok = document.execCommand('copy'); } catch { ok = false; } area.remove(); if (ok) return true;
    try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
}
const kb = n => n > 1048576 ? `${(n / 1048576).toFixed(1)}MB` : `${Math.max(1, Math.round(n / 1024))}KB`;

export class Pages {
    /** @param {{koreanFor:(m:object)=>string}} o */
    constructor({ koreanFor, decorate } = {}) { this.koreanFor = koreanFor || (() => ''); this.decorate = decorate || (() => {}); this.enabled = false; }
    ctx() { return window.SillyTavern?.getContext?.(); }
    start() { if (this.enabled) return; this.enabled = true; this.menu(); }
    stop() { this.enabled = false; clearTimeout(this.timer); document.getElementById('darak_pages_container')?.remove(); this.close(); }
    /** 요술봉 메뉴에 두 줄을 둔다. 자주 쓰면 디자인의 「입력창 버튼」에서 밖으로 꺼낼 수 있다. */
    menu(tries = 0) {
        const menu = document.getElementById('extensionsMenu');
        if (!menu) { if (tries < 20) this.timer = setTimeout(() => this.enabled && this.menu(tries + 1), 500); return; }
        if (document.getElementById('darak_pages_container')) return;
        const box = el('div', 'extension_container interactable'); box.id = 'darak_pages_container';
        for (const [id, icon, label, fn] of [['ttk_find_menu', 'w-search', '채팅에서 찾기', () => this.openFind()], ['ttk_excerpt_menu', 'images', '지면 발췌', () => this.openExcerpt()]]) {
            const item = el('div', 'list-group-item flex-container flexGap5 interactable'); item.id = id; item.tabIndex = 0;
            item.append(el('div', `ttk-lc ttk-lc-${icon} extensionsMenuExtensionButton`), el('span', '', label));
            item.addEventListener('click', () => { document.body.dispatchEvent(new MouseEvent('click', { bubbles: true })); fn(); });
            item.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); item.click(); } });
            box.append(item);
        }
        const own = document.getElementById('darak_wand_container'); if (own) own.after(box); else menu.prepend(box);
    }
    close() { const d = this.dialog; this.dialog = null; if (!d) return; try { d.close(); } catch { /* 이미 닫힘 */ } for (const u of d.urls || []) URL.revokeObjectURL(u); d.remove(); }
    shell(title, cls) {
        this.close();
        const d = this.dialog = el('dialog', `ttk-pages ${cls}`); d.id = 'ttk-pages'; d.setAttribute('aria-label', title); d.urls = [];
        let light = false; try { light = localStorage.getItem(MODE_KEY) === 'light'; } catch { /* 저장소 사용 불가 */ } d.dataset.mode = light ? 'light' : 'dark';
        const head = el('div', 'ttk-pages-head'), x = el('button', 'ttk-pages-btn', '닫기'); x.type = 'button'; x.addEventListener('click', () => this.close());
        head.append(el('strong', '', title), x); d.append(head);
        d.addEventListener('cancel', e => { e.preventDefault(); this.close(); }); d.addEventListener('keydown', e => e.stopPropagation());
        document.body.append(d); d.showModal(); return d;
    }
    ready() { const c = this.ctx(); if (c?.chat?.length && (c.characterId !== undefined || c.groupId)) return true; globalThis.toastr?.info?.('채팅을 연 뒤에 쓸 수 있습니다.', '다락방'); return false; }

    // ---- 찾기 ----
    openFind() {
        if (!this.ready()) return;
        const d = this.shell('채팅에서 찾기', 'ttk-find'), index = buildIndex({ chat: this.ctx().chat, koreanFor: m => this.koreanFor(m) });
        const input = el('input', 'ttk-pages-input'); input.type = 'search'; input.placeholder = '찾을 말'; input.setAttribute('aria-label', '찾을 말'); input.autocomplete = 'off'; input.enterKeyHint = 'search';
        const replies = index.filter(r => !r.me && !r.hidden), done = replies.filter(r => r.ko).length;
        const note = el('p', 'ttk-pages-note'), list = el('div', 'ttk-find-list'), more = el('button', 'ttk-pages-btn', '더 보기'); more.type = 'button'; more.hidden = true; note.setAttribute('role', 'status');
        const idle = done ? `메시지 ${index.length}개의 원문과 번역문을 함께 찾습니다. 번역해 둔 응답은 ${replies.length}개 가운데 ${done}개이고, 번역하지 않은 응답은 원문으로만 찾습니다.` : `메시지 ${index.length}개에서 찾습니다. 저장된 번역문이 없어 원문으로만 찾습니다.`;
        note.textContent = idle; d.append(input, note, list, more);
        let found = [], shown = 0, timer = null;
        const add = () => {
            for (const r of found.slice(shown, shown + PAGE)) {
                const b = el('button', 'ttk-find-row'); b.type = 'button';
                const top = el('span', 'ttk-find-top'); top.append(el('b', '', `${r.i}`), el('span', '', r.name), el('i', '', r.hidden ? '숨긴 메시지' : r.kind === 'ko' ? (r.me ? '내가 쓴 문장' : '번역') : r.ko ? '원문' : ''));
                const line = el('span', 'ttk-find-text'); line.append(r.before, el('mark', '', r.hit), r.after);
                b.append(top, line); b.addEventListener('click', () => { this.close(); jumpTo(r.i); }); list.append(b);
            }
            shown = Math.min(found.length, shown + PAGE); more.hidden = shown >= found.length;
        };
        const run = () => { list.replaceChildren(); shown = 0; const q = plain(input.value); found = q ? searchIndex(index, q).reverse() : []; note.textContent = !q ? idle : found.length ? `${found.length}개 메시지에서 찾았습니다. 최근 것부터 보여 줍니다.` : '찾은 메시지가 없습니다.'; add(); };
        input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(run, 180); });
        input.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { clearTimeout(timer); run(); } });
        more.addEventListener('click', add); input.focus();
    }

    // ---- 발췌 ----
    async openExcerpt() {
        if (!this.ready()) return;
        const c = this.ctx(), last = c.chat.length - 1, d = this.shell('지면 발췌', 'ttk-excerpt');
        let pref = {}; try { pref = JSON.parse(localStorage.getItem(PICK_KEY)) || {}; } catch { /* 처음 */ }
        const o = { from: last, to: last, marks: false, text: 'ko', width: pref.width === 720 ? 720 : 390, photo: pref.photo !== false, art: pref.art !== false, char: '', user: '' };
        const keep = () => { try { localStorage.setItem(PICK_KEY, JSON.stringify({ width: o.width, photo: o.photo, art: o.art })); } catch { /* 저장소 사용 불가 */ } };
        const side = el('div', 'ttk-excerpt-side'), stage = el('div', 'ttk-excerpt-stage'), main = el('div', 'ttk-excerpt-main'); main.append(side, stage); d.append(main);
        const field = (label, ...nodes) => { const f = el('div', 'ttk-excerpt-field'); f.append(el('strong', '', label), ...nodes); side.append(f); return f; };
        const seg = (label, key, items) => { const s = el('div', 'ttk-pages-seg'); s.setAttribute('role', 'group'); s.setAttribute('aria-label', label); const paint = () => [...s.children].forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === String(o[key])))); for (const [v, t] of items) { const b = el('button', '', t); b.type = 'button'; b.dataset.v = v; b.addEventListener('click', () => { o[key] = v; paint(); keep(); draw(); }); s.append(b); } paint(); return s; };
        const check = (label, key, redraw = true) => { const l = el('label', 'ttk-pages-check'), i = el('input'); i.type = 'checkbox'; i.checked = o[key]; i.addEventListener('change', () => { o[key] = i.checked; keep(); if (redraw) draw(); }); l.append(i, el('span', '', label)); return l; };
        // 범위
        const num = (key, label) => { const i = el('input', 'ttk-pages-input'); i.type = 'number'; i.inputMode = 'numeric'; i.min = '0'; i.max = String(last); i.value = String(o[key]); i.setAttribute('aria-label', label); i.addEventListener('change', () => { o.marks = false; o[key] = Math.min(last, Math.max(0, Math.round(Number(i.value) || 0))); if (o.from > o.to) o[key === 'from' ? 'to' : 'from'] = o[key]; sync(); draw(); }); return i; };
        const a = num('from', '시작 메시지 번호'), z = num('to', '끝 메시지 번호'), row = el('div', 'ttk-excerpt-range'); row.append(a, el('span', '', '번부터'), z, el('span', '', '번까지'));
        const marks = bookmarkIds(), quick = el('div', 'ttk-pages-row'), quickBtn = (t, fn) => { const b = el('button', 'ttk-pages-btn', t); b.type = 'button'; b.addEventListener('click', () => { fn(); sync(); draw(); }); quick.append(b); return b; };
        quickBtn('마지막 메시지', () => { o.marks = false; o.from = o.to = last; }); quickBtn('마지막 두 개', () => { o.marks = false; o.from = Math.max(0, last - 1); o.to = last; });
        const markBtn = quickBtn(`북마크한 메시지 ${marks.length}개`, () => { o.marks = true; }); markBtn.disabled = !marks.length;
        const sync = () => { a.value = String(o.from); z.value = String(o.to); markBtn.setAttribute('aria-pressed', String(o.marks)); };
        field('메시지', row, quick);
        const some = c.chat.some(m => this.koreanFor(m)); if (some) field('글', seg('글', 'text', [['ko', '번역'], ['orig', '원문'], ['both', '둘 다']])); else o.text = 'orig';
        field('폭', seg('폭', 'width', [[390, '휴대폰'], [720, '넓게']]));
        const nameBox = el('div', 'ttk-excerpt-names'), nameIn = (key, was) => { const i = el('input', 'ttk-pages-input'); i.type = 'text'; i.maxLength = 60; i.placeholder = `${was} 대신 쓸 이름`; i.setAttribute('aria-label', `${was} 대신 쓸 이름`); i.addEventListener('change', () => { o[key] = i.value.trim(); draw(); }); return i; };
        const names = { char: c.groupId ? '' : c.name2 || '', user: c.name1 || '' }; if (names.char) nameBox.append(nameIn('char', names.char)); if (names.user) nameBox.append(nameIn('user', names.user));
        field('이름 바꾸기', nameBox, el('p', 'ttk-pages-note', '비워 두면 그대로 둡니다. 발췌한 결과에서만 바뀝니다.'));
        field('그림', check('사진 넣기', 'photo'), check('코드에 테마 장식 그림 넣기', 'art', false));
        // 결과
        const status = el('p', 'ttk-pages-note'); status.setAttribute('role', 'status'); const acts = el('div', 'ttk-pages-row'), result = el('div', 'ttk-excerpt-result');
        const act = (t, fn, primary) => { const b = el('button', `ttk-pages-btn${primary ? ' ttk-pages-primary' : ''}`, t); b.type = 'button'; b.addEventListener('click', async () => { if (acting) return; acting = true; document.activeElement?.blur?.(); if (dirty) status.textContent = '바뀐 내용을 먼저 그리는 중입니다…'; while (dirty || busy) await sleep(60); acting = false; if (!frame || this.dialog !== d) return; busy = true; lock(true); try { await fn(); } catch (e) { console.warn('[DARAK] 발췌', e); status.textContent = `만들지 못했습니다. ${e.message || e}`; } finally { busy = false; lock(false); } }); acts.append(b); return b; };
        let frame = null, busy = false, dirty = false, acting = false, turn = 0, timer = null; const lock = v => acts.querySelectorAll('button').forEach(b => { b.disabled = v; });
        const ids = () => o.marks ? marks : Array.from({ length: o.to - o.from + 1 }, (_, i) => o.from + i);
        const missing = n => n ? ` 불러오지 못한 그림이나 글꼴 ${n}개는 빠졌습니다.` : '';
        const save = (blob, name) => { const u = URL.createObjectURL(blob), link = el('a'); d.urls.push(u); link.href = u; link.download = name; link.click(); };
        act('이미지 만들기', async () => {
            status.textContent = '이미지를 만드는 중입니다…'; result.replaceChildren();
            const { blobs, lost } = await toImages(frame, { onStep: (n, all) => { if (all > 1) status.textContent = `이미지를 만드는 중입니다… ${n}/${all}`; } }); if (this.dialog !== d) return;
            const fs = blobs.map((b, i) => new File([b], `darak-${ids()[0]}${blobs.length > 1 ? `-${i + 1}` : ''}.png`, { type: 'image/png' }));
            const bar = el('div', 'ttk-pages-row'), dl = el('button', 'ttk-pages-btn', fs.length > 1 ? `파일로 저장 · ${fs.length}장` : '파일로 저장'); dl.type = 'button'; dl.addEventListener('click', async () => { for (const f of fs) { save(f, f.name); await sleep(300); } }); bar.append(dl);
            if (navigator.canShare?.({ files: fs })) { const sh = el('button', 'ttk-pages-btn', '공유 · 사진 앱에 저장'); sh.type = 'button'; sh.addEventListener('click', () => navigator.share({ files: fs }).catch(() => {})); bar.append(sh); }
            result.append(bar); for (const f of fs) { const u = URL.createObjectURL(f), i = el('img'); d.urls.push(u); i.src = u; i.alt = '발췌 이미지'; result.append(i); }
            status.textContent = `이미지 ${fs.length}장을 만들었습니다(${kb(fs.reduce((n, f) => n + f.size, 0))}). 저장 단추가 듣지 않으면 아래 그림을 길게 눌러 저장하세요.${missing(lost)}`; result.scrollIntoView({ block: 'nearest' });
        }, true);
        const code = async () => { status.textContent = '코드를 만드는 중입니다…'; const r = await toCode(frame, { art: o.art }); return { ...r, size: new Blob([r.html]).size }; };
        act('코드 복사', async () => { const r = await code(), ok = await copyText(r.html); status.textContent = ok ? `코드를 복사했습니다(${kb(r.size)}). HTML을 붙여 넣을 수 있는 게시판에 쓰세요. 글꼴을 막는 곳에서는 기본 글꼴로 보입니다.${missing(r.lost)}` : '코드가 준비됐습니다. 아래 「준비된 코드 복사」를 눌러 주세요.';
            if (!ok) { const b = el('button', 'ttk-pages-btn ttk-pages-primary', '준비된 코드 복사'); b.type = 'button'; b.addEventListener('click', async () => { status.textContent = await copyText(r.html) ? `코드를 복사했습니다(${kb(r.size)}).` : '이 브라우저가 복사를 막았습니다. 「코드 파일로 저장」을 써 주세요.'; }); result.replaceChildren(b); b.scrollIntoView({ block: 'nearest' }); } });
        act('코드 파일로 저장', async () => { const r = await code(); save(new Blob([`<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>발췌</title></head><body style="margin:0">${r.html}</body></html>`], { type: 'text/html' }), `darak-${ids()[0]}.html`); status.textContent = `코드 파일을 저장했습니다(${kb(r.size)}).${missing(r.lost)}`; });
        side.append(acts, status, result);
        const draw = () => { dirty = true; clearTimeout(timer); timer = setTimeout(async () => {
            const me = ++turn; while (busy) await sleep(100); if (this.dialog !== d) { dirty = false; return; } if (me !== turn) return; busy = true; dirty = false; lock(true);
            try {
                let want = ids(), cut = ''; if (want.length > EXCERPT_MAX) { want = want.slice(0, EXCERPT_MAX); cut = ` 한 번에 ${EXCERPT_MAX}개까지라 ${want.at(-1)}번까지만 넣었습니다.`; }
                status.textContent = '미리보기를 그리는 중입니다…'; result.replaceChildren(); await this.load(want[0]);
                frame ||= await makeFrame(stage); if (this.dialog !== d) return;
                const seen = me => [...document.querySelectorAll(`#chat .mes[is_user="${me}"][ch_name="${CSS.escape(me ? names.user : names.char)}"] .ch_name .name_text`)].at(-1)?.textContent.trim() || ''; // 「이름 치환」이 화면에 보여 주는 이름도 함께 바꾼다
                const list = [[names.char, o.char], [names.user, o.user], [names.char && seen(false), o.char], [names.user && seen(true), o.user]].filter((p, i, all) => all.findIndex(q => q[0] === p[0]) === i).filter(([x, y]) => x && y && x !== y).sort((x, y) => y[0].length - x[0].length);
                const n = await drawFrame(frame, { ids: want, text: o.text, width: o.width, photo: o.photo, names: list, swapNames, translation: id => this.translationBlock(id) });
                fit(); status.textContent = n ? `메시지 ${n}개.${cut}` : '화면에 그릴 메시지를 찾지 못했습니다.';
            } catch (e) { console.warn('[DARAK] 발췌 미리보기', e); status.textContent = `미리보기를 그리지 못했습니다. ${e.message || e}`; } finally { busy = false; lock(false); }
        }, 250); };
        const fit = () => { if (!frame) return; const k = Math.min(1, (stage.clientWidth - 2) / o.width); frame.style.transform = `scale(${k})`; frame.style.marginBottom = `${-(1 - k) * parseFloat(frame.style.height || 0)}px`; };
        sync(); draw();
    }
    /** 번역 모듈이 꺼져 있거나 숨긴 메시지처럼 화면에 번역 칸이 없을 때, 저장된 번역문으로 같은 칸을 만든다. */
    translationBlock(id) {
        const c = this.ctx(), m = c?.chat?.[id], korean = this.koreanFor(m); if (!korean) return null;
        const block = el('div', 'ttk-tr'), body = el('div', 'ttk-tr-text'); let html = ''; try { html = c.messageFormatting(korean, m.name, false, !!m.is_user, id); } catch { /* 아래에서 글자로 넣는다 */ }
        if (html) body.innerHTML = html; else for (const t of korean.split(/\n{2,}/)) body.append(el('p', '', t));
        // 대사 색과 이름 치환은 화면에 붙어 있는 글에만 입힌다. 채팅 밖에 잠깐 숨겨 붙였다가 뗀다.
        block.append(body); block.hidden = true; document.body.append(block); try { this.decorate(body); } finally { block.remove(); block.hidden = false; } return block;
    }
    /** 아직 화면에 없는 앞쪽 메시지를 SillyTavern의 「이전 메시지 보기」와 같은 방법으로 불러온다. */
    async load(first) {
        const shown = Number(document.querySelector('#chat .mes[mesid]')?.getAttribute('mesid')); if (!(first < shown)) return;
        const m = await import('/script.js'); await m.showMoreMessages?.(shown - first); await sleep(600);
    }
}
/** 복제한 메시지 안의 이름을 바꾼다(글자와, 테마가 사진에 새기는 이름). */
export function swapNames(root, list) {
    const swap = s => splitByNames(s, list).map(p => typeof p === 'string' ? p : p.to).join('');
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { const v = swap(n.nodeValue); if (v !== n.nodeValue) n.nodeValue = v; }
    for (const i of root.querySelectorAll('img[alt]')) i.alt = swap(i.alt);
    for (const e of [root, ...root.querySelectorAll('[data-ttk-name],[data-mate],[data-initial]')]) for (const k of ['ttkName', 'mate']) if (e.dataset[k]) e.dataset[k] = swap(e.dataset[k]);
    for (const e of root.querySelectorAll('.ttk-now[data-initial]')) e.dataset.initial = [...(e.querySelector('.ttk-now-name')?.textContent || '').trim()][0] || '';
}
export { splitByNames };
