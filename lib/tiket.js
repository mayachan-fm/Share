// Tiket unduhan: dibuat, dikurangi, dan ditambah hanya di server (transaksi atomik).
// Premium, Admin, dan Owner tidak memakai tiket. Tamu (belum login) tetap memakai GATE tiap unduhan.
const TIKET_AWAL = 3;       // tiket yang didapat akun baru saat pertama kali mengunduh
const TIKET_PER_GATE = 2;   // tiket yang didapat setelah menyelesaikan satu GATE
const TIKET_MAKS = 10;      // batas tiket yang boleh disimpan

function awal(now) {
  return { jumlah: TIKET_AWAL, dibuat: now, diperbarui: now };
}

function jumlahDari(snapshot) {
  const v = snapshot && snapshot.val();
  return Number(v && v.jumlah) || 0;
}

// Membuat tiket awal bila belum ada, lalu mengembalikan jumlah tiket sekarang.
async function siapkanTiket(database, uid) {
  const now = Date.now();
  const hasil = await database.ref(`tiket/${uid}`).transaction((cur) => (cur || awal(now)));
  return jumlahDari(hasil.snapshot);
}

// Memakai satu tiket. ok=false bila tiket sudah habis.
async function pakaiTiket(database, uid) {
  const now = Date.now();
  const hasil = await database.ref(`tiket/${uid}`).transaction((cur) => {
    const c = cur || awal(now);
    const j = Number(c.jumlah) || 0;
    if (j <= 0) return undefined;
    return { ...c, jumlah: j - 1, diperbarui: now };
  });
  return { ok: hasil.committed, sisa: jumlahDari(hasil.snapshot) };
}

// Menambah tiket setelah GATE selesai (dibatasi TIKET_MAKS).
async function tambahTiketGate(database, uid) {
  const now = Date.now();
  const hasil = await database.ref(`tiket/${uid}`).transaction((cur) => {
    const c = cur || awal(now);
    const j = Number(c.jumlah) || 0;
    return { ...c, jumlah: Math.min(TIKET_MAKS, j + TIKET_PER_GATE), diperbarui: now };
  });
  return jumlahDari(hasil.snapshot);
}

module.exports = { TIKET_AWAL, TIKET_PER_GATE, TIKET_MAKS, siapkanTiket, pakaiTiket, tambahTiketGate };
