/** DARAK — 표정에 따라 바뀌는 스탠딩 (v1.28.0).
 *
 * 스탠딩마다 표정을 적어 두면 메시지의 표정에 맞는 그림이 섭니다. 표정은 두 가지로 압니다.
 *  - 봇이 답변에 적은 [표정:미소] 표기. 지시문은 표정을 적은 스탠딩이 있는 봇에게만 붙고, 표기는 화면에서만 숨깁니다(채팅 데이터는 그대로).
 *  - 표기가 없으면 글에 나온 말(“미소를 지었다”)로 짐작합니다.
 */
// [이름, 같은 뜻으로 받는 말, 글에서 찾는 말, 그 표정이 없을 때 대신할 표정]
const MOODS = [
    ['미소', ['smile', 'smiling', '웃는 얼굴', '옅은 미소'], ['미소', '빙긋', '싱긋', '방긋', '생긋', '빙그레', '입꼬리가 올라', '입꼬리를 올'], ['웃음', '기쁨']],
    ['웃음', ['laughing', 'laugh', 'grin'], ['웃었', '웃으', '웃는', '웃더', '웃음을 터', '웃음이 터', '깔깔', '키득', '피식', '킥킥'], ['미소', '기쁨']],
    ['기쁨', ['happy', 'joy', '행복', '신남', '들뜸'], ['기뻐', '기쁘', '기쁜', '신이 나', '들뜬', '환해졌', '행복'], ['웃음', '미소']],
    ['무표정', ['expressionless', 'neutral', '기본', '평온', '담담', 'default'], ['무표정', '덤덤', '담담', '무심하', '표정 없이', '표정이 없'], []],
    ['화남', ['angry', 'anger', '분노'], ['화를 내', '화가 나', '화난', '노려보', '소리쳤', '소리를 질', '이를 악', '분노', '버럭'], ['짜증']],
    ['짜증', ['annoyed', 'irritated', '불쾌', '못마땅'], ['짜증', '찌푸', '혀를 찼', '혀를 차', '못마땅', '미간을'], ['화남', '무표정']],
    ['슬픔', ['sad', 'sadness', '서글픔'], ['슬프', '슬픈', '슬픔', '서글', '쓸쓸'], ['우울', '울음']],
    ['울음', ['crying', 'cry', 'tears', '눈물'], ['눈물', '울었', '울먹', '흐느', '울음을', '훌쩍'], ['슬픔', '우울']],
    ['놀람', ['surprised', 'surprise', 'shock', '충격'], ['놀라', '놀란', '놀랐', '깜짝', '눈을 크게', '눈이 커', '눈이 동그래', '휘둥그레'], ['당황']],
    ['당황', ['embarrassed', 'flustered', 'confused', '혼란'], ['당황', '허둥', '말을 더듬', '어쩔 줄', '머뭇거', '쩔쩔'], ['홍조', '놀람']],
    ['홍조', ['blush', 'blushing', 'shy', '수줍음', '부끄러움'], ['붉어졌', '붉어진', '얼굴을 붉', '붉혔', '달아올', '수줍', '부끄러'], ['당황', '미소']],
    ['우울', ['gloomy', 'depressed', '침울'], ['우울', '침울', '시무룩', '풀이 죽', '한숨'], ['슬픔', '무표정']],
    ['두려움', ['scared', 'fear', 'panic', '공황', '공포', '불안'], ['겁에', '두려', '공포에', '창백해', '벌벌', '몸을 떨', '불안'], ['놀람', '당황']],
    ['졸림', ['sleepy', 'tired', '피곤'], ['하품', '졸린', '졸음', '꾸벅', '눈을 비비'], ['무표정']],
];
export const MOOD_NAMES = MOODS.map(m => m[0]), MOODS_MAX = 6;
const norm = s => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');
const entry = word => { const k = norm(word); return k ? MOODS.find(m => m[0] === k || m[1].includes(k)) : null; };
/** 적은 말을 표정 이름으로. 목록에 없는 말은 그대로 쓴다. */
export const moodName = word => entry(word)?.[0] || String(word || '').replace(/[\[\]\n,:：]/g, '').trim().slice(0, 12);
export const cleanMoods = list => [...new Set((Array.isArray(list) ? list : []).map(moodName).filter(Boolean))].slice(0, MOODS_MAX);
/** 등록한 표정 가운데 이 말에 맞는 것. 딱 맞는 것이 없으면 가까운 표정으로. */
export function pickMood(word, have) {
    const k = norm(word); if (!k || !have.length) return ''; const same = have.find(h => norm(h) === k); if (same) return same;
    const e = entry(word) || MOODS.find(m => k.includes(m[0])); if (!e) return have.find(h => k.includes(norm(h))) || '';
    return have.includes(e[0]) ? e[0] : e[3].find(x => have.includes(x)) || '';
}
/** “봇_미소.png”, “smile.png” 같은 파일 이름에서 표정을 읽는다. */
export const moodFromFile = name => { for (const w of String(name || '').replace(/\.[^.]+$/, '').split(/[_\-\s.()[\]]+/).reverse()) { const e = entry(w.replace(/\d+$/, '')); if (e) return e[0]; } return ''; };

