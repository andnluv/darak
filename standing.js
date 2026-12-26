/** DARAK — 스탠딩 (v1.27.0). 비주얼노벨 테마가 프로필 사진 대신 세우는 투명 그림.
 *
 * 봇·페르소나마다 그림을 여러 장 두고, 그중 하나를 새 메시지의 기본으로 씁니다. SillyTavern의 프로필 사진은 건드리지 않습니다.
 *  - 올릴 때 자르기: 투명한 빈 곳은 자동으로 잘라 내고, 직접 끌어서 고칠 수 있습니다. 자른 그림만 서버에 올립니다.
 *  - 크기·위치는 숫자로만 기억하므로 언제든 다시 맞출 수 있습니다.
 *  - 메시지에 쓴 그림은 message.extra.ttk_standing에 적어, 기본 그림을 바꿔도 지난 메시지는 그대로입니다.
 *  - 한마디: 장면에 띄우는 짧은 문구. 여러 줄이면 메시지마다 돌아가며 보입니다. 채팅과 모델에는 전달하지 않습니다.
 */
import { toBase64 } from './avatars.js';
import { confirmAsk } from './dialogs.js';

export const STANDING_MAX = 24, LINES_MAX = 600;
const EDIT_SIDE = 2400, SAVE_SIDE = 1600;
const URL_OK = /^\/?user\/files\/[\w.\-%]+$/;
const num = (v, lo, hi, d) => { v = Number(v); return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; };
export const normalizeStandFit = f => ({ s: num(f?.s, .4, 3, 1), x: num(f?.x, -60, 60, 0), y: num(f?.y, -60, 60, 0) });

export function normalizeStanding(raw = {}) {
    const owners = {};
    for (const [key, v] of Object.entries(raw?.owners && typeof raw.owners === 'object' ? raw.owners : {})) {
        if (!/^(char|persona):/.test(key) || key.length > 300) continue;
        const images = (Array.isArray(v?.images) ? v.images : []).filter(i => i && typeof i.id === 'string' && typeof i.url === 'string' && URL_OK.test(i.url)).slice(0, STANDING_MAX)
            .map(i => ({ id: i.id.slice(0, 40), url: i.url.startsWith('/') ? i.url : `/${i.url}`, name: String(i.name || '').slice(0, 40), w: num(i.w, 1, 8000, 1), h: num(i.h, 1, 8000, 2), hx: num(i.hx, 0, 1, .5), fit: normalizeStandFit(i.fit) }));
        const lines = String(v?.lines || '').slice(0, LINES_MAX);
        if (images.length || lines.trim()) owners[key] = { images, active: images.some(i => i.id === v?.active) ? v.active : images[0]?.id || null, lines };
    }
    return { owners };
}
/** 메시지 번호에 맞는 한마디 한 줄. */
export const lineAt = (lines, no) => { const l = String(lines || '').split('\n').map(s => s.trim()).filter(Boolean); return l.length ? l[Math.abs(Number(no) || 0) % l.length] : ''; };

// ---- 놓는 자리 ----
/** 키가 큰 전신 그림은 얼굴이 작아지지 않게 상반신이 보이는 크기부터 시작한다. 무대 높이에 대한 그림 높이의 비율. */
// ST.exe는 액자가 작아, 머리카락이 옆으로 퍼진 그림도 얼굴이 잘 보이는 크기에서 시작한다.
export const baseHeight = (ratio, small = false) => Math.min(1.8, Math.max(small ? 1.36 : .94, .94 + (ratio - 1.15) * .75));
export function placeArt(node, pic) {
    const f = pic.fit || { s: 1, x: 0, y: 0 }, h = pic.photo ? 1 : baseHeight(pic.h / pic.w, ['dotsim', 'lace'].includes(document.documentElement.dataset.ttkTheme)) * f.s;
    for (const [k, v] of [['--sh', h.toFixed(3)], ['--sf', String(f.s)], ['--sx', `${f.x}%`], ['--sy', `${f.y}%`]]) if (node.style.getPropertyValue(k) !== v) node.style.setProperty(k, v);
    node.classList.toggle('ttk-stage-photo', !!pic.photo);
}
/** 작은 창에 얼굴만 보이게 하는 배경 크기·위치. */
export function paintFace(node, pic) {
    if (!pic?.url) { node.style.removeProperty('background-image'); return; }
    const url = `url("${pic.url}")`; if (node.style.backgroundImage !== url) node.style.backgroundImage = url;
    if (pic.photo) { node.style.backgroundSize = 'cover'; node.style.backgroundPosition = 'center 20%'; return; }
    const r = pic.h / pic.w, tall = Math.min(1, Math.max(0, (r - 1.9) / .8)), side = Math.min(1, (.37 - .19 * tall) * r); // 창 한 변 = 그림 너비의 side배. 허벅지까지면 머리가 높이의 3분의 1, 전신이면 6분의 1쯤
    const kx = 1 / side, pos = (c, k) => Math.abs(k - 1) < 1e-6 ? 50 : Math.min(100, Math.max(0, (.5 - c * k) / (1 - k) * 100));
    node.style.backgroundSize = `${kx * 100}% auto`; // 높이는 auto: 세로로 긴 창에서도 얼굴이 늘어나지 않는다
    node.style.backgroundPosition = `${pos(pic.hx ?? .5, kx)}% 0%`;
}

