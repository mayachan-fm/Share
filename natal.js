// natal.js — Efek Natal. Aktif hanya saat <html> memakai class "tema-natal".
const diam = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let wadah = null, canvas, ctx, frame = 0, timerSanta = 0, partikel = [], L = 0, T = 0, lalu = 0;

const CSS = `
#efek-natal{position:fixed;inset:0;pointer-events:none;z-index:9000;overflow:hidden}
#efek-natal canvas{position:absolute;inset:0;width:100%;height:100%}
.natal-lampu{position:absolute;top:env(safe-area-inset-top,0px);left:0;right:0;display:flex;justify-content:space-around;border-top:2px solid #2f4f37}
.natal-lampu i{width:8px;height:12px;border-radius:50%;margin-top:1px;animation:natalKedip 1.4s ease-in-out infinite}
.natal-hias{position:absolute;bottom:calc(68px + env(safe-area-inset-bottom,0px));font-size:34px;line-height:1;opacity:.92}
.natal-santa{position:absolute;top:14%;left:100%;white-space:nowrap;font-size:30px;animation:natalTerbang 11s linear forwards}
@keyframes natalKedip{50%{opacity:.25}}
@keyframes natalTerbang{to{transform:translate(calc(-100vw - 100%),-40px)}}
@media (prefers-reduced-motion:reduce){.natal-lampu i{animation:none}}
`;

function ukur() {
  const r = window.devicePixelRatio || 1;
  L = window.innerWidth; T = window.innerHeight;
  canvas.width = L * r; canvas.height = T * r;
  ctx.setTransform(r, 0, 0, r, 0, 0);
}

function buatPartikel(acakY) {
  const hiasan = Math.random() < 0.07; // sesekali bintang, lonceng, kado, permen
  return {
    x: Math.random() * L,
    y: acakY ? Math.random() * T : -20,
    r: hiasan ? 12 + Math.random() * 6 : 1.2 + Math.random() * 2.8,
    v: 25 + Math.random() * 45,
    fase: Math.random() * 6.28,
    ikon: hiasan ? ['❄️', '⭐', '🔔', '🎁', '🍬'][Math.floor(Math.random() * 5)] : null
  };
}

function gambar(waktu) {
  const dt = Math.min((waktu - lalu) / 1000, 0.05) || 0;
  lalu = waktu;
  ctx.clearRect(0, 0, L, T);
  ctx.fillStyle = 'rgba(255,255,255,.85)';
  partikel.forEach((p, i) => {
    p.y += p.v * dt;
    p.fase += dt;
    p.x += Math.sin(p.fase) * 18 * dt;
    if (p.y > T + 20) partikel[i] = buatPartikel(false);
    if (p.ikon) {
      ctx.font = p.r + 'px sans-serif';
      ctx.fillText(p.ikon, p.x, p.y);
    } else {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, 6.29);
      ctx.fill();
    }
  });
  frame = requestAnimationFrame(gambar);
}

function lewatSanta() {
  if (!wadah || document.hidden) return;
  const s = document.createElement('div');
  s.className = 'natal-santa';
  s.textContent = '🦌🦌🦌🛷🎅';
  s.addEventListener('animationend', () => s.remove());
  wadah.appendChild(s);
}

function nyalakan() {
  if (wadah) return;
  wadah = document.createElement('div');
  wadah.id = 'efek-natal';
  wadah.setAttribute('aria-hidden', 'true');
  const warna = ['#ff4d4d', '#ffd23f', '#3ddc84', '#4db8ff'];
  const lampu = Array.from({ length: 18 }, (_, i) =>
    `<i style="background:${warna[i % 4]};box-shadow:0 0 8px ${warna[i % 4]};animation-delay:${(i % 4) * 0.35}s"></i>`).join('');
  wadah.innerHTML = `<style>${CSS}</style><canvas></canvas><div class="natal-lampu">${lampu}</div>
    <span class="natal-hias" style="left:6px">🎄🎁</span><span class="natal-hias" style="right:6px">⛄</span>`;
  document.body.appendChild(wadah);
  if (diam) return; // pengguna yang mematikan animasi hanya melihat hiasan diam
  canvas = wadah.querySelector('canvas');
  ctx = canvas.getContext('2d');
  ukur();
  window.addEventListener('resize', ukur);
  partikel = Array.from({ length: L < 600 ? 55 : 110 }, () => buatPartikel(true));
  frame = requestAnimationFrame(gambar);
  setTimeout(lewatSanta, 3000);
  timerSanta = setInterval(lewatSanta, 30000);
}

function matikan() {
  if (!wadah) return;
  cancelAnimationFrame(frame);
  clearInterval(timerSanta);
  window.removeEventListener('resize', ukur);
  wadah.remove();
  wadah = null;
}

function periksa() {
  document.documentElement.classList.contains('tema-natal') ? nyalakan() : matikan();
}

// Langsung bereaksi saat tema diganti, tanpa perlu memuat ulang halaman.
new MutationObserver(periksa).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
periksa();
