/** DARAK — 이름 치환 (v1.8.0).
 *
 * 채팅 화면에 보이는 글자만 바꿉니다. 채팅 파일의 메시지, AI에 보내는 프롬프트, SillyTavern 설정은 건드리지 않습니다.
 * 바꾼 자리는 <span class="ttk-nm" data-o="원래 글자">바꾼 글자</span>로 감싸 두어, 목록을 고치거나 끄면 정확히 원래대로 되돌립니다.
 *
 * 다락방 디자인의 대사 표시(index.js processHost)는 따옴표 한 쌍이 한 글자 덩어리(text node) 안에 있어야 대사로 감쌉니다.
 * 그래서 processHost는 처리 전에 revert(host)로 이름 칸을 풀고, 처리가 끝난 뒤 apply(host)로 다시 감쌉니다.
 * 이 모듈의 자체 관찰자는 같은 일을 디자인 모듈이 꺼져 있을 때도 하며, apply는 몇 번 불러도 결과가 같습니다.
 */
export const NAMES_MAX = 100;
export const NAME_LEN = 60;
export const NAME_SCOPES = [['all', '모든 채팅'], ['char', '이 봇'], ['chat', '이 채팅']];
const HOSTS = '.mes_text, .ttk-tr-text, .ch_name .name_text';
const SKIP = 'span.ttk-nm, pre, code, kbd, script, style, textarea, input, [contenteditable="true"], .mes_edit';

const el = (tag, cls = '', text = '') => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };
const uid = () => Math.random().toString(36).slice(2, 10);
const clip = (v, n) => String(v ?? '').replace(/[\r\n\t]+/g, ' ').slice(0, n);

export function normalizeNames(raw = {}) {
    const r = raw && typeof raw === 'object' ? raw : {};
    const items = (Array.isArray(r.items) ? r.items : []).slice(0, NAMES_MAX).map(x => {
        const o = x && typeof x === 'object' ? x : {};
        const scope = NAME_SCOPES.some(s => s[0] === o.scope) ? o.scope : 'all';
        return { id: typeof o.id === 'string' && o.id ? o.id.slice(0, 20) : uid(), on: o.on !== false, from: clip(o.from, NAME_LEN), to: clip(o.to, NAME_LEN), scope, target: scope === 'all' ? '' : clip(o.target, 300), label: scope === 'all' ? '' : clip(o.label, 120) };
    });
    return { items };
}

/** 지금 채팅에 적용되는 항목만, 긴 이름부터(「유저님」이 「유저」보다 먼저 잡히게). */
export function activeNames(items, here) {
    const out = new Map();
    for (const it of items || []) {
        if (!it.on || !it.from || it.from === it.to) continue;
        if (it.scope === 'char' && !(here.chars || []).includes(it.target)) continue;
        if (it.scope === 'chat' && it.target !== here.chat) continue;
        // 같은 이름이 여러 줄이면 범위가 좁은 쪽(이 채팅 > 이 봇 > 모든 채팅)이 이깁니다.
        const rank = { chat: 3, char: 2, all: 1 }[it.scope], prev = out.get(it.from);
        if (!prev || rank > prev.rank) out.set(it.from, { to: it.to, rank });
    }
    return [...out].map(([from, v]) => [from, v.to]).sort((a, b) => b[0].length - a[0].length);
}
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// v1.8.0: 이름 바로 뒤의 조사를 바꾼 이름의 받침에 맞춥니다(카시엘은 → 카스는, 유저를 → 수현을).
const PARTICLE = '으로|은|는|이|가|을|를|과|와|아|야|로';
export function namePattern(list) { return list.length ? new RegExp(`(${list.map(([f]) => esc(f)).join('|')})(${PARTICLE})?`, 'g') : null; }
const HANGUL = c => c >= 0xAC00 && c <= 0xD7A3;
/** 마지막 글자의 받침: null(한글 아님) · 0(없음) · 8(ㄹ) · 그 밖의 번호 */
function finalOf(word) { const c = word.charCodeAt(word.length - 1); return HANGUL(c) ? (c - 0xAC00) % 28 : null; }
/** 바꾼 이름에 맞는 조사. next는 조사 다음 글자(「이다」의 다 같은 경우를 가리기 위해). 바꾸지 않을 때는 그대로 돌려줍니다. */
export function fitParticle(to, particle, next = '') {
    if (!particle) return '';
    const f = finalOf(to); if (f === null) return particle;
    const has = f > 0, wordEnd = !next || !HANGUL(next.charCodeAt(0));
    switch (particle) {
        case '은': case '는': return has ? '은' : '는';
        case '을': case '를': return has ? '을' : '를';
        case '과': case '와': return has ? '과' : '와';
        case '가': return has ? '이' : '가';
        case '이': return wordEnd && !has ? '가' : '이';
        case '아': case '야': return wordEnd ? (has ? '아' : '야') : particle;
        case '으로': case '로': return has && f !== 8 ? '으로' : '로';
        default: return particle;
    }
}
/** 글자 하나를 [글자 | {from,to}] 조각으로 나눕니다(테스트용으로 따로 둠). from·to에는 뒤따르는 조사도 들어갑니다. */
export function splitByNames(text, list, re = namePattern(list)) {
    if (!re || !text) return [text];
    const map = new Map(list), parts = []; let at = 0, m; re.lastIndex = 0;
    while ((m = re.exec(text))) {
        if (m.index > at) parts.push(text.slice(at, m.index));
        const to = map.get(m[1]), pt = m[2] || '', next = text.charAt(m.index + m[0].length);
        parts.push({ from: m[0], to: to + fitParticle(to, pt, next) }); at = m.index + m[0].length;
    }
    if (!parts.length) return [text];
    if (at < text.length) parts.push(text.slice(at));
    return parts;
}

