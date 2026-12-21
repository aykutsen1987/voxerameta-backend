// ============================================================
// VoxeraMeta — Anlık bildirim (Firebase Cloud Messaging)
//
// Colab aktif olunca "system_status" konusuna VERİ mesajı gider; uygulama kapalıyken de
// telefonda bildirim oluşur. FIREBASE_SERVICE_ACCOUNT tanımlı değilse hiçbir şey yapmaz.
//
//   FIREBASE_SERVICE_ACCOUNT = Firebase → Proje ayarları → Hizmet hesapları → Yeni özel anahtar
//                              (indirilen JSON'un tamamı, tek satır; base64 de olabilir)
// ============================================================
'use strict';

const TOPIC = 'system_status';
let _app = null;
let _tried = false;

function loadCredentials() {
  const raw = String(process.env.FIREBASE_SERVICE_ACCOUNT || '').trim();
  if (!raw) return null;
  try {
    return JSON.parse(raw.startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8'));
  } catch (e) {
    console.warn(`⚠️  [Push] FIREBASE_SERVICE_ACCOUNT okunamadı: ${e.message}`);
    return null;
  }
}

function getApp() {
  if (_app || _tried) return _app;
  _tried = true;
  const cred = loadCredentials();
  if (!cred) return null;
  try {
    const admin = require('firebase-admin');
    _app = admin.initializeApp({ credential: admin.credential.cert(cred) });
    console.log('🔔 [Push] Firebase hazır');
  } catch (e) {
    console.warn(`⚠️  [Push] Firebase başlatılamadı: ${e.message}`);
  }
  return _app;
}

function isConfigured() { return !!getApp(); }

/** Konuya veri mesajı gönderir. Yapılandırma yoksa {ok:false, reason}. Asla hata fırlatmaz. */
async function sendStatus({ id, body }) {
  const app = getApp();
  if (!app) return { ok: false, reason: 'FIREBASE_SERVICE_ACCOUNT tanımlı değil' };
  try {
    const admin = require('firebase-admin');
    const messageId = await admin.messaging(app).send({
      topic: TOPIC,
      data: { id: String(id || ''), body: String(body || '') },
      android: { priority: 'high', ttl: 60 * 60 * 1000 },   // 1 saat içinde teslim edilemezse düşer
    });
    console.log(`🔔 [Push] gönderildi: ${messageId}`);
    return { ok: true, messageId };
  } catch (e) {
    console.warn(`⚠️  [Push] gönderilemedi: ${e.message}`);
    return { ok: false, reason: e.message };
  }
}

module.exports = { sendStatus, isConfigured, TOPIC };
