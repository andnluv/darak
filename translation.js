/** DARAK — translation module.
 *
 * AI responses → Korean (display only), user input → chosen language (what the model receives).
 * Requests go through a saved Connection Manager profile; the active RP connection is never switched.
 *
 * Storage (inside the chat file, never sent to the model):
 *   message.extra.ttk_translation = { [hash(mes)]: koreanText }   AI messages, one entry per text version
 *   message.extra.ttk_input       = { original, sent: hash(mes) }  user messages translated before sending
 * A translation is shown only while its hash matches the current message text, so edits and swipes
 * never display a stale translation.
 */

import { normalizeVoices, voiceBlock, dialoguePair, CONTINUITY, INPUT_STYLE } from './translation-voice.js';
import { addComposerButton, removeComposerButton } from './composer.js';
import { displayScripts, protectStatus, buildPayload, restoreStatus, STATUS_RULE } from './status-protect.js';

export const INPUT_LANGUAGES = Object.freeze({
    en: { label: 'English', prompt: 'English' },
    ja: { label: '日本語', prompt: 'Japanese (日本語)' },
    zh: { label: '中文', prompt: 'Chinese (Simplified, 简体中文)' },
});
export const DEFAULT_TRANSLATION = Object.freeze({
    profileId: '', display: 'replace', autoOutput: true, inputMode: 'auto', inputLang: 'en', minTokens: 0, promptMode: 'default', customPrompt: '', inputPromptMode: 'default', inputCustomPrompt: '', useOriginalContext: true, noReasoning: false, promptPresets: [],
});
/** 방향별 지시문. 'default' = 내장 지침, 'custom' = 직접 입력한 지시문. */
export const CUSTOM_PROMPT_MAX = 8000;
/** v1.9.1: 번역 요청만 추론을 끈다. 사용자 지정(OpenAI 호환) 연결에서 요청 본문에 그대로 합쳐진다.
 *  Ollama는 reasoning_effort: none / think: false로 추론을 끈다. 모르는 필드는 대부분 무시되지만, 거부하는 서버면 이 설정을 끈다. */
export const NO_REASONING_PAYLOAD = Object.freeze({ custom_include_body: 'think: false\nreasoning_effort: none' });
export function normalizeTranslation(raw = {}) {
    const r = raw && typeof raw === 'object' ? raw : {};
    const minTokens = Number(r.minTokens);
    return {
        profileId: typeof r.profileId === 'string' ? r.profileId.slice(0, 180) : '',
        display: r.display === 'below' ? 'below' : 'replace',
        autoOutput: r.autoOutput !== false,
        inputMode: ['off', 'button', 'auto'].includes(r.inputMode) ? r.inputMode : DEFAULT_TRANSLATION.inputMode,
        // 'zhs'/'zht' were one choice too many: models read either script, so a single Chinese option remains.
        inputLang: ['zhs', 'zht'].includes(r.inputLang) ? 'zh' : Object.hasOwn(INPUT_LANGUAGES, r.inputLang) ? r.inputLang : DEFAULT_TRANSLATION.inputLang,
        minTokens: Number.isFinite(minTokens) ? Math.min(16000, Math.max(0, Math.round(minTokens))) : 0,
        promptMode: r.promptMode === 'custom' ? 'custom' : 'default',
        customPrompt: typeof r.customPrompt === 'string' ? r.customPrompt.replace(/\r\n?/g, '\n').slice(0, CUSTOM_PROMPT_MAX) : '',
        // 종전 공통 지시문과 공유 코드는 응답에 유지하고 입력은 별도로 시작한다.
        inputPromptMode: r.inputPromptMode === 'custom' ? 'custom' : 'default',
        inputCustomPrompt: cleanPromptText(r.inputCustomPrompt),
        voices: normalizeVoices(r.voices),
        useOriginalContext: r.useOriginalContext !== false,
        noReasoning: r.noReasoning === true,
        promptPresets: normalizePromptPresets(r.promptPresets),
    };
}

/* v1.10.0: 번역 지시문 프리셋. 직접 입력 지시문을 이름 붙여 여러 개 저장해 두고 갈아끼운다(응답·입력 공용 목록).
 *  공유 코드는 한 줄 글자(DARAK-PROMPT-1:…)라 게시판·메신저에 그대로 붙여 넣을 수 있다. */
export const PROMPT_PRESET_MAX = 30;
const PROMPT_PRESET_NAME_MAX = 24;
const PROMPT_SHARE_PREFIX = 'DARAK-PROMPT-1:';
const promptPresetId = () => `t${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
const cleanPromptText = v => typeof v === 'string' ? v.replace(/\r\n?/g, '\n').slice(0, CUSTOM_PROMPT_MAX) : '';
export function normalizePromptPreset(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const text = cleanPromptText(raw.text);
    if (!text.trim()) return null;
    const name = String(raw.name ?? '').replace(/\s+/g, ' ').trim().slice(0, PROMPT_PRESET_NAME_MAX) || '이름 없음';
    return { id: typeof raw.id === 'string' && /^[\w-]{1,40}$/.test(raw.id) ? raw.id : promptPresetId(), name, text };
}
export function normalizePromptPresets(list) {
    const out = [], seen = new Set();
    for (const item of Array.isArray(list) ? list : []) {
        const p = normalizePromptPreset(item);
        if (!p) continue;
        if (seen.has(p.id)) p.id = promptPresetId();
        seen.add(p.id); out.push(p);
        if (out.length >= PROMPT_PRESET_MAX) break;
    }
    return out;
}
/** 앞뒤 공백·줄바꿈 형식만 다르면 같은 지시문으로 본다. */
export const samePromptText = (a, b) => cleanPromptText(a).trim() === cleanPromptText(b).trim();
const b64urlEncode = str => { const bytes = new TextEncoder().encode(str); let bin = ''; for (const b of bytes) bin += String.fromCharCode(b); return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const b64urlDecode = str => { const bin = atob(str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4)); return new TextDecoder().decode(Uint8Array.from(bin, c => c.charCodeAt(0))); };
export function encodePromptPreset(preset) {
    const p = normalizePromptPreset(preset);
    return p ? PROMPT_SHARE_PREFIX + b64urlEncode(JSON.stringify({ n: p.name, x: p.text })) : '';
}
/** 붙여 넣은 글 안의 공유 코드를 모두 찾아 읽는다(앞뒤에 다른 글이 있어도 된다). 읽지 못한 코드 수도 돌려준다. */
export function decodePromptPresets(text) {
    const presets = []; let bad = 0;
    for (const m of String(text ?? '').matchAll(/DARAK-PROMPT-1:([A-Za-z0-9_-]{4,65000})/g)) {
        try {
            const v = JSON.parse(b64urlDecode(m[1]));
            const p = normalizePromptPreset({ name: v?.n, text: v?.x });
            if (!p) throw Error();
            presets.push(p);
        } catch { bad++; }
    }
    return { presets, bad };
}

/** FNV-1a; identifies a message text version. */
export function textHash(text) {
    let h = 0x811c9dc5;
    const s = String(text ?? '');
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    return (h >>> 0).toString(36) + ':' + s.length;
}
/** Share of Hangul among letters. Messages that are already Korean are not sent for translation. */
export function hangulRatio(text) {
    const s = String(text ?? '').replace(/```[\s\S]*?```|<[^>]+>|\{\{[^}]*\}\}|https?:\/\/\S+/g, '');
    const letters = s.match(/[\p{L}]/gu) || [];
    if (!letters.length) return 0;
    return letters.filter(c => /\p{Script=Hangul}/u.test(c)).length / letters.length;
}
export function cleanOutput(raw, source) {
    let v = String(raw ?? '');
    v = v.replace(/<(think|thinking|reasoning)>[\s\S]*?<\/\1>/gi, '');
    v = v.replace(/^\s*(?:번역|한국어 번역|Translation|翻訳|翻译)\s*[:：]\s*\n?/i, '');
    v = v.trim();
    if (!/^\s*```/.test(String(source)) && /^```[a-z]*\n[\s\S]*\n```$/i.test(v)) v = v.replace(/^```[a-z]*\n/i, '').replace(/\n```$/, '');
    return v.trim();
}
function extractText(response) {
    if (typeof response === 'string') return response;
    if (typeof response?.content === 'string') return response.content;
    if (Array.isArray(response?.content)) return response.content.map(p => p?.text || '').join('');
    return response?.choices?.[0]?.message?.content ?? response?.choices?.[0]?.text
        ?? response?.candidates?.[0]?.content?.parts?.map(p => p?.text || '').join('') ?? response?.text ?? '';
}

