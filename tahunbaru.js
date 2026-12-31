// tahunbaru.js — kembang api dan hiasan, aktif saat <html> memakai class "tema-tahunbaru".
const diam = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const WARNA = ['#ff5a5f', '#ffc83d', '#4ade80', '#38bdf8', '#c084fc', '#f472b6'];
const sekarang = new Date();
// Desember menghitung mundur ke tahun depan; bulan lain menyapa tahun berjalan.
const TAHUN = sekarang.getMonth() === 11 ? sekarang.getFullYear() + 1 : sekarang.getFullYear();
const TARGET = new Date(TAHUN, 0, 1).getTime();
let wadah = null, ctx, canvas, frame = 0, jam = 0, roket = [], api = [], L = 0, T = 0, lalu = 0, jeda = 0;
let bintang = [], konfeti = [], balon = [], kota = [];
const acak = (a, b) => a + Math.random() * (b - a);
const pilih = () => WARNA[Math.floor(Math.random() * WARNA.length)];

function ukur() {
  const r = window.devicePixelRatio || 1;
  L = window.innerWidth; T = window.innerHeight;
  canvas.width = L * r; canvas.height = T * r;
  ctx.setTransform(r, 0, 0, r, 0, 0);
}

function isiLatar() {
  bintang = Array.from({ length: 50 }, () => ({ x: acak(0, L), y: acak(0, T * 0.7), r: acak(0.5, 1.7), fase: acak(0, 6) }));
  konfeti = Array.from({ length: 35 }, () => ({ x: acak(0, L), y: acak(0, T), v: acak(35, 70), fase: acak(0, 6), warna: pilih() }));
  balon = Array.from({ length: 5 }, (_, i) => ({ x: (i + 0.5) * L / 5, y: T + acak(0, T), v: acak(28, 48), fase: acak(0, 6), warna: pilih() }));
  kota = [];
  for (let x = 0; x < L; x += 34) kota.push({ x, t: acak(35, 100), jendela: Math.floor(acak(0, 4)) });
}

function lukisLatar(dt, detik) {
  bintang.forEach(b => { ctx.globalAlpha = 0.25 + 0.7 * Math.abs(Math.sin(detik + b.fase)); titik(b.x, b.y, '#fff', b.r); });
  ctx.globalAlpha = 0.55;
  kota.forEach(g => {
    ctx.fillStyle = '#05081a';
    ctx.fillRect(g.x, T - g.t, 32, g.t);
    ctx.fillStyle = '#ffc83d';
    for (let i = 0; i < g.jendela; i++) ctx.fillRect(g.x + 6 + (i % 2) * 14, T - g.t + 8 + Math.floor(i / 2) * 14, 6, 6);
  });
  balon.forEach(b => {
    b.y -= b.v * dt; b.fase += dt;
    if (b.y < -60) b.y = T + 60;
    const x = b.x + Math.sin(b.fase) * 14;
    ctx.globalAlpha = 0.6; ctx.fillStyle = b.warna; ctx.strokeStyle = 'rgba(255,255,255,.5)';
    ctx.beginPath(); ctx.ellipse(x, b.y, 13, 17, 0, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x, b.y + 17); ctx.quadraticCurveTo(x + 7, b.y + 32, x, b.y + 46); ctx.stroke();
  });
  konfeti.forEach(k => {
    k.y += k.v * dt; k.fase += dt * 3;
    if (k.y > T + 10) k.y = -10;
    ctx.globalAlpha = 0.8; ctx.fillStyle = k.warna;
    ctx.fillRect(k.x + Math.sin(k.fase) * 10, k.y, 7 * Math.abs(Math.cos(k.fase)) + 1, 4);
  });
  ctx.globalAlpha = 1;
}

function luncurkan(x, puncak) {
  roket.push({ x, y: T, puncak, warna: pilih() });
}

function ketuk(e) {
  if (roket.length < 8) luncurkan(e.clientX, e.clientY);
}

function titik(x, y, warna, r) {
  ctx.fillStyle = warna;
  ctx.beginPath(); ctx.arc(x, y, r, 0, 6.29); ctx.fill();
}

function ledak(x, y, warna) {
  const cincin = (jumlah, laju, w) => {
    for (let i = 0; i < jumlah; i++) {
      const sudut = (i / jumlah) * 6.283, v = laju * acak(0.85, 1.15);
      api.push({ x, y, vx: Math.cos(sudut) * v, vy: Math.sin(sudut) * v, umur: 1, warna: w });
    }
  };
  cincin(48, 150, warna);
  cincin(26, 75, pilih());
}

function gambar(waktu) {
  const dt = Math.min((waktu - lalu) / 1000, 0.05) || 0;
  lalu = waktu;
  ctx.clearRect(0, 0, L, T);
  lukisLatar(dt, waktu / 1000);
  jeda -= dt;
  if (jeda <= 0) {
    const banyak = Math.random() < 0.3 ? 3 : 1; // sesekali tiga sekaligus
    for (let i = 0; i < banyak; i++) luncurkan(L * acak(0.1, 0.9), T * acak(0.12, 0.45));
    jeda = acak(0.35, 1);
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
    titik(p.x, p.y, p.warna, 2.6);
    ctx.globalAlpha = p.umur * 0.35;
    titik(p.x - p.vx * 0.06, p.y - p.vy * 0.06, p.warna, 1.8);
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
    <style>@keyframes tbDenyut{50%{transform:scale(1.08);opacity:.75}}@media (prefers-reduced-motion:reduce){.tb-tahun{animation:none!important}}</style>
    <div class="tb-tahun" style="position:absolute;left:0;right:0;top:16%;text-align:center;font:900 clamp(56px,18vw,130px)/1 system-ui,sans-serif;color:rgba(255,200,61,.22);text-shadow:0 0 24px rgba(255,200,61,.5);animation:tbDenyut 2s ease-in-out infinite">${TAHUN}</div>
    <span style="${hias};left:6px">🎉🎆</span><span style="${hias};right:6px">🎊🥂</span>
    <div class="tb-hitung" style="position:absolute;left:50%;transform:translateX(-50%);bottom:calc(112px + env(safe-area-inset-bottom,0px));white-space:nowrap;font-size:13px;font-weight:700;color:#fff;background:rgba(11,16,48,.85);border:1px solid #ffc83d;border-radius:99px;padding:6px 14px"></div>`;
  document.body.appendChild(wadah);
  hitungMundur();
  jam = setInterval(hitungMundur, 1000);
  if (diam) return;
  canvas = wadah.querySelector('canvas');
  ctx = canvas.getContext('2d');
  ukur();
  window.addEventListener('resize', ukur);
  window.addEventListener('resize', isiLatar);
  window.addEventListener('pointerdown', ketuk);
  isiLatar();
  frame = requestAnimationFrame(gambar);
}

function periksa() {
  const aktif = document.documentElement.classList.contains('tema-tahunbaru');
  if (aktif && !wadah) nyalakan();
  else if (!aktif && wadah) {
    cancelAnimationFrame(frame);
    clearInterval(jam);
    window.removeEventListener('resize', ukur);
    window.removeEventListener('resize', isiLatar);
    window.removeEventListener('pointerdown', ketuk);
    wadah.remove();
    wadah = null; roket = []; api = [];
  }
}

new MutationObserver(periksa).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
periksa();
