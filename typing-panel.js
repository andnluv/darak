/** DARAK — 입력 중 카드 꾸미기 칸 (v1.26.0). 디자인 설정 → 화면 효과 → 입력 중 표시 아래에 놓입니다.
 *  카드를 만들고 고르는 화면만 맡습니다. 저장 형식과 그리기는 typing-cards.js, 가이드 글은 typing-guide.js에 있습니다. */
import { TYPING_CARD_MAX, TYPING_NAME_MAX, TYPING_HTML_MAX, TYPING_CSS_MAX, TYPING_TEXT_MAX, PIC_SOURCES, PIC_SHAPES, LAYOUTS, LOADERS, EASY_COLORS, normalizeTypingCard, activeCard, easyToCode, codeOf, renderTypingCard, encodeTypingCard, decodeTypingCards, outsideHosts, sameCard, safeImageUrl } from './typing-cards.js';
import { GUIDE_VARS, GUIDE_COLORS, GUIDE_RULES, guideText } from './typing-guide.js';
import { typingVars } from './typing.js';
import { shrink, toBase64 } from './avatars.js';
import { ask, confirmAsk, inputAsk } from './dialogs.js';

const PIC_MAX = 8 * 1024 * 1024;
const el = (tag, cls = '', text = '') => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };
const btn = (label, action, cls = '') => { const n = el('button', `ttk-button ${cls}`.trim(), label); n.type = 'button'; n.addEventListener('click', action); return n; };
const toast = (kind, text) => globalThis.toastr?.[kind]?.(text, '다락방');
const ctx = () => window.SillyTavern?.getContext?.();
const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

async function copyText(text, failNote) {
    try { await navigator.clipboard.writeText(text); return true; } catch { /* 막힌 브라우저 */ }
    await ask(`이 브라우저에서는 자동 복사가 막혀 있습니다. 아래 칸을 길게 눌러(또는 Ctrl+C) 직접 복사해 주세요.\n${failNote}`, { input: text, multiline: true, ok: '닫기', cancel: '닫기' });
    return false;
}

export class TypingCards {
    /** @param {{getSettings:()=>object, save:()=>void, isHeld:()=>boolean}} o */
    constructor({ getSettings, save, isHeld }) { Object.assign(this, { getSettings, save, isHeld }); this.loose = new Set(); this.uploading = 0; this.repaint = () => {}; }
    active() { return activeCard(this.getSettings()); }