export class Names {
    constructor({ getSettings, save } = {}) {
        this.getSettings = getSettings; this.save = save || (() => {});
        this.enabled = false; this.list = []; this.re = null; this.mo = null; this.timer = 0; this.dirty = new Set(); this.onPaint = null;
    }
    ctx() { return window.SillyTavern?.getContext?.(); }
    /** 지금 열린 채팅: 봇 카드(avatar 파일 이름, 그룹이면 구성원 전부)와 채팅 id. */
    here() {
        const c = this.ctx(); const chars = [];
        try {
            if (c?.groupId) { const g = (c.groups || []).find(x => x.id === c.groupId); for (const a of g?.members || []) chars.push(a); }
            else { const ch = c?.characters?.[c?.characterId]; if (ch?.avatar) chars.push(ch.avatar); }
        } catch { /* 문맥을 못 읽으면 '모든 채팅' 항목만 적용 */ }
        let chat = ''; try { chat = String(c?.getCurrentChatId?.() || c?.chatId || ''); } catch { /* 없음 */ }
        return { chars, chat };
    }
    currentChar() { const c = this.ctx(); if (c?.groupId) return null; const ch = c?.characters?.[c?.characterId]; return ch?.avatar ? { avatar: ch.avatar, name: ch.name || ch.avatar } : null; }
    recompute() { this.list = this.enabled ? activeNames(this.getSettings().items, this.here()) : []; this.re = namePattern(this.list); this.key = JSON.stringify(this.list); }

