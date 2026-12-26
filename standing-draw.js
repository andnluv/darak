/** DARAK — 스탠딩 그리기 (v1.29.0).
 *
 * SillyTavern의 「이미지 생성」에 설정해 둔 연결로 그림을 그리고, 배경을 지워 스탠딩으로 넣습니다. 다락방은 연결 정보나 키를 다루지 않습니다.
 *  - 직접 그리기: 표정과 덧붙일 말을 적어 그리고, 지운 결과를 보고 넣습니다. 장면에서 옷차림과 자세를 뽑아 올 수도 있습니다.
 *  - 자동 그리기: 등록하지 않은 표정이 나왔을 때 그 표정을 한 번만 그려 둡니다. 기본은 꺼짐입니다.
 */
import { MOOD_NAMES, moodName, readMoods, guessMood, dropTags } from './standing-mood.js';
import { cutBackdrop } from './standing-cut.js';

export const LOOK_MAX = 1200;
const BACKS = { green: ['초록 (권장)', 'simple background, solid green background, chroma key background, no shadow'], blue: ['파랑', 'simple background, solid blue background, blue screen, no shadow'] };
const TAGS = { 미소: 'gentle smile, soft expression', 웃음: 'laughing, open mouth smile', 기쁨: 'happy, bright smile', 무표정: 'expressionless, calm', 화남: 'angry, furrowed brows, glaring', 짜증: 'annoyed, frown', 슬픔: 'sad, downcast eyes', 울음: 'crying, tears', 놀람: 'surprised, wide eyes, parted lips', 당황: 'flustered, nervous, sweatdrop', 홍조: 'blushing, shy, looking away', 우울: 'gloomy, tired eyes, looking down', 두려움: 'scared, pale, trembling', 졸림: 'sleepy, half-closed eyes, yawning' };
const FRAME = 'solo, standing, cowboy shot, facing viewer, looking at viewer';
const str = (v, max, d = '') => typeof v === 'string' ? v.slice(0, max) : d;
export const normalizeDraw = d => ({ auto: d?.auto === true, style: str(d?.style, LOOK_MAX), frame: str(d?.frame, 300, FRAME), negative: str(d?.negative, LOOK_MAX), back: Object.hasOwn(BACKS, d?.back || '') ? d.back : 'green', size: d?.size === 'st' ? 'st' : 'tall' });
const join = parts => parts.map(s => String(s || '').trim().replace(/^[,\s]+|[,\s]+$/g, '')).filter(Boolean).join(', ');
export const drawPrompt = (d, look, mood, extra) => join([d.style, look, TAGS[mood] || (mood ? `${mood} expression` : ''), extra, d.frame, BACKS[d.back][1]]);

const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
const button = (label, fn, cls = '') => { const b = el('button', `ttk-std-btn ${cls}`.trim(), label); b.type = 'button'; b.addEventListener('click', fn); return b; };
const field = (label, node, note) => { const w = el('label', 'ttk-std-field'); w.append(el('strong', '', label), node); if (note) w.append(el('small', 'ttk-std-note', note)); return w; };
const area = (value, rows, hint) => { const t = el('textarea', 'ttk-std-text'); t.value = value; t.rows = rows; t.placeholder = hint; t.maxLength = LOOK_MAX; return t; };
const toast = (kind, text) => globalThis.toastr?.[kind]?.(text, '다락방');

export class StandingDraw {
    /** @param {object} standing 스탠딩 목록을 가진 Standing @param {{dialog:Function, measure:Function}} ui */
    constructor(standing, ui) { this.standing = standing; this.ui = ui; this.busy = false; this.failed = new Set(); }
    set() { return this.standing.getSettings().draw ||= normalizeDraw(); }
    look(key) { return this.standing.owner(key)?.look || ''; }
    setLook(key, text) { const all = this.standing.getSettings().owners, o = all[key] ||= { images: [], active: null, lines: '', look: '' }; o.look = text.slice(0, LOOK_MAX).trim(); if (!o.images.length && !o.lines.trim() && !o.look) delete all[key]; this.standing.save(); }
    command() { return this.standing.ctx()?.SlashCommandParser?.commands?.imagine?.callback || null; }