    // ---- 내 그림 ----
    async putFile(file) {
        if (!/^image\/(png|gif|jpeg|webp|avif)$/.test(file.type)) throw Error('PNG, GIF, JPG, WebP, AVIF 그림만 올릴 수 있습니다.');
        if (file.size > PIC_MAX && file.type === 'image/gif') throw Error('GIF는 8MB 이하만 올릴 수 있습니다.');
        // 움직이는 그림은 다시 그리면 멈추므로 원본을 그대로 올린다. 큰 사진만 줄인다.
        const keep = file.type !== 'image/jpeg' && file.size <= PIC_MAX, { blob, ext } = keep ? { blob: file, ext: file.type.split('/')[1] } : await shrink(file);
        this.uploading++;
        try {
            const r = await fetch('/api/files/upload', { method: 'POST', headers: ctx().getRequestHeaders(), body: JSON.stringify({ name: `ttk_typing_${uid()}.${ext}`, data: await toBase64(blob) }) });
            if (!r.ok) throw Error(`서버 응답 ${r.status}`);
            const { path } = await r.json(); if (!path) throw Error('경로 없음');
            const url = `/${String(path).replace(/^\/+/, '')}`; this.loose.add(url); return url;
        } finally { this.uploading--; }
    }
    /** 새로 올렸거나 뺀 그림 가운데 어느 카드도 쓰지 않는 파일만 서버에서 지운다. 설정 창이 닫힌 뒤에 부른다(취소하면 되살아난 카드의 그림은 남는다). */
    async settle() {
        if (this.isHeld() || this.uploading || !this.loose.size) return;
        const used = JSON.stringify(this.getSettings().items), drop = [...this.loose].filter(u => !used.includes(u)); this.loose.clear();
        for (const u of drop) { try { await fetch('/api/files/delete', { method: 'POST', headers: ctx().getRequestHeaders(), body: JSON.stringify({ path: u.replace(/^\//, '') }) }); } catch { /* 남아도 동작에는 문제가 없다 */ } }
    }
    release(url) { if (/^\/user\/files\/ttk_typing_/.test(url || '')) this.loose.add(url); }

    // ---- 설정 칸 ----
    buildPanel() {
        const S = () => this.getSettings(), root = el('div', 'ttk-ty');
        const chips = el('div', 'ttk-ty-chips'); chips.setAttribute('role', 'group'); chips.setAttribute('aria-label', '입력 중 카드 고르기');
        const top = el('div', 'ttk-actions'), body = el('div', 'ttk-ty-body');
        root.append(el('p', 'ttk-note', '테마 기본 카드 대신 내 카드를 띄울 수 있습니다. 그림과 문구를 골라 만들거나, HTML·CSS로 직접 만듭니다.'), chips, top, body);
        let paintTimer = 0;
        const save = () => { this.save(); clearTimeout(paintTimer); paintTimer = setTimeout(paint, 150); };
        const choose = id => { S().active = id; this.save(); render(); };
        const room = () => { if (S().items.length < TYPING_CARD_MAX) return true; toast('warning', `카드는 ${TYPING_CARD_MAX}개까지 저장할 수 있습니다.`); return false; };
        const freeName = base => { const names = new Set(S().items.map(x => x.name)); if (!names.has(base)) return base; for (let i = 2; ; i++) { const n = `${base.slice(0, TYPING_NAME_MAX - 4)} ${i}`; if (!names.has(n)) return n; } };
        const add = (raw, name) => { const card = normalizeTypingCard({ ...raw, id: undefined, name: freeName(name) }); S().items.push(card); return card; };

        top.append(btn('새 카드', () => { if (room()) choose(add({}, '내 카드').id); }), btn('공유 코드 붙여넣기', () => importCode()));

        const importCode = async () => {
            const text = await inputAsk('DARAK-TYPING-1:로 시작하는 공유 코드를 붙여 넣으세요. 앞뒤에 다른 글이 있어도 코드만 찾아 읽습니다.', '', { ok: '가져오기', multiline: true }); if (text === null || !text.trim()) return;
            const { cards, bad } = await decodeTypingCards(text);
            if (!cards.length) { toast('error', bad ? '공유 코드를 읽지 못했습니다. 코드가 잘리지 않았는지 확인해 주세요.' : '공유 코드를 찾지 못했습니다. DARAK-TYPING-1:로 시작하는 글자를 통째로 붙여 넣어 주세요.'); return; }
            const fresh = cards.filter(c => !S().items.some(x => sameCard(x, c))), dup = cards.length - fresh.length;
            if (!fresh.length) { const same = S().items.find(x => sameCard(x, cards[0])); toast('info', `이미 있는 카드입니다: 「${same.name}」`); choose(same.id); return; }
            const hosts = [...new Set(fresh.flatMap(outsideHosts))];
            if (hosts.length && !await confirmAsk(`${fresh.map(c => `「${c.name}」`).join(', ')}\n\n이 카드는 그림이나 글꼴을 아래 사이트에서 받아 옵니다. 카드가 보일 때마다 그 사이트에 접속합니다.\n${hosts.slice(0, 8).join('\n')}${hosts.length > 8 ? `\n그 밖에 ${hosts.length - 8}곳` : ''}`, { ok: '가져오기' })) return;
            const space = TYPING_CARD_MAX - S().items.length; if (space <= 0) { room(); return; }
            const added = fresh.slice(0, space).map(c => add(c, c.name)); choose(added[0].id);
            toast('success', [`카드 ${added.length}개를 가져왔습니다.`, dup && `이미 있는 카드 ${dup}개`, fresh.length > space && `저장 공간 부족으로 ${fresh.length - space}개 제외`, bad && `읽지 못한 코드 ${bad}개`].filter(Boolean).join(' · '));
        };

        // ---- 미리보기 ----
        let stage = null, removedNote = null;
        const paint = () => {
            const card = this.active(); if (!stage || !card) return;
            const v = typingVars(); v.char ||= '캐릭터'; v.user ||= '나'; v.charAvatar ||= '/img/ai4.png'; v.userAvatar ||= '/img/user-default.png';
            try {
                const { node, removed } = renderTypingCard(card, v); stage.replaceChildren(node);
                if (removedNote) { removedNote.hidden = !removed.length; removedNote.textContent = removed.length ? `쓸 수 없는 부분은 빼고 보여 줍니다: ${removed.slice(0, 8).join(', ')}` : ''; }
            } catch (e) { stage.replaceChildren(el('p', 'ttk-note', `카드를 그리지 못했습니다: ${e.message}`)); }
        };

        // ---- 칸 만들기 도우미 ----
        const field = (label, control) => { const row = el('label', 'ttk-field'); row.append(el('strong', '', label), control); return row; };
        const select = (label, list, get, set) => { const s = el('select'); for (const [v, t] of list) s.append(new Option(t, v)); s.value = get(); s.addEventListener('change', () => { set(s.value); save(); }); return field(label, s); };
        const range = (label, e, key, min, max, unit) => {
            const row = el('label', 'ttk-slider'), line = el('span', 'ttk-slider-label'), out = el('output', '', `${e[key]}${unit}`), input = el('input'); input.type = 'range'; Object.assign(input, { min, max, step: 1, value: e[key] });
            input.addEventListener('input', () => { e[key] = Number(input.value); out.textContent = `${e[key]}${unit}`; save(); }); line.append(el('strong', '', label), out); row.append(line, input); return row;
        };
        const textRow = (label, e, key) => {
            const wrap = el('div', 'ttk-ty-text'), input = el('input', 'text_pole'); input.type = 'text'; input.maxLength = TYPING_TEXT_MAX; input.value = e[key]; input.placeholder = '비우면 숨깁니다';
            const set = () => { e[key] = input.value; save(); }; input.addEventListener('input', set);
            const ins = el('div', 'ttk-ty-ins');
            for (const [t, v] of [['캐릭터 이름', '{{char}}'], ['내 이름', '{{user}}'], ['테마 문구', '{{theme_text}}']]) ins.append(btn(`+ ${t}`, () => { if (input.value.length + v.length > TYPING_TEXT_MAX) return; const at = input.selectionStart ?? input.value.length; input.setRangeText(v, at, input.selectionEnd ?? at, 'end'); input.focus(); set(); }, 'ttk-ty-small'));
            wrap.append(field(label, input), ins); return wrap;
        };

        const easyEditor = card => {
            const e = card.easy, box = el('div', 'ttk-ty-easy');
            const pic = el('div', 'ttk-ty-group'); pic.append(el('strong', 'ttk-ty-head', '그림'));
            const fileRow = el('div', 'ttk-actions'), file = el('input'); file.type = 'file'; file.accept = 'image/png,image/gif,image/jpeg,image/webp,image/avif'; file.hidden = true; file.setAttribute('aria-label', '카드 그림 파일');
            const pickFile = btn('그림 고르기', () => file.click()), fileState = el('small', 'ttk-font-status');
            const url = el('input', 'text_pole'); url.type = 'text'; url.maxLength = 2000; url.placeholder = 'https://…'; url.value = e.pic === 'url' ? e.url : '';
            const urlState = el('small', 'ttk-font-status'), urlRow = el('div', 'ttk-ty-text'); urlRow.append(field('그림 주소', url), urlState);
            const more = el('div', 'ttk-ty-grid');
            const sync = () => { fileRow.hidden = e.pic !== 'file'; urlRow.hidden = e.pic !== 'url'; more.hidden = e.pic === 'none'; fileState.textContent = e.url ? '올린 그림을 쓰는 중' : 'PNG · GIF · JPG · WebP. 움직이는 그림도 됩니다.'; pickFile.textContent = e.pic === 'file' && e.url ? '그림 바꾸기' : '그림 고르기'; };
            url.addEventListener('input', () => { e.url = safeImageUrl(url.value); urlState.textContent = url.value.trim() && !e.url ? 'https://로 시작하는 그림 주소를 넣어 주세요.' : ''; save(); });
            file.addEventListener('change', async () => {
                const f = file.files?.[0]; file.value = ''; if (!f) return; pickFile.disabled = true;
                try { const next = await this.putFile(f); this.release(e.url); e.url = next; e.pic = 'file'; sync(); save(); }
                catch (err) { toast('error', `그림을 올리지 못했습니다: ${err.message}`); } finally { pickFile.disabled = false; this.settle(); }
            });
            pic.append(select('보여 줄 그림', PIC_SOURCES, () => e.pic, v => { this.release(e.url); e.pic = v; e.url = ''; url.value = ''; urlState.textContent = ''; sync(); }));
            fileRow.append(pickFile, file, fileState);
            more.append(select('모양', PIC_SHAPES, () => e.shape, v => { e.shape = v; }), select('자리', LAYOUTS, () => e.layout, v => { e.layout = v; }), range('그림 크기', e, 'picSize', 24, 320, 'px'));
            pic.append(fileRow, urlRow, more);

            const words = el('div', 'ttk-ty-group'); words.append(el('strong', 'ttk-ty-head', '문구'), textRow('작은 문구', e, 'eyebrow'), textRow('큰 문구', e, 'text'), range('큰 문구 크기', e, 'textSize', 11, 28, 'px'));

            const look = el('div', 'ttk-ty-group'); look.append(el('strong', 'ttk-ty-head', '카드'));
            const grid = el('div', 'ttk-ty-grid'); grid.append(select('로딩 모양', LOADERS, () => e.loader, v => { e.loader = v; }), range('너비', e, 'width', 30, 100, '%'), range('모서리', e, 'radius', 0, 40, 'px'), range('테두리', e, 'line', 0, 6, 'px'));
            const colors = el('div', 'ttk-ty-colors'); colors.hidden = e.colors !== 'custom';
            for (const [key, label] of EASY_COLORS) { const k = key === 'text' ? 'color' : key, w = el('label', 'ttk-ty-color'), c = el('input'); c.type = 'color'; c.value = e[k]; c.addEventListener('input', () => { e[k] = c.value; save(); }); w.append(c, el('span', '', label)); colors.append(w); }
            look.append(grid, select('색', [['theme', '다락방 테마 따라가기'], ['custom', '직접 고르기']], () => e.colors, v => { e.colors = v; colors.hidden = v !== 'custom'; }), colors);
            sync(); box.append(pic, words, look); return box;
        };

        const table = (title, rows) => { const d = el('div', 'ttk-ty-guide-part'), dl = el('dl'); d.append(el('strong', '', title)); for (const [k, v] of rows) { const dt = el('dt'); dt.append(el('code', '', k)); dl.append(dt, el('dd', '', v)); } d.append(dl); return d; };
        const codeEditor = card => {
            const box = el('div', 'ttk-ty-code');
            const area = (label, key, max, rows) => {
                const t = el('textarea', 'text_pole ttk-ty-area'); t.rows = rows; t.maxLength = max; t.spellcheck = false; t.value = card[key]; for (const a of ['autocapitalize', 'autocomplete', 'autocorrect']) t.setAttribute(a, 'off');
                const count = el('small', 'ttk-font-status'), tell = () => { count.textContent = `${t.value.length.toLocaleString()} / ${max.toLocaleString()}자`; }; tell();
                t.addEventListener('input', () => { card[key] = t.value; tell(); save(); }); const row = field(label, t); row.append(count); return row;
            };
            removedNote = el('p', 'ttk-note ttk-ty-removed'); removedNote.hidden = true; removedNote.setAttribute('role', 'status');
            const guide = el('details', 'ttk-ty-guide'); guide.append(el('summary', '', '가이드 보기'));
            const rules = el('ul'); for (const r of GUIDE_RULES) rules.append(el('li', '', r));
            guide.append(rules, table('HTML에 쓰는 변수', GUIDE_VARS), table('테마 색 (CSS)', GUIDE_COLORS));
            const acts = el('div', 'ttk-actions');
            acts.append(btn('AI용 가이드 복사', async () => { if (await copyText(guideText(codeOf(card)), '입력 중 카드 가이드')) toast('success', '가이드와 지금 카드의 코드를 복사했습니다. AI에게 붙여 넣고 맨 아래에 원하는 모습을 적어 주세요.'); }),
                btn('코드 없이 꾸민 모습으로 되돌리기', async () => { if (!await confirmAsk('지금 HTML·CSS를 지우고 「코드 없이」에서 꾸민 모습의 코드로 바꿀까요?', { ok: '바꾸기', danger: true })) return; Object.assign(card, easyToCode(card.easy)); this.save(); render(); }));
            box.append(removedNote, acts, guide, area('HTML', 'html', TYPING_HTML_MAX, 8), area('CSS', 'css', TYPING_CSS_MAX, 14)); return box;
        };

        const editor = card => {
            stage = el('div', 'ttk-ty-stage'); stage.setAttribute('aria-label', '미리보기'); removedNote = null;
            const name = el('input', 'text_pole'); name.type = 'text'; name.maxLength = TYPING_NAME_MAX; name.value = card.name;
            name.addEventListener('change', () => { card.name = normalizeTypingCard({ name: name.value }).name; name.value = card.name; this.save(); renderChips(); });
            const modes = el('div', 'ttk-ty-modes'); modes.setAttribute('role', 'group'); modes.setAttribute('aria-label', '꾸미는 방법');
            for (const [m, label] of [['easy', '코드 없이'], ['code', '코드로']]) {
                const b = btn(label, () => { if (card.mode === m) return; if (m === 'code' && !card.html.trim() && !card.css.trim()) Object.assign(card, easyToCode(card.easy)); card.mode = m; this.save(); render(); }, 'ttk-ty-mode'); b.setAttribute('aria-pressed', String(card.mode === m)); modes.append(b);
            }
            const hint = el('p', 'ttk-note', card.mode === 'code' ? '「코드 없이」에서 꾸민 카드의 코드로 시작합니다. 여기서 고친 내용은 「코드 없이」에는 옮겨지지 않습니다.' : '「코드로」를 누르면 지금 꾸민 카드를 HTML·CSS로 꺼내 이어서 고칠 수 있습니다.');
            const tools = el('div', 'ttk-actions');
            tools.append(btn('공유 코드 복사', async () => {
                const { code, localPic } = await encodeTypingCard(card), note = localPic ? ' 내 서버에 있는 그림은 담기지 않아, 받는 사람에게는 캐릭터 프로필 사진으로 보입니다.' : '';
                if (await copyText(code, `「${card.name}」${note}`)) toast(localPic ? 'info' : 'success', `「${card.name}」 공유 코드를 복사했습니다.${note}`);
            }), btn('복제', () => {
                if (!room()) return; const c = JSON.parse(JSON.stringify(card)); choose(add(c, card.name).id);
            }), btn('삭제', async () => {
                if (!await confirmAsk(`「${card.name}」 카드를 지울까요?`, { ok: '삭제', danger: true })) return; this.release(card.easy.url); S().items = S().items.filter(x => x.id !== card.id); choose('');
            }, 'ttk-danger'));
            body.append(stage, field('카드 이름', name), modes, hint, card.mode === 'code' ? codeEditor(card) : easyEditor(card), tools);
        };
        const renderChips = () => {
            chips.replaceChildren();
            for (const [id, name] of [['', '테마 기본'], ...S().items.map(x => [x.id, x.name])]) { const b = el('button', 'ttk-chip', name); b.type = 'button'; b.setAttribute('aria-pressed', String(id === S().active)); b.addEventListener('click', () => { if (S().active !== id) choose(id); }); chips.append(b); }
        };
        const render = () => { renderChips(); body.replaceChildren(); stage = null; removedNote = null; const card = this.active(); body.hidden = !card; if (card) { editor(card); paint(); } };
        render(); this.repaint = paint; return root;
    }
}