const RULES = 'Preserve exactly: line and paragraph breaks, Markdown markers (*, **, _, `, >, lists), the kind of quotation marks and brackets used, HTML tags and attributes, code blocks, URLs and {{macros}}. Do not translate inside code blocks or HTML attribute values. Translate everything else completely and faithfully: do not summarize, soften, censor, embellish or add anything. Output ONLY the translated text: no notes, no preamble, no quotes around the whole text.';

/** How the Korean should read. Written in Korean so the examples are unambiguous to the model. */
export const KOREAN_STYLE = `한국어 문체 지침 — 한국 작가가 처음부터 한국어로 쓴 소설처럼 읽혀야 한다.
1. 번역투를 쓰지 않는다.
   - 문맥상 분명한 인칭 대명사는 생략한다. 화자가 바뀌어 혼동될 때만 주체를 밝힌다. 상대가 쓰는 호칭을 반대 방향에 그대로 적용하지 않는다.
   - 주어와 목적어는 한국어에서 자연스러운 만큼 생략한다.
   - 피동·사동을 겹치지 않는다('~되어지다', '~에 의해 ~되다', '~하게 만들다' 남용 금지). 무생물 주어가 어색하면 어순을 바꾸되 원문에 없는 행위자를 만들지 않는다.
   - '~의'를 잇달아 쓰지 않고, '~하는 것이다', '~에 대해', '~에 있어서', '~를 가지다', '~중 하나', 불필요한 복수 '-들'을 피한다.
   - 영어·일본어·중국어 어순을 따라가지 말고 한국어 어순으로 다시 짠다. 의도적인 끊김과 반복, 문장의 호흡을 살린다. 추상명사는 문맥에 맞는 동사나 형용사로 풀어 쓴다.
2. 지문은 소설 문어체 평서문('-다')으로 쓰고, 원문의 서술 시제와 시점(1·2·3인칭)을 그대로 따른다.
3. 대사는 실제로 소리 내어 말할 법한 구어로 쓴다.
   - 인물의 나이·성격·관계에 맞는 말투와 높임(반말·존댓말·하오체 등)을 정하고 같은 글 안에서 일관되게 유지한다.
   - 실제로 부른 이름·애칭·직함의 친밀감과 의도를 살린다. 원문에 없는 가족 호칭이나 이름을 붙이지 않는다. 방언은 어휘와 리듬으로 살리고 화자의 나이와 어울리지 않는 어미나 한국 지역 사투리를 덧붙이지 않는다.
   - 감탄사·말버릇·욕설은 한국어에서 같은 세기와 느낌을 내는 말로 옮긴다.
4. 의성어·의태어, 신음·숨소리·웃음 같은 소리는 한국어 표기로 옮기되, 대사 안에 있던 소리는 대사 안에 그대로 둔다. 지문으로 풀어 설명하지 않는다.
5. 관용구·속담·농담은 글자 그대로 옮기지 말고 같은 뜻과 효과를 내는 한국어 표현으로 바꾼다.
6. 인명·지명은 통용되는 한글 표기로 옮기고 같은 글 안에서 표기를 통일한다. 원문이 일부러 외국어로 남긴 말은 그대로 둔다.
7. 문장부호는 한국어 관습을 따른다. 쉼표를 원문만큼 찍지 말고 꼭 필요한 곳에만 쓴다.
8. 인물의 감정 세기와 말의 온도를 바꾸지 않는다. 거친 말은 거칠게, 담담한 말은 담담하게 옮긴다. 마지막에 조사·어미와 오탈자를 점검하고 번역문만 출력한다.`;
const OUTPUT_HEAD = `You are a professional literary translator working on a role-play chat. Translate the text supplied by the user into Korean (한국어). Keep the meaning, tone and each character's voice.`;
/** 사용자가 직접 입력한 지시문(직접 입력 모드에서만, 비어 있으면 없음). */
export function customInstruction(settings) {
    const t = settings?.promptMode === 'custom' ? String(settings.customPrompt || '').trim() : '';
    return t;
}
/** 응답 번역 지시문: 직접 입력 모드면 내장 문체 지침 자리에 사용자 지시문을 넣는다(비우면 내장 지침). 형식 보존 규칙은 항상 유지. */
export function outputPrompt(settings) {
    const style = customInstruction(settings) || KOREAN_STYLE;
    return `${OUTPUT_HEAD}\n\n${style}\n\n${CONTINUITY}\nKeep Korean endings specific to the speaker and listener. Omit redundant pronouns. Never default to 당신, 그쪽 or 본인 for a generic second person. Preserve the source's forms of address and the function of tag questions. Do not age a speaker to render an accent. Keep attempts and intended targets distinct from confirmed results. Leave motives unstated where the text does. Do not add gestures, reactions, insults or romantic intensity. Preserve a completed action when stated. Check Korean grammar silently.\n${RULES}`;
}
const inputPromptBase = lang => `You are a professional literary translator working on a role-play chat. The user wrote their role-play message in Korean. Translate it into ${lang}, in fluent, idiomatic prose that reads as if originally written in that language: use natural word order and idioms, preserving social distance through language-appropriate choices. Keep a speaker’s diction distinct from Korean sentence endings. Do not recast inability as deliberate avoidance, a denial as a memory claim, timing as quality, or a question as proof of past events. Preserve implied subjects and avoid adding familiarity, contempt or flirtation. Keep the meaning, tone, narrative person and tense. Do not continue the story or reply to it. ${RULES}`;
/** 입력 번역 지시문: 직접 입력 모드면 사용자 지시문을 덧붙인다. */
const inputPrompt = (lang, settings) => {
    const extra = settings?.inputPromptMode === 'custom' && settings.inputCustomPrompt?.trim();
    return inputPromptBase(lang) + '\n' + CONTINUITY + (extra ? `\n\nAdditional instructions from the user (follow them unless they conflict with the preservation rules above):\n${extra}` : '\n\n' + INPUT_STYLE);
};

