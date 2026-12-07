/**
 * src/config/economy.js
 * الثوابت الحسابية لمعيار 314,159 واقتصاد لعبة "314000 Nexus" (Match-3).
 *
 * القاعدة الذهبية:
 *   1 Pi = 314,159 وحدة قيمة داخل اللعبة (CONSENSUS_RATE)
 *   أصغر جزء مسموح = 0.0000001 Pi = 0.0314159 وحدة قيمة
 *   ولتسهيل القراءة نعرضها كـ "31.4159 Micro-Units"
 *   (وحدة القيمة الواحدة = 1000 وحدة دقيقة / Micro-Unit)
 */

// 1 Pi = 314,159 وحدة قيمة داخل اللعبة
export const CONSENSUS_RATE = 314159;

// أصغر مبلغ Pi يمكن دفعه/استخدامه
export const MIN_PI_AMOUNT = 0.0000001;

// معامل العرض: وحدة قيمة واحدة = 1000 وحدة دقيقة (Micro-Unit)
export const MICRO_UNITS_PER_VALUE = 1000;

// الهدف التراكمي: إكمال القلعة السيادية 314000
export const GOAL_VALUE = 314000;
export const GOAL_MICRO_UNITS = GOAL_VALUE * MICRO_UNITS_PER_VALUE;

/* ------------------------------ دوال التحويل ------------------------------ */
export const piToValue = (pi) => pi * CONSENSUS_RATE;
export const valueToMicroUnits = (value) => value * MICRO_UNITS_PER_VALUE;
export const microUnitsToValue = (mu) => mu / MICRO_UNITS_PER_VALUE;
export const piToMicroUnits = (pi) => piToValue(pi) * MICRO_UNITS_PER_VALUE;

/* ------------------------------ إعدادات شبكة المطابقة ------------------------------ */
export const GRID_ROWS = 6;
export const GRID_COLS = 6;
export const TILE_TYPE_COUNT = 6; // عدد رموز الطاقة
export const MOVES_PER_ROUND = 20; // عدد الحركات لكل جولة

/* ------------------------------ قواعد النقاط ------------------------------ */
export const MATCH_BASE_VALUE_PER_TILE = 5; // قيمة أساسية لكل قطعة مُطابقة
export const COMBO_STEP_MULTIPLIER = 0.5; // +50% لكل سلسلة تفاعل متتالية (Combo)
export const LINE_BLAST_BONUS = 20; // مكافأة تفجير الصف/العمود (مطابقة 4)
export const NEXUS_BOMB_BONUS = 60; // مكافأة قنبلة 3×3 (مطابقة 5+)
export const SCORE_BOOST_MULTIPLIER = 2; // مضاعف النقاط 2×

/* ------------------------------ المكافأة اليومية والسلسلة ------------------------------ */
export const BASE_DAILY_REWARD = 50;
export const STREAK_MULTIPLIER_STEP = 0.25; // +25% لكل يوم متتالٍ
export const MAX_STREAK_MULTIPLIER = 5; // سقف مضاعف السلسلة

/* ------------------------------ المتجر المصغّر ------------------------------ */
// عند الدفع تُضاف قيمة الـ Pi المدفوعة فوراً بسعر الإجماع (piToValue) إضافة إلى المكافأة.
export const STORE_ITEMS = [
  {
    id: 'energyBoost', // شحنة طاقة سريعة: +5 حركات
    piPrice: 0.0000001,
    kind: 'moves',
    value: 5,
    durationMs: 0,
  },
  {
    id: 'devPack', // حزمة تطوير أساسية: +15 حركة
    piPrice: 0.000001,
    kind: 'moves',
    value: 15,
    durationMs: 0,
  },
  {
    id: 'streakShield', // درع حماية سلسلة الأيام
    piPrice: 0.00001,
    kind: 'shield',
    value: 1,
    durationMs: 0,
  },
  {
    id: 'scoreBoost', // مضاعف نقاط 2x لمدة ساعتين
    piPrice: 0.0001,
    kind: 'boost',
    value: 2,
    durationMs: 2 * 60 * 60 * 1000,
  },
];

export function getStoreItem(id) {
  return STORE_ITEMS.find((i) => i.id === id);
}
