/**
 * v1.10.1 — 디자인이 켜져 있는 동안 SillyTavern 테마 전환이 PC 배치를 바꾸지 못하게 고정한다.
 *
 * 다락방은 원래 테마의 사용자 CSS만 끄므로, ST 테마에 같이 저장되는 값 중 두 가지가 테마마다 그대로 따라왔다.
 *  1) 채팅 스타일(평면/말풍선/문서): body.bubblechat · body.documentstyle 이 메시지 여백·이름·사진을 바꾼다.
 *     → 디자인이 켜져 있는 동안 두 클래스를 떼어 둔다. 끄면 ST 설정값(chat_display)대로 되돌린다.
 *  2) 채팅 폭(chat_width): 테마를 바꾸면 그 테마에 저장된 폭으로 바뀐다.
 *     → 켤 때의 폭과 이후 사용자가 슬라이더로 정한 값을 기억해 두고, 테마 전환으로 바뀌면 그 값으로 되돌린다.
 */
const STYLE_CLASSES = ['bubblechat', 'documentstyle'];
const SLIDER_ID = 'chat_width_slider', COUNTER_ID = 'chat_width_slider_counter';

let bodyObs = null, rootObs = null, onUserInput = null, pinned = null;

const ctx = () => window.SillyTavern?.getContext?.();
const readWidth = () => { const v = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sheldWidth')); return Number.isFinite(v) ? v : null; };
const valid = v => { const n = Number(v); return n >= 25 && n <= 100 ? n : null; };
const savedWidth = () => pinned;
// 기억은 따로 두지 않는다. 되돌릴 때 ST 설정(power_user.chat_width)에 저장되므로 새로고침 뒤에도 그 값으로 시작한다.
function saveWidth(v) { const n = valid(v); if (n !== null) pinned = n; }

function stripStyles() { const b = document.body; if (!b) return; for (const c of STYLE_CLASSES) if (b.classList.contains(c)) b.classList.remove(c); }
function restoreStyles() {
    const b = document.body; if (!b) return;
    const raw = ctx()?.powerUserSettings?.chat_display; if (raw === undefined || raw === null) return;
    const mode = Number(raw);
    b.classList.toggle('bubblechat', mode === 1);
    b.classList.toggle('documentstyle', mode === 2);
}

function restoreWidth() {
    const want = savedWidth(); if (want === null) return;
    const now = readWidth(); if (now !== null && Math.abs(now - want) < .01) return;
    const $ = window.jQuery || window.$, slider = document.getElementById(SLIDER_ID);
    if ($ && slider) {
        // ST 자신의 경로로 적용해 power_user.chat_width·슬라이더·숫자 칸이 같이 맞춰지게 한다.
        $(slider).val(want).trigger('input', { forced: true });
        ctx()?.saveSettingsDebounced?.();
    } else document.documentElement.style.setProperty('--sheldWidth', `${want}vw`);
}

export function setLayoutPin(on) {
    if (!on) {
        if (!bodyObs) return;
        bodyObs.disconnect(); rootObs?.disconnect(); bodyObs = rootObs = null; pinned = null;
        if (onUserInput) { document.removeEventListener('input', onUserInput, true); document.removeEventListener('change', onUserInput, true); onUserInput = null; }
        restoreStyles();
        return;
    }
    if (bodyObs) { stripStyles(); return; }
    if (typeof MutationObserver === 'undefined' || !document.body) return;
    stripStyles();
    bodyObs = new MutationObserver(stripStyles);
    bodyObs.observe(document.body, { attributes: true, attributeFilter: ['class'] });

    // 확장은 ST 설정을 다 읽은 뒤에 켜지므로, 지금 값이 사용자가 쓰던 폭이다.
    saveWidth(ctx()?.powerUserSettings?.chat_width ?? readWidth());
    // 사람이 직접 슬라이더·숫자 칸을 움직일 때만 기억한다(jQuery trigger는 이 리스너에 오지 않는다).
    onUserInput = e => { const id = e.target?.id; if (id === SLIDER_ID || id === COUNTER_ID) saveWidth(e.target.value); };
    document.addEventListener('input', onUserInput, true);
    document.addEventListener('change', onUserInput, true);
    rootObs = new MutationObserver(restoreWidth);
    rootObs.observe(document.documentElement, { attributes: true, attributeFilter: ['style'] });
    restoreWidth();
}
