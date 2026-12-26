/** DARAK — 비주얼노벨 테마의 설정(하위 패널): 스탠딩 목록과 대사창 모양 (v1.27.0). */
import { subPanel } from './sub-panel.js';
import { FONTS, FONT_GROUPS, VN_BORDERS, VN_BOX_THEMES, normalizeVnBox } from './design.js';

const el = (tag, cls = '', text = '') => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };

/** @param {{section:HTMLElement, design:()=>object, changed:()=>void, standing:object, withHex:Function, btn:Function}} o @returns {{nodes:HTMLElement[], paint:()=>void}} */
export function buildVnPanel({ section, design, changed, standing, withHex, btn }) {
    const { entry, sub, now } = subPanel({ section, title: '스탠딩 · 대사창', note: '장면에 세울 그림과 한마디, 대사창 색 · 투명도 · 테두리, 전체 화면 글꼴', searchable: true, onOpen: () => { standing.renderAll(); paint(); } });
    const box = () => design().vnBox[design().theme], set = patch => { const d = design(); d.vnBox[d.theme] = normalizeVnBox({ ...d.vnBox[d.theme], ...patch }); paint(); changed(); };
    const stand = el('div', 'ttk-std-inline'); sub.append(stand, el('p', 'ttk-note', '스탠딩은 서버에 바로 올라가므로 이 창에서 「취소」해도 남습니다. 메시지 하나만 다른 모습으로 바꾸려면 그 메시지의 「모습」 버튼을 누르세요.')); standing.mountInline(stand);
    const shape = el('div', 'ttk-vn-shape'); shape.append(el('strong', '', '대사창 모양'));
    const color = (label, key, follow, fallback) => {
        const row = el('div', 'ttk-marker-row'), field = el('label', 'ttk-color-field'), input = el('input'), same = el('label', 'ttk-style-check'), check = el('input');
        field.append(el('strong', '', label)); input.type = 'color'; input.setAttribute('aria-label', label); field.append(withHex(input, label)); check.type = 'checkbox'; same.append(check, el('span', '', follow)); row.append(field, same);
        input.addEventListener('input', () => set({ [key]: input.value })); check.addEventListener('change', () => set({ [key]: check.checked ? null : input.value })); shape.append(row);
        return () => { const v = box()[key]; check.checked = !v; input.value = v || fallback(); };
    };
    const paints = [color('창 색', 'color', '메시지 배경색과 같게 (기본)', () => design().custom.ai), color('글자색', 'ink', '창 색에 맞춰 자동으로 (기본)', () => design().custom.text)];
    const alphaRow = el('label', 'ttk-slider'), alphaLine = el('span', 'ttk-slider-label'), out = el('output'), alpha = el('input'); alphaLine.append(el('strong', '', '창 불투명도'), out); alpha.type = 'range'; Object.assign(alpha, { min: 30, max: 100, step: 5 }); alpha.addEventListener('input', () => set({ alpha: Number(alpha.value) })); alphaRow.append(alphaLine, alpha); shape.append(alphaRow);
    paints.push(() => { alpha.value = box().alpha; out.textContent = `${box().alpha}%`; });
    const borderRow = el('div', 'ttk-field ttk-photo-row'), seg = el('div', 'ttk-seg'), buttons = {}; borderRow.append(el('strong', '', '창 테두리')); seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', '창 테두리');
    for (const [v, label] of VN_BORDERS) { const b = el('button', 'ttk-seg-btn', label); b.type = 'button'; b.addEventListener('click', () => set({ border: v })); buttons[v] = b; seg.append(b); } borderRow.append(seg); shape.append(borderRow);
    paints.push(() => { for (const [v, b] of Object.entries(buttons)) b.setAttribute('aria-pressed', String(box().border === v)); });
    const fontRow = el('label', 'ttk-field'), font = el('select'); fontRow.append(el('strong', '', '전체 화면 글꼴'), font, el('small', 'ttk-note', '전체 화면으로 볼 때만 쓰입니다. 평소 채팅은 「본문 글꼴」을 따릅니다.')); font.setAttribute('aria-label', '전체 화면 글꼴'); shape.append(fontRow);
    const fill = () => { font.replaceChildren(new Option('본문 글꼴과 같게 (기본)', '')); for (const [k, label] of Object.entries(FONT_GROUPS)) { const g = el('optgroup'); g.label = label; for (const [id, f] of Object.entries(FONTS)) if (f.category === k) g.append(new Option(f.name, id)); if (g.children.length) font.append(g); } };
    font.addEventListener('change', () => set({ font: font.value || null })); paints.push(() => { fill(); font.value = box().font || ''; });
    const sizeRow = el('label', 'ttk-slider'), sizeLine = el('span', 'ttk-slider-label'), sizeOut = el('output'), size = el('input'); sizeLine.append(el('strong', '', '전체 화면 글자 크기'), sizeOut); size.type = 'range'; Object.assign(size, { min: 80, max: 150, step: 5 }); size.setAttribute('aria-label', '전체 화면 글자 크기'); size.addEventListener('input', () => set({ size: Number(size.value) })); sizeRow.append(sizeLine, size); shape.append(sizeRow, el('small', 'ttk-note', '키울수록 대사가 더 짧은 토막으로 나뉩니다. 평소 채팅은 「글자 크기」를 따릅니다.'));
    paints.push(() => { size.value = box().size; sizeOut.textContent = box().size === 100 ? '100% (기본)' : `${box().size}%`; });
    const acts = el('div', 'ttk-actions'); acts.append(btn('대사창 모양 처음으로', () => { const d = design(); d.vnBox[d.theme] = normalizeVnBox(); paint(); changed(); })); shape.append(acts); sub.append(shape);
    function paint() {
        const on = VN_BOX_THEMES.includes(design().theme); entry.hidden = !on; if (!on) { if (sub.classList.contains('ttk-sub-on')) section.dispatchEvent(new Event('ttk-sub-close')); return; }
        const n = Object.values(standing.getSettings().owners).reduce((s, o) => s + o.images.length, 0); now.textContent = n ? `스탠딩 ${n}장` : ''; for (const f of paints) f();
    }
    return { nodes: [entry, sub], paint };
}
