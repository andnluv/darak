/** DARAK — 조각 프롬프트 (v1.14.0).
 *
 * 짧은 지시문(조각)을 여러 개 넣어 두고 각각 켜고 끕니다. 켜진 조각은 목록 순서대로 합쳐져
 * SillyTavern 확장 프롬프트 한 칸(채팅 안, 마지막 메시지 바로 앞, 시스템)으로 들어갑니다.
 * 위치는 다른 다락방 지시문(인물 프로필·날씨)과 같게 고정이고 사용자가 고르지 않습니다.
 *
 * 조각마다 「RP 응답」·「대필」 중 어디에 넣을지 고릅니다. 생성이 시작될 때마다 종류를 보고 다시 채웁니다.
 *   보통 응답·재생성·스와이프·이어쓰기 → RP 응답 조각
 *   다락방 대필(조용한 생성)·SillyTavern 사칭(impersonate) → 대필 조각
 *   다른 확장의 조용한 생성(요약 등) → 아무것도 넣지 않음
 * 적용 범위는 모든 채팅 / 이 봇 / 이 채팅. SillyTavern 프리셋은 바꾸지 않습니다.
 */
export const SNIPPET_MAX = 50;
export const SNIPPET_TEXT_MAX = 8000;
export const SNIPPET_NAME_MAX = 40;
export const SNIPPET_SCOPES = [['all', '모든 채팅'], ['char', '이 봇'], ['chat', '이 채팅']];
const PROMPT_KEY = 'darak_snippets';