    start() {
        if (this.enabled) { this.refresh(); return; }
        this.enabled = true; this.recompute();
        const c = this.ctx(), ev = c?.eventSource, T = c?.eventTypes || c?.event_types || {};
        this.handlers = [[T.CHAT_CHANGED, () => setTimeout(() => this.refresh(), 0)]].filter(h => h[0]);
        for (const [t, f] of this.handlers) ev?.on?.(t, f);
        this.watch(); this.applyAll(); this.onPaint?.();
    }
    stop() {
        if (!this.enabled) return;
        this.enabled = false;
        const ev = this.ctx()?.eventSource; for (const [t, f] of this.handlers || []) ev?.removeListener?.(t, f);
        this.mo?.disconnect(); this.mo = null; clearTimeout(this.timer); this.timer = 0; this.dirty.clear();
        this.revertAll(); this.list = []; this.re = null; this.onPaint?.();
    }
    /** 목록이 바뀌었거나 채팅이 바뀌었을 때: 적용 목록을 다시 계산하고, 달라졌으면 화면 전체를 다시 칠합니다. */
    refresh() {
        if (!this.enabled) return;
        const before = this.key; this.recompute();
        if (this.key !== before) { this.revertAll(); this.applyAll(); }
        else this.applyAll();
        this.onPaint?.();
    }
    watch() {
        const chat = document.getElementById('chat'); if (!chat) return;
        this.mo = new MutationObserver(records => {
            for (const r of records) {
                const origin = r.target.nodeType === 1 ? r.target : r.target.parentElement;
                const host = origin?.closest?.(HOSTS);
                if (host) this.dirty.add(host);
                for (const n of r.addedNodes) if (n.nodeType === 1) { if (n.matches?.(HOSTS)) this.dirty.add(n); n.querySelectorAll?.(HOSTS).forEach(x => this.dirty.add(x)); }
            }
            if (!this.dirty.size || this.timer) return;
            this.timer = setTimeout(() => { this.timer = 0; const batch = [...this.dirty]; this.dirty.clear(); this.quiet(() => { for (const h of batch) if (h.isConnected) this.apply(h); }); }, 120);
        });
        this.mo.observe(chat, { childList: true, characterData: true, subtree: true });
    }
    /** 자기 변경에 다시 반응하지 않도록 관찰을 잠시 멈춥니다. */
    quiet(fn) { const chat = document.getElementById('chat'); this.mo?.disconnect(); try { fn(); } finally { if (this.mo && chat) this.mo.observe(chat, { childList: true, characterData: true, subtree: true }); } }
    applyAll() { if (!this.re) return; this.quiet(() => document.querySelectorAll(`#chat :is(${HOSTS})`).forEach(h => this.apply(h))); }
    revertAll() { this.quiet(() => document.querySelectorAll('#chat :is(.mes_text, .ttk-tr-text, .name_text)').forEach(h => this.revert(h))); }

    /** host 안의 바꾼 이름을 원래 글자로 되돌립니다. */
    revert(host) {
        const spans = host?.querySelectorAll?.('span.ttk-nm'); if (!spans?.length) return;
        const parents = new Set();
        for (const s of spans) { parents.add(s.parentNode); s.replaceWith(document.createTextNode(s.dataset.o ?? s.textContent)); }
        for (const p of parents) p?.normalize?.();
    }
    /** host 안의 글자에서 목록의 이름을 찾아 바꿉니다. 이미 바꾼 자리는 건너뛰므로 여러 번 불러도 같습니다. */
    apply(host) {
        if (!this.enabled || !this.re || !host) return;
        const walker = document.createTreeWalker(host, NodeFilter.SHOW_TEXT), targets = []; let t;
        while ((t = walker.nextNode())) {
            if (!t.nodeValue || t.parentElement?.closest(SKIP)) continue;
            this.re.lastIndex = 0; if (this.re.test(t.nodeValue)) targets.push(t);
        }
        for (const node of targets) {
            const parts = splitByNames(node.nodeValue, this.list, this.re); if (parts.length === 1 && typeof parts[0] === 'string') continue;
            const frag = document.createDocumentFragment();
            for (const p of parts) { if (typeof p === 'string') frag.append(p); else { const s = el('span', 'ttk-nm', p.to); s.dataset.o = p.from; frag.append(s); } }
            node.replaceWith(frag);
        }
    }

