/** DARAK — CSS 서랍 (v1.8.0).
 *
 * 내 CSS를 여러 개 넣어 두고 각각 켜고 끕니다. 적용 범위는 전체 / SillyTavern 테마 / 다락방 테마 / 봇.
 * 켜진 CSS는 <style id="ttk-css-drawer"> 하나로 묶어 <body> 맨 끝에 둡니다. <head>의 다락방 디자인과
 * SillyTavern 사용자 CSS(custom-style)보다 문서 순서가 뒤라서, 선택자 우선순위가 같으면 서랍의 CSS가 이깁니다.
 * SillyTavern 설정이나 테마 파일은 바꾸지 않습니다.
 */
export const CSS_DRAWER_MAX = 50;
export const CSS_DRAWER_CSS_MAX = 50000;
export const CSS_DRAWER_NAME_MAX = 40;
export const CSS_DRAWER_SCOPES = [['all', '전체'], ['stTheme', 'SillyTavern 테마'], ['darakTheme', '다락방 테마'], ['char', '봇']];
const STYLE_ID = 'ttk-css-drawer';
const DARAK_THEMES = ['paper', 'nocturne', 'porcelain', 'studio', 'mukun', 'yuanchuang', 'najeon', 'onebit', 'neon', 'yeobaek', 'stamp', 'journal', 'mirror', 'veil', 'nightcap', 'instant', 'film', 'digicam', 'viewfinder', 'hkplate', 'hkprint', 'advent', 'xstitch', 'xcard', 'dotsim', 'lace', 'circuit', 'holo'];

const el = (tag, cls = '', text = '') => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };
const uid = () => Math.random().toString(36).slice(2, 10);
const line = (v, n) => String(v ?? '').replace(/[\r\n\t]+/g, ' ').slice(0, n);

export function normalizeCssDrawer(raw = {}) {
    const r = raw && typeof raw === 'object' ? raw : {};
    const items = (Array.isArray(r.items) ? r.items : []).slice(0, CSS_DRAWER_MAX).map((x, i) => {
        const o = x && typeof x === 'object' ? x : {};
        const scope = CSS_DRAWER_SCOPES.some(s => s[0] === o.scope) ? o.scope : 'all';
        let target = scope === 'all' ? '' : line(o.target, 300);
        if (scope === 'darakTheme' && !DARAK_THEMES.includes(target)) target = 'paper';
        return { id: typeof o.id === 'string' && o.id ? o.id.slice(0, 20) : uid(), name: line(o.name, CSS_DRAWER_NAME_MAX) || `CSS ${i + 1}`, on: o.on !== false, scope, target, label: scope === 'char' ? line(o.label, 120) : '', css: String(o.css ?? '').slice(0, CSS_DRAWER_CSS_MAX) };
    });
    return { items };
}

/** CSS 하나가 지금 화면에 맞는지. here = { stTheme, darakTheme(null이면 디자인 꺼짐), chars:[avatar…] } */
export function cssDrawerMatches(it, here) {
    if (!it.on || !it.css.trim()) return false;
    switch (it.scope) {
        case 'stTheme': return !!it.target && it.target === here.stTheme;
        case 'darakTheme': return !!here.darakTheme && it.target === here.darakTheme;
        case 'char': return !!it.target && (here.chars || []).includes(it.target);
        default: return true;
    }
}
/** 주석 닫기(*\/)가 이름에 섞여도 CSS가 깨지지 않게 합니다. */
export function buildCssDrawerCss(items, here) {
    return items.filter(it => cssDrawerMatches(it, here)).map(it => `/* 다락방 CSS 서랍: ${it.name.replace(/\*\//g, '* /')} */\n${it.css}`).join('\n\n');
}

