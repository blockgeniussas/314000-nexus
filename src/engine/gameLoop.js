/**
 * src/engine/gameLoop.js
 * محرك لعبة المطابقة "314000 Nexus" (Match-3):
 * الشبكة، التبديل، اكتشاف المطابقات، القطع الخاصة، السلاسل المتتالية (Combos)،
 * الجولات المحدودة الحركات، الحفظ، الـ Daily Streak، ولوحة المتصدرين.
 */
import {
  GRID_ROWS,
  GRID_COLS,
  TILE_TYPE_COUNT,
  MOVES_PER_ROUND,
  MATCH_BASE_VALUE_PER_TILE,
  COMBO_STEP_MULTIPLIER,
  LINE_BLAST_BONUS,
  NEXUS_BOMB_BONUS,
  SCORE_BOOST_MULTIPLIER,
  BASE_DAILY_REWARD,
  STREAK_MULTIPLIER_STEP,
  MAX_STREAK_MULTIPLIER,
  GOAL_VALUE,
  piToValue,
  getStoreItem,
} from '../config/economy.js';
import { PiBridge } from '../services/piBridge.js';

const SAVE_KEY = 'city314000_save_v2';

// قائمة وهمية للوحة المتصدرين (تُستبدل لاحقاً ببيانات حقيقية من خادم Pi)
const MOCK_LEADERBOARD = [
  { name: 'PiSovereign', value: 313820 },
  { name: 'NodeMaster', value: 312470 },
  { name: 'CitadelBuilder', value: 298900 },
  { name: 'ConsensusQueen', value: 275410 },
  { name: 'MicroTrader', value: 240000 },
  { name: 'KycChampion', value: 198000 },
  { name: 'GoldenPioneer', value: 156000 },
  { name: 'DataVoyager', value: 94000 },
  { name: 'EnergyRider', value: 41000 },
];

function defaultState() {
  return {
    version: 2,
    value: 0,
    totalEarned: 0,
    grid: [],
    movesLeft: MOVES_PER_ROUND,
    round: 1,
    roundScore: 0,
    lastCombo: 0,
    bestCombo: 0,
    streak: { count: 0, lastDay: null, shield: 0 },
    boosts: { scoreBoostUntil: 0 },
    transactions: [],
    lastSeen: Date.now(),
  };
}