    // ---- 설정 칸 ----
    buildPanel({ btn, confirmAsk } = {}) {
        const root = el('div', 'ttk-controls ttk-nm-panel'), S = () => this.getSettings();
        root.append(el('p', 'ttk-note', '본문, 번역문, 메시지 위 이름에 적용되고 코드 칸은 건너뜁니다. 이름 바로 뒤의 조사(은/는, 이/가, 을/를, 과/와, 아/야, 으로/로)는 바꾼 이름의 받침에 맞춥니다. 같은 이름이 여러 줄이면 「이 채팅」 > 「이 봇」 > 「모든 채팅」 순서로 이깁니다.'));
        const state = el('p', 'ttk-note ttk-nm-state'); state.setAttribute('aria-live', 'polite'); root.append(state);
        const list = el('div', 'ttk-nm-list'); root.append(list);
        const changed = () => { this.save(); this.refresh(); };
        const scopeText = it => it.scope === 'char' ? `봇: ${it.label || it.target}` : it.scope === 'chat' ? `채팅: ${it.label || it.target}` : '모든 채팅';
        const render = () => {
            const items = S().items; list.replaceChildren();
            if (!items.length) list.append(el('p', 'ttk-note ttk-nm-empty', '아직 이름이 없습니다. 아래 [이름 추가]를 눌러 원래 이름과 바꿀 이름을 적어 주세요.'));
            const here = this.here();
            items.forEach((it, i) => {
                const row = el('div', 'ttk-nm-row'); row.classList.toggle('is-off', !it.on);
                const on = el('input'); on.type = 'checkbox'; on.checked = it.on; on.setAttribute('aria-label', '이 줄 사용');
                on.addEventListener('change', () => { it.on = on.checked; row.classList.toggle('is-off', !it.on); changed(); });
                const from = el('input', 'text_pole'); from.type = 'text'; from.maxLength = NAME_LEN; from.placeholder = '원래 이름'; from.value = it.from;
                const to = el('input', 'text_pole'); to.type = 'text'; to.maxLength = NAME_LEN; to.placeholder = '바꿀 이름'; to.value = it.to;
                from.addEventListener('change', () => { it.from = clip(from.value, NAME_LEN); changed(); paint(); });
                to.addEventListener('change', () => { it.to = clip(to.value, NAME_LEN); changed(); });
                const scope = el('select'); scope.setAttribute('aria-label', '적용 범위');
                for (const [v, t] of NAME_SCOPES) scope.append(new Option(v === it.scope && v !== 'all' ? scopeText(it) : t, v));
                scope.value = it.scope;
                scope.addEventListener('change', () => {
                    const v = scope.value;
                    if (v === 'char') { const c = this.currentChar(); if (!c) { globalThis.toastr?.info?.('봇 하나와의 채팅을 연 상태에서 고를 수 있습니다.', '다락방'); scope.value = it.scope; return; } Object.assign(it, { scope: v, target: c.avatar, label: c.name }); }
                    else if (v === 'chat') { const id = here.chat || this.here().chat; if (!id) { globalThis.toastr?.info?.('채팅을 연 상태에서 고를 수 있습니다.', '다락방'); scope.value = it.scope; return; } Object.assign(it, { scope: v, target: id, label: id }); }
                    else Object.assign(it, { scope: 'all', target: '', label: '' });
                    changed(); render();
                });
                const del = btn('삭제', async () => { if (confirmAsk && (it.from || it.to) && !(await confirmAsk(`「${it.from || '빈 칸'}」 줄을 지울까요?`, { ok: '삭제', danger: true }))) return; S().items.splice(i, 1); changed(); render(); }, 'ttk-nm-del');
                const arrow = el('span', 'ttk-nm-arrow', '→'); arrow.setAttribute('aria-hidden', 'true');
                const where = el('small', 'ttk-nm-where', it.scope === 'all' ? '' : (it.scope === 'char' ? (here.chars.includes(it.target) ? '지금 적용 중' : '이 채팅에는 적용 안 됨') : (it.target === here.chat ? '지금 적용 중' : '이 채팅에는 적용 안 됨')));
                row.append(on, from, arrow, to, scope, del); if (where.textContent) row.append(where);
                list.append(row);
            });
            paint();
        };
        const paint = () => {
            if (!this.enabled) { state.textContent = '이름 치환 모듈이 꺼져 있습니다.'; return; }
            const n = this.list.length; state.textContent = n ? `지금 이 채팅에 적용되는 이름 ${n}개` : '지금 이 채팅에 적용되는 이름이 없습니다.';
        };
        const add = btn('이름 추가', () => { if (S().items.length >= NAMES_MAX) { globalThis.toastr?.warning?.(`이름은 ${NAMES_MAX}개까지 넣을 수 있습니다.`, '다락방'); return; } S().items.push({ id: uid(), on: true, from: '', to: '', scope: 'all', target: '', label: '' }); this.save(); render(); list.querySelector('.ttk-nm-row:last-child input[type=text]')?.focus(); });
        const actions = el('div', 'ttk-actions'); actions.append(add, el('small', 'ttk-font-status', `최대 ${NAMES_MAX}줄 · 이름 한 칸 ${NAME_LEN}자`)); root.append(actions);
        this.onPaint = paint; render();
        return root;
    }
}