export class CssDrawer {
    /** @param {{getSettings:()=>object, save:()=>void, getDarakTheme:()=>string|null, darakThemeNames?:object}} o */
    constructor({ getSettings, save, getDarakTheme, darakThemeNames } = {}) {
        Object.assign(this, { getSettings, save: save || (() => {}), getDarakTheme: getDarakTheme || (() => null), darakThemeNames: darakThemeNames || {} });
        this.enabled = false; this.onPaint = null; this.onWake = () => this.apply(); this.timer = 0;
    }
    ctx() { return window.SillyTavern?.getContext?.(); }
    stTheme() { const v = document.getElementById('themes')?.value || this.ctx()?.powerUserSettings?.theme || ''; return String(v).replace(/\.(css|less)$/i, ''); }
    stThemeNames() { return [...document.querySelectorAll('#themes option')].map(o => o.value.replace(/\.(css|less)$/i, '')).filter(Boolean); }
    chars() {
        const c = this.ctx(), out = [];
        try {
            if (c?.groupId) { const g = (c.groups || []).find(x => x.id === c.groupId); for (const a of g?.members || []) out.push(a); }
            else { const ch = c?.characters?.[c?.characterId]; if (ch?.avatar) out.push(ch.avatar); }
        } catch { /* 문맥을 못 읽으면 봇 범위는 적용 안 함 */ }
        return out;
    }
    charList() { const c = this.ctx(); return (c?.characters || []).filter(ch => ch?.avatar).map(ch => ({ avatar: ch.avatar, name: ch.name || ch.avatar })).sort((a, b) => a.name.localeCompare(b.name, 'ko')); }
    here() { return { stTheme: this.stTheme(), darakTheme: this.getDarakTheme(), chars: this.chars() }; }

    start() {
        if (this.enabled) { this.apply(); return; }
        this.enabled = true;
        const c = this.ctx(), ev = c?.eventSource, T = c?.eventTypes || c?.event_types || {};
        this.handlers = [[T.CHAT_CHANGED, this.onWake], [T.SETTINGS_UPDATED, this.onWake]].filter(h => h[0]);
        for (const [t, f] of this.handlers) ev?.on?.(t, f);
        document.getElementById('themes')?.addEventListener('change', this.onWake);
        this.apply();
    }
    stop() {
        if (!this.enabled) return;
        this.enabled = false;
        const ev = this.ctx()?.eventSource; for (const [t, f] of this.handlers || []) ev?.removeListener?.(t, f);
        document.getElementById('themes')?.removeEventListener('change', this.onWake);
        clearTimeout(this.timer); document.getElementById(STYLE_ID)?.remove(); this.onPaint?.();
    }
    /** 켜진 CSS를 모아 <body> 맨 끝의 style 하나로 둡니다. 뒤에 다른 style이 붙어 있으면 다시 맨 끝으로 옮깁니다. */
    apply() {
        if (!this.enabled) return;
        const css = buildCssDrawerCss(this.getSettings().items, this.here());
        let s = document.getElementById(STYLE_ID);
        if (!css) { s?.remove(); this.onPaint?.(); return; }
        if (!s) { s = el('style'); s.id = STYLE_ID; }
        if (s.textContent !== css) s.textContent = css;
        if (s.parentNode !== document.body || [...document.body.querySelectorAll('style,link[rel=stylesheet]')].pop() !== s) document.body.append(s);
        this.onPaint?.();
    }
    later() { clearTimeout(this.timer); this.timer = setTimeout(() => this.apply(), 250); }

