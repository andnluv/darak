/** DARAK — 전체 백업과 되돌리기 (v1.23.0). 설정 창 첫 화면 맨 아래에 놓입니다. 고른 묶음만 백업의 값으로 바꿉니다. */
const FORMAT = 'darak-backup';
const MAX = 30 * 1024 * 1024;
export const BACKUP_PARTS = [
    ['design', '디자인 · 내 글꼴 · 버튼 · 봇별 테마 · 입력 중 표시 · 탭과 앱 아이콘', ['design', 'userFonts', 'msgButtons', 'composerButtons', 'botThemes', 'typingCards', 'browserTab']],
    ['faces', '인물 프로필 목록', ['faces']],
    ['avatars', '프로필 사진 목록', ['avatars']],
    ['standing', '스탠딩 목록 · 한마디', ['standing']],
    ['translation', '번역 · 용어집 · 상대별 말투 · 대필', ['translation', 'glossary', 'glossaryPresets', 'ghostwrite']],
    ['local', '한글화 · 화면 번역 결과', ['localization', 'promptTranslation', 'uiTranslation']],
    ['text', '이름 치환 · 조각 프롬프트', ['names', 'snippets']],
    ['css', 'CSS 서랍', ['cssDrawer']],
    ['etc', '날씨 · QR 보관함 · 모바일 최적화 · 그 밖의 설정', ['weather', 'qr', 'optimization', 'themeImages', 'gallery']],
    ['modules', '모듈을 켜고 끈 상태', ['modules']],
];
export function makeBackup(settings, version, now = new Date()) { return { format: FORMAT, version: 1, app: version, date: now.toISOString(), settings }; }
export function readBackup(value) {
    if (value?.format !== FORMAT || value.version !== 1 || !value.settings || typeof value.settings !== 'object') throw Error('다락방 전체 백업 파일이 아닙니다.');
    return { settings: value.settings, date: value.date, app: String(value.app || ''), parts: BACKUP_PARTS.filter(([, , keys]) => keys.some(k => value.settings[k] !== undefined)) };
}
/** @param {{el, btn, pickAsk, version, snapshot:()=>object, restore:(settings:object, keys:string[])=>void, toast?:object}} o */
export function buildBackupBox({ el, btn, pickAsk, version, snapshot, restore, toast }) {
    const box = el('section', 'ttk-backup');
    box.append(el('strong', '', '다락방 전체 백업'),
        el('p', '', '모든 모듈의 설정을 파일 하나로 저장합니다. 말투와 호칭, 인물 이름처럼 개인적인 내용이 들어가니 공유하지 말고 보관용으로 쓰세요. 서버에 올린 사진 파일과, 이 브라우저에만 저장된 교체 이미지 · 아이콘은 들어가지 않습니다.'));
    const file = el('input'); file.type = 'file'; file.accept = '.json,application/json'; file.hidden = true; file.setAttribute('aria-label', '백업 파일');
    const row = el('div', 'ttk-backup-row');
    row.append(btn('백업 파일 저장', () => {
        const url = URL.createObjectURL(new Blob([JSON.stringify(makeBackup(snapshot(), version))], { type: 'application/json' }));
        const d = new Date(), a = el('a'); a.href = url; a.download = `darak-backup-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}.json`; a.click();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
    }), btn('백업에서 되돌리기', () => file.click()), file);
    file.addEventListener('change', async () => {
        const f = file.files?.[0]; if (!f) return;
        try {
            if (f.size > MAX) throw Error('30MB 이하 파일만 읽습니다.');
            let value; try { value = JSON.parse(await f.text()); } catch { throw Error('읽을 수 없는 파일입니다.'); }
            const b = readBackup(value), when = b.date && !isNaN(new Date(b.date)) ? new Date(b.date).toLocaleString('ko-KR', { dateStyle: 'medium', timeStyle: 'short' }) : '날짜 모름';
            const picked = await pickAsk(`${when}에 저장한 백업입니다. 되돌릴 묶음을 골라 주세요.\n고른 묶음은 지금 설정을 지우고 백업의 값으로 바뀝니다. 「저장 후 닫기」 전에는 「취소」로 되돌릴 수 있습니다.`, b.parts.map(([id, label]) => ({ id, label })), { ok: '되돌리기' });
            if (!picked) return;
            restore(b.settings, b.parts.filter(p => picked.includes(p[0])).flatMap(p => p[2]).filter(k => b.settings[k] !== undefined));
            toast?.success?.('백업을 불러왔습니다. 다른 서버의 백업이면 번역용 연결 프로필을 다시 골라 주세요.', '다락방');
        } catch (e) { toast?.error?.(`되돌리지 못했습니다: ${e.message}`, '다락방'); } finally { file.value = ''; }
    });
    box.append(row); return box;
}