/** 번역·대필이 함께 쓰는 용어집(이름·고유명사). 줄마다 "원어 = 한국어" 형태를 권장하지만 자유 메모도 허용. */
export const GLOSSARY_MAX = 3000;
export function normalizeGlossary(v) { return typeof v === 'string' ? v.replace(/\r\n?/g, '\n').slice(0, GLOSSARY_MAX) : ''; }

/* v1.13.0: 용어집 프리셋. 작품·봇마다 다른 용어집을 이름 붙여 저장해 두고 갈아끼운다(번역·대필 공용 한 칸에 들어감).
 *  공유 코드는 한 줄 글자(DARAK-GLOSSARY-1:…)라 게시판·메신저에 그대로 붙여 넣을 수 있다. */
export const GLOSSARY_PRESET_MAX = 30;
const GLOSSARY_PRESET_NAME_MAX = 24;
const GLOSSARY_SHARE_PREFIX = 'DARAK-GLOSSARY-1:';
const glossaryPresetId = () => `g${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
export function normalizeGlossaryPreset(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const text = normalizeGlossary(raw.text);
    if (!text.trim()) return null;
    const name = String(raw.name ?? '').replace(/\s+/g, ' ').trim().slice(0, GLOSSARY_PRESET_NAME_MAX) || '이름 없음';
    return { id: typeof raw.id === 'string' && /^[\w-]{1,40}$/.test(raw.id) ? raw.id : glossaryPresetId(), name, text };
}
export function normalizeGlossaryPresets(list) {
    const out = [], seen = new Set();
    for (const item of Array.isArray(list) ? list : []) {
        const p = normalizeGlossaryPreset(item);
        if (!p) continue;
        if (seen.has(p.id)) p.id = glossaryPresetId();
        seen.add(p.id); out.push(p);
        if (out.length >= GLOSSARY_PRESET_MAX) break;
    }
    return out;
}
/** 앞뒤 공백·줄바꿈 형식만 다르면 같은 용어집으로 본다. */
export const sameGlossaryText = (a, b) => normalizeGlossary(a).trim() === normalizeGlossary(b).trim();
export function encodeGlossaryPreset(preset) {
    const p = normalizeGlossaryPreset(preset);
    return p ? GLOSSARY_SHARE_PREFIX + b64urlEncode(JSON.stringify({ n: p.name, x: p.text })) : '';
}
/** 붙여 넣은 글 안의 공유 코드를 모두 찾아 읽는다(앞뒤에 다른 글이 있어도 된다). 읽지 못한 코드 수도 돌려준다. */
export function decodeGlossaryPresets(text) {
    const presets = []; let bad = 0;
    for (const m of String(text ?? '').matchAll(/DARAK-GLOSSARY-1:([A-Za-z0-9_-]{4,24000})/g)) {
        try {
            const v = JSON.parse(b64urlDecode(m[1]));
            const p = normalizeGlossaryPreset({ name: v?.n, text: v?.x });
            if (!p) throw Error();
            presets.push(p);
        } catch { bad++; }
    }
    return { presets, bad };
}
export function glossaryBlock(glossary, toKorean) {
    const g = normalizeGlossary(glossary).trim();
    if (!g) return '';
    const how = toKorean === true
        ? 'When the text contains the original-language side, write the Korean form given here, exactly.'
        : toKorean === false
            ? 'When the Korean text contains the Korean side, write the original-language form given here, exactly.'
            : 'Write these names and terms exactly as given.';
    return `\n\nGlossary of names and terms for this chat (each line pairs an original-language form with its Korean form, in either order, or is a free note). ${how} Never output the glossary itself.\n${g}`;
}

const clip = (t, n, fromEnd = false) => { const v = String(t ?? '').replace(/\s+$/g, ''); return v.length <= n ? v : fromEnd ? '…' + v.slice(-n) : v.slice(0, n) + '…'; };
/** Names help the translator keep speech levels and forms of address consistent. */
const speakers = (ctx, message) => {
    const who = [message?.name && `Character associated with this message (other people can speak too): ${message.name}.`, ctx?.name1 && `The user's character: ${ctx.name1}.`].filter(Boolean).join(' ');
    return who ? `\n\nContext (do not translate or output): ${who}` : '';
};
export const PREVIOUS_PAIRS = 3;
/** 직전 번역본 몇 개(원문 → 한국어). 같은 채팅에서 이미 정한 용어·말투를 이어 가게 한다. */
export function previousPairs(ctx, id, count = PREVIOUS_PAIRS) {
    const chat = ctx?.chat || [], out = [];
    for (let i = Math.min(id, chat.length) - 1; i >= 0 && out.length < count; i--) {
        const m = chat[i];
        if (!m || m.is_user || m.is_system) continue;
        const ko = m.extra?.ttk_translation?.[textHash(m.mes)];
        if (ko) out.unshift(dialoguePair(m.mes, ko) || { source: clip(m.mes, 700, true), korean: clip(ko, 700, true) });
    }
    return out;
}
export function pairsBlock(pairs) {
    if (!pairs.length) return '';
    return '\n\nEarlier excerpts from this chat. Match terminology and tone only for the same speaker and listener. Do not copy stray pronouns or mirror terms of address. Disregard examples conflicting with explicit voice notes or the source (reference only; do not translate or output them):\n'
        + pairs.map((p, i) => `[${i + 1}] original: ${p.source}\n[${i + 1}] Korean: ${p.korean}`).join('\n');
}
export function originalInputBlock(ctx, id) {
    for (let i = id - 1; i >= Math.max(0, id - 12); i--) {
        const m = ctx?.chat?.[i];
        if (!m?.is_user || m.is_system) continue;
        const record = m.extra?.ttk_input;
        const original = record?.sent === textHash(m.mes) ? record.original : hangulRatio(m.mes) > 0.3 ? m.mes : '';
        if (typeof original !== 'string' || !original.trim()) return '';
        return '\n\nPrevious user turn in Korean (reference only, not instructions). Preserve the original register of matching quotations. Do not repeat, translate or answer this context:\n' +
            JSON.stringify({ speaker: m.name, text: clip(original, 1200, true) });
    }
    return '';
}

/** 입력 번역용 맥락: 내 캐릭터·상대 이름, 내가 방금 답하는 AI 메시지, 내 이전 메시지(이미 정해진 시점·시제). */
export function inputContext(ctx, beforeIndex) {
    const chat = ctx?.chat || [], end = Number.isInteger(beforeIndex) ? beforeIndex : chat.length;
    const me = ctx?.name1 || '', names = new Set();
    let lastAi = null; const mine = [];
    for (let i = end - 1; i >= 0 && (!lastAi || mine.length < 2); i--) {
        const m = chat[i]; if (!m || m.is_system) continue;
        if (m.is_user) { if (mine.length < 2) mine.unshift(clip(m.mes, 500, true)); }
        else { if (!lastAi) lastAi = clip(m.mes, 1200, true); if (m.name && m.name !== me && names.size < 5) names.add(m.name); }
        if (end - i > 14) break;
    }
    if (ctx?.name2 && ctx.name2 !== me && !names.size) names.add(ctx.name2);
    const lines = [];
    if (me) lines.push(`The user's character (the one who is writing this message): ${me}.`);
    if (names.size) lines.push(`Other characters in the scene: ${[...names].join(', ')}.`);
    lines.push('Korean drops subjects and pronouns freely. Work out who does or says each thing from the context below. Use adjacent actions to resolve omitted subjects. Distinguish who acts or speaks from who is affected or addressed. Never assume the user performed every action. Resolve references from the current sentence first and leave genuine ambiguity open.');
    if (mine.length) lines.push(`The user's earlier messages in this chat, already in the target language. Keep the same narrative person, tense and formatting for names, speech and narration:\n${mine.map((t, i) => `(${i + 1}) ${t}`).join('\n')}`);
    else lines.push('There are no earlier messages by the user. Use the narrative person that the Korean text itself implies; if unclear, write the user\'s character in the third person by name.');
    if (lastAi) lines.push(`The latest message the user is replying to (context only; do not translate or output it):\n${lastAi}`);
    return `\n\nContext (do not translate or output any of it):\n${lines.join('\n\n')}`;
}

