/**
 * src/ui/render.js
 * واجهة لعبة المطابقة "314000 Nexus": الشبكة، المتجر، ولوحة المتصدرين.
 */
import {
  GRID_COLS,
  GOAL_VALUE,
  MICRO_UNITS_PER_VALUE,
  STORE_ITEMS,
  piToValue,
} from '../config/economy.js';
import { t, getLang, LANGS } from '../i18n/translations.js';
import {
  getDailyReward,
  getStreakMultiplier,
  isScoreBoostActive,
  getLeaderboard,
} from '../engine/gameLoop.js';
import { soundIsMuted } from '../services/soundAndEffects.js';

/* ------------------------------ تنسيق الأرقام ------------------------------ */

export function formatValue(v) {
  if (v >= 1000) return Math.floor(v).toLocaleString('en-US');
  if (v >= 100) return v.toFixed(1);
  if (v >= 1) return v.toFixed(2);
  return v.toFixed(4);
}

function formatMicroUnits(v) {
  const mu = v * MICRO_UNITS_PER_VALUE;
  if (mu >= 1000) return Math.floor(mu).toLocaleString('en-US');
  if (mu >= 100) return mu.toFixed(1);
  return mu.toFixed(3);
}

function formatPi(pi) {
  // Force LTR formatting for numbers even in RTL languages
  return pi.toLocaleString('en-US', { maximumFractionDigits: 7 });
}

