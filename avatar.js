// avatar.js — avatar pengguna MC Addon Share.
// Foto atau avatar pilihan hanya tersimpan di perangkat pemiliknya (localStorage).
// Pengguna lain melihat avatar otomatis yang dibuat dari username.

const PRESET = {
  robot: { c: ['#8fa3b8', '#3b4856', '#ffd166'], g: ['...bb...', '.bbbbbb.', 'baaaaaab', 'bawaawab', 'baaaaaab', 'baccccab', '.bbbbbb.', '.b....b.'] },
  kucing: { c: ['#f4a259', '#5b3a29', '#f7b2bd'], g: ['b......b', 'bb....bb', 'baaaaaab', 'bawaawab', 'baaccaab', 'baaaaaab', '.baaaab.', '..bbbb..'] },
  hantu: { c: ['#e9ecef', '#6c757d', '#ff8fab'], g: ['..bbbb..', '.baaaab.', 'baaaaaab', 'babaabab', 'baaaaaab', 'baaccaab', 'baaaaaab', 'bab.bab.'] },
  katak: { c: ['#6bcb77', '#2d6a4f', '#ff6b6b'], g: ['bb....bb', 'bwb..bwb', 'baaaaaab', 'baaaaaab', 'baaaaaab', 'baccccab', '.baaaab.', '..bbbb..'] },
  permata: { c: ['#4cc9f0', '#1d4e89', '#e0fbfc'], g: ['..bbbb..', '.baccab.', 'baaccaab', 'baaaaaab', '.baaaab.', '..baab..', '...bb...', '........'] },
  hati: { c: ['#ef476f', '#8d0f2e', '#ffc2d1'], g: ['.bb..bb.', 'baabbaab', 'bacaaaab', 'baaaaaab', '.baaaab.', '..baab..', '...bb...', '........'] }
};
const IDS = Object.keys(PRESET);
const KUNCI = 'mcs-avatar-v1:';
const POLA_FOTO = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/;
const cacheSvg = {};

function svgPreset(id) {
  const p = PRESET[id];
  if (!p) return '';
  if (cacheSvg[id]) return cacheSvg[id];
  const warna = { a: p.c[0], b: p.c[1], c: p.c[2], w: '#ffffff' };
  let kotak = '';
  p.g.forEach((baris, y) => [...baris].forEach((ch, x) => {
    if (warna[ch]) kotak += `<rect x="${x}" y="${y}" width="1" height="1" fill="${warna[ch]}"/>`;
  }));
  cacheSvg[id] = `<svg viewBox="0 0 8 8" shape-rendering="crispEdges" aria-hidden="true">${kotak}</svg>`;
  return cacheSvg[id];
}

function hash(teks) {
  let h = 0;
  for (const ch of String(teks || '').toLowerCase()) { h = ((h << 5) - h) + ch.charCodeAt(0); h |= 0; }
  return Math.abs(h);
}

export function idOtomatis(nama) { return IDS[hash(nama) % IDS.length]; }

export function ambilAvatar(uid) {
  if (!uid) return null;
  try {
    const d = JSON.parse(localStorage.getItem(KUNCI + uid) || 'null');
    if (d && d.t === 'preset' && PRESET[d.v]) return d;
    if (d && d.t === 'foto' && typeof d.v === 'string' && d.v.length < 80000 && POLA_FOTO.test(d.v)) return d;
  } catch (e) { /* abaikan */ }
  return null;
}

// Mengembalikan HTML avatar. "milik" true hanya untuk akun yang sedang login di perangkat ini.
export function avatarHtml({ nama, uid, milik = false, ukuran = 'md' }) {
  const pilihan = milik ? ambilAvatar(uid) : null;
  const isi = pilihan && pilihan.t === 'foto'
    ? `<img src="${pilihan.v}" alt="" decoding="async">`
    : svgPreset(pilihan ? pilihan.v : idOtomatis(nama));
  const penanda = /^[A-Za-z0-9]{6,64}$/.test(String(uid || '')) ? ` data-uid="${uid}"` : '';
  return `<span class="avatar avatar-${ukuran}"${penanda}>${isi}</span>`;
}

// Ikon tingkat Premium (SVG sendiri, tidak bergantung pada Font Awesome).
export const IKON_TIER = {
  mahkota: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 18h18v2H3zM4 16 2 7l5 4 5-7 5 7 5-4-2 9z"/></svg>',
  permata: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12l4 6-10 12L2 9z"/></svg>',
  bintang: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/></svg>',
  petir: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2 4 14h6l-1 8 9-12h-6z"/></svg>'
};

// Memasang cincin bersinar dan ikon Premium pada elemen avatar.
export function pasangTier(el, tier) {
  if (!el || !tier || !IKON_TIER[tier.id]) return;
  el.classList.add('avatar-premium', 'tier-' + tier.id);
  if (el.querySelector(':scope > .avatar-ikon')) return;
  const ikon = document.createElement('span');
  ikon.className = 'avatar-ikon';
  ikon.title = 'Premium · ' + tier.nama;
  ikon.innerHTML = IKON_TIER[tier.id];
  el.appendChild(ikon);
}

export function simpanPreset(uid, id) {
  if (!uid || !PRESET[id]) return false;
  try { localStorage.setItem(KUNCI + uid, JSON.stringify({ t: 'preset', v: id })); return true; } catch (e) { return false; }
}

