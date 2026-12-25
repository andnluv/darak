/** DARAK — 탭 · 앱 아이콘 (v1.26.0): 파비콘, 탭 제목, 홈 화면 앱의 아이콘과 이름.
 *
 * SillyTavern의 파일은 바꾸지 않습니다. <head>의 아이콘·앱 정보 링크를 잠시 우리 것으로 갈아 두고, 끄면 원래 링크를 되돌려 놓습니다.
 * 파비콘과 제목은 화면에서 바로 만들지만, 앱 아이콘은 휴대폰이 파일로 받아 가므로 「저장 후 닫기」 뒤에 PNG 세 장과 앱 정보(JSON)를 서버에 만들어 둡니다.
 * 휴대폰은 홈 화면에 추가하는 순간의 아이콘과 이름을 가져갑니다. 이미 추가한 앱은 지우고 다시 추가해야 바뀝니다.
 */
import { UserFiles } from './user-files.js';
import { subPanel } from './sub-panel.js';
import { botKey, botLabel } from './bot-theme.js';

export const TAB_TITLE_MAX = 60, APP_NAME_MAX = 30;
const SOURCES = [['key', '다락방 열쇠'], ['char', '캐릭터 사진'], ['file', '내 그림 올리기']];
const FITS = [['cover', '꽉 채우기'], ['contain', '전체 보이기']];
const TITLES = ['{{char}}', '♡ {{char}}', '⋆ {{char}} ⋆', '{{char}} & {{user}}', '{{char}} · SillyTavern'];
const APP_SIZES = [180, 192, 512];
const keys = l => l.map(([v]) => v), pick = (v, l, d) => keys(l).includes(v) ? v : d;
const line = (v, n) => String(v ?? '').replace(/[\r\n\t]+/g, ' ').slice(0, n);
const mine = v => typeof v === 'string' && /^\/user\/files\/ttk_tab_[\w.-]+$/.test(v) ? v : '';
const el = (tag, cls = '', text = '') => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };
const btn = (label, action, cls = '') => { const n = el('button', `ttk-button ${cls}`.trim(), label); n.type = 'button'; n.addEventListener('click', action); return n; };
const toast = (kind, text, o) => globalThis.toastr?.[kind]?.(text, '다락방', o);
const ctx = () => window.SillyTavern?.getContext?.();

export function normalizeBrowserTab(raw) {
    const o = v => v && typeof v === 'object' ? v : {}, r = o(raw), i = o(r.icon), t = o(r.title), a = o(r.app), m = o(a.made);
    const made = typeof m.sig === 'string' && mine(m.manifest) && APP_SIZES.every(s => mine(m[`p${s}`])) ? { sig: m.sig.slice(0, 600), manifest: m.manifest, ...Object.fromEntries(APP_SIZES.map(s => [`p${s}`, m[`p${s}`]])) } : null;
    return {
        icon: { on: i.on === true, src: pick(i.src, SOURCES, 'key'), url: mine(i.url), fit: pick(i.fit, FITS, 'cover') },
        title: { on: t.on === true, text: line(t.text ?? '{{char}}', TAB_TITLE_MAX) },
        app: { on: a.on === true, src: a.src === 'same' || !keys(SOURCES).includes(a.src) ? 'same' : a.src, url: mine(a.url), fit: pick(a.fit, FITS, 'cover'), char: line(a.char, 300), name: line(a.name, APP_NAME_MAX), made },
    };
}

