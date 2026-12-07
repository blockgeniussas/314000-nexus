/**
 * src/services/soundAndEffects.js
 * نظام مؤثرات صوتية برمجي بالكامل عبر Web Audio API (بدون أي ملفات صوتية خارجية).
 *
 * - زر كتم/تشغيل محفوظ في localStorage.
 * - يُفعَّل AudioContext تلقائياً عند أول نقرة/لمسة من المستخدم (unlockAudio).
 */
const MUTE_KEY = 'city314000_sound_muted';

let ctx = null;
let masterGain = null;
let noiseBuffer = null;

/* ------------------------------ إدارة الكتم ------------------------------ */

export function soundIsMuted() {
  try {
    return localStorage.getItem(MUTE_KEY) === '1';
  } catch (e) {
    return false;
  }
}

export function setSoundMuted(muted) {
  try {
    localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
  } catch (e) {
    /* ignore */
  }
}

export function toggleSoundMuted() {
  const muted = !soundIsMuted();
  setSoundMuted(muted);
  return muted;
}

/* ------------------------------ تهيئة AudioContext ------------------------------ */

function ensureContext() {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    masterGain = ctx.createGain();
    masterGain.gain.value = 0.7;

    // ضاغط ديناميكي لتوحيد الجهورة ومنع التشويش عند تعدد الأصوات المتزامنة
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.knee.value = 22;
    comp.ratio.value = 6;
    comp.attack.value = 0.003;
    comp.release.value = 0.25;

    masterGain.connect(comp);
    comp.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  return ctx;
}

/** يُستدعى عند أول تفاعل من المستخدم لفتح الصوت */
export function unlockAudio() {
  const c = ensureContext();
  if (c && c.state === 'suspended') return c.resume().catch(() => {});
  return Promise.resolve();
}

function getNoiseBuffer() {
  if (noiseBuffer) return noiseBuffer;
  const c = ctx;
  const length = Math.floor(c.sampleRate * 1);
  const buf = c.createBuffer(1, length, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  noiseBuffer = buf;
  return buf;
}

/* ------------------------------ الأصوات ------------------------------ */

/** مطابقة 3: صوت عملات معدنية خفيف (Coin clink) */
export function playCoin() {
  const c = ensureContext();
  if (!c || soundIsMuted()) return;
  const t = c.currentTime;
  const freqs = [1046.5, 1568]; // C6، G6
  freqs.forEach((f, i) => {
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = 'sine';
    osc.frequency.value = f;
    const st = t + i * 0.06;
    g.gain.setValueAtTime(0.0001, st);
    g.gain.exponentialRampToValueAtTime(0.35, st + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, st + 0.28);
    osc.connect(g).connect(masterGain);
    osc.start(st);
    osc.stop(st + 0.3);
  });
}

/** مطابقة 4: انفجار طاقة (تردد منخفض + موجة ضغط) */
export function playExplosion() {
  const c = ensureContext();
  if (!c || soundIsMuted()) return;
  const t = c.currentTime;

  // موجة ضغط (Noise عبر Lowpass)
  const noise = c.createBufferSource();
  noise.buffer = getNoiseBuffer();
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(3000, t);
  lp.frequency.exponentialRampToValueAtTime(200, t + 0.4);
  const ng = c.createGain();
  ng.gain.setValueAtTime(0.5, t);
  ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
  noise.connect(lp).connect(ng).connect(masterGain);
  noise.start(t);
  noise.stop(t + 0.45);

  // Boom منخفض التردد
  const osc = c.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(220, t);
  osc.frequency.exponentialRampToValueAtTime(45, t + 0.4);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.6, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
  osc.connect(g).connect(masterGain);
  osc.start(t);
  osc.stop(t + 0.55);
}

/** مطابقة 5+ أو سلسلة Combo: انفجار أقوى مع تصاعد نغمي مميز */
export function playBigExplosion(combo = 1) {
  const c = ensureContext();
  if (!c || soundIsMuted()) return;
  const t = c.currentTime;

  // تصاعد نغمي (Pitch rise) يتدرج مع حجم الـ Combo
  const rise = c.createOscillator();
  rise.type = 'sawtooth';
  rise.frequency.setValueAtTime(120, t);
  rise.frequency.exponentialRampToValueAtTime(500 + Math.min(combo, 8) * 90, t + 0.25);
  const rlp = c.createBiquadFilter();
  rlp.type = 'lowpass';
  rlp.frequency.value = 1800;
  const rg = c.createGain();
  rg.gain.setValueAtTime(0.0001, t);
  rg.gain.exponentialRampToValueAtTime(0.22, t + 0.02);
  rg.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
  rise.connect(rlp).connect(rg).connect(masterGain);
  rise.start(t);
  rise.stop(t + 0.35);

  // Boom عميق
  const osc = c.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(180, t + 0.05);
  osc.frequency.exponentialRampToValueAtTime(32, t + 0.65);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t + 0.05);
  g.gain.exponentialRampToValueAtTime(0.8, t + 0.07);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.72);
  osc.connect(g).connect(masterGain);
  osc.start(t + 0.05);
  osc.stop(t + 0.75);

  // موجة ضغط أوسع
  const noise = c.createBufferSource();
  noise.buffer = getNoiseBuffer();
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(4000, t + 0.05);
  lp.frequency.exponentialRampToValueAtTime(140, t + 0.6);
  const ng = c.createGain();
  ng.gain.setValueAtTime(0.55, t + 0.05);
  ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.62);
  noise.connect(lp).connect(ng).connect(masterGain);
  noise.start(t + 0.05);
  noise.stop(t + 0.65);
}

/** سلسلة Combo متتالية: نغمات تصاعدية سريعة */
export function playCombo(level) {
  const c = ensureContext();
  if (!c || soundIsMuted()) return;
  const t = c.currentTime;
  const steps = Math.min(Math.max(level, 2), 8);
  const scale = [0, 2, 4, 7, 9, 12, 14, 16];
  const base = 523.25; // C5
  for (let i = 0; i < steps; i++) {
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = 'triangle';
    osc.frequency.value = base * Math.pow(2, scale[i] / 12);
    const st = t + i * 0.06;
    g.gain.setValueAtTime(0.0001, st);
    g.gain.exponentialRampToValueAtTime(0.28, st + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, st + 0.2);
    osc.connect(g).connect(masterGain);
    osc.start(st);
    osc.stop(st + 0.22);
  }
}

/** صوت ترقية/شراء/مكافأة (نغمة تصاعدية قصيرة) */
export function playPowerUp() {
  const c = ensureContext();
  if (!c || soundIsMuted()) return;
  const t = c.currentTime;
  const freqs = [523.25, 659.25, 783.99, 1046.5]; // C E G C
  freqs.forEach((f, i) => {
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = 'triangle';
    osc.frequency.value = f;
    const st = t + i * 0.08;
    g.gain.setValueAtTime(0.0001, st);
    g.gain.exponentialRampToValueAtTime(0.3, st + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, st + 0.26);
    osc.connect(g).connect(masterGain);
    osc.start(st);
    osc.stop(st + 0.3);
  });
}