export function hapusAvatar(uid) {
  try { localStorage.removeItem(KUNCI + uid); } catch (e) { /* abaikan */ }
}

// Memotong foto jadi persegi 128x128 (JPEG kecil) lalu menyimpannya di perangkat.
export function simpanFoto(uid, file) {
  return new Promise((selesai, gagal) => {
    if (!uid) return gagal(new Error('Login dulu untuk mengubah foto.'));
    if (!file || !/^image\/(jpeg|png|webp)$/.test(file.type)) return gagal(new Error('Pilih gambar JPG, PNG, atau WebP.'));
    if (file.size > 8 * 1024 * 1024) return gagal(new Error('Ukuran gambar maksimal 8 MB.'));
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const sisi = Math.min(img.naturalWidth, img.naturalHeight);
      if (!sisi) return gagal(new Error('Gambar tidak bisa dibaca.'));
      const kanvas = document.createElement('canvas');
      kanvas.width = kanvas.height = 128;
      const ctx = kanvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, 128, 128);
      ctx.drawImage(img, (img.naturalWidth - sisi) / 2, (img.naturalHeight - sisi) / 2, sisi, sisi, 0, 0, 128, 128);
      try {
        localStorage.setItem(KUNCI + uid, JSON.stringify({ t: 'foto', v: kanvas.toDataURL('image/jpeg', 0.82) }));
        selesai();
      } catch (e) { gagal(new Error('Penyimpanan perangkat penuh. Hapus data situs lain lalu coba lagi.')); }
    };
    img.onerror = () => { URL.revokeObjectURL(url); gagal(new Error('Gambar tidak bisa dibaca.')); };
    img.src = url;
  });
}

// Jendela pemilih foto dan avatar. onUbah dipanggil setiap kali pilihan berubah.
export function bukaPemilihAvatar({ uid, onUbah }) {
  if (document.getElementById('avatar-modal')) return;
  const sebelumnya = document.activeElement;
  const latar = document.createElement('div');
  latar.id = 'avatar-modal';
  latar.className = 'avatar-modal';
  latar.innerHTML = `
    <section class="avatar-modal-kartu" role="dialog" aria-modal="true" aria-labelledby="avatar-judul">
      <button type="button" class="avatar-modal-tutup" aria-label="Tutup"><i class="fa fa-times"></i></button>
      <h3 id="avatar-judul">Foto profil</h3>
      <p class="avatar-modal-info">Pilihanmu hanya terlihat di perangkat ini. Pengguna lain melihat avatar otomatis dari username-mu.</p>
      <div class="avatar-modal-aksi">
        <button type="button" class="tombol-utama" id="avatar-pilih-foto"><i class="fa fa-camera"></i> Pilih foto</button>
        <button type="button" class="tombol-sekunder" id="avatar-hapus">Pakai otomatis</button>
        <input type="file" id="avatar-file" accept="image/jpeg,image/png,image/webp" hidden>
      </div>
      <div class="avatar-modal-grid">${IDS.map(id => `<button type="button" class="avatar-pilihan" data-id="${id}" aria-label="Avatar ${id}">${svgPreset(id)}</button>`).join('')}</div>
      <p class="avatar-modal-pesan" role="status"></p>
    </section>`;
  document.body.appendChild(latar);

  const pesan = latar.querySelector('.avatar-modal-pesan');
  const tandai = () => {
    const sekarang = ambilAvatar(uid);
    latar.querySelectorAll('.avatar-pilihan').forEach(b => b.classList.toggle('aktif', !!sekarang && sekarang.t === 'preset' && sekarang.v === b.dataset.id));
  };
  const tutup = () => { document.removeEventListener('keydown', tombolEsc); latar.remove(); if (sebelumnya && sebelumnya.focus) sebelumnya.focus(); };
  const tombolEsc = (e) => { if (e.key === 'Escape') tutup(); };
  const berubah = (teks) => { pesan.textContent = teks; tandai(); if (onUbah) onUbah(); };

  document.addEventListener('keydown', tombolEsc);
  latar.addEventListener('click', (e) => { if (e.target === latar) tutup(); });
  latar.querySelector('.avatar-modal-tutup').addEventListener('click', tutup);
  const berkas = latar.querySelector('#avatar-file');
  latar.querySelector('#avatar-pilih-foto').addEventListener('click', () => berkas.click());
  berkas.addEventListener('change', async () => {
    const file = berkas.files && berkas.files[0];
    berkas.value = '';
    if (!file) return;
    pesan.textContent = 'Memproses foto...';
    try { await simpanFoto(uid, file); berubah('Foto disimpan di perangkat ini.'); } catch (err) { pesan.textContent = err.message; }
  });
  latar.querySelector('#avatar-hapus').addEventListener('click', () => { hapusAvatar(uid); berubah('Kembali ke avatar otomatis.'); });
  latar.querySelectorAll('.avatar-pilihan').forEach(b => b.addEventListener('click', () => {
    if (simpanPreset(uid, b.dataset.id)) berubah('Avatar dipilih.'); else pesan.textContent = 'Tidak bisa menyimpan di perangkat ini.';
  }));
  tandai();
  latar.querySelector('.avatar-modal-tutup').focus();
}
