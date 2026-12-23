// 브라우저 기본 확인/입력 창(confirm·prompt) 대신 쓰는 자체 창.
// 기본 창은 화면 전체를 멈추고(자동 점검·일부 모바일 브라우저에서 막힘) 디자인도 어울리지 않아 모두 이 창으로 바꿨습니다.

let seq = 0;

/**
 * @param {string} message  줄바꿈(\n)은 그대로 보입니다. HTML은 해석하지 않습니다.
 * @param {{ok?:string, cancel?:string, input?:string|null, danger?:boolean, multiline?:boolean, preview?:(value:string)=>string}} [opt]
 *   input이 문자열이면 입력칸이 붙고(기본값), 확인하면 입력한 글자를, 취소하면 null을 돌려줍니다.
 *   input이 없으면 확인=true, 취소=false.
 *   checks([{id, label, note?, checked?}])를 주면 고르는 칸이 붙고, 확인하면 고른 id 배열을, 취소하면 null을 돌려줍니다.
 */
export function ask(message, opt = {}) {
    const { ok = '확인', cancel = '취소', input = null, danger = false, checks = null } = opt;
    return new Promise(resolve => {
        const d = document.createElement('dialog');
        d.className = 'ttk-ask'; d.id = `ttk-ask-${++seq}`;
        // v1.9.2: 설정 창이 열려 있으면 창의 밝게/어둡게를 따릅니다. 채팅 테마(Nocturne 등) 색이 섞이면
        // 어두운 바탕에 흰 버튼·흰 글자처럼 읽을 수 없는 조합이 나왔습니다.
        const win = document.getElementById('ttk-win');
        if (win) { d.classList.add('ttk-ask-win'); d.dataset.mode = win.dataset.mode === 'light' ? 'light' : 'dark'; }
        d.setAttribute('aria-modal', 'true');
        const body = document.createElement('div'); body.className = 'ttk-ask-msg'; body.textContent = String(message);
        const field = input === null ? null : document.createElement(opt.multiline ? 'textarea' : 'input');
        if (field) {
            field.className = 'ttk-ask-input';
            field.value = String(input);
            body.id = d.id + '-message';
            field.setAttribute('aria-labelledby', body.id);
        }
        const bar = document.createElement('div'); bar.className = 'ttk-ask-bar';
        const no = Object.assign(document.createElement('button'), { type: 'button', className: 'ttk-ask-btn', textContent: cancel });
        const yes = Object.assign(document.createElement('button'), { type: 'button', className: `ttk-ask-btn ttk-ask-yes${danger ? ' ttk-ask-danger' : ''}`, textContent: ok });
        bar.append(no, yes); d.append(body); if (field) d.append(field);
        if (field && opt.preview) {
            const note = document.createElement('div');
            note.className = 'ttk-ask-msg ttk-ask-preview';
            note.setAttribute('role', 'status');
            const update = () => { note.textContent = opt.preview(field.value); };
            field.addEventListener('input', update);
            d.append(note);
            update();
        }
        const boxes = (checks || []).map(c => {
            const row = document.createElement('label'); row.className = 'ttk-ask-check';
            const box = Object.assign(document.createElement('input'), { type: 'checkbox', checked: c.checked !== false }); box.dataset.id = c.id;
            const text = document.createElement('span'); text.textContent = c.label;
            if (c.note) { const small = document.createElement('small'); small.textContent = c.note; text.append(small); }
            row.append(box, text); d.append(row); return box;
        });
        if (boxes.length) { const sync = () => { yes.disabled = !boxes.some(b => b.checked); }; boxes.forEach(b => b.addEventListener('change', sync)); sync(); }
        d.append(bar);
        let done = false;
        const finish = value => { if (done) return; done = true; try { d.close(); } catch { /* already closed */ } d.remove(); resolve(value); };
        const accept = () => finish(checks ? boxes.filter(b => b.checked).map(b => b.dataset.id) : field ? field.value : true);
        const reject = () => finish(field || checks ? null : false);
        yes.addEventListener('click', accept); no.addEventListener('click', reject);
        d.addEventListener('cancel', e => { e.preventDefault(); reject(); });          // Esc
        d.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target === field && !e.isComposing && (!opt.multiline || !e.shiftKey)) { e.preventDefault(); accept(); } });
        d.addEventListener('click', e => { if (e.target === d) reject(); });            // 바깥 눌러 닫기
        document.body.append(d);
        try { d.showModal(); } catch { d.setAttribute('open', ''); }
        (field || (danger ? no : yes)).focus();
        if (field) field.select();
    });
}

export const pickAsk = (message, checks, opt) => ask(message, { ...opt, checks });
export const confirmAsk = (message, opt) => ask(message, opt);
export const inputAsk = (message, initial = '', opt) => ask(message, { ...opt, input: initial });
