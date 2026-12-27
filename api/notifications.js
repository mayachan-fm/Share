const admin = require('firebase-admin');
const { awardXp } = require('../lib/xp-system');
function send(res, status, body) { res.status(status).json(body); }
function safeInternalNotificationLink(value) {
  const raw = String(value ?? '').trim();
  if (!raw || raw.length > 500 || /[\u0000-\u001f\u007f]/.test(raw)) return '';
  try {
    const url = new URL(raw, 'https://mc-share-internal.invalid/');
    if (url.origin !== 'https://mc-share-internal.invalid') return '';
    const path = url.pathname.replace(/^\/+/, '');
    const halamanDikenal = ['detail.html', 'index.html', 'profil.html', 'game.html', 'admin.html', 'owner.html', 'profil', 'game', 'admin', 'owner'].includes(path);
    const slugAman = /^[a-z0-9_-]{1,80}$/.test(path);
    if (!halamanDikenal && !slugAman) return '';
    return `/${path}${url.search}${url.hash}`;
  } catch (_) {
    return '';
  }
}
function isSafeFirebaseKey(value, max = 128) {
  return typeof value === 'string' && value.length > 0 && value.length <= max && !/[.#$\/\[\]\u0000-\u001f\u007f]/.test(value);
}
function getFirebaseAdmin() {
  if (admin.apps.length) return admin.app();
  const privateKey = String(process.env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n');
  if (!process.env.FIREBASE_PROJECT_ID || !process.env.FIREBASE_CLIENT_EMAIL || !privateKey || !process.env.FIREBASE_DATABASE_URL) {
    throw new Error('Konfigurasi Firebase Admin di Vercel belum lengkap.');
  }
  return admin.initializeApp({
    credential: admin.credential.cert({
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey
    }),
    databaseURL: process.env.FIREBASE_DATABASE_URL
  });
}
async function verifyUser(req) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    const e = new Error('Login diperlukan.'); e.status = 401; throw e;
  }
  return admin.auth().verifyIdToken(authHeader.slice(7).trim());
}
module.exports = async (req, res) => {
  try {
    getFirebaseAdmin();
    const user = await verifyUser(req);
    const db = admin.database();
    const action = String(req.body?.action || req.query?.action || 'list').trim();
    const clean = (v, max) => String(v ?? '').trim().slice(0, max);

    // ============================================================
    // action=status_nama / ubah_nama — ganti nama pengguna akun Google.
    // Gratis 1x; berikutnya butuh "kredit ganti nama" (kolom kredit) dan
    // jeda 30 hari. Semua aturan dicek di server, bukan di browser.
    // Data: nama_pengguna/<uid>, nama_dipakai/<nama>, nama_ditahan/<nama>,
    // riwayat_nama/<uid> (hanya bisa ditulis server).
    // ============================================================
    if (action === 'status_nama' || action === 'ubah_nama') {
      const DOMAIN_INTERNAL = '@mcaddon-6c691.firebaseapp.com';
      const MARKER = 'https://mcaddon-6c691.firebaseapp.com/#nama-aman';
      const JEDA_MS = 30 * 24 * 60 * 60 * 1000;
      const TAHAN_MS = 7 * 24 * 60 * 60 * 1000;
      const DILARANG = ['administrator', 'dukungan', 'support', 'sistem', 'system', 'mcaddon', 'mcshare', 'share', 'official', 'resmi', 'anonim', 'anonymous', 'null', 'undefined'];
      const akun = await admin.auth().getUser(user.uid);
      const google = (akun.providerData || []).some((p) => p.providerId === 'google.com');
      if (!google || String(akun.email || '').endsWith(DOMAIN_INTERNAL)) {
        return send(res, 403, { ok: false, error: 'Ganti nama hanya untuk akun Google.' });
      }
      const sekarang = Date.now();
      const namaAwal = 'Pemain_' + user.uid.slice(0, 6).toLowerCase();
      const stRef = db.ref(`nama_pengguna/${user.uid}`);
      const st = (await stRef.once('value')).val() || null;
      const jumlah = Number(st?.jumlahGanti) || 0;
      const kredit = Number(st?.kredit) || 0;
      const terakhir = Number(st?.terakhir) || 0;
      // Selama belum ditandai aman, displayName bisa berisi nama asli dari Google: jangan dipakai.
      const namaSekarang = akun.photoURL === MARKER ? String(akun.displayName || namaAwal) : namaAwal;
      const gratis = jumlah === 0;
      const tungguSampai = !gratis && kredit > 0 && terakhir + JEDA_MS > sekarang ? terakhir + JEDA_MS : 0;
      const boleh = gratis || (kredit > 0 && !tungguSampai);
      const alasan = boleh ? '' : (tungguSampai ? 'Ganti nama berikutnya belum bisa dilakukan, tunggu jeda 30 hari.' : 'Ganti nama berikutnya butuh kredit ganti nama.');

      if (action === 'status_nama') {
        return send(res, 200, { ok: true, nama: namaSekarang, gratis, kredit, boleh, tungguSampai, alasan });
      }

      if (req.method !== 'POST') return send(res, 405, { ok: false, error: 'Method tidak diizinkan.' });
      if (!boleh) return send(res, 403, { ok: false, error: alasan });
      const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
      const nama = clean(body.nama, 40);
      if (!/^[A-Za-z0-9_]{3,20}$/.test(nama)) {
        return send(res, 400, { ok: false, error: 'Nama harus 3–20 karakter: huruf, angka, dan garis bawah (_).' });
      }
      const kunci = nama.toLowerCase();
      if (kunci.startsWith('pemain_') || DILARANG.includes(kunci) || /^(admin|owner|staff|staf|moderator|mod)(_|\d|$)/.test(kunci)) {
        return send(res, 400, { ok: false, error: 'Nama ini tidak boleh dipakai.' });
      }
      if (kunci === namaSekarang.toLowerCase()) {
        return send(res, 400, { ok: false, error: 'Nama baru sama dengan nama sekarang.' });
      }
      // 1) tidak boleh sama dengan username akun biasa
      try {
        await admin.auth().getUserByEmail(kunci + DOMAIN_INTERNAL);
        return send(res, 409, { ok: false, error: 'Nama ini sudah dipakai.' });
      } catch (e) {
        if (e.code !== 'auth/user-not-found') throw e;
      }
      // 2) nama yang baru dilepas ditahan sementara
      const tahan = (await db.ref(`nama_ditahan/${kunci}`).once('value')).val();
      if (tahan && tahan.uid !== user.uid && Number(tahan.sampai) > sekarang) {
        return send(res, 409, { ok: false, error: 'Nama ini baru saja dilepas, coba lagi beberapa hari lagi.' });
      }
      // 3) pesan nama secara atomik (dua orang tidak bisa mengambil nama yang sama)
      const pesan = await db.ref(`nama_dipakai/${kunci}`).transaction((cur) => (cur ? undefined : user.uid));
      if (!pesan.committed) return send(res, 409, { ok: false, error: 'Nama ini sudah dipakai.' });
      const lepasNama = () => db.ref(`nama_dipakai/${kunci}`).remove().catch(() => {});
      // 4) pakai jatah ganti nama secara atomik (mencegah dua permintaan bersamaan)
      const jatah = await stRef.transaction((cur) => {
        const c = cur || {};
        const j = Number(c.jumlahGanti) || 0;
        const k = Number(c.kredit) || 0;
        const t = Number(c.terakhir) || 0;
        if (j > 0 && (k <= 0 || t + JEDA_MS > sekarang)) return undefined;
        return { ...c, nama, jumlahGanti: j + 1, kredit: j === 0 ? k : k - 1, terakhir: sekarang };
      });
      if (!jatah.committed) { await lepasNama(); return send(res, 403, { ok: false, error: 'Ganti nama berikutnya butuh kredit ganti nama.' }); }
      try {
        await admin.auth().updateUser(user.uid, { displayName: nama, photoURL: MARKER });
      } catch (e) {
        await lepasNama();
        await (st ? stRef.set(st) : stRef.remove()).catch(() => {});
        throw e;
      }
      const kunciLama = namaSekarang.toLowerCase();
      const pembaruan = {};
      if (/^[a-z0-9_]{3,20}$/.test(kunciLama) && !kunciLama.startsWith('pemain_')) {
        pembaruan[`nama_dipakai/${kunciLama}`] = null;
        pembaruan[`nama_ditahan/${kunciLama}`] = { uid: user.uid, sampai: sekarang + TAHAN_MS };
      }
      const idRiwayat = db.ref(`riwayat_nama/${user.uid}`).push().key;
      pembaruan[`riwayat_nama/${user.uid}/${idRiwayat}`] = { dari: namaSekarang, ke: nama, waktu: sekarang };
      // Papan peringkat memakai nama di xp_rank; perbarui hanya bila pengguna sudah punya data rank.
      if ((await db.ref(`xp_rank/${user.uid}/level`).once('value')).exists()) pembaruan[`xp_rank/${user.uid}/nama`] = nama;
      await db.ref().update(pembaruan);
      return send(res, 200, { ok: true, nama });
    }

    // ============================================================
    // action=comment_create — simpan komentar dari server agar identitas,
    // waktu, dan pemberian XP tidak dapat dipalsukan oleh browser.
    // ============================================================
    if (action === 'comment_create') {
      if (req.method !== 'POST') return send(res, 405, { ok: false, error: 'Method tidak diizinkan.' });
      const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
      const addonId = clean(body.addonId, 120);
      const isiMentah = String(body.isi ?? '').trim();
      if (isiMentah.length > 300) return send(res, 400, { ok: false, error: 'Komentar maksimal 300 karakter.' });
      const isi = clean(isiMentah, 300);
      const parentId = clean(body.parentId, 128);
      if (!isSafeFirebaseKey(addonId, 120) || !isi || isi.length > 300 || (body.parentId && !isSafeFirebaseKey(parentId))) {
        return send(res, 400, { ok: false, error: 'Komentar tidak valid. Maksimal 300 karakter.' });
      }
      // Batas laju: jeda 5 detik antar komentar dan maksimal 30 komentar per jam.
      const batas = await db.ref(`batas_komentar/${user.uid}`).transaction((cur) => {
        const c = cur || {};
        const sekarang = Date.now();
        if (sekarang - (Number(c.terakhir) || 0) < 5000) return undefined;
        const jendelaBaru = sekarang - (Number(c.jendelaMulai) || 0) > 60 * 60 * 1000;
        const jumlah = jendelaBaru ? 0 : (Number(c.jumlah) || 0);
        if (jumlah >= 30) return undefined;
        return { terakhir: sekarang, jendelaMulai: jendelaBaru ? sekarang : c.jendelaMulai, jumlah: jumlah + 1 };
      });
      if (!batas.committed) {
        return send(res, 429, { ok: false, error: 'Terlalu cepat. Tunggu beberapa detik sebelum mengirim komentar lagi (maksimal 30 komentar per jam).' });
      }
      const account = await admin.auth().getUser(user.uid);
      const email = String(account.email || '');
      const marker = 'https://mcaddon-6c691.firebaseapp.com/#nama-aman';
      const akunGoogle = (account.providerData || []).some(provider => provider.providerId === 'google.com');
      let username = email.endsWith('@mcaddon-6c691.firebaseapp.com')
        ? email.split('@')[0]
        : (akunGoogle
          ? (account.photoURL === marker && /^[A-Za-z0-9_]{3,20}$/.test(account.displayName || '') ? account.displayName : `Pemain_${user.uid.slice(0, 6).toLowerCase()}`)
          : (email.includes('@') ? email.split('@')[0] : 'Pengguna'));
      username = String(username).slice(0, 80);
      const komentarRef = db.ref(`komentar/${addonId}`);
      let replyTo = '';
      if (parentId) {
        const parentSnap = await komentarRef.child(parentId).once('value');
        if (!parentSnap.exists()) return send(res, 404, { ok: false, error: 'Komentar yang ingin dibalas tidak ditemukan.' });
        replyTo = clean(parentSnap.val()?.username || 'Pengguna', 80);
      }
      const commentRef = komentarRef.push();
      const now = Date.now();
      const comment = { isi, waktu: now, uid: user.uid, username };
      if (parentId) { comment.parentId = parentId; comment.replyTo = replyTo; }
      await commentRef.set(comment);

      let xp = { awarded: false, reason: 'error' };
      try {
        const premiumSnap = await db.ref(`premium/${user.uid}`).once('value');
        const premiumData = premiumSnap.val();
        const premium = !!premiumData && typeof premiumData === 'object' && !premiumData.dicabutPada &&
          (String(premiumData.tipe || '').toLowerCase() === 'permanen' || premiumData.berakhir == null || premiumData.berakhir === '' || (Number.isFinite(Number(premiumData.berakhir)) && now < Number(premiumData.berakhir)));
        xp = await awardXp({ database: db, uid: user.uid, activity: 'comment', premium, nama: username });
      } catch (error) { console.error('comment XP award error:', error); }
      res.setHeader('Cache-Control', 'no-store');
      return send(res, 200, { ok: true, commentId: commentRef.key, comment, xp });
    }

    // ============================================================
    // action=create — notifikasi hanya boleh dibuat untuk balasan komentar
    // yang benar-benar tersimpan di Firebase. Target UID, teks, tipe, dan link
    // tidak dipercaya dari client; semuanya diverifikasi/dibentuk di server.
    // ============================================================
    if (action === 'create') {
      if (req.method !== 'POST') return send(res, 405, { ok: false, error: 'Method tidak diizinkan.' });
      const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
      const addonId = clean(body.addonId, 120);
      const parentId = clean(body.parentId, 128);
      const replyId = clean(body.replyId, 128);
      const detailSlug = clean(body.detailSlug || addonId, 160);
      const namaAddon = clean(body.namaAddon, 120);
      if (!isSafeFirebaseKey(addonId, 120) || !isSafeFirebaseKey(parentId) || !isSafeFirebaseKey(replyId) || !detailSlug) {
        return send(res, 400, { ok: false, error: 'Referensi balasan komentar tidak valid.' });
      }

      const komentarRef = db.ref(`komentar/${addonId}`);
      const [parentSnap, replySnap] = await Promise.all([
        komentarRef.child(parentId).once('value'),
        komentarRef.child(replyId).once('value')
      ]);
      if (!parentSnap.exists() || !replySnap.exists()) {
        return send(res, 404, { ok: false, error: 'Komentar atau balasan tidak ditemukan.' });
      }
      const parentData = parentSnap.val() || {};
      const replyData = replySnap.val() || {};
      const targetUid = String(parentData.uid || '');
      if (!targetUid || String(replyData.uid || '') !== user.uid || String(replyData.parentId || '') !== parentId) {
        return send(res, 403, { ok: false, error: 'Balasan komentar tidak cocok dengan akun yang login.' });
      }
      if (targetUid === user.uid) {
        return send(res, 200, { ok: true, skipped: true, alasan: 'Tidak perlu notifikasi ke diri sendiri.' });
      }

      const isiBalasan = clean(replyData.isi, 300);
      if (!isiBalasan) return send(res, 400, { ok: false, error: 'Isi balasan tidak valid.' });
      const namaPengirim = clean(user.name || replyData.username || user.email?.split('@')[0] || 'Pengguna', 80);
      const cuplikan = isiBalasan.length > 80 ? isiBalasan.slice(0, 80) + '…' : isiBalasan;
      const konteksAddon = namaAddon ? ` di addon “${namaAddon}”` : '';
      const pesan = clean(`${namaPengirim} membalas komentarmu${konteksAddon}: “${cuplikan}”`, 500);
      const link = `/${encodeURIComponent(detailSlug)}`;
      const now = Date.now();
      const notifId = `balasan_${replyId}`;
      const notifRef = db.ref(`notifikasi/${targetUid}/${notifId}`);

      // Permintaan ulang untuk balasan yang sama tidak membuat notifikasi duplikat.
      if ((await notifRef.once('value')).exists()) {
        return send(res, 200, { ok: true, duplicate: true, id: notifId });
      }

      // Rate limit atomik: maksimal satu notifikasi balasan per 5 detik per pengirim.
      const rateRef = db.ref(`batas_notif/${user.uid}`);
      const rateTx = await rateRef.transaction((current) => {
        const terakhir = Number(current) || 0;
        if (now - terakhir < 5000) return;
        return now;
      });
      if (!rateTx.committed) {
        return send(res, 429, { ok: false, error: 'Terlalu cepat. Tunggu beberapa detik lagi.' });
      }

      const notif = {
        id: notifId,
        tipe: 'balasan_komentar',
        judul: 'Balasan Komentar',
        pesan,
        link,
        waktu: now,
        dibaca: false
      };
      const writeTx = await notifRef.transaction((current) => current ? undefined : notif);
      if (!writeTx.committed) {
        return send(res, 200, { ok: true, duplicate: true, id: notifId });
      }
      return send(res, 201, { ok: true, id: notifId });
    }

    // Report actions share this function to stay within the Vercel Hobby function limit.
    if (action === 'report') {
      const userSnap = await db.ref(`roles/${user.uid}`).once('value');
      const role = String(userSnap.val() || 'user').toLowerCase();
      if (req.method === 'POST') {
        const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
        const slug = clean(body.slug, 120);
        const reason = clean(body.reason, 80);
        const message = clean(body.message, 800);
        if (!slug || !reason || message.length < 10) {
          return send(res, 400, { ok: false, error: 'Pilih alasan dan tulis pesan minimal 10 karakter (maksimal 800).' });
        }
        // Nama addon dikirim dari client (detail.js) agar tidak perlu self-fetch ke /api/catalog
        // yang memicu cold-start bertingkat dan sering timeout di Vercel Hobby (batas 10 detik).
        const namaAddon = clean(body.namaAddon || slug, 180);
        const rateRef = db.ref(`batas_laporan/${user.uid}/${slug}`);
        const now = Date.now();
        const rate = await rateRef.once('value');
        if (rate.exists() && now - Number(rate.val()) < 10 * 60 * 1000) {
          return send(res, 429, { ok: false, error: 'Kamu baru saja melaporkan addon ini. Coba lagi dalam 10 menit.' });
        }
        const reportRef = db.ref('laporan').push();
        await reportRef.set({
          id: reportRef.key,
          slug,
          namaAddon,
          reason,
          message,
          uid: user.uid,
          username: clean(user.name || user.email?.split('@')[0] || 'Pengguna', 80),
          email: clean(user.email || '', 160),
          waktu: now,
          status: 'belum_ditinjau'
        });
        await rateRef.set(now);
        return send(res, 201, { ok: true, message: 'Laporan berhasil dikirim.' });
      }
      if (role !== 'owner') return send(res, 403, { ok: false, error: 'Hanya Owner yang dapat mengelola laporan.' });
      if (req.method === 'GET') {
        const snap = await db.ref('laporan').orderByChild('waktu').limitToLast(300).once('value');
        const reports = Object.entries(snap.val() || {}).map(([id, item]) => ({ id, ...item }))
          .sort((a, b) => (Number(b.waktu) || 0) - (Number(a.waktu) || 0));
        res.setHeader('Cache-Control', 'no-store');
        return send(res, 200, { ok: true, reports });
      }
      const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
      const id = clean(body.id, 180);
      if (!id || id.includes('/')) return send(res, 400, { ok: false, error: 'ID laporan tidak valid.' });
      const ref = db.ref(`laporan/${id}`);
      const snap = await ref.once('value');
      if (!snap.exists()) return send(res, 404, { ok: false, error: 'Laporan tidak ditemukan.' });
      if (req.method === 'DELETE') {
        await ref.remove();
        return send(res, 200, { ok: true, message: 'Laporan dihapus.' });
      }
      if (req.method === 'PATCH') {
        const status = clean(body.status, 30);
        if (!['belum_ditinjau', 'sedang_diperiksa', 'selesai'].includes(status)) {
          return send(res, 400, { ok: false, error: 'Status laporan tidak valid.' });
        }
        await ref.update({ status, ditinjauOleh: user.uid, diubahPada: Date.now() });
        return send(res, 200, { ok: true, message: 'Status laporan diperbarui.' });
      }
      return send(res, 405, { ok: false, error: 'Method tidak diizinkan.' });
    }
    // ============================================================
    // action=broadcast — Owner mengirim pengumuman ke SEMUA pengguna.
    // Server menulis notifikasi ke node notifikasi/{uid} setiap akun
    // (fan-out) agar sistem notifikasi existing (polling + panel)
    // menampilkannya tanpa perubahan frontend. Tidak menambah file API
    // baru (batas Vercel Hobby sudah penuh).
    // ============================================================
    if (action === 'broadcast') {
      if (req.method !== 'POST') return send(res, 405, { ok: false, error: 'Method tidak diizinkan.' });
      const roleSnap = await db.ref(`roles/${user.uid}`).once('value');
      if (String(roleSnap.val() || 'user').toLowerCase() !== 'owner') {
        return send(res, 403, { ok: false, error: 'Hanya Owner yang dapat mengirim pengumuman.' });
      }
      const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
      const pesan = clean(body.pesan, 500);
      if (pesan.length < 5) {
        return send(res, 400, { ok: false, error: 'Pesan pengumuman minimal 5 karakter (maksimal 500).' });
      }
      const judul = clean(body.judul || 'Pengumuman dari Owner', 120) || 'Pengumuman dari Owner';
      // Rate limit: maksimal 1 pengumuman per 60 detik (anti double-kirim).
      const rateRef = db.ref(`batas_pengumuman/${user.uid}`);
      const now = Date.now();
      const rate = Number((await rateRef.once('value')).val()) || 0;
      if (now - rate < 60 * 1000) {
        return send(res, 429, { ok: false, error: 'Baru saja mengirim pengumuman. Tunggu 60 detik lagi.' });
      }
      // Ambil semua UID akun Firebase Auth (paginate, aman sampai ribuan akun).
      const uids = [];
      let pageToken;
      do {
        const listResult = await admin.auth().listUsers(1000, pageToken);
        listResult.users.forEach(u => uids.push(u.uid));
        pageToken = listResult.pageToken;
      } while (pageToken);
      if (!uids.length) return send(res, 200, { ok: true, message: 'Tidak ada pengguna terdaftar.', terkirim: 0 });
      // Fan-out: satu multi-path update untuk semua pengguna (cepat, 1 request).
      const notif = { tipe: 'pengumuman', judul, pesan, waktu: now, dibaca: false };
      const updates = {};
      uids.forEach(uid => {
        const key = db.ref().push().key;
        updates[`notifikasi/${uid}/${key}`] = notif;
      });
      await db.ref().update(updates);
      await rateRef.set(now);
      // Arsip pengumuman (dibaca owner panel sebagai riwayat).
      const arcRef = db.ref('pengumuman').push();
      await arcRef.set({
        id: arcRef.key,
        judul,
        pesan,
        waktu: now,
        oleh: user.uid,
        olehEmail: clean(user.email || '', 160),
        terkirim: uids.length
      });
      return send(res, 200, { ok: true, message: `Pengumuman terkirim ke ${uids.length} pengguna.`, terkirim: uids.length });
    }
    // ============================================================
    // action=history — Owner melihat arsip pengumuman (riwayat).
    // Dibaca server-side karena node `pengumuman` tidak boleh dibaca
    // langsung dari client (aturan RTDB menolak → "Permission denied"
    // di Panel Owner). Tidak menambah file API baru (batas Vercel Hobby
    // sudah penuh) — digabung di notifications.js yang sama.
    // ============================================================
    if (action === 'history') {
      if (req.method !== 'GET') return send(res, 405, { ok: false, error: 'Method tidak diizinkan.' });
      const roleSnap = await db.ref(`roles/${user.uid}`).once('value');
      if (String(roleSnap.val() || 'user').toLowerCase() !== 'owner') {
        return send(res, 403, { ok: false, error: 'Hanya Owner yang dapat melihat riwayat pengumuman.' });
      }
      const snap = await db.ref('pengumuman').once('value');
      const raw = snap.val();
      const history = !raw || typeof raw !== 'object' ? [] :
        Object.values(raw).sort((a, b) => (Number(b.waktu) || 0) - (Number(a.waktu) || 0)).slice(0, 50);
      res.setHeader('Cache-Control', 'no-store');
      return send(res, 200, { ok: true, history });
    }
    const base = db.ref(`notifikasi/${user.uid}`);
    if (req.method === 'GET' || action === 'list') {
      const snap = await base.once('value');
      const raw = snap.val();
      if (!raw || typeof raw !== 'object') return send(res, 200, {ok:true, notifications:[]});
      const notifications = Object.entries(raw).map(([id, item]) => ({
        id: clean(id, 180),
        tipe: clean(item?.tipe || 'info', 40) || 'info',
        judul: clean(item?.judul || 'Notifikasi', 120) || 'Notifikasi',
        pesan: clean(item?.pesan || '', 500),
        link: safeInternalNotificationLink(item?.link),
        waktu: Number(item?.waktu) || 0,
        dibaca: item?.dibaca === true
      })).sort((a,b) => b.waktu - a.waktu).slice(0, 50);
      return send(res, 200, {ok:true, notifications});
    }
    if (req.method !== 'POST') return send(res, 405, {ok:false,error:'Method tidak diizinkan.'});
    if (action === 'readAll') {
      const snap = await base.once('value');
      const raw = snap.val();
      if (!raw || typeof raw !== 'object') return send(res, 200, {ok:true, updated:0});
      const updates = {};
      let updated = 0;
      for (const id of Object.keys(raw)) {
        if (raw[id]?.dibaca !== true) {
          updates[`${id}/dibaca`] = true;
          updated++;
        }
      }
      if (updated) await base.update(updates);
      return send(res, 200, {ok:true, updated});
    }
    // action=delete — user menghapus satu notifikasi miliknya sendiri
    // (mis. pengumuman yang sudah dibaca). Dipanggil dari profil.html.
    if (action === 'delete') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
      const id = clean(body.id, 180);
      if (!id || /[\/.#$\[\]]/.test(id)) return send(res, 400, { ok: false, error: 'ID notifikasi tidak valid.' });
      const refNotif = db.ref(`notifikasi/${user.uid}/${id}`);
      const snap = await refNotif.once('value');
      if (!snap.exists()) return send(res, 404, { ok: false, error: 'Notifikasi tidak ditemukan.' });
      await refNotif.remove();
      return send(res, 200, { ok: true });
    }
    return send(res, 400, {ok:false,error:'Aksi notifikasi tidak dikenal.'});
  } catch (error) {
    console.error('notifications error:', error);
    let status = Number(error.status) || 500;
    if (error.code === 'auth/id-token-expired' || error.code === 'auth/argument-error') status = 401;
    return send(res, status, {ok:false,error:error.message || 'Gagal memuat notifikasi.'});
  }
};