// ---- 자르기 ----
/** 투명하지 않은 부분의 상자와 머리 가운데(0~1). 투명한 곳이 없으면 clear=false. */
export function measure(canvas) {
    const k = Math.min(1, 600 / Math.max(canvas.width, canvas.height)), w = Math.max(1, Math.round(canvas.width * k)), h = Math.max(1, Math.round(canvas.height * k));
    const t = document.createElement('canvas'); t.width = w; t.height = h; const g = t.getContext('2d', { willReadFrequently: true }); g.drawImage(canvas, 0, 0, w, h);
    const d = g.getImageData(0, 0, w, h).data; let x0 = w, y0 = h, x1 = -1, y1 = -1, clear = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { if (d[(y * w + x) * 4 + 3] > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } else clear++; }
    if (x1 < 0) return { box: null, hx: .5, clear: true };
    let sum = 0, n = 0; const until = y0 + Math.max(4, Math.min((y1 - y0) * .2, (x1 - x0) * .5));
    for (let y = y0; y < until; y++) for (let x = x0; x <= x1; x++) if (d[(y * w + x) * 4 + 3] > 24) { sum += x; n++; }
    const pad = v => Math.round(v / k), box = { x: Math.max(0, pad(x0) - 2), y: Math.max(0, pad(y0) - 2) };
    box.w = Math.min(canvas.width, pad(x1 + 1) + 2) - box.x; box.h = Math.min(canvas.height, pad(y1 + 1) + 2) - box.y;
    return { box, hx: n ? (sum / n + .5) / w : .5, clear: clear > w * h * .01 };
}
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
const button = (label, fn, cls = '') => { const b = el('button', `ttk-std-btn ${cls}`.trim(), label); b.type = 'button'; b.addEventListener('click', fn); return b; };
const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
function dialog(label, cls) {
    const d = el('dialog', `ttk-std ${cls}`); d.setAttribute('aria-label', label);
    let light = false; try { light = localStorage.getItem('darak-window-mode') === 'light'; } catch { /* 저장소 사용 불가 */ } d.dataset.mode = light ? 'light' : 'dark';
    d.addEventListener('keydown', e => e.stopPropagation()); document.body.append(d); d.showModal(); return d;
}
async function toCanvas(source) {
    const bmp = await createImageBitmap(source), k = Math.min(1, EDIT_SIDE / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k)); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(bmp, 0, 0, c.width, c.height); bmp.close?.(); return c;
}
/** 자르기 창. 확인하면 자른 canvas를, 취소하면 null을 돌려준다. */
export async function cropAsk(source, title = '스탠딩 자르기') {
    let pic = await toCanvas(source), info = measure(pic), box = info.box && info.clear ? { ...info.box } : { x: 0, y: 0, w: pic.width, h: pic.height };
    return new Promise(done => {
        const d = dialog(title, 'ttk-std-crop'), stage = el('div', 'ttk-std-cropbox'), view = el('canvas'), rect = el('div', 'ttk-std-rect'), size = el('small', 'ttk-std-note'); rect.tabIndex = 0; rect.setAttribute('role', 'group'); rect.setAttribute('aria-label', '남길 부분. 화살표로 옮기고 Shift와 화살표로 크기를 바꿉니다.');
        const MIN = 16;
        for (const k of ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w']) { const h = el('i'); h.dataset.k = k; rect.append(h); }
        stage.append(view, rect); let scale = 1;
        const clamp = () => { box.w = Math.max(MIN, Math.min(box.w, pic.width)); box.h = Math.max(MIN, Math.min(box.h, pic.height)); box.x = Math.max(0, Math.min(box.x, pic.width - box.w)); box.y = Math.max(0, Math.min(box.y, pic.height - box.h)); };
        const paint = () => { clamp(); Object.assign(rect.style, { left: `${box.x * scale}px`, top: `${box.y * scale}px`, width: `${box.w * scale}px`, height: `${box.h * scale}px` }); size.textContent = `남는 크기 ${Math.round(box.w)} × ${Math.round(box.h)}`; };
        const layout = () => { const room = d.querySelector('.ttk-std-room'); scale = Math.min((room.clientWidth - 8) / pic.width, (room.clientHeight - 8) / pic.height); view.width = pic.width; view.height = pic.height; view.getContext('2d').drawImage(pic, 0, 0); stage.style.width = `${pic.width * scale}px`; stage.style.height = `${pic.height * scale}px`; paint(); };
        let drag = null;
        rect.addEventListener('pointerdown', e => { e.preventDefault(); rect.focus({ preventScroll: true }); rect.setPointerCapture(e.pointerId); drag = { k: e.target.dataset.k || 'move', x: e.clientX, y: e.clientY, box: { ...box } }; });
        rect.addEventListener('pointermove', e => {
            if (!drag) return; const dx = (e.clientX - drag.x) / scale, dy = (e.clientY - drag.y) / scale, b = drag.box, r = b.x + b.w, t = b.y + b.h;
            if (drag.k === 'move') { box.x = b.x + dx; box.y = b.y + dy; } else {
                if (drag.k.includes('w')) { box.x = Math.max(0, Math.min(b.x + dx, r - MIN)); box.w = r - box.x; } if (drag.k.includes('e')) box.w = Math.max(MIN, Math.min(b.w + dx, pic.width - b.x));
                if (drag.k.includes('n')) { box.y = Math.max(0, Math.min(b.y + dy, t - MIN)); box.h = t - box.y; } if (drag.k.includes('s')) box.h = Math.max(MIN, Math.min(b.h + dy, pic.height - b.y));
            } paint();
        });
        for (const t of ['pointerup', 'pointercancel']) rect.addEventListener(t, () => { drag = null; });
        rect.addEventListener('keydown', e => { const v = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!v) return; e.preventDefault(); const n = Math.max(1, Math.round(4 / scale)); if (e.shiftKey) { box.w += v[0] * n; box.h += v[1] * n; } else { box.x += v[0] * n; box.y += v[1] * n; } paint(); });
        const finish = v => { removeEventListener('resize', layout); d.close(); d.remove(); done(v); };
        const head = el('div', 'ttk-std-head'); head.append(el('strong', '', title), size);
        const room = el('div', 'ttk-std-room'); room.append(stage);
        const tools = el('div', 'ttk-std-row'), trim = button('빈 곳 잘라 내기', () => { const m = measure(pic); if (m.box) box = { ...m.box }; paint(); }); trim.disabled = !info.clear;
        tools.append(trim, button('전체', () => { box = { x: 0, y: 0, w: pic.width, h: pic.height }; paint(); }), button('좌우 뒤집기', () => { const c = document.createElement('canvas'); c.width = pic.width; c.height = pic.height; const g = c.getContext('2d'); g.translate(c.width, 0); g.scale(-1, 1); g.drawImage(pic, 0, 0); pic = c; box.x = pic.width - box.x - box.w; layout(); }));
        const foot = el('div', 'ttk-std-row ttk-std-foot'); foot.append(button('취소', () => finish(null)), button('이대로 쓰기', () => { const c = document.createElement('canvas'); const x = Math.round(box.x), y = Math.round(box.y); c.width = Math.max(1, Math.min(pic.width - x, Math.round(box.w))); c.height = Math.max(1, Math.min(pic.height - y, Math.round(box.h))); c.getContext('2d').drawImage(pic, x, y, c.width, c.height, 0, 0, c.width, c.height); finish(c); }, 'ttk-std-main'));
        d.append(head, room, tools); if (!info.clear) d.append(el('p', 'ttk-std-note', '투명한 부분이 없는 그림입니다. 그대로 쓰면 배경까지 네모나게 보입니다.')); d.append(foot);
        d.addEventListener('cancel', e => { e.preventDefault(); finish(null); }); addEventListener('resize', layout); layout();
    });
}