const TAG = /[\[［【]\s*(?:표정|expression|emotion)\s*[:：]\s*([^\]］】\n]{1,20}?)\s*[\]］】]/gi, HALF = /[\[［【]\s*(?:표(?:정(?:\s*[:：][^\]］】\n]{0,20})?)?)$/;
export const readMoods = text => [...String(text || '').matchAll(TAG)].map(m => m[1]);
export const dropTags = text => String(text || '').replace(TAG, '');
const NOT = /^[^.!?…\n]{0,8}?(?:지 않|지 못|지는 않|기는커녕|을 거두|가 사라|가 가셨|를 지웠|을 참)/;
/** 글에서 마지막으로 드러난 표정. 등록한 표정 안에서만 고른다. */
export function guessMood(text, have) {
    const t = dropTags(text).replace(/<[^>]*>/g, ' '); let best = '', at = -1;
    for (const m of MOODS) { const pick = pickMood(m[0], have); if (!pick) continue; for (const w of m[2]) { let i = t.lastIndexOf(w); while (i > at) { if (!NOT.test(t.slice(i + w.length))) { best = pick; at = i; break; } i = i ? t.lastIndexOf(w, i - 1) : -1; } } }
    return best;
}
/** 채팅 화면에서만 표기를 숨긴다(span.ttk-etag). 답변이 나오는 동안에는 아직 닫히지 않은 표기도 가린다. */
export function hideMoodTags(root) {
    for (const host of root.matches?.('.mes_text,.ttk-tr-text') ? [root] : root.querySelectorAll('.mes_text,.ttk-tr-text')) {
        if (!/[\[［【]/.test(host.textContent)) continue;
        const w = document.createTreeWalker(host, NodeFilter.SHOW_TEXT, { acceptNode: n => n.parentElement?.closest('code,pre,textarea,.ttk-etag') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT }), hits = [];
        while (w.nextNode()) { const n = w.currentNode; TAG.lastIndex = 0; if (TAG.test(n.nodeValue) || HALF.test(n.nodeValue)) hits.push(n); } TAG.lastIndex = 0;
        for (const n of hits) {
            const t = n.nodeValue, frag = document.createDocumentFragment(); let from = 0; const put = (a, b, mood) => { if (a > from) frag.append(t.slice(from, a)); const s = document.createElement('span'); s.className = 'ttk-etag'; if (mood) s.dataset.mood = mood; s.textContent = t.slice(a, b); frag.append(s); from = b; };
            for (const m of t.matchAll(TAG)) put(m.index, m.index + m[0].length, m[1]); const half = HALF.exec(t.slice(from)); if (half) put(from + half.index, t.length, '');
            if (from < t.length) frag.append(t.slice(from)); n.replaceWith(frag);
        }
    }
}
export const showMoodTags = () => { for (const s of document.querySelectorAll('#chat .ttk-etag')) s.replaceWith(s.textContent); };
export const moodPrompt = (name, have) => have.length < 1 ? '' : `[표정 표기] 답변의 맨 앞에 ${name || '봇'}의 표정을 [표정:이름] 꼴로 한 번 적는다. 도중에 표정이 뚜렷이 바뀌면 바뀌는 문장 바로 앞에 다시 적되, 한 답변에 세 번을 넘기지 않는다. 쓸 수 있는 표정: ${have.join(', ')}. 예: [표정:${have[0]}] 이 표기에 대해 설명하지 않는다.`;