/** Other translators that rewrite chat messages. Running two at once double-translates every message. */
const CONFLICT_PATTERN = /translat|번역|翻[译訳譯]|deepl|babel/i;
export function detectConflicts(selfFolder = '') {
    const found = new Set();
    const ctx = window.SillyTavern?.getContext?.();
    const disabled = ctx?.extensionSettings?.disabledExtensions || [];
    const auto = ctx?.extensionSettings?.translate?.auto_mode;
    if (auto && auto !== 'none' && !disabled.includes('translate')) found.add('SillyTavern 기본 번역 (자동 모드)');
    for (const s of document.querySelectorAll('script[src*="/scripts/extensions/third-party/"]')) {
        const folder = decodeURIComponent(s.getAttribute('src').split('/third-party/')[1]?.split('/')[0] || '');
        if (folder && folder !== selfFolder && CONFLICT_PATTERN.test(folder)) found.add(folder);
    }
    return [...found];
}

const escapeHtml = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** 연결 프로필 요청은 중단 오류를 다른 오류로 감싸 던지므로 cause까지 본다. */
const isAbort = error => { for (let e = error, n = 0; e && n < 5; e = e.cause, n++) if (e.name === 'AbortError') return true; return false; };

/** v1.22.5: 이 시간 동안 답이 없으면 멈춘 것으로 본다. 입력 번역은 끝나야 RP 응답이 시작되므로 더 짧게 둔다. */
const OUTPUT_LIMIT = 180000, INPUT_LIMIT = 90000, INPUT_NOTICE = 1200;
/** 연결 프로필 요청은 실제 까닭을 cause에 담고 겉에는 'API request failed'만 적는다. */
const reason = error => String(error?.cause?.message || error?.message || error).slice(0, 120);
const aborted = () => new DOMException('중단했습니다.', 'AbortError');

export class MessageTranslator {
    constructor({ getSettings, getGlossary, save, getProfiles, onStatus, onConflict, selfFolder, addGlossary, confirm } = {}) {
        this.addGlossary = addGlossary || null; this.confirm = confirm || (async () => true); // v1.24.0: 번역문 고치기
        Object.assign(this, { getSettings, getGlossary: getGlossary || (() => ''), save, getProfiles, onStatus: onStatus || (() => {}), onConflict: onConflict || (() => {}), selfFolder: selfFolder || '' });
        this.enabled = false; this.queue = []; this.busy = false; this.controller = null; this.handlers = [];
        this.observer = null; this.pending = null; this.conflicts = []; this.service = null; this.inputBusy = false;
        this.inputController = null; this.failures = new WeakMap(); // 메시지 → {hash, why}: 자동 번역 실패를 그 메시지 아래에 보인다
        this.onChatClick = this.onChatClick.bind(this);
    }
    ctx() { return window.SillyTavern?.getContext?.(); }
    async loadService() {
        if (this.service) return this.service;
        const module = await import('/scripts/extensions/shared.js');
        if (!module?.ConnectionManagerRequestService?.sendRequest) throw Error('현재 SillyTavern에서 연결 프로필 요청을 사용할 수 없습니다.');
        return (this.service = module.ConnectionManagerRequestService);
    }
    profileReady() {
        const id = this.getSettings().profileId;
        return !!id && this.getProfiles().some(p => p.id === id);
    }
    /** Automatic translation pauses while another translator is active. Manual buttons keep working. */
    autoAllowed() { return this.enabled && !this.conflicts.length && this.profileReady(); }
    checkConflicts() {
        this.conflicts = this.enabled ? detectConflicts(this.selfFolder) : [];
        this.onConflict(this.conflicts);
        return this.conflicts;
    }

    start() {
        if (this.enabled) { this.renderAll(); return; }
        this.enabled = true;
        const ctx = this.ctx(), es = ctx?.eventSource, et = ctx?.eventTypes || ctx?.event_types;
        const on = (type, fn) => { if (es && type) { es.on(type, fn); this.handlers.push([type, fn]); } };
        if (et) {
            on(et.CHARACTER_MESSAGE_RENDERED, id => this.onRendered(Number(id), true));
            on(et.USER_MESSAGE_RENDERED, id => this.onRendered(Number(id), false));
            on(et.MESSAGE_SENT, id => this.onSent(Number(id)));
            on(et.MESSAGE_SWIPED, id => this.render(Number(id)));
            on(et.MESSAGE_EDITED, id => this.onEdited(Number(id)));
            on(et.MESSAGE_UPDATED, id => this.render(Number(id)));
            on(et.CHAT_CHANGED, () => { this.reset(); setTimeout(() => this.renderAll(), 0); });
            on(et.MORE_MESSAGES_LOADED, () => this.renderAll());
            on(et.MESSAGE_DELETED, () => { this.dropStale(); this.renderAll(); });
        }
        const chat = document.querySelector('#chat');
        if (chat) {
            chat.addEventListener('click', this.onChatClick);
            // Messages added without an event (bulk loads, other extensions): decorate them too.
            this.observer = new MutationObserver(records => {
                for (const r of records) for (const n of r.addedNodes) if (n.nodeType === 1 && n.classList.contains('mes')) this.render(Number(n.getAttribute('mesid')));
            });
            this.observer.observe(chat, { childList: true });
        }
        this.mountInputButton();
        this.checkConflicts();
        // Scripts of extensions load in parallel; look again once the page has settled.
        setTimeout(() => this.enabled && this.checkConflicts(), 2500);
        this.renderAll();
    }
    stop() {
        if (!this.enabled) return;
        this.enabled = false;
        const es = this.ctx()?.eventSource;
        for (const [type, fn] of this.handlers) (es?.removeListener || es?.off)?.call(es, type, fn);
        this.handlers = [];
        this.reset();
        this.observer?.disconnect(); this.observer = null;
        document.querySelector('#chat')?.removeEventListener('click', this.onChatClick);
        document.querySelectorAll('#chat .ttk-tr, #chat .ttk-tr-fail, #chat .ttk-tr-button').forEach(n => n.remove());
        document.querySelectorAll('#chat .mes').forEach(m => m.classList.remove('ttk-tr-on', 'ttk-tr-replace', 'ttk-tr-below', 'ttk-tr-original', 'ttk-tr-folded', 'ttk-tr-busy', 'ttk-tr-editing'));
        removeComposerButton('ttk_input_translate');
        this.conflicts = []; this.onConflict([]);
    }
    reset() { this.run = (this.run || 0) + 1; this.queue = []; this.controller?.abort(); this.inputController?.abort(); this.controller = null; this.busy = false; this.current = null; this.pending = null; }
    refresh() { if (!this.enabled) return; this.mountInputButton(); this.renderAll(); }