export class Standing {
    /** @param {{getSettings:()=>object, save:()=>void, avatars:()=>object, changed:()=>void, active:()=>boolean}} o */
    constructor({ getSettings, save, avatars, changed, active }) { Object.assign(this, { getSettings, save, avatars, changed, active }); }
    ctx() { return window.SillyTavern?.getContext?.(); }
    owner(key) { return this.getSettings().owners[key]; }
    list(key) { return this.owner(key)?.images || []; }
    keyOf(msg) { return this.avatars()?.ownerOf(msg) || ''; }
    personaKey() { return this.avatars()?.personaKey() || ''; }
    defaultOf(key) { const o = this.owner(key); return o?.images.find(i => i.id === o.active) || o?.images[0] || null; }
    /** 이 메시지에 세울 그림. 없으면 null. */
    pictureOf(msg, key = this.keyOf(msg)) { const id = msg?.extra?.ttk_standing?.id; return (id && this.list(key).find(i => i.id === id)) || this.defaultOf(key); }
    lineOf(key, no) { return lineAt(this.owner(key)?.lines, no); }
    /** 새로 나온 메시지에 지금 기본 그림을 적어 둔다. */
    stamp(id) {
        if (!this.active()) return; const msg = this.ctx()?.chat?.[id]; if (!msg || msg.is_system || msg.extra?.ttk_standing) return;
        const pic = this.defaultOf(this.keyOf(msg)); if (!pic) return;
        (msg.extra ||= {}).ttk_standing = { id: pic.id }; this.ctx().saveChat?.();
    }
    start() {
        if (this.handlers) return; const c = this.ctx(), T = c?.eventTypes || {};
        this.handlers = [T.USER_MESSAGE_RENDERED, T.CHARACTER_MESSAGE_RENDERED].filter(Boolean).map(t => [t, id => this.stamp(Number(id))]); for (const [t, f] of this.handlers) c.eventSource?.on?.(t, f);
    }
    stop() { for (const [t, f] of this.handlers || []) this.ctx()?.eventSource?.removeListener?.(t, f); this.handlers = null; this.close(); }

