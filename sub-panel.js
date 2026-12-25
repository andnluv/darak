/** DARAK — 모듈 설정 안의 하위 패널 (v1.26.0).
 *  긴 설정을 한 줄(entry)로 줄이고, 누르면 그 모듈 칸(section)의 나머지를 숨긴 자리에 하위 패널(sub)을 보여 줍니다.
 *  설정 창의 저장 · 취소를 그대로 씁니다. 뒤로 가면 보던 자리로 돌아옵니다. 숨기는 규칙은 css/panel/84-sub-panel.css에 있습니다. */
const el = (tag, cls = '', text = '') => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };

/** @param {{section:HTMLElement, title:string, note?:string, searchable?:boolean, onOpen?:()=>void, onClose?:()=>void}} o
 *  searchable: 설정을 검색하는 동안 안의 항목도 찾을 수 있게 펼쳐 둔다(settings-window.js의 apply).
 *  @returns {{entry:HTMLElement, sub:HTMLElement, now:HTMLElement}} now: 들어가는 줄 오른쪽에 지금 상태를 적는 자리 */
export function subPanel({ section, title, note = '', searchable = false, onOpen, onClose }) {
    const entry = el('button', 'ttk-sub-entry'), now = el('span', 'ttk-sub-now'), label = el('span', 'ttk-option-label'); entry.type = 'button';
    label.append(el('strong', '', title)); if (note) label.append(el('small', '', note));
    entry.append(label, now, el('span', 'ttk-sub-arrow', '›'));
    const sub = el('div', 'ttk-sub'), head = el('div', 'ttk-sub-head'), back = el('button', 'ttk-button ttk-sub-back', '‹ 디자인'); back.type = 'button';
    sub.hidden = true; if (searchable) sub.dataset.searchable = '1'; head.append(back, el('strong', '', title)); sub.append(head);
    const scroller = () => section.closest('.ttk-win-body'); let from = 0;
    const isOpen = () => sub.classList.contains('ttk-sub-on');
    const close = () => { if (!isOpen()) return; section.classList.remove('ttk-sub-open'); sub.classList.remove('ttk-sub-on'); sub.hidden = true; onClose?.(); const sc = scroller(); if (sc) sc.scrollTop = from; entry.focus({ preventScroll: true }); };
    entry.addEventListener('click', () => { const sc = scroller(); from = sc?.scrollTop || 0; sub.hidden = false; sub.classList.add('ttk-sub-on'); section.classList.add('ttk-sub-open'); onOpen?.(); if (sc) sc.scrollTop = 0; back.focus({ preventScroll: true }); });
    back.addEventListener('click', close); section.addEventListener('ttk-sub-close', close);
    return { entry, sub, now };
}