function formatDuration(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${sec}s`;
  return `${sec}s`;
}

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[c]));
}

function langOptions() {
  return LANGS.map(
    (l) =>
      `<option value="${l.code}" ${l.code === getLang() ? 'selected' : ''}>${l.flag} ${l.label}</option>`
  ).join('');
}

/* ------------------------------ مظهر القطع ------------------------------ */

/* أيقونات SVG بموضوع Pi: رمز π + رموز منظومة Pi (الطاقة/العُقد/المدفوعات/المتصفح/الروّاد) */
const ICON_PI =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M6 5h12"/><path d="M9 5v13"/><path d="M15 5v9.5c0 2.2-1.7 4-4 4"/></svg>';
const ICON_ENERGY =
  '<svg viewBox="0 0 24 24" fill="currentColor" stroke="none"><path d="M13 2 3 14h8l-1 8 10-12h-8l1-8z"/></svg>';
const ICON_NODE =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="5" cy="12" r="2.5"/><circle cx="19" cy="5" r="2.5"/><circle cx="19" cy="19" r="2.5"/><path d="M7.2 11 17.2 6"/><path d="M7.4 13.2 17.2 18"/></svg>';
const ICON_PAY =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/><path d="M6 15h4"/></svg>';
const ICON_BROWSER =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3a15 15 0 0 1 0 18a15 15 0 0 1 0-18"/></svg>';
const ICON_PIONEERS =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>';

const TILE_STYLES = [
  { icon: ICON_PI, bg: 'bg-gradient-to-br from-amber-500/40 to-orange-700/40', text: 'text-amber-200', border: 'border-amber-400/40' },
  { icon: ICON_ENERGY, bg: 'bg-gradient-to-br from-violet-500/40 to-purple-700/40', text: 'text-violet-200', border: 'border-violet-400/40' },
  { icon: ICON_NODE, bg: 'bg-gradient-to-br from-cyan-500/40 to-blue-700/40', text: 'text-cyan-200', border: 'border-cyan-400/40' },
  { icon: ICON_PAY, bg: 'bg-gradient-to-br from-emerald-500/40 to-green-700/40', text: 'text-emerald-200', border: 'border-emerald-400/40' },
  { icon: ICON_BROWSER, bg: 'bg-gradient-to-br from-fuchsia-500/40 to-pink-700/40', text: 'text-fuchsia-200', border: 'border-fuchsia-400/40' },
  { icon: ICON_PIONEERS, bg: 'bg-gradient-to-br from-rose-500/40 to-red-700/40', text: 'text-rose-200', border: 'border-rose-400/40' },
];

function specialBadge(tile) {
  if (tile.special === 5) return '<span class="tile-special">💥</span>';
  if (tile.special === 4) return '<span class="tile-special">✴️</span>';
  return '';
}

function tileCell(tile, r, c) {
  if (!tile) return '<div class="tile-empty"></div>';
  const s = TILE_STYLES[tile.type % TILE_STYLES.length];
  return `
  <div data-tile data-r="${r}" data-c="${c}"
       class="tile tile-pop relative aspect-square rounded-lg border ${s.bg} ${s.text} ${s.border}">
    <span class="tile-icon">${s.icon}</span>
    ${specialBadge(tile)}
  </div>`;
}

function gridSection(state) {
  const cells = state.grid
    .map((row, r) => row.map((tile, c) => tileCell(tile, r, c)).join(''))
    .join('');
  return `
  <section class="card p-3">
    <div class="mb-2 flex items-center justify-between gap-2">
      <div class="flex flex-wrap items-center gap-1.5 text-[11px]">
        <span class="rounded-full bg-slate-800 px-2 py-0.5 text-slate-300">${t('game.moves')} <b class="text-gold-400" dir="ltr">${state.movesLeft}</b></span>
        <span class="rounded-full bg-slate-800 px-2 py-0.5 text-slate-300">${t('game.round')} <b class="text-neon-400" dir="ltr">${state.round}</b></span>
        <span class="rounded-full bg-slate-800 px-2 py-0.5 text-slate-300">${t('game.combo')} <b class="text-neon-300" dir="ltr">×${state.lastCombo}</b></span>
      </div>
      <span class="rounded-full bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300">${t('game.score')} <b class="text-gold-400" dir="ltr">${formatValue(state.roundScore)}</b></span>
    </div>

    <div id="grid-wrap" class="relative">
      <div id="grid" class="grid gap-1" style="grid-template-columns: repeat(${GRID_COLS}, minmax(0,1fr)); touch-action:none; user-select:none;">
        ${cells}
      </div>
      ${state.movesLeft <= 0 ? roundOverOverlay(state) : ''}
    </div>

    <p class="mt-2 text-center text-[11px] text-slate-500">${t('game.tapHint')}</p>
  </section>`;
}

function roundOverOverlay(state) {
  return `
  <div class="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 rounded-xl bg-night-900/90 backdrop-blur-sm">
    <div class="text-4xl">🏁</div>
    <p class="text-sm font-bold text-slate-200">${t('game.roundOver')}</p>
    <p class="glow-gold text-lg font-black text-gold-400" dir="ltr">+${formatValue(state.roundScore)}</p>
    <button data-action="newRound" class="btn-gold">${t('game.newRound')}</button>
  </div>`;
}

function header(ctx) {
  const u = ctx.user;
  const muted = soundIsMuted();
  const soundIcon = muted ? '🔇' : '🔊';
  const soundLabel = t(muted ? 'sound.off' : 'sound.on');
  return `
  <header class="flex items-center justify-between gap-2">
    <div>
      <h1 class="text-2xl font-black tracking-tight">
        <span class="glow-gold text-gold-400">314000</span>
        <span class="text-slate-100"> Nexus</span>
      </h1>
      <p class="text-xs text-slate-400">${t('app.subtitle')}</p>
    </div>
    <div class="flex items-center gap-2">
      <button data-action="toggleSound" class="sound-btn" title="${soundLabel}" aria-label="${soundLabel}">${soundIcon}</button>
      <select data-action="setLang" class="lang-select">${langOptions()}</select>
    </div>
  </header>

  <div class="flex flex-wrap items-center gap-2 text-[11px]">
    <span class="rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 text-emerald-300">
      ${u ? (u.mock ? '🟡 ' + t('user.mock') : '✅ ' + t('user.verified')) : '⏳'}
    </span>
    <span class="rounded-full border border-slate-700 bg-slate-800/50 px-2 py-0.5 text-slate-300" dir="ltr">
      ${t('user.uid')}: ${escapeHtml(u ? u.uid : '')}
    </span>
    ${u ? `<span class="rounded-full border border-neon-500/40 bg-neon-500/10 px-2 py-0.5 text-neon-400" dir="ltr">@${escapeHtml(u.username)}</span>` : ''}
  </div>`;
}

function statsCard(ctx) {
  const { state } = ctx;
  const value = state.value;
  const goalPct = Math.min(100, (value / GOAL_VALUE) * 100);
  return `
  <section class="card">
    <div class="text-center">
      <p class="text-[11px] uppercase tracking-widest text-slate-400">${t('stats.value')}</p>
      <p class="glow-gold text-4xl font-black text-gold-400" dir="ltr">${formatValue(value)}</p>
      <p class="text-[11px] text-slate-500" dir="ltr">${formatMicroUnits(value)} µ</p>
    </div>
    <div class="mt-4">
      <div class="flex justify-between text-[11px] text-slate-400">
        <span>${t('stats.goal')}</span>
        <span dir="ltr">${formatValue(value)} / ${formatValue(GOAL_VALUE)}</span>
      </div>
      <div class="mt-1 h-2 overflow-hidden rounded-full bg-slate-800">
        <div class="h-full rounded-full bg-gradient-to-r from-gold-500 to-gold-300 transition-all" style="width:${goalPct}%"></div>
      </div>
      <p class="mt-1 text-[11px] text-slate-500">${t('stats.goalHint')}</p>
    </div>
  </section>`;
}

function boostIndicator(state) {
  const active = isScoreBoostActive(state);
  const rem = active ? state.boosts.scoreBoostUntil - Date.now() : 0;
  return `
  <div id="boost" class="${active ? '' : 'hidden'} flex items-center justify-between rounded-xl border border-gold-500/40 bg-gold-500/10 px-3 py-2 text-sm" dir="ltr">
    <span class="font-semibold text-gold-300">⚡ ${t('boost.active')}</span>
    <span id="boost-countdown" class="text-[11px] text-slate-400">${t('boost.endsIn')} ${formatDuration(rem)}</span>
  </div>`;
}

function storeCard(item) {
  const value = piToValue(item.piPrice);
  return `
  <div class="card">
    <div class="flex items-start justify-between gap-2">
      <div>
        <h3 class="text-sm font-bold">${t(`store.${item.id}.name`)}</h3>
        <p class="text-xs text-slate-400">${t(`store.${item.id}.desc`)}</p>
        <p class="mt-1 text-[11px] text-gold-400" dir="ltr">
          ${formatPi(item.piPrice)} Pi
          <span class="text-slate-500">≈ ${formatValue(value)}</span>
        </p>
      </div>
      <button data-action="buyStore" data-id="${item.id}" class="btn-gold shrink-0">${t('store.buy')}</button>
    </div>
  </div>`;
}

function storeSection() {
  return `
  <section>
    <div class="mb-2 flex items-baseline justify-between">
      <h2 class="text-lg font-extrabold">${t('store.title')}</h2>
      <span class="text-[11px] text-slate-500">${t('store.subtitle')}</span>
    </div>
    <div class="space-y-3">${STORE_ITEMS.map((item) => storeCard(item)).join('')}</div>
  </section>`;
}

function dailySection(state) {
  const daily = getDailyReward(state);
  const streakMult = getStreakMultiplier(state);
  return `
  <section class="card">
    <div class="flex items-center justify-between">
      <h2 class="text-base font-extrabold">${t('daily.title')}</h2>
      <span class="rounded-full bg-neon-500/15 px-2 py-0.5 text-[11px] text-neon-300">🔥 ${state.streak.count} ${t('daily.streak')}</span>
    </div>
    <div class="mt-3 grid grid-cols-3 gap-2 text-center text-[11px]">
      <div class="rounded-lg bg-slate-800/60 p-2">
        <p class="text-slate-400">${t('daily.reward')}</p>
        <p class="mt-1 text-sm font-bold text-gold-400" dir="ltr">+${formatValue(daily)}</p>
      </div>
      <div class="rounded-lg bg-slate-800/60 p-2">
        <p class="text-slate-400">${t('welcome.streak')}</p>
        <p class="mt-1 text-sm font-bold text-neon-400" dir="ltr">×${streakMult.toFixed(2)}</p>
      </div>
      <div class="rounded-lg bg-slate-800/60 p-2">
        <p class="text-slate-400">${t('daily.shield')}</p>
        <p class="mt-1 text-sm font-bold text-slate-200">🛡️ ${state.streak.shield}</p>
      </div>
    </div>
  </section>`;
}

function leaderboardRow(row) {
  const cls = row.isYou ? 'border-neon-500 bg-neon-500/10' : 'border-slate-800';
  const name = row.isYou ? `${row.name} (${t('leaderboard.you')})` : row.name;
  return `
  <div class="flex items-center justify-between rounded-lg border px-3 py-2 ${cls}">
    <div class="flex items-center gap-2">
      <span class="rank-badge">${row.rank}</span>
      <span class="text-sm">${escapeHtml(name)}</span>
    </div>
    <span class="text-sm font-semibold text-gold-400" dir="ltr">${formatValue(row.value)}</span>
  </div>`;
}

function leaderboardSection(state, user) {
  const rows = getLeaderboard(state, user ? user.username : 'You');
  return `
  <section>
    <div class="mb-2 flex items-baseline justify-between">
      <h2 class="text-lg font-extrabold">${t('leaderboard.title')}</h2>
      <span class="text-[11px] text-slate-500">${t('leaderboard.subtitle')}</span>
    </div>
    <div class="space-y-1.5">${rows.map(leaderboardRow).join('')}</div>
  </section>`;
}

function footer() {
  return `
  <footer class="pt-2 text-center text-[11px] text-slate-600">
    <p dir="ltr">${t('footer.note')}</p>
    <p class="mt-1" dir="ltr">© 2026 314000.pi</p>
  </footer>`;
}

function welcomeModal(welcome) {
  if (!welcome || welcome.daily <= 0) return '';
  return `
  <div class="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-6 backdrop-blur-sm">
    <div class="card w-full max-w-sm p-6 text-center">
      <div class="mb-3 text-4xl">🏙️</div>
      <h2 class="mb-2 text-xl font-extrabold">${t('welcome.back')}</h2>
      <p class="text-sm text-slate-300">${t('welcome.daily')}: <b class="text-neon-400" dir="ltr">+${formatValue(welcome.daily)}</b></p>
      <button data-action="collect" class="btn-gold pulse-ring mt-4 w-full">${t('welcome.collect')}</button>
    </div>
  </div>`;
}

function goalBanner() {
  return `
  <div class="rounded-xl border border-gold-500/60 bg-gold-500/15 px-4 py-3 text-center shadow-gold">
    <span class="text-lg">👑</span>
    <p class="glow-gold text-sm font-extrabold text-gold-300">${t('goal.built')}</p>
  </div>`;
}

function template(ctx) {
  const { state, user, welcome } = ctx;
  const reached = state.value >= GOAL_VALUE;
  return `
  <div class="min-h-screen bg-night-950 text-slate-100">
    <div class="pointer-events-none fixed inset-0 overflow-hidden">
      <div class="absolute -top-24 -left-24 h-72 w-72 rounded-full bg-neon-500/20 blur-3xl"></div>
      <div class="absolute top-40 -right-24 h-72 w-72 rounded-full bg-gold-500/15 blur-3xl"></div>
    </div>

    <div class="relative mx-auto flex max-w-md flex-col gap-4 px-4 py-4 pb-24">
      ${header(ctx)}
      ${reached ? goalBanner() : ''}
      ${statsCard(ctx)}
      ${gridSection(state)}
      ${boostIndicator(state)}
      ${storeSection()}
      ${dailySection(state)}
      ${leaderboardSection(state, user)}
      ${footer()}
    </div>

    ${welcomeModal(welcome)}
  </div>`;
}

/* ------------------------------ الدوال المُصدَّرة ------------------------------ */

export function renderApp(root, ctx) {
  root.innerHTML = template(ctx);
}

/** تحديث عدّاد مضاعف النقاط 2× (يُستدعى كل ثانية) */
export function refreshBoost(state) {
  const boost = document.getElementById('boost');
  const active = isScoreBoostActive(state);
  if (boost) boost.classList.toggle('hidden', !active);
  const cd = document.getElementById('boost-countdown');
  if (cd && active) {
    cd.textContent = `${t('boost.endsIn')} ${formatDuration(state.boosts.scoreBoostUntil - Date.now())}`;
  }
}

/* ------------------------------ مؤثرات بصرية (VFX) ------------------------------ */

export function shakeGrid() {
  const el = document.getElementById('grid');
  if (!el) return;
  el.classList.remove('grid-shake');
  void el.offsetWidth; // إعادة تشغيل الحركة
  el.classList.add('grid-shake');
  setTimeout(() => el.classList.remove('grid-shake'), 400);
}

export function flashGrid(strength = 'light') {
  const wrap = document.getElementById('grid-wrap');
  if (!wrap) return;
  const el = document.createElement('div');
  el.className = 'grid-flash' + (strength === 'big' ? ' grid-flash-big' : '');
  wrap.appendChild(el);
  setTimeout(() => el.remove(), 450);
}

export function rippleWave() {
  const wrap = document.getElementById('grid-wrap');
  if (!wrap) return;
  const el = document.createElement('div');
  el.className = 'ripple-ring';
  wrap.appendChild(el);
  setTimeout(() => el.remove(), 650);
}

export function showComboBadge(level) {
  const wrap = document.getElementById('grid-wrap');
  if (!wrap) return;
  const el = document.createElement('div');
  el.className = 'combo-badge';
  el.textContent = t('combo.badge', { n: level });
  wrap.appendChild(el);
  setTimeout(() => el.remove(), 950);
}

/** رقم طافٍ عند الكسب */
export function spawnFloat(container, text) {
  if (!container) return;
  const el = document.createElement('span');
  el.className = 'float-num glow-gold text-2xl font-black text-gold-300';
  el.textContent = text;
  el.style.left = '50%';
  el.style.top = '30%';
  el.style.transform = 'translateX(-50%)';
  container.appendChild(el);
  setTimeout(() => el.remove(), 1000);
}

/** إشعار قصير (Toast) */
export function showToast(message) {
  let toast = document.getElementById('toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'toast';
    toast.className =
      'fixed bottom-6 left-1/2 z-[70] -translate-x-1/2 rounded-full border border-gold-500/50 bg-night-800 px-4 py-2 text-sm text-gold-300 shadow-gold transition-opacity duration-300';
    toast.style.opacity = '0';
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.style.opacity = '1';
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => {
    toast.style.opacity = '0';
  }, 2000);
}

/** الاحتفال باكتمال الهدف (مرة واحدة) */
export function showGoalCelebration(root) {
  const overlay = document.createElement('div');
  overlay.className = 'fixed inset-0 z-[60] flex items-center justify-center bg-black/90 p-6 backdrop-blur';
  overlay.innerHTML = `
    <div class="card w-full max-w-sm border-gold-500 p-8 text-center shadow-gold-lg">
      <div class="mb-4 text-6xl">👑</div>
      <h2 class="glow-gold text-2xl font-black text-gold-400">${t('goal.built')}</h2>
      <p class="mt-2 text-sm text-slate-300">${t('stats.goalHint')}</p>
      <button class="btn-gold mt-6 w-full">${t('welcome.collect')}</button>
    </div>`;
  overlay.querySelector('button').addEventListener('click', () => overlay.remove());
  root.appendChild(overlay);
}

/** ربط الأحداث: أزرار + تفاعل الشبكة (سحب/نقر) عبر التفويض */
export function initUI(container, handlers) {
  container.addEventListener('click', (e) => {
    const el = e.target.closest('[data-action]');
    if (!el || !container.contains(el)) return;
    // القوائم المنسدلة (select) تُعالج عبر حدث change فقط، وليس click
    if (el.tagName === 'SELECT') return;
    const action = el.dataset.action;
    if (handlers[action]) handlers[action](el.dataset.id, e);
  });

  container.addEventListener('change', (e) => {
    const el = e.target.closest('[data-action]');
    if (!el || !container.contains(el)) return;
    if (handlers[el.dataset.action]) handlers[el.dataset.action](el.value, e);
  });

  // --- تفاعل الشبكة (سحب / نقر) ---
  let sel = null; // {r, c}
  let start = null;

  const tileEl = (r, c) => container.querySelector(`[data-tile][data-r="${r}"][data-c="${c}"]`);

  const clearSel = () => {
    if (sel) {
      const el = tileEl(sel.r, sel.c);
      if (el) el.classList.remove('tile-selected');
      sel = null;
    }
  };

  const setSel = (r, c) => {
    clearSel();
    if (r == null) return;
    sel = { r, c };
    const el = tileEl(r, c);
    if (el) el.classList.add('tile-selected');
  };

  container.addEventListener('pointerdown', (e) => {
    const el = e.target.closest('[data-tile]');
    if (!el) return;
    start = { r: +el.dataset.r, c: +el.dataset.c, x: e.clientX, y: e.clientY };
  });

  container.addEventListener('pointerup', (e) => {
    if (!start) return;
    const s = start;
    start = null;

    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    const dist = Math.max(Math.abs(dx), Math.abs(dy));
    const el = e.target.closest('[data-tile]');
    const er = el ? +el.dataset.r : s.r;
    const ec = el ? +el.dataset.c : s.c;

    let dr = 0;
    let dc = 0;
    if (dist > 16) {
      if (Math.abs(dx) > Math.abs(dy)) dc = dx > 0 ? 1 : -1;
      else dr = dy > 0 ? 1 : -1;
    }

    // سحب -> تبديل باتجاه الحركة
    if (dr !== 0 || dc !== 0) {
      clearSel();
      if (handlers.swap) handlers.swap(s.r, s.c, s.r + dr, s.c + dc);
      return;
    }

    // نقر
    if (!el) {
      clearSel();
      return;
    }
    // النقر على نفس الخلية المحددة -> إلغاء التحديد
    if (sel && sel.r === er && sel.c === ec) {
      setSel(null);
      return;
    }
    // إذا كانت هناك خلية محددة سابقاً ومجاورة -> تبديل بينهما (نقر-نقر)
    if (sel && Math.abs(sel.r - er) + Math.abs(sel.c - ec) === 1) {
      const from = { r: sel.r, c: sel.c };
      clearSel();
      if (handlers.swap) handlers.swap(from.r, from.c, er, ec);
      return;
    }
    // خلاف ذلك: تحديد الخلية الحالية
    setSel(er, ec);
  });
}