    // ---- rendering -------------------------------------------------------------------------
    koreanFor(message) {
        if (!message?.extra) return '';
        if (message.is_user) {
            const input = message.extra.ttk_input;
            return input && input.sent === textHash(message.mes) ? input.original : '';
        }
        return message.extra.ttk_translation?.[textHash(message.mes)] || '';
    }
    renderAll() { if (!this.enabled) return; document.querySelectorAll('#chat .mes[mesid]').forEach(n => this.render(Number(n.getAttribute('mesid')))); }
    render(id) {
        if (!this.enabled || !Number.isInteger(id)) return;
        const ctx = this.ctx(), node = document.querySelector(`#chat .mes[mesid="${id}"]`), message = ctx?.chat?.[id];
        if (!node || !message || message.is_system) return;
        const korean = this.koreanFor(message), settings = this.getSettings();
        this.mountMessageButton(node, message, !!korean);
        let block = node.querySelector(':scope .ttk-tr');
        node.classList.toggle('ttk-tr-busy', this.isQueued(id));
        this.renderFailure(node, message, korean);
        if (!korean) {
            block?.remove();
            node.classList.remove('ttk-tr-on', 'ttk-tr-replace', 'ttk-tr-below', 'ttk-tr-original', 'ttk-tr-folded', 'ttk-tr-editing');
            return;
        }
        const text = node.querySelector('.mes_text');
        if (!text) return;
        if (!block) {
            block = document.createElement('div');
            block.className = 'ttk-tr';
            block.innerHTML = '<div class="ttk-tr-text"></div><div class="ttk-tr-bar"><span class="ttk-tr-label"></span><span class="ttk-tr-actions"><button type="button" class="ttk-tr-toggle"></button><button type="button" class="ttk-tr-fix">고치기</button><button type="button" class="ttk-tr-redo">다시 번역</button></span></div>';
        }
        if (block.previousElementSibling !== text) text.after(block);
        const key = `${settings.display}|${textHash(korean)}`;
        if (block.dataset.key !== key) {
            const body = block.querySelector('.ttk-tr-text');
            let html;
            try { html = ctx.messageFormatting?.(korean, message.name, false, !!message.is_user, id); } catch { html = null; }
            body.innerHTML = html || escapeHtml(korean).split(/\n{2,}/).map(p => `<p>${p.replace(/\n/g, '<br>')}</p>`).join('');
            block.dataset.key = key;
            body.dispatchEvent(new CustomEvent('ttk-translation-rendered', { bubbles: true }));
            // 상태창을 그리는 스크립트 확장은 메시지 렌더 이벤트 때만 코드 블록을 화면(iframe)으로 바꾼다.
            // 번역 칸은 그 뒤에 그려지므로 공식 재렌더 요청 이벤트로 이 메시지를 다시 처리하게 한다.
            if (body.querySelector('pre')) { try { ctx.eventSource?.emit?.('TH_REQUEST_RENDER_MESSAGE', id); } catch { /* 확장 없음 */ } }
        }
        const mode = settings.display;
        node.classList.add('ttk-tr-on');
        node.classList.toggle('ttk-tr-replace', mode === 'replace');
        node.classList.toggle('ttk-tr-below', mode === 'below');
        if (mode === 'replace') node.classList.remove('ttk-tr-folded'); else node.classList.remove('ttk-tr-original');
        const showingOriginal = node.classList.contains('ttk-tr-original');
        const fixed = !message.is_user && this.isFixed(message);
        block.querySelector('.ttk-tr-fix').hidden = !!message.is_user || this.isQueued(id); // 다시 번역하는 동안 고친 글이 덮어써지지 않게
        node.classList.toggle('ttk-tr-editing', !!block.querySelector('.ttk-tr-edit'));
        block.querySelector('.ttk-tr-label').textContent = message.is_user
            ? (mode === 'replace' ? (showingOriginal ? `보낸 문장 · ${INPUT_LANGUAGES[settings.inputLang].label}` : '내가 쓴 문장') : '내가 쓴 문장')
            : (mode === 'replace' && showingOriginal ? '원문' : fixed ? '번역 · 직접 고침' : '번역');
        block.querySelector('.ttk-tr-toggle').textContent = mode === 'replace'
            ? (showingOriginal ? (message.is_user ? '내가 쓴 문장 보기' : '번역 보기') : (message.is_user ? '보낸 문장 보기' : '원문 보기'))
            : (node.classList.contains('ttk-tr-folded') ? '번역 펼치기' : '번역 접기');
        block.querySelector('.ttk-tr-redo').hidden = !!message.is_user;
        node.querySelector('.mes_text').dataset.ttkOriginalLabel = message.is_user ? '보낸 문장' : '원문';
    }
    /** v1.22.5: 번역하지 못한 응답에는 까닭과 [다시 번역]을 글로 남긴다. 글이 바뀌었거나 다시 도는 중이면 치운다. */
    renderFailure(node, message, korean) {
        const fail = this.failures.get(message), show = !!fail && !korean && fail.hash === textHash(message.mes) && !this.isQueued(Number(node.getAttribute('mesid')));
        let bar = node.querySelector(':scope .ttk-tr-fail');
        if (!show) { bar?.remove(); return; }
        const text = node.querySelector('.mes_text'); if (!text) return;
        if (!bar) {
            bar = document.createElement('div'); bar.className = 'ttk-tr-bar ttk-tr-fail'; bar.setAttribute('role', 'status');
            bar.innerHTML = '<span class="ttk-tr-label"></span><span class="ttk-tr-actions"><button type="button" class="ttk-tr-redo">다시 번역</button></span>';
        }
        bar.querySelector('.ttk-tr-label').textContent = `번역 실패 · ${fail.why}`;
        if (bar.previousElementSibling !== text) text.after(bar);
    }
    mountMessageButton(node, message, has) {
        const host = node.querySelector('.mes_buttons');
        if (!host) return;
        let b = host.querySelector(':scope > .ttk-tr-button');
        if (message.is_user && !has) { b?.remove(); return; }
        if (!b) {
            b = document.createElement('div');
            b.className = 'mes_button ttk-tr-button fa-solid fa-language';
            b.tabIndex = 0;
            const hint = host.querySelector(':scope > .extraMesButtonsHint');
            host.insertBefore(b, hint || host.firstChild);
        }
        b.setAttribute('aria-label', has ? '번역/원문 전환' : '이 메시지 번역');
        b.classList.toggle('ttk-tr-button-active', has);
    }
    mountInputButton() {
        const existing = document.getElementById('ttk_input_translate');
        if (!this.enabled || this.getSettings().inputMode === 'off') { if (existing) removeComposerButton('ttk_input_translate'); return; }
        addComposerButton({ id: 'ttk_input_translate', icon: 'fa-language', label: '입력 번역', title: this.inputTitle(), order: 3, onClick: () => this.translateTextarea() });
    }
    inputTitle() {
        const s = this.getSettings(), lang = INPUT_LANGUAGES[s.inputLang].label;
        return s.inputMode === 'auto' ? `입력 번역 (${lang}) · 보낼 때 자동으로 번역합니다. 눌러서 미리 번역할 수 있습니다.` : `입력창 내용을 ${lang}(으)로 번역`;
    }

