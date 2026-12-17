import { hasVoice, translationScope, voiceCandidate, VOICE_MAX, voiceText } from './translation-voice.js';

export function buildVoicePanel({ el, btn, settings, ctx, change, confirmAsk }) {
    const { bot, pair, persona, name, label, character } = translationScope(ctx);
    const tr = () => settings.translation;
    const box = el('div', 'ttk-field ttk-voice');
    const row = el('label', 'ttk-choice-row');
    const original = el('input');
    original.type = 'checkbox';
    original.checked = tr().useOriginalContext;
    original.addEventListener('change', () => { tr().useOriginalContext = original.checked; change(); });
    row.append(original, el('span', '', '응답 번역에 직전 한국어 입력 참고 · 최대 1,200자'));
    box.append(row);
    if (!bot) {
        box.append(el('small', 'ttk-note', '채팅을 연 뒤 설정을 다시 열면 말투와 번역용 용어집을 지정할 수 있어요.'));
        return box;
    }
    const glossary = el('label', 'ttk-field');
    const select = el('select', 'ttk-voice-links');
    function fill() {
        select.replaceChildren(el('option', '', '공용 용어집 사용'));
        select.firstChild.value = '';
        for (const item of settings.glossaryPresets || []) {
            const option = el('option', '', item.name);
            option.value = item.id;
            select.append(option);
        }
        select.value = tr().voices.links[bot] || '';
        if (select.selectedIndex < 0) select.selectedIndex = 0;
    }
    select.addEventListener('refresh', fill);
    select.addEventListener('change', () => {
        const links = tr().voices.links;
        if (select.value) links[bot] = select.value;
        else delete links[bot];
        change();
    });
    fill();
    glossary.append(el('strong', '', label + ' · 번역용 용어집'), select,
        el('small', 'ttk-note', '이 봇의 번역에만 자동 적용합니다. 대필과 화면 번역은 공용 용어집을 씁니다.'));
    box.append(glossary);
    if (!pair) return box;

    function levelMenu(id, title, value, fallback) {
        const menu = el('select');
        menu.setAttribute('aria-label', title);
        menu.id = id;
        for (const v of ['', '반말', '존댓말']) {
            const option = el('option', '', v || fallback);
            option.value = v;
            menu.append(option);
        }
        menu.value = value || '';
        return menu;
    }
    const general = el('label', 'ttk-field');
    const base = levelMenu('ttk-voice-default', name + ' 기본 말투', tr().voices.defaults[persona], '문맥에 맞게');
    base.addEventListener('change', () => {
        const defaults = tr().voices.defaults;
        if (base.value) defaults[persona] = base.value;
        else delete defaults[persona];
        change();
    });
    general.append(el('strong', '', name + ' · 페르소나 기본 말투'), base,
        el('small', 'ttk-note', '이 페르소나가 모든 상대에게 쓰는 말투입니다. 상대별 지정과 원문에서 직접 바꾼 말투를 우선합니다.'));
    box.append(general);
    const spoken = el('details', 'ttk-voice-editor');
    const title = el('summary');
    spoken.append(title, el('p', 'ttk-note', '이 조합의 입력·응답 번역에만 쓰입니다. 불러오기는 기기에서 말투 관련 문구를 찾습니다. 번역 연결에 보낼 내용만 남기세요. 첫 번째 항목을 고르고 칸을 비우면 상대별 지정이 해제됩니다.'));
    const update = () => {
        title.textContent = '상대별 말투 · ' + label + ' ↔ ' + name + (tr().voices.pairs[pair] ? ' · 설정됨' : '');
    };
    update();
    for (const side of ['bot', 'user']) {
        const isBot = side === 'bot';
        const field = el('div', 'ttk-field');
        const input = el('textarea');
        input.id = 'ttk-voice-' + side;
        const heading = el('label', '', isBot ? label + ' → ' + name : name + ' → ' + label);
        heading.htmlFor = input.id;
        const level = levelMenu(input.id + '-level', heading.textContent + ' 높임말',
            tr().voices.pairs[pair]?.[side + 'Level'], isBot ? '문맥에 맞게' : '페르소나 기본 말투 사용');
        level.addEventListener('change', save);
        input.maxLength = VOICE_MAX;
        input.rows = 4;
        input.placeholder = isBot ? '예: 상대를 별명으로 부르고 느긋한 반말로 농담한다.' : '예: 항상 담백한 반말을 쓴다. 문자와 회상에서도 유지한다.';
        input.value = tr().voices.pairs[pair]?.[side] || '';
        const status = el('small', 'ttk-note');
        status.setAttribute('aria-live', 'polite');
        function save() {
            const pairs = tr().voices.pairs;
            const entry = pairs[pair] || { bot: '', user: '' };
            entry[side] = voiceText(input.value);
            entry[side + 'Level'] = level.value;
            if (hasVoice(entry)) pairs[pair] = entry;
            else delete pairs[pair];
            status.textContent = input.value.length + ' / ' + VOICE_MAX + '자';
            update();
            change();
        }
        input.addEventListener('input', save);
        const actions = el('div', 'ttk-actions');
        if (!isBot || character) actions.append(btn(isBot ? '카드에서 불러오기' : '페르소나에서 불러오기', async () => {
            const now = window.SillyTavern.getContext();
            if (translationScope(now).pair !== pair) { status.textContent = '채팅이 바뀌었습니다. 설정 창을 다시 열어 주세요.'; return; }
            const text = voiceCandidate(now, side);
            if (!text) { status.textContent = '말투 항목을 찾지 못했습니다. 직접 적어 주세요.'; return; }
            if (input.value.trim() && !await confirmAsk('현재 칸을 불러온 문구로 바꿀까요?', { ok: '바꾸기' })) return;
            input.value = text;
            save();
            input.focus();
        }));
        actions.append(status);
        field.append(heading, level, input, actions);
        spoken.append(field);
    }
    box.append(spoken);
    return box;
}
