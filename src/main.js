/**
 * src/main.js
 * نقطة الدخول — إعداد لعبة "314000 Nexus" وربط الوحدات والمؤثرات.
 */
import './style.css';
import { PiBridge } from './services/piBridge.js';
import { getLang, setLang, t } from './i18n/translations.js';
import * as game from './engine/gameLoop.js';
import * as sfx from './services/soundAndEffects.js';
import {
  initUI,
  renderApp,
  refreshBoost,
  spawnFloat,
  showToast,
  showGoalCelebration,
  formatValue,
  shakeGrid,
  flashGrid,
  rippleWave,
  showComboBadge,
} from './ui/render.js';

const root = document.getElementById('app');

// تهيئة اللغة المحفوظة (الافتراضية en) مع ضبط الاتجاه RTL/LTR
setLang(getLang());

let state = null;
let pendingDaily = 0;
let user = null;
let celebrated = false;

function fullRender() {
  renderApp(root, {
    state,
    user,
    welcome: pendingDaily > 0 ? { daily: pendingDaily } : null,
  });
}

/** تشغيل المؤثرات الصوتية والبصرية حسب حجم المطابقة وسلسلة الدمج */
function triggerFx(res) {
  const fx = res.fx || { maxMatchLength: 3, combo: 1, specials: 0 };

  // صوتي
  if (fx.combo >= 2 || fx.maxMatchLength >= 5) {
    sfx.playBigExplosion(fx.combo);
    if (fx.combo >= 2) sfx.playCombo(fx.combo);
  } else if (fx.maxMatchLength === 4) {
    sfx.playExplosion();
  } else {
    sfx.playCoin();
  }

  // بصري
  shakeGrid();
  flashGrid(fx.maxMatchLength >= 4 ? 'big' : 'light');
  if (fx.maxMatchLength >= 4) rippleWave();
  if (fx.combo >= 2 || fx.maxMatchLength >= 5) {
    showComboBadge(fx.combo >= 2 ? fx.combo : 5);
  }
  spawnFloat(document.getElementById('grid-wrap'), '+' + formatValue(res.score));
}

function checkGoal() {
  if (!state || celebrated) return;
  if (game.hasReachedGoal(state)) {
    celebrated = true;
    showGoalCelebration(root);
  }
}

const handlers = {
  setLang(code) {
    setLang(code);
    fullRender();
  },

  toggleSound() {
    const muted = sfx.toggleSoundMuted();
    fullRender();
    if (!muted) sfx.unlockAudio();
    showToast(muted ? t('sound.off') : t('sound.on'));
  },

  swap(r1, c1, r2, c2) {
    if (!state) return;
    const res = game.swapTiles(state, r1, c1, r2, c2);
    if (!res.valid) {
      if (res.reason === 'noMatch') showToast(t('toast.invalid'));
      return;
    }
    fullRender();
    triggerFx(res);
    if (res.reshuffled) showToast(t('toast.reshuffled'));
    checkGoal();
  },

  newRound() {
    if (!state) return;
    game.newRound(state);
    fullRender();
  },

  async buyStore(id) {
    if (!state) return;
    try {
      const res = await game.purchaseStoreItem(state, id);
      if (res.ok) {
        sfx.playPowerUp();
        showToast('✓ ' + t('toast.purchased'));
        fullRender();
      } else {
        showToast(t('toast.error') + (res.reason ? ': ' + res.reason : ''));
      }
    } catch (err) {
      console.error('[buyStore] error:', err);
      showToast('Error: ' + (err.message || err));
    }
  },

  collect() {
    if (!state) return;
    game.collectDaily(state, pendingDaily);
    pendingDaily = 0;
    sfx.playPowerUp();
    fullRender();
    showToast('✓ ' + t('welcome.collect'));
  },
};

async function bootstrap() {
  // عرض اللعبة فوراً دون انتظار توثيق Pi
  // (كان التوثيق يعلّق الصفحة 60 ثانية خارج متصفح Pi بسبب مهلة Pi SDK)
  const loaded = game.loadGame();
  state = loaded.state;
  pendingDaily = loaded.pendingDaily;

  initUI(root, handlers);
  fullRender();

  // توثيق Pi في الخلفية ثم تحديث الواجهة عند اكتماله
  PiBridge.init().then((u) => {
    user = u;
    fullRender();
  });

  // تفعيل الصوت عند أول تفاعل من المستخدم (نقرة/لمسة/مفتاح)
  // نضيف touchstart/touchend/click لضمان فتح الصوت على متصفحات الجوال وPi Browser
  const unlock = () => {
    sfx.unlockAudio();
    window.removeEventListener('pointerdown', unlock);
    window.removeEventListener('touchstart', unlock);
    window.removeEventListener('touchend', unlock);
    window.removeEventListener('click', unlock);
    window.removeEventListener('keydown', unlock);
  };
  window.addEventListener('pointerdown', unlock);
  window.addEventListener('touchstart', unlock);
  window.addEventListener('touchend', unlock);
  window.addEventListener('click', unlock);
  window.addEventListener('keydown', unlock);

  // تحديث عدّاد مضاعف النقاط 2× كل ثانية
  setInterval(() => {
    if (state) refreshBoost(state);
  }, 1000);

  // حفظ دوري تلقائي
  setInterval(() => {
    if (state) game.saveNow(state);
  }, 10000);

  // حفظ عند إغلاق/إخفاء الصفحة
  window.addEventListener('beforeunload', () => {
    if (state) game.saveNow(state);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && state) game.saveNow(state);
  });
}

bootstrap();