// ---- 그림 ----
const themeColors = () => { const s = getComputedStyle(document.documentElement), hex = (k, d) => { const v = s.getPropertyValue(k).trim(); return /^#[0-9a-f]{3,8}$/i.test(v) ? v : d; }; return { bg: hex('--ttk-bg', '#F5F1E6'), accent: hex('--ttk-accent', '#7A5C44') }; };
/** 로딩 화면의 열쇠(css/panel/79-ui-polish.css)와 같은 모양. 작은 칸에서도 보이게 비스듬히 놓고 선을 굵게 하며, 읽을 수 없는 크기의 글자는 뺀다. */
function keySvg({ bg, accent }, app) {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 64 64">${app ? `<rect width="64" height="64" fill="${bg}"/>` : `<rect x="1" y="1" width="62" height="62" rx="14" fill="${bg}" stroke="${accent}" stroke-opacity=".35" stroke-width="2"/>`}<g transform="translate(32 32) rotate(-45) scale(${app ? .88 : 1.08}) translate(-31 -12)" fill="none" stroke="${accent}" stroke-width="${app ? 2.6 : 4}" stroke-linecap="round"><circle cx="11" cy="12" r="7"/>${app ? '<circle cx="11" cy="12" r="2.4"/>' : ''}<path d="M18 12h40M48 12v6M54 12v4"/></g></svg>`;
}
async function loadImage(src) { const i = new Image(); i.src = src; await i.decode(); return i; }
/** @param {{src:string, url:string, fit:string, char:string}} pic @returns {Promise<HTMLCanvasElement|null>} 그릴 것이 없으면 null */
async function drawIcon(pic, size, app) {
    const colors = themeColors(), key = pic.src === 'key', from = key ? `data:image/svg+xml,${encodeURIComponent(keySvg(colors, app))}` : pic.src === 'char' ? pic.char && `/characters/${encodeURIComponent(pic.char)}` : pic.url;
    if (!from) return null;
    const img = await loadImage(from), c = el('canvas'), g = c.getContext('2d'); c.width = c.height = size; g.imageSmoothingQuality = 'high';
    if (app) { g.fillStyle = colors.bg; g.fillRect(0, 0, size, size); } // 투명한 곳은 휴대폰에서 검게 나온다
    else if (!key && pic.fit !== 'contain') { g.beginPath(); g.roundRect?.(0, 0, size, size, size * .2); if (g.roundRect) g.clip(); }
    const w = img.naturalWidth, h = img.naturalHeight, k = (pic.fit === 'contain' && pic.src === 'file' ? Math.min : Math.max)(size / w, size / h);
    // 캐릭터 사진은 얼굴이 위쪽에 있어 위를 남기고 자른다.
    g.drawImage(img, (size - w * k) / 2, (size - h * k) * (pic.src === 'char' && h > w ? .08 : .5), w * k, h * k); return c;
}

export class BrowserTab {
    /** @param {{getSettings:()=>object, save:()=>void, isHeld:()=>boolean, isOn:()=>boolean, targets:()=>object[], saveNow:()=>void}} o
     *  isOn: 디자인 모듈이 켜져 있는지. targets · saveNow: 저장한 뒤에 만든 파일 주소를 (편집 중이면 복사본에도) 적는 길 */
    constructor(o) {
        Object.assign(this, o); this.files = new UserFiles({ prefix: 'ttk_tab_', isHeld: o.isHeld, used: () => JSON.stringify(this.targets()) });
        this.saved = new Map(); this.token = 0; this.repaint = () => {}; this.handlers = null; this.job = null;
    }
    charFile() { const c = ctx(); return c?.groupId != null && c.groupId !== '' ? '' : c?.characters?.[c?.characterId]?.avatar || ''; }
    iconPic() { return { ...this.getSettings().icon, char: this.charFile() }; }
    appPic() { const { icon, app } = this.getSettings(), p = app.src === 'same' ? icon : app; return { src: p.src, url: p.url, fit: p.fit, char: app.char || this.charFile() }; }
    titleText() {
        const c = ctx(), t = this.getSettings().title.text, open = botKey(c);
        if (!t.trim() || !open && /\{\{\s*char\s*\}\}/i.test(t)) return ''; // 채팅을 열지 않았으면 원래 제목
        return t.replace(/\{\{\s*(char|user)\s*\}\}/gi, (_m, k) => k.toLowerCase() === 'char' ? botLabel(c) : c?.name1 || '').trim();
    }

    // ---- 붙이고 떼기 ----
    /** 원래 있던 태그를 빼 두고 우리 태그를 넣는다. make가 null이면 되돌린다. */
    swap(name, selector, make) {
        const own = document.head.querySelector(`[data-ttk-tab="${name}"]`);
        if (!make) { own?.remove(); const old = this.saved.get(name); if (old) { document.head.append(...old); this.saved.delete(name); } return; }
        if (!this.saved.has(name)) { const old = [...document.head.querySelectorAll(selector)].filter(n => !n.dataset.ttkTab); for (const n of old) n.remove(); this.saved.set(name, old); }
        const same = own && Object.entries(make.attrs).every(([k, v]) => own.getAttribute(k) === v); if (same) return;
        const n = el(make.tag); n.dataset.ttkTab = name; for (const [k, v] of Object.entries(make.attrs)) n.setAttribute(k, v); own?.remove(); document.head.append(n);
    }
    async apply() {
        const s = this.getSettings(), on = this.isOn(), token = ++this.token; this.listen(on && (s.icon.on || s.title.on));
        const title = on && s.title.on ? this.titleText() : '';
        if (title) { if (this.title0 === undefined) this.title0 = document.title; document.title = title; } else if (this.title0 !== undefined) { document.title = this.title0; this.title0 = undefined; }
        const made = on && s.app.on ? s.app.made : null, name = s.app.name.trim() || 'SillyTavern';
        this.swap('manifest', 'link[rel="manifest"]', made && { tag: 'link', attrs: { rel: 'manifest', crossorigin: 'use-credentials', href: made.manifest } });
        this.swap('touch', 'link[rel^="apple-touch-icon"]', made && { tag: 'link', attrs: { rel: 'apple-touch-icon', sizes: '180x180', href: made.p180 } });
        this.swap('name', 'meta[name="apple-mobile-web-app-title"]', made && { tag: 'meta', attrs: { name: 'apple-mobile-web-app-title', content: name } });
        let href = '';
        if (on && s.icon.on) try { const p = this.iconPic(); href = p.src === 'file' && /\.gif$/i.test(p.url) ? p.url : (await drawIcon(p, 64, false))?.toDataURL('image/png') || ''; } catch (e) { console.warn('[DARAK] 파비콘을 만들지 못했습니다', e); }
        if (token === this.token) this.swap('icon', 'link[rel~="icon"]', href && { tag: 'link', attrs: { rel: 'icon', href } });
        this.repaint();
    }
    listen(on) {
        const c = ctx(), ev = c?.eventSource, T = c?.eventTypes || c?.event_types || {};
        if (!on) { for (const [t, f] of this.handlers || []) ev?.removeListener?.(t, f); this.handlers = null; return; }
        if (this.handlers || !ev) return;
        const f = () => this.apply(); this.handlers = [T.CHAT_CHANGED, T.CHARACTER_EDITED, T.CHARACTER_RENAMED, T.PERSONA_CHANGED].filter(Boolean).map(t => [t, f]);
        for (const [t] of this.handlers) ev.on(t, f);
    }

    // ---- 앱 아이콘 파일 ----
    /** 설정 창이 닫힌 뒤: 바뀐 것이 있으면 앱 아이콘을 새로 만들고, 쓰지 않는 파일을 지운다. */
    settle() { return this.job = (this.job || Promise.resolve()).then(() => this.publish()).catch(e => { console.error('[DARAK] 앱 아이콘 오류', e); toast('error', `앱 아이콘을 만들지 못했습니다: ${e.message}`); }).then(() => this.files.settle()); }
    async publish() {
        if (this.isHeld() || !this.isOn()) return;
        const { app } = this.getSettings(), old = app.made;
        // 어느 캐릭터 사진인지 한 번 정해 두어야, 다른 채팅에서 저장할 때마다 아이콘이 바뀌지 않는다.
        if (app.on && !app.char) for (const t of this.targets()) t.app.char = this.charFile();
        const put = v => { for (const t of this.targets()) t.app.made = v; if (old) for (const u of Object.values(old)) this.files.release(u); this.saveNow(); };
        if (!app.on) { if (old) put(null); return; }
        const pic = this.appPic(), name = app.name.trim() || 'SillyTavern', { bg, accent } = themeColors();
        const what = JSON.stringify([pic.src, pic.src === 'file' ? [pic.url, pic.fit] : pic.src === 'char' ? pic.char : '', name]), sig = `${what}|${bg}|${accent}`;
        if (old?.sig === sig && await fetch(old.manifest, { method: 'HEAD', cache: 'no-store' }).then(r => r.ok).catch(() => true)) return;
        const made = { sig };
        for (const size of APP_SIZES) {
            const c = await drawIcon(pic, size, true); if (!c) throw Error(pic.src === 'char' ? '캐릭터 채팅을 연 뒤 다시 저장해 주세요.' : '쓸 그림을 먼저 골라 주세요.');
            made[`p${size}`] = await this.files.putBlob(await new Promise(r => c.toBlob(r, 'image/png')), 'png');
        }
        const icons = [192, 512].map(n => ({ src: made[`p${n}`], sizes: `${n}x${n}`, type: 'image/png', purpose: 'any' }));
        made.manifest = await this.files.putBlob(new Blob([JSON.stringify({ id: '/', name, short_name: name, start_url: '/', scope: '/', display: 'standalone', theme_color: bg, background_color: bg, icons })], { type: 'application/json' }), 'json');
        put(made); await this.apply();
        if (old?.sig.split('|')[0] !== what) toast('success', '앱 아이콘을 준비했습니다. 휴대폰 브라우저에서 「홈 화면에 추가」를 누르면 새 아이콘과 이름으로 추가됩니다.', { timeOut: 9000 });
    }

    // ---- 설정 칸 ----
    buildPanel({ section, checkRow }) {
        const S = () => this.getSettings(), { entry, sub, now } = subPanel({ section, title: '탭 · 앱 아이콘', note: '파비콘 · 탭 제목 · 홈 화면 아이콘과 이름', searchable: true, onOpen: () => paint() }); sub.classList.add('ttk-bt');
        let timer = 0; const changed = () => { this.save(); clearTimeout(timer); timer = setTimeout(() => this.apply(), 150); };
        const field = (text, control) => { const row = el('label', 'ttk-field'); row.append(el('strong', '', text), control); return row; };
        const select = (text, list, value, set) => { const s = el('select'); for (const [v, t] of list) s.append(new Option(t, v)); s.value = value; s.addEventListener('change', () => { set(s.value); changed(); }); return field(text, s); };
        const toggled = (label, desc, o, box) => { const { row, box: c } = checkRow(label, desc); c.checked = o.on; box.hidden = !o.on; c.addEventListener('change', () => { o.on = c.checked; box.hidden = !o.on; changed(); }); return row; };
        /** 그림 고르기 한 벌. o = 설정의 icon 또는 app */
        const picture = (o, list, onPick) => {
            const box = el('div', 'ttk-bt-pic'), file = el('input'), up = el('div', 'ttk-actions'); file.type = 'file'; file.accept = 'image/png,image/gif,image/jpeg,image/webp,image/avif'; file.hidden = true; file.setAttribute('aria-label', '아이콘 그림 파일');
            const choose = btn('그림 고르기', () => file.click()), state = el('small', 'ttk-font-status'), fit = select('그림 맞춤', FITS, o.fit, v => { o.fit = v; });
            const sync = () => { up.hidden = fit.hidden = o.src !== 'file'; choose.textContent = o.url ? '그림 바꾸기' : '그림 고르기'; state.textContent = o.url ? '올린 그림을 쓰는 중' : '정사각형 PNG가 가장 깔끔합니다.'; };
            file.addEventListener('change', async () => {
                const f = file.files?.[0]; file.value = ''; if (!f) return; choose.disabled = true;
                try { const url = await this.files.putImage(f); this.files.release(o.url); o.url = url; sync(); changed(); } catch (e) { toast('error', `그림을 올리지 못했습니다: ${e.message}`); } finally { choose.disabled = false; this.files.settle(); }
            });
            up.append(choose, file, state); box.append(select('그림', list, o.src, v => { o.src = v; onPick?.(); sync(); }), up, fit); sync(); return box;
        };
        const s = S(), tab = el('div', 'ttk-bt-tab'), tabIcon = el('img'), tabText = el('span'); tabIcon.alt = ''; tab.append(tabIcon, tabText); tab.setAttribute('aria-label', '브라우저 탭 미리보기');
        const phone = el('div', 'ttk-bt-app'), appIcon = el('img'), appText = el('span'); appIcon.alt = ''; phone.append(appIcon, appText); phone.setAttribute('aria-label', '홈 화면 미리보기');

        const iconBox = picture(s.icon, SOURCES, () => { if (s.app.src === 'same') freeze(); });
        const text = el('input', 'text_pole'); text.type = 'text'; text.maxLength = TAB_TITLE_MAX; text.value = s.title.text; text.addEventListener('input', () => { s.title.text = text.value; changed(); });
        const titleBox = el('div', 'ttk-bt-pic'), chips = el('div', 'ttk-chips');
        for (const t of TITLES) { const b = el('button', 'ttk-chip', t.replace('{{char}}', '캐릭터').replace('{{user}}', '나')); b.type = 'button'; b.addEventListener('click', () => { text.value = s.title.text = t; changed(); }); chips.append(b); }
        titleBox.append(field('제목', text), chips, el('p', 'ttk-note', '{{char}}는 지금 캐릭터, {{user}}는 내 이름입니다. 채팅을 열지 않았을 때는 원래 제목이 보입니다.'));
        const freeze = () => { s.app.char = this.charFile(); };
        const appBox = el('div', 'ttk-bt-pic'), name = el('input', 'text_pole'); name.type = 'text'; name.maxLength = APP_NAME_MAX; name.value = s.app.name; name.placeholder = 'SillyTavern'; name.addEventListener('input', () => { s.app.name = name.value; changed(); });
        appBox.append(phone, picture(s.app, [['same', '파비콘과 같은 그림'], ...SOURCES], freeze), field('앱 이름', name),
            el('p', 'ttk-note', '「저장 후 닫기」를 누르면 준비됩니다. 이미 홈 화면에 있는 아이콘은 바뀌지 않으니, 지운 뒤 휴대폰 브라우저에서 「홈 화면에 추가」를 다시 눌러 주세요.'),
            el('p', 'ttk-note', '「테마 이미지 교체」로 넣은 그림과 바꾼 아이콘은 그 기기에만 저장됩니다. 홈 화면 앱을 지우면 함께 사라질 수 있으니 원본을 먼저 챙겨 두세요. 채팅과 설정은 서버에 있어 그대로입니다.'));
        sub.append(tab, toggled('파비콘 바꾸기', '브라우저 탭의 작은 그림', s.icon, iconBox), iconBox, toggled('탭 제목 바꾸기', '브라우저 탭의 글자', s.title, titleBox), titleBox, toggled('앱 아이콘 바꾸기', '휴대폰 홈 화면에 추가할 때의 그림과 이름', s.app, appBox), appBox);

        let seq = 0;
        const paint = async () => {
            now.textContent = [s.icon.on && '파비콘', s.title.on && '제목', s.app.on && '앱'].filter(Boolean).join(' · ') || '기본'; if (sub.hidden) return;
            const n = ++seq; tabText.textContent = s.title.on && this.titleText() || this.title0 || document.title;
            tabIcon.src = document.head.querySelector('link[rel~="icon"]')?.href || '/favicon.ico'; appText.textContent = s.app.name.trim() || 'SillyTavern';
            if (s.app.on) { const c = await drawIcon(this.appPic(), 180, true).catch(() => null); if (n === seq) appIcon.src = c ? c.toDataURL('image/png') : '/img/apple-icon-144x144.png'; }
        };
        paint(); this.repaint = paint; return [entry, sub];
    }
}
