// tahunbaru.js — kembang api dan hiasan, aktif saat <html> memakai class "tema-tahunbaru".
const diam = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const WARNA = ['#ff5a5f', '#ffc83d', '#4ade80', '#38bdf8', '#c084fc', '#f472b6'];
const sekarang = new Date();
// Desember menghitung mundur ke tahun depan; bulan lain menyapa tahun berjalan.
const TAHUN = sekarang.getMonth() === 11 ? sekarang.getFullYear() + 1 : sekarang.getFullYear();
const TARGET = new Date(TAHUN, 0, 1).getTime();
let wadah = null, ctx, canvas, frame = 0, jam = 0, roket = [], api = [], L = 0, T = 0, lalu = 0, jeda = 0;

function ukur() {
  const r = window.devicePixelRatio || 1;
  L = window.innerWidth; T = window.innerHeight;
  canvas.width = L * r; canvas.height = T * r;
  ctx.setTransform(r, 0, 0, r, 0, 0);
}

function titik(x, y, warna, r) {
  ctx.fillStyle = warna;
  ctx.beginPath(); ctx.arc(x, y, r, 0, 6.29); ctx.fill();
}

function ledak(x, y, warna) {
  for (let i = 0; i < 46; i++) {
    const sudut = (i / 46) * 6.283, laju = 50 + Math.random() * 110;
    api.push({ x, y, vx: Math.cos(sudut) * laju, vy: Math.sin(sudut) * laju, umur: 1, warna });
  }
}

function gambar(waktu) {
  const dt = Math.min((waktu - lalu) / 1000, 0.05) || 0;
  lalu = waktu;
  ctx.clearRect(0, 0, L, T);
  jeda -= dt;
  if (jeda <= 0) {
    roket.push({ x: L * (0.12 + Math.random() * 0.76), y: T, puncak: T * (0.15 + Math.random() * 0.3), warna: WARNA[Math.floor(Math.random() * WARNA.length)] });
    jeda = 0.6 + Math.random() * 1.1;
  }
  roket = roket.filter(k => {
    k.y -= T * 0.7 * dt;
    for (let i = 0; i < 7; i++) { ctx.globalAlpha = 1 - i / 7; titik(k.x, k.y + i * 7, k.warna, 2.4 - i * 0.25); }
    if (k.y > k.puncak) return true;
    ledak(k.x, k.y, k.warna);
    return false;
  });
  api = api.filter(p => {
    p.umur -= dt * 0.75;
    p.vy += 60 * dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.umur <= 0) return false;
    ctx.globalAlpha = p.umur;
    titik(p.x, p.y, p.warna, 2);
    return true;
  });
  ctx.globalAlpha = 1;
  frame = requestAnimationFrame(gambar);
}

function hitungMundur() {
  const el = wadah.querySelector('.tb-hitung');
  const sisa = Math.ceil((TARGET - Date.now()) / 1000);
  if (sisa <= 0) { el.textContent = `🎆 Selamat Tahun Baru ${TAHUN}! 🎆`; return; }
  const dua = n => String(n).padStart(2, '0');
  const hari = Math.floor(sisa / 86400);
  el.textContent = `⏳ Menuju ${TAHUN}: ${hari ? hari + ' hari ' : ''}${dua(Math.floor(sisa / 3600) % 24)}:${dua(Math.floor(sisa / 60) % 60)}:${dua(sisa % 60)}`;
}

function nyalakan() {
  wadah = document.createElement('div');
  wadah.setAttribute('aria-hidden', 'true');
  wadah.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:9000;overflow:hidden';
  const hias = 'position:absolute;bottom:calc(68px + env(safe-area-inset-bottom,0px));font-size:32px';
  wadah.innerHTML = `<canvas style="position:absolute;inset:0;width:100%;height:100%"></canvas>
    <span style="${hias};left:6px">🎉</span><span style="${hias};right:6px">🥂</span>
    <div class="tb-hitung" style="position:absolute;left:50%;transform:translateX(-50%);bottom:calc(112px + env(safe-area-inset-bottom,0px));white-space:nowrap;font-size:13px;font-weight:700;color:#fff;background:rgba(11,16,48,.85);border:1px solid #ffc83d;border-radius:99px;padding:6px 14px"></div>`;
  document.body.appendChild(wadah);
  hitungMundur();
  jam = setInterval(hitungMundur, 1000);
  if (diam) return;
  canvas = wadah.querySelector('canvas');
  ctx = canvas.getContext('2d');
  ukur();
  window.addEventListener('resize', ukur);
  frame = requestAnimationFrame(gambar);
}

function periksa() {
  const aktif = document.documentElement.classList.contains('tema-tahunbaru');
  if (aktif && !wadah) nyalakan();
  else if (!aktif && wadah) {
    cancelAnimationFrame(frame);
    clearInterval(jam);
    window.removeEventListener('resize', ukur);
    wadah.remove();
    wadah = null; roket = []; api = [];
  }
}

new MutationObserver(periksa).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
periksa();