function dayString(ts) {
  const d = new Date(ts);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${dd}`;
}

/* ------------------------------ أدوات الشبكة ------------------------------ */

function randomTile() {
  return { type: Math.floor(Math.random() * TILE_TYPE_COUNT), special: null };
}

function emptyGrid() {
  return Array.from({ length: GRID_ROWS }, () => Array(GRID_COLS).fill(null));
}

const key = (c) => `${c.r},${c.c}`;

function unkey(k) {
  const [r, c] = k.split(',').map(Number);
  return { r, c };
}

/* ------------------------------ دوال مشتقة ------------------------------ */

export function isScoreBoostActive(state) {
  return Date.now() < state.boosts.scoreBoostUntil;
}

export function getScoreMultiplier(state) {
  return isScoreBoostActive(state) ? SCORE_BOOST_MULTIPLIER : 1;
}

export function getStreakMultiplier(state) {
  return Math.min(1 + (state.streak.count - 1) * STREAK_MULTIPLIER_STEP, MAX_STREAK_MULTIPLIER);
}

export function getDailyReward(state) {
  return Math.floor(BASE_DAILY_REWARD * getStreakMultiplier(state));
}

export function hasReachedGoal(state) {
  return state.value >= GOAL_VALUE;
}

/* ------------------------------ اكتشاف المطابقات ------------------------------ */

function findMatches(grid) {
  const matches = [];
  const R = grid.length;
  const C = grid[0].length;

  // أفقياً
  for (let r = 0; r < R; r++) {
    let c = 0;
    while (c < C) {
      if (!grid[r][c]) {
        c++;
        continue;
      }
      const type = grid[r][c].type;
      const cells = [{ r, c }];
      let c2 = c + 1;
      while (c2 < C && grid[r][c2] && grid[r][c2].type === type) {
        cells.push({ r, c: c2 });
        c2++;
      }
      if (cells.length >= 3) matches.push({ cells, length: cells.length });
      c = c2;
    }
  }

  // رأسياً
  for (let c = 0; c < C; c++) {
    let r = 0;
    while (r < R) {
      if (!grid[r][c]) {
        r++;
        continue;
      }
      const type = grid[r][c].type;
      const cells = [{ r, c }];
      let r2 = r + 1;
      while (r2 < R && grid[r2][c] && grid[r2][c].type === type) {
        cells.push({ r: r2, c });
        r2++;
      }
      if (cells.length >= 3) matches.push({ cells, length: cells.length });
      r = r2;
    }
  }

  return matches;
}

/* ------------------------------ القطع الخاصة ------------------------------ */

// مطابقة 4 -> خط (صف + عمود)، مطابقة 5+ -> قنبلة 3×3
function effectTargets(cell, power) {
  const targets = [];
  if (power === 4) {
    for (let c = 0; c < GRID_COLS; c++) if (c !== cell.c) targets.push({ r: cell.r, c });
    for (let r = 0; r < GRID_ROWS; r++) if (r !== cell.r) targets.push({ r, c: cell.c });
  } else if (power === 5) {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const r = cell.r + dr;
        const c = cell.c + dc;
        if (r >= 0 && r < GRID_ROWS && c >= 0 && c < GRID_COLS) targets.push({ r, c });
      }
    }
  }
  return targets;
}

function pickSpawnCell(match, hint) {
  if (hint && match.cells.some((c) => c.r === hint.r && c.c === hint.c)) return hint;
  return match.cells[Math.floor(match.cells.length / 2)];
}

/* ------------------------------ الجاذبية والتعبئة ------------------------------ */

function applyGravity(grid) {
  const R = grid.length;
  const C = grid[0].length;
  for (let c = 0; c < C; c++) {
    const column = [];
    for (let r = R - 1; r >= 0; r--) {
      if (grid[r][c]) column.push(grid[r][c]);
    }
    let idx = 0;
    for (let r = R - 1; r >= 0; r--) {
      if (idx < column.length) grid[r][c] = column[idx++];
      else grid[r][c] = randomTile();
    }
  }
}

// إزالة المطابقات وإعادة التعبئة حتى الاستقرار (بدون نقاط/بدون قطع خاصة)
function stabilizeGrid(grid) {
  let guard = 0;
  while (guard++ < 100) {
    const matches = findMatches(grid);
    if (matches.length === 0) break;
    const toRemove = new Set();
    matches.forEach((m) => m.cells.forEach((c) => toRemove.add(key(c))));
    toRemove.forEach((k) => {
      const c = unkey(k);
      grid[c.r][c.c] = null;
    });
    applyGravity(grid);
  }
}

// هل توجد حركة صالحة واحدة على الأقل؟
function hasAnyMove(grid) {
  const R = grid.length;
  const C = grid[0].length;
  const trySwap = (r1, c1, r2, c2) => {
    [grid[r1][c1], grid[r2][c2]] = [grid[r2][c2], grid[r1][c1]];
    const found = findMatches(grid).length > 0;
    [grid[r1][c1], grid[r2][c2]] = [grid[r2][c2], grid[r1][c1]];
    return found;
  };
  for (let r = 0; r < R; r++) {
    for (let c = 0; c < C; c++) {
      if (c + 1 < C && trySwap(r, c, r, c + 1)) return true;
      if (r + 1 < R && trySwap(r, c, r + 1, c)) return true;
    }
  }
  return false;
}

function initGrid() {
  let grid;
  let guard = 0;
  do {
    grid = emptyGrid();
    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        grid[r][c] = randomTile();
      }
    }
    stabilizeGrid(grid);
  } while (!hasAnyMove(grid) && guard++ < 50);
  return grid;
}

/* ------------------------------ حل المطابقات (مع السلاسل) ------------------------------ */

function resolveStep(grid, stepIndex, hint) {
  const matches = findMatches(grid);
  if (matches.length === 0) return null;

  const toRemove = new Set();
  const specialsToSpawn = [];
  let maxLen = 0;

  for (const m of matches) {
    if (m.length > maxLen) maxLen = m.length;
    m.cells.forEach((c) => toRemove.add(key(c)));
    if (m.length >= 4) {
      const spawn = pickSpawnCell(m, hint);
      specialsToSpawn.push({ r: spawn.r, c: spawn.c, power: m.length >= 5 ? 5 : 4 });
    }
  }

  // توسيع تأثير القطع الخاصة التي تُزال الآن
  const triggered = new Set();
  let specialBonus = 0;
  let changed = true;
  while (changed) {
    changed = false;
    const cells = [...toRemove].map(unkey);
    for (const cell of cells) {
      const tile = grid[cell.r][cell.c];
      if (tile && tile.special && !triggered.has(key(cell))) {
        triggered.add(key(cell));
        specialBonus += tile.special === 5 ? NEXUS_BOMB_BONUS : LINE_BLAST_BONUS;
        for (const t of effectTargets(cell, tile.special)) {
          const k = key(t);
          if (!toRemove.has(k)) {
            toRemove.add(k);
            changed = true;
          }
        }
      }
    }
  }

  // خلايا توليد القطع الخاصة تبقى (تُحوَّل بدلاً من الحذف)
  specialsToSpawn.forEach((s) => toRemove.delete(key(s)));

  // حذف القطع
  toRemove.forEach((k) => {
    const c = unkey(k);
    grid[c.r][c.c] = null;
  });

  // تحويل خلايا التوليد إلى قطع خاصة
  specialsToSpawn.forEach((s) => {
    const tile = grid[s.r][s.c];
    if (tile) tile.special = s.power;
  });

  applyGravity(grid);

  const comboMultiplier = 1 + stepIndex * COMBO_STEP_MULTIPLIER;
  const score = Math.floor(toRemove.size * MATCH_BASE_VALUE_PER_TILE * comboMultiplier + specialBonus);

  return { removed: toRemove.size, score, combo: stepIndex + 1, maxLen, specials: specialsToSpawn.length };
}

function resolve(state, grid, hint) {
  let totalScore = 0;
  let step = 0;
  let maxCombo = 0;
  let maxMatchLength = 0;
  let specialsCreated = 0;
  while (step < 50) {
    const res = resolveStep(grid, step, step === 0 ? hint : null);
    if (!res) break;
    totalScore += res.score;
    maxCombo = Math.max(maxCombo, res.combo);
    maxMatchLength = Math.max(maxMatchLength, res.maxLen);
    specialsCreated += res.specials;
    step++;
  }
  return { score: totalScore, combo: maxCombo, maxMatchLength, specials: specialsCreated };
}

/* ------------------------------ أفعال اللاعب ------------------------------ */

function isAdjacent(r1, c1, r2, c2) {
  return Math.abs(r1 - r2) + Math.abs(c1 - c2) === 1;
}

/** تبديل قطعتين متجاورتين وحل المطابقات الناتجة */
export function swapTiles(state, r1, c1, r2, c2) {
  if (!isAdjacent(r1, c1, r2, c2)) return { valid: false, reason: 'notAdjacent' };
  if (state.movesLeft <= 0) return { valid: false, reason: 'noMoves' };
  if (r1 < 0 || r2 < 0 || c1 < 0 || c2 < 0) return { valid: false, reason: 'outOfBounds' };
  if (r1 >= GRID_ROWS || r2 >= GRID_ROWS || c1 >= GRID_COLS || c2 >= GRID_COLS) {
    return { valid: false, reason: 'outOfBounds' };
  }

  const g = state.grid;
  // تبديل
  [g[r1][c1], g[r2][c2]] = [g[r2][c2], g[r1][c1]];

  // لا مطابقة -> إرجاع التبديل
  if (findMatches(g).length === 0) {
    [g[r1][c1], g[r2][c2]] = [g[r2][c2], g[r1][c1]];
    return { valid: false, reason: 'noMatch' };
  }

  // استهلاك حركة
  state.movesLeft -= 1;

  const { score, combo, maxMatchLength, specials } = resolve(state, g, { r: r2, c: c2 });
  const mult = getScoreMultiplier(state);
  const finalScore = Math.floor(score * mult);

  state.value += finalScore;
  state.totalEarned += finalScore;
  state.roundScore += finalScore;
  state.lastCombo = combo;
  state.bestCombo = Math.max(state.bestCombo, combo);

  // منع الجمود: إن لم تعد هناك أي حركة صالحة، أعد توليد الشبكة
  let reshuffled = false;
  if (!hasAnyMove(g)) {
    state.grid = initGrid();
    reshuffled = true;
  }

  saveGame(state);
  return { valid: true, score: finalScore, combo, movesLeft: state.movesLeft, reshuffled, fx: { maxMatchLength, combo, specials } };
}

/** بدء جولة جديدة (شبكة وحركات جديدة) */
export function newRound(state) {
  state.grid = initGrid();
  state.movesLeft = MOVES_PER_ROUND;
  state.round += 1;
  state.roundScore = 0;
  state.lastCombo = 0;
  saveGame(state);
  return state;
}

/* ------------------------------ حفظ/تحميل ------------------------------ */

function saveGame(state) {
  state.lastSeen = Date.now();
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch (e) {
    /* ignore */
  }
}

export function saveNow(state) {
  saveGame(state);
}

export function loadGame() {
  let state = defaultState();
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      state = {
        ...defaultState(),
        ...parsed,
        streak: { ...defaultState().streak, ...(parsed.streak || {}) },
        boosts: { ...defaultState().boosts, ...(parsed.boosts || {}) },
      };
    }
  } catch (e) {
    /* حفظ تالف -> بداية جديدة */
  }

  // إن لم توجد شبكة صالحة (أول تشغيل أو بيانات تالفة) أنشئ واحدة
  if (!Array.isArray(state.grid) || state.grid.length !== GRID_ROWS || !hasAnyMove(state.grid)) {
    state.grid = initGrid();
    state.movesLeft = MOVES_PER_ROUND;
  }

  const now = Date.now();
  const today = dayString(now);
  const yesterday = dayString(now - 86400000);
  let pendingDaily = 0;
  let isNewDay = false;

  // السلسلة اليومية + المكافأة اليومية
  if (state.streak.lastDay !== today) {
    isNewDay = true;
    if (state.streak.lastDay === yesterday) {
      state.streak.count += 1; // يوم متتالٍ
    } else if (state.streak.lastDay !== null && state.streak.shield > 0) {
      state.streak.shield -= 1; // الدرع حمى السلسلة
      state.streak.count += 1;
    } else {
      state.streak.count = 1; // سلسلة جديدة
    }
    state.streak.lastDay = today;
    pendingDaily = getDailyReward(state);
  }

  state.lastSeen = now;
  saveGame(state);

  return { state, pendingDaily, isNewDay };
}

/** استلام المكافأة اليومية المعلّقة */
export function collectDaily(state, amount) {
  state.value += amount;
  state.totalEarned += amount;
  saveGame(state);
  return amount;
}

/* ------------------------------ المتجر المصغّر ------------------------------ */

export async function purchaseStoreItem(state, itemId) {
  const item = getStoreItem(itemId);
  if (!item) return { ok: false, reason: 'unknown' };

  const payment = await PiBridge.purchase(item);
  if (!payment || payment.status !== 'completed') {
    return { ok: false, reason: 'cancelled' };
  }

  applyReward(state, item);
  state.transactions.push({
    id: item.id,
    piPrice: item.piPrice,
    at: Date.now(),
    txid: payment.txid || 'mock',
  });
  saveGame(state);
  return { ok: true, item };
}

function applyReward(state, item) {
  // اعتماد قيمة الـ Pi المدفوعة فوراً بسعر الإجماع (1 Pi = 314,159)
  const piCredit = piToValue(item.piPrice);
  state.value += piCredit;
  state.totalEarned += piCredit;

  switch (item.kind) {
    case 'moves':
      state.movesLeft += item.value;
      break;
    case 'shield':
      state.streak.shield += 1;
      break;
    case 'boost': {
      const now = Date.now();
      state.boosts.scoreBoostUntil = Math.max(state.boosts.scoreBoostUntil, now) + item.durationMs;
      break;
    }
    default:
      break;
  }
}

/* ------------------------------ لوحة المتصدرين ------------------------------ */

export function getLeaderboard(state, username) {
  const rows = [
    ...MOCK_LEADERBOARD,
    { name: username || 'You', value: Math.floor(state.value), isYou: true },
  ];
  rows.sort((a, b) => b.value - a.value);
  return rows.map((r, i) => ({ ...r, rank: i + 1 }));
}

export function resetGame() {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch (e) {
    /* ignore */
  }
  const s = defaultState();
  s.grid = initGrid();
  return s;
}



