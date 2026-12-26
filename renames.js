/** DARAK — 이름이 바뀐 봇·페르소나·채팅의 설정을 새 이름으로 옮깁니다 (v1.23.0).
 *
 * SillyTavern은 봇 이름을 바꾸면 카드 파일 이름도 바꿉니다. 다락방은 파일 이름으로 봇을 기억하므로 여기서 함께 옮깁니다.
 * 새 이름에 이미 저장된 것이 있으면 그것을 남기고 덮어쓰지 않습니다.
 */
const moveKey = (map, from, to) => { if (map && from !== to && Object.hasOwn(map, from) && !Object.hasOwn(map, to)) { map[to] = map[from]; delete map[from]; return 1; } return 0; };
const moveTarget = (items, scope, from, to) => { let n = 0; for (const it of items || []) if (it.scope === scope && it.target === from) { it.target = to; n++; } return n; };
const parse = s => { try { return JSON.parse(s); } catch { return null; } };
const PAST_MAX = 200;

/** @param {object} s 설정 전체 @returns {number} 옮긴 항목 수 */
export function renameBot(s, from, to, name = '') {
    if (!from || !to || from === to) return 0;
    let n = 0;
    for (const map of [s.avatars?.owners, s.standing?.owners, s.faces?.cards, s.botThemes?.cards]) n += moveKey(map, `char:${from}`, `char:${to}`);
    if (name && s.botThemes?.cards[`char:${to}`]) s.botThemes.cards[`char:${to}`].label = name;
    for (const list of [s.cssDrawer?.items, s.snippets?.items, s.names?.items]) {
        n += moveTarget(list, 'char', from, to);
        if (name) for (const it of list || []) if (it.scope === 'char' && it.target === to) it.label = name;
    }
    const v = s.translation?.voices, was = JSON.stringify(['bot', from]), now = JSON.stringify(['bot', to]);
    n += moveKey(v?.links, was, now);
    for (const key of Object.keys(v?.pairs || {})) { const p = parse(key); if (Array.isArray(p) && p[0] === was) n += moveKey(v.pairs, key, JSON.stringify([now, p[1]])); }
    // 지난 메시지에는 사진을 고를 때의 파일 이름이 적혀 있어서, 옛 이름으로도 새 사진 목록을 찾게 해 둔다.
    if (s.avatars) {
        const past = s.avatars.past ||= {};
        for (const k of Object.keys(past)) if (past[k] === from) past[k] = to;
        past[from] = to; delete past[to];
        for (const k of Object.keys(past).slice(0, Math.max(0, Object.keys(past).length - PAST_MAX))) delete past[k];
    }
    return n;
}
export function renamePersona(s, avatarId, from, to) {
    if (!from || !to || from === to) return 0;
    const v = s.translation?.voices, was = JSON.stringify([String(avatarId || ''), from]), now = JSON.stringify([String(avatarId || ''), to]);
    let n = moveKey(v?.defaults, was, now);
    for (const key of Object.keys(v?.pairs || {})) { const p = parse(key); if (Array.isArray(p) && p[1] === was) n += moveKey(v.pairs, key, JSON.stringify([p[0], now])); }
    return n;
}
/** 채팅 이름: 이벤트에는 확장자가 붙어 있고, 새 이름은 파일 이름에 못 쓰는 글자를 빼기 전 값일 수 있다. */
export const chatName = v => String(v || '').replace(/\.json\w?$/i, '').replace(/[/?<>\\:*|"\x00-\x1f\x80-\x9f]/g, '').replace(/[. ]+$/, '');
export function renameChat(s, from, to) {
    const a = chatName(from), b = chatName(to); if (!a || !b || a === b) return 0;
    return moveTarget(s.snippets?.items, 'chat', a, b) + moveTarget(s.names?.items, 'chat', a, b);
}
/** 「지난 채팅의 이름도 바꾸기」를 골랐을 때 메시지에 적힌 옛 파일 이름을 고친다. */
export function renameInMessages(messages, from, to) {
    for (const m of messages || []) if (m?.extra?.ttk_avatar?.key === `char:${from}`) m.extra.ttk_avatar.key = `char:${to}`;
}
