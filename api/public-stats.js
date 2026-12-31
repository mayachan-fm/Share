const admin = require('firebase-admin');

let cachedTotal = null;
let cachedAt = 0;
const CACHE_TTL = 60 * 1000;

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

async function hitungTotalPengguna() {
  const now = Date.now();
  if (cachedTotal !== null && now - cachedAt < CACHE_TTL) return cachedTotal;

  let total = 0;
  let pageToken;
  do {
    const page = await admin.auth().listUsers(1000, pageToken);
    total += page.users.length;
    pageToken = page.pageToken;
  } while (pageToken);

  cachedTotal = total;
  cachedAt = now;
  return total;
}

async function ambilTopPemain() {
  const db = admin.database();
  // Ambil semua catatan XP agar akun tanpa XP atau akun yang sudah tidak ada
  // tidak membuat hasil akhir berhenti di bawah lima pemain valid.
  const snap = await db.ref('xp_data').orderByChild('totalXp').once('value');
  const rows = [];
  snap.forEach((child) => {
    const value = child.val() || {};
    const totalXp = Math.max(0, Number(value.totalXp) || 0);
    if (totalXp > 0) rows.push({ uid: child.key, totalXp, level: Math.max(1, Number(value.level) || 1) });
  });
  rows.sort((a, b) => b.totalXp - a.totalXp || b.level - a.level);

  const hasil = [];
  for (const row of rows) {
    if (hasil.length >= 5) break;
    try {
      const akun = await admin.auth().getUser(row.uid);
      const email = String(akun.email || '');
      const domainInternal = '@mcaddon-6c691.firebaseapp.com';
      const marker = 'https://mcaddon-6c691.firebaseapp.com/#nama-aman';
      let nama = '';
      if (email.endsWith(domainInternal)) {
        nama = email.slice(0, -domainInternal.length);
      } else if (akun.photoURL === marker && /^[A-Za-z0-9_]{3,20}$/.test(akun.displayName || '')) {
        nama = akun.displayName;
      } else if ((akun.providerData || []).some((provider) => provider.providerId === 'google.com')) {
        nama = `Pemain_${row.uid.slice(0, 6).toLowerCase()}`;
      } else {
        nama = (email.split('@')[0] || `Pemain_${row.uid.slice(0, 6).toLowerCase()}`).slice(0, 24);
      }
      const rankSnap = await db.ref(`xp_rank/${row.uid}`).once('value');
      const rank = rankSnap.val() || {};
      hasil.push({ nama, level: row.level, rank: String(rank.rank || 'Wood'), icon: String(rank.icon || '🪵') });
    } catch (error) {
      // Lewati akun yang sudah tidak tersedia; lanjutkan mencari kandidat berikutnya.
    }
  }
  return hasil;
}

module.exports = async (req, res) => {
  if (req.method !== 'GET') {
    return res.status(405).json({ ok: false, error: 'Method tidak diizinkan.' });
  }

  try {
    getFirebaseAdmin();
    const [totalPengguna, topPemain] = await Promise.all([hitungTotalPengguna(), ambilTopPemain()]);
    res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=60, stale-while-revalidate=600');
    return res.status(200).json({ ok: true, totalPengguna, topPemain });
  } catch (error) {
    console.error('public-stats error:', error);
    return res.status(500).json({ ok: false, error: 'Gagal membaca jumlah pengguna.' });
  }
};