    // ---- 설정 칸 ----
    buildPanel({ btn, confirmAsk } = {}) {
        const root = el('div', 'ttk-controls ttk-cd-panel'), S = () => this.getSettings();
        root.append(el('p', 'ttk-note', '서랍의 CSS는 다락방 디자인과 SillyTavern 사용자 CSS보다 나중에 적용되어, 선택자가 같으면 서랍의 CSS가 이깁니다. 그래도 바뀌지 않으면 값 뒤에 !important를 붙여 보세요. 입력하는 동안 화면에 바로 반영됩니다.'));
        const state = el('p', 'ttk-note ttk-cd-state'); state.setAttribute('aria-live', 'polite'); root.append(state);
        const list = el('div', 'ttk-cd-list'); root.append(list);
        const changed = () => { this.save(); this.later(); };
        const statusOf = it => {
            if (!this.enabled) return ['모듈 꺼짐', 'off'];
            if (!it.on) return ['꺼짐', 'off'];
            if (!it.css.trim()) return ['비어 있음', 'off'];
            if (cssDrawerMatches(it, this.here())) return ['지금 적용 중', 'on'];
            if (it.scope === 'darakTheme' && !this.getDarakTheme()) return ['적용 안 됨 · 다락방 디자인이 꺼져 있음', 'off'];
            return ['적용 안 됨 · 지금 화면이 범위 밖', 'off'];
        };
        const targetOptions = (sel, it) => {
            sel.replaceChildren();
            if (it.scope === 'stTheme') { const names = this.stThemeNames(); if (it.target && !names.includes(it.target)) names.unshift(it.target); for (const n of names) sel.append(new Option(n, n)); }
            else if (it.scope === 'darakTheme') for (const k of DARAK_THEMES) sel.append(new Option(this.darakThemeNames[k]?.name || k, k));
            else if (it.scope === 'char') { const chars = this.charList(); if (it.target && !chars.some(c => c.avatar === it.target)) chars.unshift({ avatar: it.target, name: it.label || it.target }); for (const c of chars) sel.append(new Option(c.name, c.avatar)); }
            sel.hidden = it.scope === 'all'; sel.value = it.target;
        };
        const defaultTarget = scope => {
            if (scope === 'stTheme') return { target: this.stTheme(), label: '' };
            if (scope === 'darakTheme') return { target: this.getDarakTheme() || 'paper', label: '' };
            if (scope === 'char') { const c = this.ctx(), ch = c?.groupId ? null : c?.characters?.[c?.characterId]; const first = ch?.avatar ? { avatar: ch.avatar, name: ch.name } : this.charList()[0]; return first ? { target: first.avatar, label: first.name } : { target: '', label: '' }; }
            return { target: '', label: '' };
        };
        const render = () => {
            const items = S().items; list.replaceChildren();
            if (!items.length) list.append(el('p', 'ttk-note ttk-cd-empty', '서랍이 비어 있습니다. 아래 [새 CSS]를 눌러 시작하세요.'));
            items.forEach((it, i) => {
                const card = el('div', 'ttk-cd-card'); card.classList.toggle('is-off', !it.on);
                const head = el('div', 'ttk-cd-head');
                const name = el('input', 'text_pole ttk-cd-name'); name.type = 'text'; name.maxLength = CSS_DRAWER_NAME_MAX; name.value = it.name; name.setAttribute('aria-label', 'CSS 이름');
                name.addEventListener('change', () => { it.name = line(name.value, CSS_DRAWER_NAME_MAX) || `CSS ${i + 1}`; name.value = it.name; changed(); });
                const onWrap = el('label', 'ttk-cd-on'); const on = el('input'); on.type = 'checkbox'; on.checked = it.on; onWrap.append(on, el('span', '', '사용'));
                on.addEventListener('change', () => { it.on = on.checked; card.classList.toggle('is-off', !it.on); changed(); paintCard(); });
                head.append(name, onWrap);
                const where = el('div', 'ttk-cd-where');
                const scope = el('select', 'ttk-cd-scope'); scope.setAttribute('aria-label', '적용 범위'); for (const [v, t] of CSS_DRAWER_SCOPES) scope.append(new Option(t, v)); scope.value = it.scope;
                const target = el('select', 'ttk-cd-target'); target.setAttribute('aria-label', '적용 대상'); targetOptions(target, it);
                scope.addEventListener('change', () => { it.scope = scope.value; Object.assign(it, defaultTarget(it.scope)); targetOptions(target, it); changed(); paintCard(); });
                target.addEventListener('change', () => { it.target = target.value; if (it.scope === 'char') it.label = target.selectedOptions[0]?.textContent || ''; changed(); paintCard(); });
                where.append(el('span', 'ttk-cd-where-label', '적용 범위'), scope, target);
                const code = el('textarea', 'text_pole ttk-cd-code'); code.rows = 7; code.maxLength = CSS_DRAWER_CSS_MAX; code.spellcheck = false; code.value = it.css; code.placeholder = '#chat .mes { border-radius: 12px; }'; code.setAttribute('aria-label', 'CSS');
                code.setAttribute('autocapitalize', 'off'); code.setAttribute('autocomplete', 'off'); code.setAttribute('autocorrect', 'off');
                code.addEventListener('input', () => { it.css = code.value.slice(0, CSS_DRAWER_CSS_MAX); changed(); paintCard(); });
                const foot = el('div', 'ttk-cd-foot'); const st = el('small', 'ttk-cd-status');
                const tools = el('div', 'ttk-actions ttk-cd-tools');
                const up = btn('위로', () => { if (i < 1) return; [items[i - 1], items[i]] = [items[i], items[i - 1]]; changed(); render(); }); up.disabled = i === 0;
                const down = btn('아래로', () => { if (i >= items.length - 1) return; [items[i + 1], items[i]] = [items[i], items[i + 1]]; changed(); render(); }); down.disabled = i === items.length - 1;
                const del = btn('삭제', async () => { if (confirmAsk && it.css.trim() && !(await confirmAsk(`「${it.name}」 CSS를 지울까요?`, { ok: '삭제', danger: true }))) return; items.splice(i, 1); changed(); render(); });
                tools.append(up, down, del); foot.append(st, tools);
                const paintCard = () => { const [t, k] = statusOf(it); st.textContent = `${t} · ${it.css.length.toLocaleString()}자`; st.dataset.state = k; };
                card.paintCard = paintCard; paintCard();
                card.append(head, where, code, foot); list.append(card);
            });
            paint();
        };
        const paint = () => {
            if (!this.enabled) state.textContent = 'CSS 서랍 모듈이 꺼져 있습니다.';
            else { const n = S().items.filter(it => cssDrawerMatches(it, this.here())).length, dt = this.getDarakTheme(); state.textContent = `CSS ${S().items.length}개 중 지금 적용 중 ${n}개 · 지금 화면: SillyTavern 테마 「${this.stTheme() || '기본'}」${dt ? ` · 다락방 테마 「${this.darakThemeNames[dt]?.name || dt}」` : ' · 다락방 디자인 꺼짐'}`; }
            list.querySelectorAll('.ttk-cd-card').forEach(c => c.paintCard?.());
        };
        const actions = el('div', 'ttk-actions');
        actions.append(btn('새 CSS', () => { if (S().items.length >= CSS_DRAWER_MAX) { globalThis.toastr?.warning?.(`CSS는 ${CSS_DRAWER_MAX}개까지 넣을 수 있습니다.`, '다락방'); return; } S().items.push({ id: uid(), name: `CSS ${S().items.length + 1}`, on: true, scope: 'all', target: '', label: '', css: '' }); this.save(); render(); list.querySelector('.ttk-cd-card:last-child textarea')?.focus(); }));
        actions.append(btn('내보내기', () => { const url = URL.createObjectURL(new Blob([JSON.stringify({ format: 'darak-css-drawer', version: 1, items: S().items }, null, 2)], { type: 'application/json' })); const a = el('a'); a.href = url; a.download = 'darak-css-drawer.json'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 5000); }));
        const upload = el('input'); upload.type = 'file'; upload.accept = '.json,application/json,.css,text/css'; upload.hidden = true;
        actions.append(btn('가져오기', () => upload.click()), upload);
        upload.addEventListener('change', async () => {
            const file = upload.files?.[0]; if (!file) return;
            try {
                if (file.size > 2_000_000) throw Error('2MB 이하 파일만 가져올 수 있습니다.');
                const text = await file.text(); let add;
                if (/\.css$/i.test(file.name) || file.type === 'text/css') add = [{ name: file.name.replace(/\.css$/i, ''), css: text }];
                else { const v = JSON.parse(text); if (v?.format !== 'darak-css-drawer' || !Array.isArray(v.items)) throw Error('다락방 CSS 서랍 파일(.json) 또는 CSS 파일(.css)만 가져올 수 있습니다.'); add = v.items; }
                const room = CSS_DRAWER_MAX - S().items.length; if (room <= 0) throw Error(`CSS는 ${CSS_DRAWER_MAX}개까지 넣을 수 있습니다.`);
                const fresh = normalizeCssDrawer({ items: add.slice(0, room) }).items.map(x => ({ ...x, id: uid() }));
                S().items.push(...fresh); changed(); render();
                globalThis.toastr?.success?.(`CSS ${fresh.length}개를 가져왔습니다.${add.length > room ? ` 개수 한도로 ${add.length - room}개는 빠졌습니다.` : ''}`, '다락방');
            } catch (e) { globalThis.toastr?.error?.(`가져오기 실패: ${e.message}`, '다락방'); } finally { upload.value = ''; }
        });
        actions.append(el('small', 'ttk-font-status', `최대 ${CSS_DRAWER_MAX}개 · 하나에 ${CSS_DRAWER_CSS_MAX.toLocaleString()}자`));
        root.append(actions);
        this.onPaint = paint; render();
        return root;
    }
}