const el = (tag, cls = '', text = '') => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };
const uid = () => Math.random().toString(36).slice(2, 10);
const line = (v, n) => String(v ?? '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, n);
const body = v => String(v ?? '').replace(/\r\n?/g, '\n').slice(0, SNIPPET_TEXT_MAX);

export function normalizeSnippets(raw = {}) {
    const r = raw && typeof raw === 'object' ? raw : {};
    const seen = new Set();
    const items = (Array.isArray(r.items) ? r.items : []).slice(0, SNIPPET_MAX).map((x, i) => {
        const o = x && typeof x === 'object' ? x : {};
        const scope = SNIPPET_SCOPES.some(s => s[0] === o.scope) ? o.scope : 'all';
        let id = typeof o.id === 'string' && /^[\w-]{1,20}$/.test(o.id) ? o.id : uid(); if (seen.has(id)) id = uid(); seen.add(id);
        return {
            id, name: line(o.name, SNIPPET_NAME_MAX) || `조각 ${i + 1}`, on: o.on !== false,
            scope, target: scope === 'all' ? '' : line(o.target, 300), label: scope === 'all' ? '' : line(o.label, 120),
            rp: o.rp !== false, gw: o.gw !== false, text: body(o.text),
        };
    });
    return { items };
}

/** 조각 하나가 지금 채팅에 맞는지. here = { chars:[avatar…], chat } */
export function snippetMatches(it, here) {
    if (!it.on || !it.text.trim()) return false;
    if (it.scope === 'char') return !!it.target && (here.chars || []).includes(it.target);
    if (it.scope === 'chat') return !!it.target && it.target === here.chat;
    return true;
}
/** kind = 'rp' | 'gw'. 켜진 조각을 목록 순서대로 빈 줄로 이어 붙입니다. */
export function buildSnippetText(items, here, kind) {
    return (items || []).filter(it => (kind === 'gw' ? it.gw : it.rp) && snippetMatches(it, here)).map(it => it.text.trim()).join('\n\n');
}
/** 생성 종류 → 넣을 조각. null이면 비웁니다. */
export function kindForGeneration(type, ghostwriting) {
    if (type === 'quiet') return ghostwriting ? 'gw' : null;
    if (type === 'impersonate') return 'gw';
    return 'rp';
}

export class Snippets {
    /** @param {{getSettings:()=>object, save:()=>void}} o */
    constructor({ getSettings, save } = {}) {
        Object.assign(this, { getSettings, save: save || (() => {}) });
        this.enabled = false; this.ghostwriting = false; this.onPaint = null;
        this.onGen = (type, _params, dryRun) => this.apply(dryRun ? 'rp' : kindForGeneration(type, this.ghostwriting));
        this.onIdle = () => this.apply('rp');
    }
    ctx() { return window.SillyTavern?.getContext?.(); }
    here() {
        const c = this.ctx(); const chars = [];
        try {
            if (c?.groupId) { const g = (c.groups || []).find(x => x.id === c.groupId); for (const a of g?.members || []) chars.push(a); }
            else { const ch = c?.characters?.[c?.characterId]; if (ch?.avatar) chars.push(ch.avatar); }
        } catch { /* 문맥을 못 읽으면 '모든 채팅' 조각만 적용 */ }
        let chat = ''; try { chat = String(c?.getCurrentChatId?.() || c?.chatId || ''); } catch { /* 없음 */ }
        return { chars, chat };
    }
    currentChar() { const c = this.ctx(); if (c?.groupId) return null; const ch = c?.characters?.[c?.characterId]; return ch?.avatar ? { avatar: ch.avatar, name: ch.name || ch.avatar } : null; }
    /** 다락방 대필이 생성을 부르는 동안 true. 그 사이의 조용한 생성에만 대필 조각을 넣습니다. */
    setGhostwriting(v) { this.ghostwriting = !!v; }

    start() {
        if (this.enabled) { this.apply('rp'); return; }
        this.enabled = true;
        const c = this.ctx(), ev = c?.eventSource, T = c?.eventTypes || c?.event_types || {};
        this.handlers = [[T.GENERATION_STARTED, this.onGen], [T.GENERATION_ENDED, this.onIdle], [T.GENERATION_STOPPED, this.onIdle], [T.CHAT_CHANGED, this.onIdle]].filter(h => h[0]);
        for (const [t, f] of this.handlers) ev?.on?.(t, f);
        this.apply('rp');
    }
    stop() {
        if (!this.enabled) return;
        this.enabled = false;
        const ev = this.ctx()?.eventSource; for (const [t, f] of this.handlers || []) ev?.removeListener?.(t, f);
        this.set(''); this.onPaint?.();
    }
    set(text) {
        const c = this.ctx(); if (!c?.setExtensionPrompt) return;
        try { c.setExtensionPrompt(PROMPT_KEY, text, c.extension_prompt_types?.IN_CHAT ?? 1, 1, false, c.extension_prompt_roles?.SYSTEM ?? 0); } catch (e) { console.warn('[DARAK] 조각 프롬프트 설정 실패', e); }
    }
    apply(kind = 'rp') {
        if (!this.enabled) return;
        this.set(kind ? buildSnippetText(this.getSettings().items, this.here(), kind) : '');
        this.onPaint?.();
    }

    // ---- 설정 칸 ----
    buildPanel({ btn, confirmAsk } = {}) {
        const root = el('div', 'ttk-controls ttk-cd-panel ttk-sn-panel'), S = () => this.getSettings();
        root.append(el('p', 'ttk-note', '짧은 지시문을 조각으로 넣어 두고 켜고 끕니다. 켜진 조각은 목록 순서대로 합쳐져 채팅 맨 끝 메시지 바로 앞에 시스템 지시로 들어갑니다. 조각마다 RP 응답·대필 중 어디에 넣을지 고르며, 다른 확장의 요약 같은 요청에는 넣지 않습니다. 요청마다 그만큼 토큰이 더 듭니다. {{char}}·{{user}} 같은 매크로를 쓸 수 있습니다.'));
        const state = el('p', 'ttk-note ttk-cd-state'); state.setAttribute('aria-live', 'polite'); root.append(state);
        const bulk = el('div', 'ttk-actions');
        const setAll = v => { for (const it of S().items) it.on = v; changed(); render(); };
        bulk.append(btn('모두 켜기', () => setAll(true)), btn('모두 끄기', () => setAll(false)));
        root.append(bulk);
        const list = el('div', 'ttk-cd-list'); root.append(list);
        const changed = () => { this.save(); this.apply('rp'); };
        const scopeText = it => it.scope === 'char' ? `봇: ${it.label || it.target}` : it.scope === 'chat' ? `채팅: ${it.label || it.target}` : '모든 채팅';
        const statusOf = it => {
            if (!this.enabled) return ['모듈 꺼짐', 'off'];
            if (!it.on) return ['꺼짐', 'off'];
            if (!it.text.trim()) return ['비어 있음', 'off'];
            if (!it.rp && !it.gw) return ['넣을 곳이 없음 · RP 응답이나 대필을 켜 주세요', 'off'];
            if (snippetMatches(it, this.here())) return ['지금 적용 중', 'on'];
            return ['이 채팅에는 적용 안 됨', 'off'];
        };
        const render = () => {
            const items = S().items; list.replaceChildren();
            bulk.hidden = !items.length;
            if (!items.length) list.append(el('p', 'ttk-note ttk-cd-empty', '아직 조각이 없습니다. 아래 [새 조각]을 눌러 시작하세요.'));
            items.forEach((it, i) => {
                const card = el('div', 'ttk-cd-card'); card.classList.toggle('is-off', !it.on);
                const head = el('div', 'ttk-cd-head');
                const name = el('input', 'text_pole ttk-cd-name'); name.type = 'text'; name.maxLength = SNIPPET_NAME_MAX; name.value = it.name; name.setAttribute('aria-label', '조각 이름');
                name.addEventListener('change', () => { it.name = line(name.value, SNIPPET_NAME_MAX) || `조각 ${i + 1}`; name.value = it.name; changed(); });
                const onWrap = el('label', 'ttk-cd-on'); const on = el('input'); on.type = 'checkbox'; on.checked = it.on; onWrap.append(on, el('span', '', '사용'));
                on.addEventListener('change', () => { it.on = on.checked; card.classList.toggle('is-off', !it.on); changed(); paintCard(); });
                head.append(name, onWrap);
                const where = el('div', 'ttk-cd-where');
                const scope = el('select', 'ttk-cd-scope'); scope.setAttribute('aria-label', '적용 범위');
                for (const [v, t] of SNIPPET_SCOPES) scope.append(new Option(v === it.scope && v !== 'all' ? scopeText(it) : t, v));
                scope.value = it.scope;
                scope.addEventListener('change', () => {
                    const v = scope.value;
                    if (v === 'char') { const c = this.currentChar(); if (!c) { globalThis.toastr?.info?.('봇 하나와의 채팅을 연 상태에서 고를 수 있습니다.', '다락방'); scope.value = it.scope; return; } Object.assign(it, { scope: v, target: c.avatar, label: c.name }); }
                    else if (v === 'chat') { const id = this.here().chat; if (!id) { globalThis.toastr?.info?.('채팅을 연 상태에서 고를 수 있습니다.', '다락방'); scope.value = it.scope; return; } Object.assign(it, { scope: v, target: id, label: id }); }
                    else Object.assign(it, { scope: 'all', target: '', label: '' });
                    changed(); render();
                });
                const into = el('div', 'ttk-sn-into');
                for (const [key, label] of [['rp', 'RP 응답'], ['gw', '대필']]) {
                    const w = el('label', 'ttk-cd-on'); const c = el('input'); c.type = 'checkbox'; c.checked = it[key]; w.append(c, el('span', '', label));
                    c.addEventListener('change', () => { it[key] = c.checked; changed(); paintCard(); }); into.append(w);
                }
                where.append(el('span', 'ttk-cd-where-label', '적용 범위'), scope, into);
                const text = el('textarea', 'text_pole ttk-cd-code ttk-sn-text'); text.rows = 5; text.maxLength = SNIPPET_TEXT_MAX; text.value = it.text; text.placeholder = '예: 응답은 3~4문단으로 쓰고, {{user}}의 행동이나 대사는 쓰지 않는다.'; text.setAttribute('aria-label', '조각 내용');
                text.addEventListener('input', () => { it.text = body(text.value); paintCard(); });
                text.addEventListener('change', changed);
                const foot = el('div', 'ttk-cd-foot'); const st = el('small', 'ttk-cd-status');
                const tools = el('div', 'ttk-actions ttk-cd-tools');
                const up = btn('위로', () => { if (i < 1) return; [items[i - 1], items[i]] = [items[i], items[i - 1]]; changed(); render(); }); up.disabled = i === 0;
                const down = btn('아래로', () => { if (i >= items.length - 1) return; [items[i + 1], items[i]] = [items[i], items[i + 1]]; changed(); render(); }); down.disabled = i === items.length - 1;
                const del = btn('삭제', async () => { if (confirmAsk && it.text.trim() && !(await confirmAsk(`「${it.name}」 조각을 지울까요?`, { ok: '삭제', danger: true }))) return; items.splice(i, 1); changed(); render(); });
                tools.append(up, down, del); foot.append(st, tools);
                const paintCard = () => { const [t, k] = statusOf(it); st.textContent = `${t} · ${it.text.length.toLocaleString()}자`; st.dataset.state = k; };
                card.paintCard = paintCard; paintCard();
                card.append(head, where, text, foot); list.append(card);
            });
            paint();
        };
        const paint = () => {
            if (!this.enabled) state.textContent = '조각 프롬프트 모듈이 꺼져 있습니다.';
            else {
                const here = this.here(), items = S().items, live = items.filter(it => snippetMatches(it, here));
                const rp = buildSnippetText(items, here, 'rp'), gw = buildSnippetText(items, here, 'gw');
                state.textContent = `조각 ${items.length}개 중 이 채팅에 켜진 것 ${live.length}개 · RP 응답에 ${rp.length.toLocaleString()}자 · 대필에 ${gw.length.toLocaleString()}자`;
            }
            list.querySelectorAll('.ttk-cd-card').forEach(c => c.paintCard?.());
        };
        const actions = el('div', 'ttk-actions');
        actions.append(btn('새 조각', () => {
            if (S().items.length >= SNIPPET_MAX) { globalThis.toastr?.warning?.(`조각은 ${SNIPPET_MAX}개까지 넣을 수 있습니다.`, '다락방'); return; }
            S().items.push(normalizeSnippets({ items: [{ name: `조각 ${S().items.length + 1}` }] }).items[0]); this.save(); render(); list.querySelector('.ttk-cd-card:last-child textarea')?.focus();
        }));
        actions.append(btn('내보내기', () => { const url = URL.createObjectURL(new Blob([JSON.stringify({ format: 'darak-snippets', version: 1, items: S().items }, null, 2)], { type: 'application/json' })); const a = el('a'); a.href = url; a.download = 'darak-snippets.json'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 5000); }));
        const upload = el('input'); upload.type = 'file'; upload.accept = '.json,application/json,.txt,text/plain'; upload.hidden = true;
        actions.append(btn('가져오기', () => upload.click()), upload);
        upload.addEventListener('change', async () => {
            const file = upload.files?.[0]; if (!file) return;
            try {
                if (file.size > 2_000_000) throw Error('2MB 이하 파일만 가져올 수 있습니다.');
                const raw = await file.text(); let add;
                if (/\.txt$/i.test(file.name) || file.type === 'text/plain') add = [{ name: file.name.replace(/\.txt$/i, ''), text: raw }];
                else { const v = JSON.parse(raw); if (v?.format !== 'darak-snippets' || !Array.isArray(v.items)) throw Error('다락방 조각 프롬프트 파일(.json) 또는 글 파일(.txt)만 가져올 수 있습니다.'); add = v.items; }
                const room = SNIPPET_MAX - S().items.length; if (room <= 0) throw Error(`조각은 ${SNIPPET_MAX}개까지 넣을 수 있습니다.`);
                // 가져온 지시문이 바로 생성에 섞이지 않도록 꺼 둔 채로 넣습니다. 이 기기에 없는 봇·채팅 범위는 적용되지 않습니다.
                const fresh = normalizeSnippets({ items: add.slice(0, room).map(x => ({ ...x, id: undefined, on: false })) }).items;
                S().items.push(...fresh); changed(); render();
                globalThis.toastr?.success?.(`조각 ${fresh.length}개를 꺼진 상태로 가져왔습니다. 확인한 뒤 켜 주세요.${add.length > room ? ` 개수 한도로 ${add.length - room}개는 빠졌습니다.` : ''}`, '다락방');
            } catch (e) { globalThis.toastr?.error?.(`가져오기 실패: ${e.message}`, '다락방'); } finally { upload.value = ''; }
        });
        actions.append(el('small', 'ttk-font-status', `최대 ${SNIPPET_MAX}개 · 하나에 ${SNIPPET_TEXT_MAX.toLocaleString()}자`));
        root.append(actions);
        this.onPaint = paint; render();
        return root;
    }
}
