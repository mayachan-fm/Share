const DAY_MS = 24 * 60 * 60 * 1000;
const RANKS = [
  { name: 'Wood', min: 1, icon: '🪵' },
  { name: 'Coal', min: 50, icon: '⚫' },
  { name: 'Copper', min: 100, icon: '🟠' },
  { name: 'Iron', min: 1000, icon: '⚙️' },
  { name: 'Gold', min: 2500, icon: '🟡' },
  { name: 'Lapis', min: 5000, icon: '🔷' },
  { name: 'Diamond', min: 10000, icon: '💎' },
  { name: 'Netherite', min: 20000, icon: '⬛' },
  { name: 'Nether Star', min: 50000, icon: '⭐' },
  { name: 'Dragon Egg', min: 100000, icon: '🥚' }
];

function xpToReachLevel(level) {
  const n = Math.max(0, Math.floor(Number(level) || 1) - 1);
  const q = Math.floor(n / 25000);
  const r = n % 25000;
  const sumFloor = q === 0 ? 0 : 25000 * q * (q - 1) / 2 + q * (r + 1);
  return 4 * n + sumFloor;
}

function levelFromXp(totalXp) {
  const xp = Math.max(0, Math.floor(Number(totalXp) || 0));
  let low = 1, high = Math.max(2, Math.floor(xp / 4) + 2);
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    if (xpToReachLevel(mid) <= xp) low = mid;
    else high = mid - 1;
  }
  return low;
}

function getRank(level) {
  let rank = RANKS[0];
  for (const item of RANKS) if (level >= item.min) rank = item;
  return rank;
}

function jakartaDateKey(timestamp = Date.now()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit'
  }).formatToParts(new Date(timestamp));
  const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

// Menyalin XP milik pengguna ke xp_rank (data publik untuk papan peringkat).
async function sinkronRank(database, uid, state, nama = '') {
  const totalXp = Number(state && state.totalXp) || 0;
  if (!uid || totalXp <= 0) return;
  const level = Number(state.level) || levelFromXp(totalXp);
  const rank = getRank(level);
  const namaTampil = String(nama || '').slice(0, 80);
  await database.ref(`xp_rank/${uid}`).transaction((cur) => {
    const namaPakai = namaTampil || (cur && cur.nama) || null;
    return { level, rank: rank.name, icon: rank.icon, totalXp, ...(namaPakai ? { nama: namaPakai } : {}) };
  });
}

async function awardXp({ database, uid, activity, addonId = '', premium = false, nama = '' }) {
  if (!uid || !['download', 'comment'].includes(activity)) return { awarded: false, reason: 'ineligible' };
  const now = Date.now();
  const dateKey = jakartaDateKey(now);
  const amount = activity === 'download' ? (premium ? 50 : 25) : (premium ? 10 : 5);
  const eventId = `${activity}_${now}_${Math.random().toString(36).slice(2, 10)}`;
  const stateRef = database.ref(`xp_data/${uid}`);
  const result = await stateRef.transaction((current) => {
    const state = current && typeof current === 'object' ? current : {};
    const cooldowns = state.downloadCooldowns && typeof state.downloadCooldowns === 'object' ? { ...state.downloadCooldowns } : {};
    const lastCommentAt = Number(state.commentLastAt) || 0;
    let todayCount = state.dailyDate === dateKey ? Number(state.dailyDownloadCount) || 0 : 0;
    const dailyXpEarned = state.dailyXpDate === dateKey ? Number(state.dailyXpEarned) || 0 : 0;

    for (const [key, time] of Object.entries(cooldowns)) {
      if (!Number.isFinite(Number(time)) || now - Number(time) >= DAY_MS) delete cooldowns[key];
    }
    if (activity === 'download') {
      if (!/^[a-z0-9_-]{1,120}$/i.test(addonId)) return;
      if (cooldowns[addonId] && now - Number(cooldowns[addonId]) < DAY_MS) return;
      if (todayCount >= 20) return;
      todayCount++;
      cooldowns[addonId] = now;
    } else {
      if (lastCommentAt && now - lastCommentAt < DAY_MS) return;
    }

    const totalXp = (Number(state.totalXp) || 0) + amount;
    const level = levelFromXp(totalXp);
    const rank = getRank(level);
    return {
      ...state,
      totalXp,
      level,
      dailyDate: dateKey,
      dailyDownloadCount: todayCount,
      dailyXpDate: dateKey,
      dailyXpEarned: dailyXpEarned + amount,
      downloadCooldowns: cooldowns,
      commentLastAt: activity === 'comment' ? now : lastCommentAt,
      updatedAt: now,
      lastAward: { id: eventId, activity, amount, addonId: addonId || null, waktu: now }
    };
  }, undefined, false);

  if (!result.committed) {
    const state = result.snapshot.val() || {};
    let reason = 'limit';
    if (activity === 'download' && state.downloadCooldowns?.[addonId] && now - Number(state.downloadCooldowns[addonId]) < DAY_MS) reason = 'cooldown';
    if (activity === 'comment' && Number(state.commentLastAt) && now - Number(state.commentLastAt) < DAY_MS) reason = 'cooldown';
    // Walau XP tidak ditambah (cooldown), pastikan entri papan peringkat sudah lengkap.
    try { await sinkronRank(database, uid, state, nama); } catch (e) { /* tidak boleh menggagalkan unduhan */ }
    return { awarded: false, reason };
  }

  const state = result.snapshot.val() || {};
  const level = Number(state.level) || levelFromXp(state.totalXp);
  const rank = getRank(level);
  const totalXpSekarang = Number(state.totalXp) || 0;
  const namaTampil = String(nama || '').slice(0, 80);
  await database.ref(`xp_rank/${uid}`).transaction((current) => {
    const namaPakai = namaTampil || (current && current.nama) || null;
    if (current && Number(current.level) > level) return namaPakai ? { ...current, nama: namaPakai } : current;
    return { level, rank: rank.name, icon: rank.icon, totalXp: totalXpSekarang, ...(namaPakai ? { nama: namaPakai } : {}) };
  });
  if (state.lastAward?.id === eventId) {
    await database.ref(`riwayat_xp/${uid}/${eventId}`).set({
      aktivitas: activity,
      jumlah: amount,
      addonId: addonId || null,
      waktu: now,
      level: level
    });
  }
  const previousLevel = levelFromXp(Math.max(0, Number(state.totalXp) - amount));
  const rankLama = getRank(previousLevel);
  const rankBerganti = rank.name !== rankLama.name;
  // Nomor level naik cepat (sekitar 6 level per unduhan), jadi notifikasi hanya dikirim saat rank berganti.
  if (level > previousLevel && rankBerganti) {
    const notifRef = database.ref(`notifikasi/${uid}`).push();
    await notifRef.set({ tipe: 'level_up', judul: 'Level meningkat!', pesan: `Selamat! Kamu naik ke rank ${rank.icon} ${rank.name} (Level ${level}).`, waktu: now, dibaca: false });
  }
  return { awarded: true, amount, totalXp: Number(state.totalXp) || 0, level, rank, levelUp: level > previousLevel, rankUp: rankBerganti, previousLevel };
}

module.exports = { awardXp, sinkronRank, levelFromXp, xpToReachLevel, getRank, jakartaDateKey, DAY_MS };