    /** 그림 한 장. SillyTavern이 저장한 파일은 읽은 뒤 지운다. @returns {Promise<HTMLCanvasElement|null>} */
    async paint(prompt, seed) {
        const run = this.command(); if (!run) throw Error('SillyTavern의 「이미지 생성」 확장이 꺼져 있습니다.');
        const d = this.set(), args = { quiet: 'true', gallery: 'false', extend: 'false', edit: 'false', negative: d.negative.trim(), seed: String(seed) }; if (d.size === 'tall') { args.width = '832'; args.height = '1216'; }
        const url = await run(args, prompt); if (!url) return null;
        const r = await fetch(url); if (!r.ok) throw Error(`그림을 읽지 못했습니다(${r.status}).`); const bmp = await createImageBitmap(await r.blob()), c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height; c.getContext('2d').drawImage(bmp, 0, 0); bmp.close?.();
        if (/^\/?user\/images\//.test(url)) fetch('/api/images/delete', { method: 'POST', headers: this.standing.ctx().getRequestHeaders(), body: JSON.stringify({ path: url.replace(/^\//, '') }) }).catch(() => {});
        return c;
    }
    /** 봇마다 정해 둔 시드. 같은 시드로 표정만 바꾸면 구도가 비슷하게 유지된다. */
    seed(key) { const o = this.standing.owner(key); if (!o) return 1 + Math.floor(Math.random() * 2 ** 31); if (!o.seed) { o.seed = 1 + Math.floor(Math.random() * 2 ** 31); this.standing.save(); } return o.seed; }
    trim(canvas) { const box = this.ui.measure(canvas).box; if (!box) return canvas; const c = document.createElement('canvas'), x = Math.max(0, box.x), y = Math.max(0, box.y); c.width = Math.max(1, Math.min(canvas.width - x, box.w)); c.height = Math.max(1, Math.min(canvas.height - y, box.h)); c.getContext('2d').drawImage(canvas, x, y, c.width, c.height, 0, 0, c.width, c.height); return c; }

    // ---- 자동 ----
    /** 새 답변에 나온 표정 가운데 아직 그림이 없는 것. */
    missing(msg, key) {
        const have = this.standing.moodsOf(key), tags = readMoods(msg.mes).map(moodName).filter(m => MOOD_NAMES.includes(m) || have.includes(m)); if (!tags.length && this.standing.mood().guess) { const g = guessMood(msg.mes, MOOD_NAMES); if (g) tags.push(g); }
        return [...new Set(tags)].filter(m => !have.includes(m) && !this.failed.has(`${key}|${m}`));
    }
    async auto(id) {
        const s = this.standing, c = s.ctx(), msg = c?.chat?.[id]; if (!this.set().auto || !s.mood().on || !s.active() || this.busy || !msg || msg.is_user || msg.is_system || c.groupId || !this.command()) return;
        const key = s.keyOf(msg), look = this.look(key); if (!look) return; const mood = this.missing(msg, key).at(-1); if (!mood || s.full(key)) return;
        this.busy = true; const chat = c.chatId;
        try {
            const raw = await this.paint(drawPrompt(this.set(), look, mood, ''), this.seed(key)); if (!raw) { this.failed.add(`${key}|${mood}`); return; }
            const cut = cutBackdrop(raw); if (!cut.ok) { this.failed.add(`${key}|${mood}`); toast('warning', `「${mood}」 스탠딩을 그렸지만 넣지 못했습니다. ${cut.why}`); return; }
            await s.insert(key, this.trim(cut.canvas), { name: `${mood} (자동)`, moods: [mood] }); if (s.ctx()?.chatId === chat) s.changed(); toast('success', `「${mood}」 스탠딩을 그려 넣었습니다. 마음에 들지 않으면 「모습」에서 지울 수 있습니다.`);
        } catch (e) { this.failed.add(`${key}|${mood}`); console.warn('[DARAK] 스탠딩을 그리지 못했습니다', e); toast('error', `「${mood}」 스탠딩을 그리지 못했습니다. ${e.message}`); } finally { this.busy = false; }
    }

    // ---- 직접 ----
    /** 지금 장면에서 옷차림과 자세를 영어 태그로 뽑는다. */
    async fromScene(msg, name) {
        const c = this.standing.ctx(); if (typeof c?.generateQuietPrompt !== 'function') throw Error('이 SillyTavern 버전에서는 쓸 수 없습니다.');
        const text = dropTags(msg.mes).replace(/<[^>]*>/g, ' ').slice(0, 3000), out = await c.generateQuietPrompt({ quietPrompt: `[그림 설명 뽑기] 아래 장면에서 ${name}의 지금 옷차림, 자세, 손에 든 물건만 영어 낱말 태그로 쉼표로 이어 적는다. 표정, 머리와 눈 색, 배경, 다른 인물은 적지 않는다. 12개를 넘기지 않고, 태그 말고 다른 말은 쓰지 않는다.\n\n${text}`, quietToLoud: false, skipWIAN: true, removeReasoning: true });
        return String(out || '').replace(/```[\s\S]*?```/g, m => m.slice(3, -3)).split('\n').map(l => l.trim()).filter(l => l.includes(',') || /^[\x20-\x7e]+$/.test(l)).join(', ').replace(/^[^:]{0,20}:\s*/, '').replace(/["`*]/g, '').slice(0, 400).trim();
    }
    open(key, msg = null, done = () => {}) {
        const s = this.standing, name = s.avatars().ownerLabel(key), d = this.ui.dialog('스탠딩 그리기', 'ttk-std-draw'), head = el('div', 'ttk-std-head'); let shown = true, raw = null, cut = null, mood = msg ? readMoods(msg.mes).map(moodName).at(-1) || '' : '';
        const close = () => { shown = false; d.close(); d.remove(); }; head.append(el('strong', '', `스탠딩 그리기 · ${name}`), button('닫기', close));
        const look = area(this.look(key), 3, '1girl, long silver hair, grey eyes, navy dress, lace collar'), extra = area('', 2, 'holding an umbrella, wet hair'); look.addEventListener('change', () => this.setLook(key, look.value));
        const chips = el('div', 'ttk-std-chips'), paintChips = () => { chips.replaceChildren(...MOOD_NAMES.map(m => { const b = el('button', 'ttk-std-chip', m); b.type = 'button'; b.setAttribute('aria-pressed', String(m === mood)); b.addEventListener('click', () => { mood = m === mood ? '' : m; paintChips(); }); return b; })); }; paintChips();
        const moods = el('div', 'ttk-std-field'); moods.append(el('strong', '', '표정'), chips);
        const status = el('p', 'ttk-std-note'); status.setAttribute('role', 'status'); const say = t => { status.textContent = t; };
        const result = el('div', 'ttk-std-result'); result.hidden = true; const view = el('canvas', 'ttk-std-view'), force = el('input'); Object.assign(force, { type: 'range', min: 0, max: 100, step: 5, value: 50 }); force.setAttribute('aria-label', '배경 지우기 세기');
        const recut = () => { if (!raw) return; cut = cutBackdrop(raw, Number(force.value)); const c = cut.canvas; view.width = c.width; view.height = c.height; view.getContext('2d').drawImage(c, 0, 0); say(cut.ok ? '배경을 지웠습니다. 머리카락이 지워졌으면 세기를 낮추고, 배경이 남았으면 높이세요.' : cut.why); };
        force.addEventListener('input', () => { clearTimeout(force.t); force.t = setTimeout(recut, 120); });
        let first = true; const go = button('그리기', async () => {
            if (this.busy) { say('다른 그림을 그리는 중입니다. 끝난 뒤에 다시 눌러 주세요.'); return; } if (!look.value.trim()) { say('인물 설명을 먼저 적어 주세요.'); look.focus(); return; }
            this.busy = true; go.disabled = true; this.setLook(key, look.value); say('그리는 중입니다. 이 창을 닫으면 결과를 버립니다.');
            try { const seed = first ? this.seed(key) : 1 + Math.floor(Math.random() * 2 ** 31), c = await this.paint(drawPrompt(this.set(), look.value, mood, extra.value), seed); if (!shown) return; if (!c) { say('그림을 받지 못했습니다. SillyTavern의 「이미지 생성」 설정에서 연결을 확인해 주세요.'); return; } raw = c; first = false; result.hidden = false; go.textContent = '다시 그리기'; recut(); result.scrollIntoView({ block: 'nearest' }); }
            catch (e) { console.warn('[DARAK] 스탠딩을 그리지 못했습니다', e); if (shown) say(`그리지 못했습니다. ${e.message}`); } finally { this.busy = false; go.disabled = false; }
        }, 'ttk-std-main');
        const use = button('스탠딩으로 넣기', async () => { if (!cut) return; use.disabled = true; try { const pic = await s.insert(key, this.trim(cut.canvas), { name: `${mood || '그린 모습'}`, moods: mood ? [mood] : [] }); if (pic) { close(); done(pic); } else use.disabled = false; } catch (e) { say(`넣지 못했습니다. ${e.message}`); use.disabled = false; } }, 'ttk-std-main');
        const slide = el('label', 'ttk-std-slider ttk-std-force'); slide.append(el('span', '', '배경 지우기'), force); result.append(view, slide, use);
        const more = field('옷차림 · 자세 (없어도 됩니다)', extra); d.append(head, field('인물 설명', look, '머리, 눈, 옷처럼 늘 같은 모습을 적습니다. 이 봇에 저장됩니다.'), moods, more);
        if (msg) { const pull = button('이 장면에서 뽑아 오기', async () => { pull.disabled = true; say('장면을 읽는 중입니다.'); try { const t = await this.fromScene(msg, name); if (shown) { if (t) extra.value = t; say(t ? '장면에서 뽑았습니다. 고친 뒤 그려도 됩니다.' : '뽑을 내용을 찾지 못했습니다.'); } } catch (e) { if (shown) say(`뽑지 못했습니다. ${e.message}`); } finally { pull.disabled = false; } }); more.after(pull); }
        d.append(status, go, result, el('p', 'ttk-std-note', '그릴 때마다 SillyTavern 「이미지 생성」에 연결한 서비스를 씁니다. 화풍과 구도는 다락방 설정의 「스탠딩 · 대사창」에서 바꿉니다.'));
        if (!this.command()) { go.disabled = true; say('SillyTavern의 「이미지 생성」 확장이 꺼져 있습니다. 확장 메뉴에서 켜고 연결을 설정해 주세요.'); }
        d.addEventListener('cancel', e => { if (e.target !== d) return; e.preventDefault(); close(); });
    }

    /** 설정 창: 화풍 · 구도 · 자동 그리기 */
    box() {
        const s = this.standing, d = this.set(), wrap = el('details', 'ttk-std-owner ttk-std-drawset'), head = el('summary', '', '스탠딩 그리기'), key = `char:${s.ctx()?.characters?.[s.ctx()?.characterId]?.avatar || ''}`, save = () => { s.save(); s.syncPrompt(); }; wrap.open = this.opened === true; wrap.addEventListener('toggle', () => { this.opened = wrap.open; });
        const auto = el('label', 'ttk-std-check'), c = el('input'); c.type = 'checkbox'; c.checked = d.auto; c.addEventListener('change', () => { d.auto = c.checked; this.failed.clear(); save(); }); auto.append(c, el('span', '', '없는 표정이 나오면 자동으로 그려 두기'));
        const bind = (node, k) => { node.addEventListener('change', () => { d[k] = node.value; save(); }); return node; }, pick = (k, list) => { const n = el('select'); for (const [v, t] of list) n.append(new Option(t, v)); n.value = d[k]; return bind(n, k); };
        wrap.append(head, el('p', 'ttk-std-note', 'SillyTavern의 「이미지 생성」에 설정한 연결과 모델로 그리고, 배경은 다락방이 지웁니다. 거기에 적은 기본 프롬프트도 함께 붙습니다.'), auto,
            el('p', 'ttk-std-note', '표정마다 한 번만 그리고 다음부터는 그 그림을 씁니다. 그릴 때마다 연결한 서비스의 요금이 들 수 있습니다. 인물 설명을 적은 봇에서만 움직입니다.'),
            field('화풍', bind(area(d.style, 2, 'game cg, soft cel shading'), 'style')), field('구도', bind(area(d.frame, 2, FRAME), 'frame'), '모든 표정이 같은 구도여야 바뀔 때 자리가 튀지 않습니다.'), field('빼고 싶은 것', bind(area(d.negative, 2, 'multiple views, text, cropped head'), 'negative')),
            field('배경색', pick('back', Object.entries(BACKS).map(([k, v]) => [k, v[0]])), '인물이 초록 머리나 초록 옷이면 파랑으로 바꾸세요.'), field('크기', pick('size', [['tall', '세로 832 × 1216 (권장)'], ['st', 'SillyTavern 설정대로']])));
        if (key.length > 5) wrap.append(button('지금 봇의 스탠딩 그리기', () => this.open(key, null, () => s.renderAll()))); return wrap;
    }
}
