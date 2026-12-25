/** DARAK — 내 그림을 서버의 사용자 파일로 올리고, 쓰지 않게 된 것만 지웁니다 (v1.26.0).
 *  설정 창에서 「취소」할 수 있으므로 그림을 바꾸는 즉시 지우지 않고, 창이 닫힌 뒤 settle()에서 정리합니다. */
import { shrink, toBase64 } from './avatars.js';

const PIC_MAX = 8 * 1024 * 1024;
const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const headers = () => window.SillyTavern.getContext().getRequestHeaders();

export class UserFiles {
    /** @param {{prefix:string, isHeld:()=>boolean, used:()=>string}} o prefix: 파일 이름 앞머리. used: 지금 설정이 쓰는 주소가 든 글자 */
    constructor({ prefix, isHeld, used }) { Object.assign(this, { prefix, isHeld, used }); this.loose = new Set(); this.uploading = 0; }
    async putBlob(blob, ext) {
        this.uploading++;
        try {
            const r = await fetch('/api/files/upload', { method: 'POST', headers: headers(), body: JSON.stringify({ name: `${this.prefix}${uid()}.${ext}`, data: await toBase64(blob) }) });
            if (!r.ok) throw Error(`서버 응답 ${r.status}`);
            const { path } = await r.json(); if (!path) throw Error('경로 없음');
            const url = `/${String(path).replace(/^\/+/, '')}`; this.loose.add(url); return url;
        } finally { this.uploading--; }
    }
    /** 움직이는 그림은 다시 그리면 멈추므로 원본을 그대로 올린다. JPG와 큰 사진만 줄인다. */
    async putImage(file) {
        if (!/^image\/(png|gif|jpeg|webp|avif)$/.test(file.type)) throw Error('PNG, GIF, JPG, WebP, AVIF 그림만 올릴 수 있습니다.');
        if (file.size > PIC_MAX && file.type === 'image/gif') throw Error('GIF는 8MB 이하만 올릴 수 있습니다.');
        const keep = file.type !== 'image/jpeg' && file.size <= PIC_MAX, { blob, ext } = keep ? { blob: file, ext: file.type.split('/')[1] } : await shrink(file);
        return this.putBlob(blob, ext);
    }
    release(url) { if (String(url || '').startsWith(`/user/files/${this.prefix}`)) this.loose.add(url); }
    async settle() {
        if (this.isHeld() || this.uploading || !this.loose.size) return;
        const used = this.used(), drop = [...this.loose].filter(u => !used.includes(u)); this.loose.clear();
        for (const u of drop) { try { await fetch('/api/files/delete', { method: 'POST', headers: headers(), body: JSON.stringify({ path: u.replace(/^\//, '') }) }); } catch { /* 남아도 동작에는 문제가 없다 */ } }
    }
}