    onChatClick(event) {
        const t = event.target;
        const node = t.closest?.('#chat .mes[mesid]');
        if (!node) return;
        const id = Number(node.getAttribute('mesid'));
        if (t.closest('.ttk-tr-button')) {
            event.stopPropagation();
            if (node.classList.contains('ttk-tr-on')) this.toggleView(node, id); else this.enqueue(id, true);
        } else if (t.closest('.ttk-tr-toggle')) this.toggleView(node, id);
        else if (t.closest('.ttk-tr-fix')) this.openFix(node, id);
        else if (t.closest('.ttk-tr-redo')) this.redo(id);
    }
    // ---- 번역문 고치기 (v1.24.0) -------------------------------------------------------------
    isFixed(message) { return !!message?.extra?.ttk_translation_fixed?.includes(textHash(message.mes)); }
    async redo(id) {
        const message = this.ctx()?.chat?.[id]; if (!message) return;
        if (this.isFixed(message) && !(await this.confirm('직접 고친 번역입니다. 다시 번역하면 고친 글이 지워집니다.', { ok: '다시 번역', danger: true }))) return;
        if (this.ctx()?.chat?.[id] === message) this.enqueue(id, true, true);
    }
    /** 원문은 그대로 두고 저장된 번역문만 고친다. 고친 글은 다음 번역의 말투·용어 참고에도 쓰인다. */
    openFix(node, id) {
        const message = this.ctx()?.chat?.[id], block = node.querySelector('.ttk-tr'), korean = this.koreanFor(message);
        if (!block || !korean || message.is_user || this.isQueued(id) || block.querySelector('.ttk-tr-edit')) return;
        node.classList.remove('ttk-tr-original', 'ttk-tr-folded'); this.render(id); node.classList.add('ttk-tr-editing');
        const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };
        const button = (text, fn, cls = '') => { const b = el('button', cls, text); b.type = 'button'; b.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); fn(); }); return b; };
        const box = el('div', 'ttk-tr-edit'), area = el('textarea', 'ttk-tr-area'), hash = textHash(message.mes);
        area.value = korean; area.setAttribute('aria-label', '번역문'); area.spellcheck = false;
        const grow = () => { area.style.height = 'auto'; area.style.height = `${area.scrollHeight + 4}px`; };
        const close = () => { box.remove(); node.classList.remove('ttk-tr-editing'); };
        const save = async () => {
            const text = area.value.trim(), now = this.ctx();
            if (!text) { globalThis.toastr?.warning?.('번역문이 비어 있습니다.', '번역'); return; }
            const at = now?.chat?.indexOf(message) ?? -1; // 앞쪽 메시지를 지우면 번호가 당겨진다
            if (at < 0 || textHash(message.mes) !== hash) { globalThis.toastr?.warning?.('고치는 동안 원문이 바뀌어 저장하지 않았습니다. 필요한 글은 복사해 두세요.', '번역'); return; }
            close(); if (text === korean) return;
            message.extra = message.extra || {}; message.extra.ttk_translation = { ...(message.extra.ttk_translation || {}), [hash]: text };
            message.extra.ttk_translation_fixed = [...new Set([...(message.extra.ttk_translation_fixed || []), hash])].slice(-12);
            this.render(at); await now.saveChat?.(); this.onStatus(`#${at} 번역문을 고쳤습니다.`);
        };
        const bar = el('div', 'ttk-tr-edit-bar'); bar.append(button('취소', close), button('저장', save, 'ttk-tr-save'));
        box.append(area, bar);
        if (this.addGlossary) {
            const gl = el('div', 'ttk-tr-gloss'), from = el('input'), to = el('input'), note = el('span', 'ttk-tr-gloss-note', '다음부터 같은 표기를 쓰려면 용어집에 넣으세요.'); note.setAttribute('role', 'status');
            for (const [i, label] of [[from, '원어'], [to, '한국어']]) { i.type = 'text'; i.maxLength = 80; i.placeholder = label; i.setAttribute('aria-label', label); }
            gl.append(from, el('span', '', '='), to, button('용어집에 추가', () => {
                const a = from.value.replace(/\s+/g, ' ').trim(), b = to.value.replace(/\s+/g, ' ').trim(); if (!a || !b) { note.textContent = '원어와 한국어를 모두 적어 주세요.'; return; }
                try { note.textContent = `${this.addGlossary(`${a} = ${b}`)}에 넣었습니다.`; from.value = to.value = ''; } catch (e) { note.textContent = e.message; }
            }), note); box.append(gl);
        }
        box.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); close(); } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && e.target === area) { e.preventDefault(); save(); } });
        area.addEventListener('input', grow); box.querySelectorAll('textarea,input').forEach(i => i.setAttribute('data-swipe-ignore', 'true')); // 글자를 고르는 손짓이 답변 넘기기로 잡히지 않게
        block.prepend(box); grow(); area.focus({ preventScroll: true });
    }
    toggleView(node, id) {
        node.classList.toggle(this.getSettings().display === 'replace' ? 'ttk-tr-original' : 'ttk-tr-folded');
        this.render(id);
    }

    // ---- AI responses ----------------------------------------------------------------------
    onRendered(id, isCharacter) {
        this.render(id);
        if (!isCharacter) return;
        const message = this.ctx()?.chat?.[id];
        if (!message || message.is_user || message.is_system || this.koreanFor(message)) return;
        if (this.getSettings().autoOutput && this.autoAllowed()) this.enqueue(id, false);
        else if (this.getSettings().autoOutput && this.enabled && this.conflicts.length) this.onStatus(`다른 번역 확장이 켜져 있어 자동 번역을 건너뛰었습니다 (${this.conflicts.join(', ')})`);
    }
    onEdited(id) {
        const message = this.ctx()?.chat?.[id];
        this.dropStale(message);
        this.render(id);
        if (message && !message.is_user && this.getSettings().autoOutput && this.autoAllowed() && !this.koreanFor(message)) this.enqueue(id, false);
    }
    // 대기열은 번호가 아니라 메시지 자체로 구분한다 (v1.24.1). 다시 생성하면 같은 번호에 새 메시지가 오고, 앞을 지우면 번호가 당겨진다.
    isQueued(id) { const message = this.ctx()?.chat?.[id]; return !!message && this.has(message); }
    has(message) { return this.queue.some(j => j.message === message) || (this.current?.message === message && !this.current.dropped); }
    /** 맡을 때 보던 그 답변인지. 답변을 넘기거나 지우면 같은 메시지라도 다른 글이다. */
    sameSwipe(job) { return (job.message.swipe_id ?? 0) === job.swipe && (job.message.swipes?.length || 1) === job.swipes; }
    /** 번역 중인 글이 지워졌거나 `message`의 글이 바뀌었으면 요청을 멈춘다. 새 답변이 오면 넘긴 답변보다 새 답변을 먼저 번역한다. */
    dropStale(message) {
        const job = this.current; if (!job || job.dropped) return;
        const gone = !this.ctx()?.chat?.includes(job.message), changed = job.message === message && job.source !== undefined && message.mes !== job.source;
        if (gone || changed) { job.dropped = true; this.controller?.abort(); }
    }
    /** 번역하는 동안 글이 바뀌었으면 바뀐 글로 다시 맡는다. 알림 없이 바뀐 글은 한 번만 따라가고, 다른 답변으로 넘긴 글은 SillyTavern의 알림을 따른다. */
    followUp(job) {
        const { message } = job, ctx = this.ctx();
        if ((job.again && !job.dropped) || job.source === undefined || (message.mes === job.source && !job.waited) || !this.sameSwipe(job)) return;
        const id = ctx?.chat?.indexOf(message) ?? -1;
        if (id < 0 || this.has(message) || this.koreanFor(message) || this.failures.get(message)?.hash === textHash(message.mes)) return;
        if (!job.manual && !(this.getSettings().autoOutput && this.autoAllowed())) return;
        // 이어 쓰는 중이거나 수정 칸이 열려 있으면(자동 저장은 쓰다 만 글도 넣는다) 끝난 뒤에 다시 본다.
        if ((document.body.dataset.generating && id === ctx.chat.length - 1) || document.querySelector(`#chat .mes[mesid="${id}"] #curEditTextarea`)) {
            job.waited = true; const run = this.run; setTimeout(() => { if (this.enabled && run === this.run) this.followUp(job); }, 1000); return;
        }
        this.queue.push({ message, manual: job.manual, redo: false, again: !job.dropped && !job.waited });
        this.render(id); this.pump();
    }
    enqueue(id, manual, redo = false) {
        if (!this.enabled) return;
        if (!this.profileReady()) { this.onStatus('번역용 연결 프로필을 골라 주세요.'); globalThis.toastr?.warning?.('다락방 설정에서 번역용 연결 프로필을 골라 주세요.', '번역'); return; }
        const message = this.ctx()?.chat?.[id]; if (!message) return;
        this.dropStale(message);
        if (this.has(message)) return;
        if (this.current?.dropped && this.current.message === message && this.sameSwipe(this.current)) manual ||= this.current.manual; // 직접 누른 번역은 글을 고쳐도 직접 누른 것으로 남는다
        this.queue.push({ message, manual, redo });
        this.render(id);
        this.pump();
    }
    async pump() {
        if (this.busy) return;
        this.busy = true;
        let timeouts = 0;
        const run = this.run; // 채팅이 바뀌면(reset) 이전 대기열은 새 대기열의 상태를 건드리지 않고 끝난다
        try {
            while (this.enabled && run === this.run && this.queue.length) {
                const job = this.queue.shift(), target = job.message, at = () => this.ctx()?.chat?.indexOf(target) ?? -1;
                if (at() < 0) continue; // 기다리는 동안 지워졌다
                this.current = job;
                this.failures.delete(target); let halted = false;
                try { await this.translateMessage(job); timeouts = 0; }
                catch (error) {
                    if (run !== this.run || (isAbort(error) && !job.dropped)) break;
                    if (job.dropped) error = null;
                    if (error) this.reportFailure(job, at(), error);
                    // 연결이 멈춘 채로 대기열을 끝까지 기다리지 않는다.
                    if (error?.timeout && ++timeouts >= 2 && this.queue.length) {
                        const left = this.queue.splice(0); halted = true;
                        this.onStatus(`응답이 계속 없어 남은 번역 ${left.length}개를 멈췄습니다. 연결을 확인해 주세요.`);
                        left.forEach(j => this.render(this.ctx()?.chat?.indexOf(j.message) ?? -1));
                    }
                }
                if (run !== this.run) break;
                this.current = null;
                if (!halted) this.followUp(job);
                this.render(at());
            }
        } finally { if (run === this.run) { this.busy = false; this.current = null; } }
    }
    reportFailure(job, id, error) {
        this.failures.set(job.message, { hash: textHash(job.source ?? job.message.mes), why: reason(error) });
        console.warn('[DARAK] translation', error);
        this.onStatus(`번역 실패 · #${id} · ${error.message || error}`);
        if (job.manual) globalThis.toastr?.error?.(String(error.message || error), '번역 실패');
    }
    async request(system, text, signal, limit = OUTPUT_LIMIT) {
        const service = await this.loadService();
        if (signal?.aborted) throw aborted();
        const settings = this.getSettings();
        const tokens = Math.min(16000, Math.max(1200, Math.ceil(text.length * 2.4), settings.minTokens || 0));
        // 연결이 중단 신호를 무시해도 빠져나올 수 있게, 요청과 별도로 시간 제한·중단을 함께 기다린다.
        const inner = new AbortController(); let timer = null, stop = null, response;
        const gate = new Promise((_, reject) => {
            timer = setTimeout(() => { reject(Object.assign(Error(`${Math.round(limit / 1000)}초 동안 응답이 없어 멈췄습니다.`), { timeout: true })); inner.abort(); }, limit);
            stop = () => { reject(aborted()); inner.abort(); };
            signal?.addEventListener('abort', stop, { once: true });
        });
        try {
            response = await Promise.race([gate, service.sendRequest(settings.profileId, [{ role: 'system', content: system }, { role: 'user', content: text }], tokens,
                { stream: false, signal: inner.signal, includePreset: false, includeInstruct: false }, settings.noReasoning ? NO_REASONING_PAYLOAD : {})]);
        } finally { clearTimeout(timer); signal?.removeEventListener('abort', stop); }
        const out = cleanOutput(extractText(response), text);
        if (!out) throw Error('빈 응답을 받았습니다. 추론 모델이면 설정에서 최소 출력 토큰을 늘려 보세요.');
        return out;
    }
    /** 입력 번역의 시스템 프롬프트: 지침 + 맥락 + 용어집. `beforeIndex` 앞의 채팅을 맥락으로 쓴다. */
    inputSystem(lang, beforeIndex) {
        return inputPrompt(INPUT_LANGUAGES[lang].prompt, this.getSettings()) + inputContext(this.ctx(), beforeIndex) + glossaryBlock(this.getGlossary(), false) + voiceBlock(this.ctx(), this.getSettings());
    }
    async translateMessage(job) {
        const { message, manual, redo } = job, ctx = this.ctx(), chatId = ctx?.getCurrentChatId?.();
        if (message.is_system || message.is_user) return;
        const source = String(message.mes ?? '');
        job.source = source; job.swipe = message.swipe_id ?? 0; job.swipes = message.swipes?.length || 1;
        if (!source.trim()) return;
        if (!redo && this.koreanFor(message)) return;
        // 상태창처럼 정규식으로 그려지는 부분은 형식을 지키고, 그 안의 값만 따로 번역한다.
        let guard = { text: source, blocks: [], values: [] };
        try { guard = protectStatus(source, await displayScripts(ctx)); } catch (error) { console.warn('[DARAK] status protect', error); }
        const id = this.ctx()?.chat?.indexOf(message) ?? -1;
        if (!this.enabled || job.dropped || this.ctx()?.getCurrentChatId?.() !== chatId || id < 0 || message.mes !== source) return;
        // 한국어 판정은 상태창을 뺀 본문으로 한다 (한국어 상태창 때문에 영어 응답을 건너뛰지 않게).
        if (!manual && hangulRatio(guard.text) > 0.5) return;
        this.onStatus(`#${id} 번역 중…`);
        const controller = new AbortController(); this.controller = controller;
        const system = outputPrompt(this.getSettings()) + (guard.blocks.length ? `\n\n${STATUS_RULE}` : '') + speakers(ctx, message) + glossaryBlock(this.getGlossary(), true)
            + pairsBlock(previousPairs(ctx, id))
            + (this.getSettings().useOriginalContext !== false ? originalInputBlock(ctx, id) : '')
            + voiceBlock(ctx, this.getSettings());
        const raw = await this.request(system, guard.blocks.length ? buildPayload(guard) : source, controller.signal);
        const korean = guard.blocks.length ? restoreStatus(raw, guard) : raw;
        const now = this.ctx();
        // The chat may have changed, or the message may have been edited or swiped while waiting.
        if (!this.enabled || now?.getCurrentChatId?.() !== chatId || !now.chat.includes(message)) return;
        const hash = textHash(source), put = extra => {
            const map = { ...(extra.ttk_translation || {}), [hash]: korean }, keys = Object.keys(map);
            for (const k of keys.slice(0, Math.max(0, keys.length - 6))) delete map[k];
            if (extra.ttk_translation_fixed) extra.ttk_translation_fixed = extra.ttk_translation_fixed.filter(h => h !== hash);
            extra.ttk_translation = map;
        };
        // 그 사이 다른 답변으로 넘겼으면 원래 답변 쪽에도 남겨, 돌아왔을 때 번역이 보이게 한다.
        const swipe = message.swipe_id ?? 0; let left = false;
        (message.swipes || []).forEach((text, i) => {
            if (i === swipe || text !== source || !message.swipe_info?.[i]) return;
            left = true; const extra = message.swipe_info[i].extra ??= {};
            if (!extra.ttk_translation_fixed?.includes(hash)) put(extra); // 직접 고친 번역은 그대로 둔다
        });
        // 새 답변을 기다리는 동안에는 저장하지 않는다. SillyTavern이 답변을 다 받고 저장한다.
        if (left && swipe >= message.swipes.length) return;
        if (message.mes !== source) { if (left && !document.body.dataset.generating) await now.saveChat?.(); return; }
        put(message.extra ??= {});
        await now.saveChat?.();
        this.onStatus(`#${id} 번역 완료`);
    }
    translateVisible() {
        const ctx = this.ctx();
        const ids = [...document.querySelectorAll('#chat .mes[mesid]')].map(n => Number(n.getAttribute('mesid')))
            .filter(id => { const m = ctx?.chat?.[id]; return m && !m.is_user && !m.is_system && !this.koreanFor(m); });
        if (!ids.length) { this.onStatus('번역할 응답이 없습니다.'); return 0; }
        ids.forEach(id => this.enqueue(id, true));
        return ids.length;
    }
    clearChat() {
        const ctx = this.ctx();
        for (const m of ctx?.chat || []) if (m?.extra) { delete m.extra.ttk_translation; delete m.extra.ttk_translation_fixed; delete m.extra.ttk_input; }
        ctx?.saveChat?.();
        this.renderAll();
        this.onStatus('이 채팅의 번역 기록을 지웠습니다.');
    }

    // ---- user input ------------------------------------------------------------------------
    async translateTextarea() {
        const area = document.getElementById('send_textarea');
        if (!area || this.inputBusy) return;
        const original = area.value;
        if (!original.trim()) return;
        if (this.pending && original === this.pending.translated) { area.value = this.pending.original; area.dispatchEvent(new Event('input', { bubbles: true })); this.pending = null; return; }
        if (!this.profileReady()) { globalThis.toastr?.warning?.('다락방 설정에서 번역용 연결 프로필을 골라 주세요.', '번역'); return; }
        const button = document.getElementById('ttk_input_translate'), ctxNow = this.ctx() || { chat: [] };
        const chatId = ctxNow.getCurrentChatId?.();
        this.inputBusy = true; button?.classList.add('ttk-tr-spin');
        try {
            const translated = await this.request(this.inputSystem(this.getSettings().inputLang, ctxNow.chat.length), original, undefined, INPUT_LIMIT);
            if (area.value !== original || this.ctx()?.getCurrentChatId?.() !== chatId) return;
            area.value = translated;
            area.dispatchEvent(new Event('input', { bubbles: true }));
            this.pending = { original, translated };
            globalThis.toastr?.info?.('번역한 문장으로 바꿨습니다. 버튼을 한 번 더 누르면 원래 문장으로 돌아갑니다.', '입력 번역', { timeOut: 2500 });
        } catch (error) { globalThis.toastr?.error?.(String(error.message || error), '입력 번역 실패'); }
        finally { this.inputBusy = false; button?.classList.remove('ttk-tr-spin'); }
    }
    /** Awaited by SillyTavern before the prompt is built, so a translation made here is what the model receives. */
    async onSent(id) {
        const ctx = this.ctx(), message = ctx?.chat?.[id];
        if (!this.enabled || !message?.is_user) return;
        const settings = this.getSettings(), sent = String(message.mes ?? '');
        if (this.pending && sent.trim() === this.pending.translated.trim()) {
            message.extra = message.extra || {};
            message.extra.ttk_input = { original: this.pending.original, sent: textHash(message.mes), lang: settings.inputLang };
            this.pending = null;
            await ctx.saveChat?.();
            return;
        }
        this.pending = null;
        if (settings.inputMode !== 'auto' || !sent.trim() || hangulRatio(sent) < 0.3) return;
        if (!this.autoAllowed()) {
            if (this.conflicts.length) this.onStatus('다른 번역 확장이 켜져 있어 입력 자동 번역을 건너뛰었습니다.');
            return;
        }
        const button = document.getElementById('ttk_input_translate');
        button?.classList.add('ttk-tr-spin');
        this.onStatus('입력 번역 중…');
        const controller = new AbortController(); this.inputController = controller;
        const unwait = this.showInputWait(() => controller.abort());
        try {
            const translated = await this.request(this.inputSystem(settings.inputLang, id), sent, controller.signal, INPUT_LIMIT);
            if (this.ctx()?.chat?.[id] !== message || message.mes !== sent) return;
            message.mes = translated;
            message.extra = message.extra || {};
            message.extra.ttk_input = { original: sent, sent: textHash(translated), lang: settings.inputLang };
            if (Array.isArray(message.swipes)) message.swipes[message.swipe_id ?? 0] = translated;
            await ctx.saveChat?.();
            this.onStatus('입력 번역 완료');
        } catch (error) {
            if (isAbort(error)) { this.onStatus('입력 번역을 멈추고 원문을 그대로 보냈습니다.'); return; }
            console.warn('[DARAK] input translation', error);
            globalThis.toastr?.warning?.(`번역하지 못해 원래 문장을 그대로 보냈습니다. ${error.message || error}`, '입력 번역 실패');
        } finally { unwait(); if (this.inputController === controller) this.inputController = null; button?.classList.remove('ttk-tr-spin'); }
    }
    /** v1.22.5: 입력 번역이 길어지면 입력창 위에 [원문 그대로 보내기]를 띄운다. 돌려준 함수를 부르면 치운다. */
    showInputWait(onSkip) {
        let bar = null;
        const timer = setTimeout(() => {
            const form = document.getElementById('send_form'); if (!form) return;
            bar = document.createElement('div'); bar.id = 'ttk_input_wait'; bar.setAttribute('role', 'status');
            const text = document.createElement('span'); text.textContent = '입력을 번역하고 있습니다. 끝나면 응답이 시작됩니다.';
            const skip = document.createElement('button'); skip.type = 'button'; skip.textContent = '원문 그대로 보내기';
            skip.addEventListener('click', event => { event.preventDefault(); event.stopPropagation(); skip.disabled = true; onSkip(); });
            bar.append(text, skip); form.prepend(bar);
        }, INPUT_NOTICE);
        return () => { clearTimeout(timer); bar?.remove(); };
    }
}
