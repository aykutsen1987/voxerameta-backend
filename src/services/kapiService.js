// ============================================================
// VoxeraMeta — Kapı (Görsel3D sunucusu) istemcisi
//
// Kaggle'ı uyandırma, çalışma saati (12:00-21:00), günlük hak (cihaz başına 4;
// Görsel3D ile ortak) ve "GPU'da aynı anda tek servis" kuralı Görsel3D'nin
// Render sunucusunda yönetilir. Bu dosya o sunucuyu çağırır.
//
//   KAPI_URL    : https://gorsel3d.onrender.com   (boşsa kapı kapalı: eski davranış)
//   KAPI_SECRET : Görsel3D Render'daki KAPI_SECRET ile AYNI
// ============================================================
'use strict';

const axios = require('axios');

const KAPI_URL    = () => String(process.env.KAPI_URL || '').trim().replace(/\/+$/, '');
const KAPI_SECRET = () => String(process.env.KAPI_SECRET || '').trim();

function enabled() { return !!KAPI_URL(); }

async function _post(yol, govde, zaman = 70000) {
  // Görsel3D Render ücretsiz planda uyuyorsa ilk istek 1-2 dk sürebilir → birkaç kez dene
  let son;
  for (let i = 0; i < 3; i++) {
    try {
      const r = await axios.post(`${KAPI_URL()}${yol}`, govde, {
        headers: { 'X-Kapi-Secret': KAPI_SECRET(), 'Content-Type': 'application/json' },
        timeout: zaman, validateStatus: () => true,
      });
      if ([502, 503, 504].includes(r.status)) { son = new Error(`Kapı yanıt vermiyor (${r.status})`); await new Promise(f => setTimeout(f, 8000)); continue; }
      return r;
    } catch (e) { son = e; await new Promise(f => setTimeout(f, 8000)); }
  }
  throw son || new Error('Kapıya ulaşılamadı');
}

/**
 * Şarkı isteği için izin al: saat + hak (+ gerekirse Kaggle'ı uyandır).
 * Döner: { ok:true, hak } ya da { ok:false, kod, mesaj, dialog }
 */
async function baslat(cihaz, uyandir, admin) {
  if (!enabled()) return { ok: true, hak: null };
  try {
    const r = await _post('/kapi/baslat', { istemci: cihaz, uyandir: !!uyandir, admin: admin || '' });
    const j = r.data || {};
    if (r.status === 200) return { ok: true, hak: j.hak || null };
    return { ok: false, kod: r.status, mesaj: j.hata || `Kapı hatası (${r.status})`, dialog: j.dialog || '' };
  } catch (e) {
    return { ok: false, kod: 503, mesaj: 'Sistem kapısına ulaşılamadı, biraz sonra tekrar dene', dialog: '' };
  }
}

async function iade(cihaz) {
  if (!enabled() || !cihaz) return;
  try { await _post('/kapi/iade', { istemci: cihaz }, 30000); } catch (e) { console.warn(`⚠️ [Kapı] hak iadesi başarısız: ${e.message}`); }
}

/** Uyandırma sırasında hata oldu mu? (örn. Kaggle API reddetti) */
async function durum(cihaz) {
  if (!enabled()) return null;
  try { const r = await _post('/kapi/durum', { istemci: cihaz }, 30000); return r.status === 200 ? r.data : null; } catch (e) { return null; }
}

module.exports = { enabled, baslat, iade, durum };