    // ---- 올리기 · 지우기 ----
    async put(canvas) {
        const k = Math.min(1, SAVE_SIDE / Math.max(canvas.width, canvas.height)); let c = canvas;
        if (k < 1) { c = document.createElement('canvas'); c.width = Math.round(canvas.width * k); c.height = Math.round(canvas.height * k); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(canvas, 0, 0, c.width, c.height); }
        const blob = await new Promise(r => c.toBlob(r, 'image/webp', .92)); if (!blob) throw Error('그림을 변환하지 못했습니다.');
        const r = await fetch('/api/files/upload', { method: 'POST', headers: this.ctx().getRequestHeaders(), body: JSON.stringify({ name: `ttk_standing_${uid()}.${blob.type === 'image/webp' ? 'webp' : 'png'}`, data: await toBase64(blob) }) });
        if (!r.ok) throw Error(`서버 응답 ${r.status}`); const { path } = await r.json(); if (!path) throw Error('경로 없음');
        return { url: `/${String(path).replace(/^\/+/, '')}`, w: c.width, h: c.height, hx: measure(c).hx };
    }
    async drop(url) { try { await fetch('/api/files/delete', { method: 'POST', headers: this.ctx().getRequestHeaders(), body: JSON.stringify({ path: url.replace(/^\//, '') }) }); } catch { /* 남아도 동작에는 문제가 없다 */ } }
    async add(key, files) {
        let last = null;
        for (const f of files) {
            if (this.list(key).length >= STANDING_MAX) { globalThis.toastr?.warning?.(`스탠딩은 ${STANDING_MAX}장까지 둘 수 있습니다.`, '다락방'); break; }
            try {
                if (!/^image\/(png|jpeg|webp|avif)$/.test(f.type)) throw Error('PNG, JPG, WebP, AVIF 그림만 쓸 수 있습니다.');
                const cut = await cropAsk(f, files.length > 1 ? `스탠딩 자르기 · ${f.name.slice(0, 24)}` : undefined); if (!cut) continue;
                const pic = { id: uid(), name: f.name.replace(/\.[^.]+$/, '').slice(0, 40), fit: { s: 1, x: 0, y: 0 }, ...await this.put(cut) };
                const o = this.getSettings().owners[key] ||= { images: [], active: null, lines: '' }; o.images.push(pic); o.active ||= pic.id; last = pic; this.save();
            } catch (e) { console.warn('[DARAK] 스탠딩을 올리지 못했습니다', e); globalThis.toastr?.error?.(`「${f.name}」을 올리지 못했습니다. ${e.message}`, '다락방'); }
        }
        if (last) this.changed(); return last;
    }
    async recut(key, pic) {
        const r = await fetch(pic.url); if (!r.ok) throw Error(`서버 응답 ${r.status}`); const cut = await cropAsk(await r.blob()); if (!cut) return;
        const old = pic.url; Object.assign(pic, await this.put(cut)); this.save(); this.changed(); await this.drop(old);
    }
    async remove(key, pic) { const o = this.owner(key); if (!o) return; o.images = o.images.filter(i => i !== pic); if (o.active === pic.id) o.active = o.images[0]?.id || null; if (!o.images.length && !o.lines.trim()) delete this.getSettings().owners[key]; this.save(); this.changed(); await this.drop(pic.url); }
    editLines(key) {
        const d = dialog('한마디', 'ttk-std-says-edit'), text = el('textarea', 'ttk-std-text'); text.value = this.owner(key)?.lines || ''; text.maxLength = LINES_MAX; text.rows = 5; text.placeholder = '오늘은 어디까지 이야기할까?'; text.setAttribute('aria-label', '한마디');
        const close = () => { d.close(); d.remove(); }, head = el('div', 'ttk-std-head'); head.append(el('strong', '', `한마디 · ${this.avatars().ownerLabel(key)}`));
        const foot = el('div', 'ttk-std-row ttk-std-foot'); foot.append(button('취소', close), button('저장', () => {
            const o = this.getSettings().owners[key] ||= { images: [], active: null, lines: '' }; o.lines = text.value.slice(0, LINES_MAX).trim(); if (!o.images.length && !o.lines) delete this.getSettings().owners[key];
            close(); this.save(); this.changed(); this.renderAll();
        }, 'ttk-std-main'));
        d.append(head, text, el('p', 'ttk-std-note', '여러 줄을 적으면 메시지마다 돌아가며 보이고, 비우면 띄우지 않습니다. 화면에만 보이고 모델에는 전달되지 않습니다.'), foot);
        d.addEventListener('cancel', e => { e.preventDefault(); close(); }); text.focus();
    }

    // ---- 고르는 창 ----
    close() { const d = this.dialog; this.dialog = null; if (d) { d.close(); d.remove(); } }
    open(mesId) {
        this.close(); const msg = this.ctx()?.chat?.[mesId], key = msg && this.keyOf(msg); if (!key) { globalThis.toastr?.info?.('이 메시지의 주인을 찾지 못했습니다.', '다락방'); return; }
        const d = this.dialog = dialog('모습 고르기', 'ttk-std-pick'), head = el('div', 'ttk-std-head'); head.append(el('strong', '', `모습 · ${this.avatars().ownerLabel(key)}`), button('닫기', () => this.close()));
        const body = el('div'); d.append(head, body); d.addEventListener('cancel', e => { e.preventDefault(); this.close(); }); d.addEventListener('click', e => { if (e.target === d) this.close(); });
        this.view = { body, key, mesId }; this.renderAll();
    }
    mountInline(host) { this.inline = host; this.renderAll(); }
    renderAll() {
        if (this.dialog) this.group(this.view.body, this.view.key, this.view.mesId);
        if (this.inline?.isConnected) {
            const c = this.ctx(), ch = c?.characters?.[c?.characterId]?.avatar, pk = this.personaKey(); this.inline.replaceChildren();
            for (const [key, who] of [[ch && `char:${ch}`, '봇'], [pk, '페르소나']]) { const box = el('section', 'ttk-std-owner'); if (key) { box.append(el('h4', '', `${who} · ${this.avatars().ownerLabel(key)}`)); const inner = el('div'); box.append(inner); this.group(inner, key, null); } else box.append(el('p', 'ttk-std-note', who === '봇' ? '채팅을 열면 그 봇의 스탠딩을 여기서 고칠 수 있습니다.' : '선택된 페르소나를 찾지 못했습니다.')); this.inline.append(box); }
        }
    }
    group(host, key, mesId) {
        host.replaceChildren(); const msg = mesId === null ? null : this.ctx()?.chat?.[mesId], o = this.owner(key), pics = this.list(key), now = msg ? this.pictureOf(msg, key) : this.defaultOf(key);
        const grid = el('div', 'ttk-std-grid');
        for (const p of pics) {
            const b = el('button', 'ttk-std-pic'); b.type = 'button'; b.setAttribute('aria-pressed', String(p === now)); b.setAttribute('aria-label', p.name || '스탠딩'); const img = el('img'); img.src = p.url; img.alt = ''; img.loading = 'lazy'; b.append(img);
            b.addEventListener('click', () => { if (msg) { (msg.extra ||= {}).ttk_standing = { id: p.id }; this.ctx().saveChat?.(); if (this.follow !== false) o.active = p.id; } else o.active = p.id; this.save(); this.changed(); this.renderAll(); }); grid.append(b);
        }
        const add = el('label', 'ttk-std-pic ttk-std-add', pics.length ? '+ 추가' : '+ 스탠딩 넣기'), input = el('input'); input.type = 'file'; input.accept = 'image/png,image/webp,image/jpeg,image/avif'; input.multiple = true; input.addEventListener('change', async () => { const pic = await this.add(key, [...input.files]); if (pic && msg) { (msg.extra ||= {}).ttk_standing = { id: pic.id }; if (this.follow !== false) this.owner(key).active = pic.id; this.ctx().saveChat?.(); this.save(); this.changed(); } this.renderAll(); }); add.append(input); grid.append(add); host.append(grid);
        if (msg && pics.length) { const row = el('label', 'ttk-std-check'), box = el('input'); box.type = 'checkbox'; box.checked = this.follow !== false; box.addEventListener('change', () => { this.follow = box.checked; }); row.append(box, el('span', '', '앞으로 나올 메시지도 이 모습으로')); host.append(row); }
        if (!pics.length) host.append(el('p', 'ttk-std-note', '배경이 투명한 PNG나 WebP를 넣으면 장면에 섭니다. 넣기 전에 자를 수 있습니다. 스탠딩이 없으면 프로필 사진이 장면을 채웁니다.'));
        if (now) host.append(this.adjust(key, now));
        const line = el('div', 'ttk-std-line'), text = (o?.lines || '').trim(); line.append(el('span', 'ttk-std-says', text ? `한마디 · ${text.split('\n')[0]}${text.includes('\n') ? ` 외 ${text.split('\n').filter(s => s.trim()).length - 1}줄` : ''}` : '한마디 · 없음'), button('한마디 쓰기', () => this.editLines(key))); host.append(line);
    }
    adjust(key, pic) {
        const box = el('div', 'ttk-std-adjust'), mini = el('div', 'ttk-std-mini'), img = el('img', 'ttk-stage-art'); img.src = pic.url; img.alt = '장면에 서는 모습'; mini.append(img); placeArt(img, pic);
        const side = el('div', 'ttk-std-sliders'); let timer = null;
        for (const [k, label, min, max, step, fmt] of [['s', '크기', .4, 3, .05, v => `${Math.round(v * 100)}%`], ['x', '좌우', -60, 60, 1, v => String(v)], ['y', '위아래', -60, 60, 1, v => String(v)]]) {
            const row = el('label', 'ttk-std-slider'), out = el('output', '', fmt(pic.fit[k])), input = el('input'); input.type = 'range'; Object.assign(input, { min, max, step, value: pic.fit[k] });
            input.addEventListener('input', () => { pic.fit[k] = Number(input.value); out.textContent = fmt(pic.fit[k]); placeArt(img, pic); clearTimeout(timer); timer = setTimeout(() => { this.save(); this.changed(); }, 160); }); row.append(el('span', '', label), input, out); side.append(row);
        }
        const acts = el('div', 'ttk-std-row'); acts.append(button('처음 위치', () => { pic.fit = { s: 1, x: 0, y: 0 }; this.save(); this.changed(); this.renderAll(); }), button('다시 자르기', async () => { try { await this.recut(key, pic); } catch (e) { globalThis.toastr?.error?.(`자르지 못했습니다. ${e.message}`, '다락방'); } this.renderAll(); }), button('지우기', async () => { if (await confirmAsk('이 스탠딩을 목록과 서버에서 지웁니다. 이 모습을 쓴 메시지는 기본 스탠딩으로 보입니다.', { ok: '지우기', danger: true })) { await this.remove(key, pic); this.renderAll(); } }, 'ttk-std-danger')); side.append(acts); box.append(mini, side); return box;
    }
}
