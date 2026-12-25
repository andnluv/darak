/** DARAK — 입력 중 카드 「코드로 꾸미기」 가이드 (v1.26.0). 설정 창에 보이는 표와, AI에게 그대로 붙여 넣는 글을 함께 둡니다. */
export const GUIDE_VARS = [
    ['{{char}}', '지금 답하는 캐릭터 이름'],
    ['{{user}}', '내 이름'],
    ['{{theme_text}}', '다락방 테마의 문구 (예: NOW WRITING)'],
    ['{{char_avatar_url}}', '캐릭터 사진 주소. <img src="…">에 씁니다'],
    ['{{user_avatar_url}}', '내 사진 주소'],
    ['{{char_avatar}} · {{user_avatar}}', '사진 태그 통째로. CSS에서는 .typing-indicator-avatar'],
];
export const GUIDE_COLORS = [
    ['var(--ttk-ai)', '메시지 바탕'],
    ['var(--ttk-text)', '글자'],
    ['var(--ttk-muted)', '흐린 글자'],
    ['var(--ttk-accent)', '강조'],
    ['var(--ttk-border)', '테두리'],
    ['var(--ttk-surface) · var(--ttk-raised)', '패널 · 보조 패널'],
    ['var(--ttk-bg)', '채팅 배경'],
    ['var(--ttk-shadow)', '그림자'],
    ['var(--ttk-font)', '본문 글꼴 (font-family)'],
];
export const GUIDE_RULES = [
    '카드 전체를 감싸는 틀은 .typing_indicator입니다. 다락방이 자동으로 씌우므로 HTML에는 안쪽 내용만 씁니다.',
    'CSS는 카드 안에만 적용됩니다. 클래스 이름은 자유롭게 지어도 되고, 카드 밖의 화면은 바꿀 수 없습니다.',
    '색을 var(--ttk-…)로 쓰면 다락방 테마를 바꿀 때 카드 색도 함께 바뀝니다. #ffb6c1처럼 쓰면 늘 그 색입니다.',
    '움직임은 @keyframes와 animation으로 만듭니다. 자바스크립트, 버튼, 링크, 입력칸은 쓸 수 없고 넣어도 빠집니다.',
    '카드는 채팅 맨 아래에 놓입니다. 휴대폰에서도 보이게 너비는 %나 max-width로 적어 주세요.',
    '웹 글꼴은 @font-face나 @import url("https://…")로 부릅니다.',
];
/** AI에게 그대로 붙여 넣는 글. 지금 카드의 코드를 출발점으로 함께 담는다. */
export function guideText({ html, css }) {
    const rows = list => list.map(([k, v]) => `- ${k} : ${v}`).join('\n');
    return `# 다락방 「입력 중 카드」 만들기

SillyTavern 확장 「다락방」의 입력 중 카드를 만들어 줘. AI가 답을 쓰는 동안 채팅 맨 아래에 잠깐 보이는 카드야.
HTML과 CSS를 각각 하나의 코드 블록으로, 생략 없이 전체를 적어 줘.

## 규칙
${GUIDE_RULES.map(r => `- ${r}`).join('\n')}
- HTML은 ${(20000).toLocaleString()}자, CSS는 ${(40000).toLocaleString()}자까지야.
- <html>, <head>, <body>, <script>는 쓰지 마.

## HTML에서 쓸 수 있는 변수
${rows(GUIDE_VARS)}
사진 주소 변수는 CSS의 url("…") 안에도 쓸 수 있어.

## CSS에서 쓸 수 있는 테마 색
${rows(GUIDE_COLORS)}

## 지금 카드의 코드 (여기서 고쳐 줘)
\`\`\`html
${html}
\`\`\`
\`\`\`css
${css}
\`\`\`

## 내가 원하는 모습
(여기에 적어 주세요)
`;
}
