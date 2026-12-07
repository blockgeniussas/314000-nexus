/**
 * src/services/piBridge.js
 * الطبقة المفصولة للهوية والدفع.
 *
 * ⚠️ تحذير أمني صارم:
 * يُمنع منعاً باتاً إنشاء أي حقول إدخال أو نوافذ تطلب من المستخدم كتابة
 * الكلمات السرية (Passphrase) أو مفاتيح المحفظة (Private Keys).
 * الدخول يعتمد فقط على حساب Pi الموثّق (KYC Verified Account):
 * username, uid, isKycVerified.
 *
 * - خارج متصفح Pi (الموقع التجريبي): يعمل في وضع المحاكاة الآمن (Mock Mode)
 *   بحساب تجريبي موثّق، ويحاكي الدفعات الدقيقة (مثل 0.0000001 Pi) ويضيف
 *   رصيدها فوراً للعبة.
 * - داخل متصفح Pi (window.Pi): يستدعي window.Pi.authenticate للتحقق من الحساب
 *   الموثّق فقط، ويجهّز window.Pi.createPayment للمدفوعات المصغرة وفق معيار 314,159.
 *
 * ملاحظة: تتم تهيئة Pi SDK عبر Pi.init({ version:"2.0", sandbox:true }) في index.html.
 */
import { MIN_PI_AMOUNT, CONSENSUS_RATE, piToMicroUnits } from '../config/economy.js';

// النطاقات المطلوبة من حساب Pi (الهوية + المدفوعات) — بدون أي مفاتيح خاصة.
const SCOPES = ['username', 'payments'];

export const PiBridge = {
  isPiBrowser: typeof window !== 'undefined' && Boolean(window.Pi),
  user: null,
  incompletePayments: [],

  /**
   * تهيئة الهوية.
   * داخل متصفح Pi: يستدعي authenticate الرسمي.
   * خارجه: يعمل في Mock Mode بحساب تجريبي موثّق.
   */
  async init() {
    if (this.isPiBrowser) {
      try {
        // تهيئة SDK الرسمي (بديل عن التهيئة في index.html لضمان الجاهزية)
        if (typeof window.Pi.init === 'function') {
          window.Pi.init({ version: '2.0', sandbox: true });
        }
        // مهلة أمان حتى لا يعلّق التطبيق خارج متصفح Pi (مهلة SDK الأصلية 60 ثانية)
        const auth = window.Pi.authenticate(SCOPES, this.onIncompletePaymentFound.bind(this));
        auth.catch(() => {}); // منع تحذير unhandled rejection بعد المهلة
        this.user = await Promise.race([
          auth,
          new Promise((_, reject) =>
            setTimeout(() => reject(new Error('pi-auth-timeout')), 10000)
          ),
        ]);
        return this.user;
      } catch (err) {
        console.error('[PiBridge] authentication failed, falling back to mock', err);
      }
    }
    // Mock Mode — حساب تجريبي موثّق KYC
    this.user = {
      username: 'Pioneer314000',
      uid: 'mock-uid-314000',
      isKycVerified: true,
      mock: true,
    };
    return this.user;
  },

  /* -------------------- دوال رسمية معلّقة للربط داخل Pi Browser -------------------- */

  onIncompletePaymentFound(payment) {
    // حفظ الدفعة الناقصة لاستكمالها لاحقاً عبر خادمك
    this.incompletePayments.push(payment);
    console.log('[PiBridge] incomplete payment found', payment);
    // TODO(server): أرسل payment.identifier إلى خادمك لاستكمال الدفع الناقص
    // مثال: return myServer.completeIncompletePayment(payment.identifier);
  },

  /**
   * تنفيذ عملية شراء من المتجر المصغّر.
   * @param {{id: string, piPrice: number}} item
   * @returns {Promise<{status: string, txid?: string, amount?: number, mock?: boolean}>}
   */
  async purchase(item) {
    // ضمان الحد الأدنى للمدفوعات المصغرة (0.0000001 Pi وفق معيار 314,159)
    if (!item || item.piPrice < MIN_PI_AMOUNT) {
      return { status: 'error', error: 'amount-below-minimum' };
    }

    if (this.isPiBrowser) {
      // TODO(pi): اربط مع window.Pi.createPayment عند النقل إلى Pi Browser
      const paymentData = {
        amount: item.piPrice,
        memo: `314000 Nexus - ${item.id}`,
        metadata: { itemId: item.id, consensusRate: CONSENSUS_RATE },
      };

      return new Promise((resolve) => {
        window.Pi.createPayment(paymentData, {
          onReadyForServerApproval: (paymentId) => {
            // TODO(pi): أرسل paymentId إلى خادمك للموافقة النهائية
            console.log('[PiBridge] ready for server approval', paymentId);
          },
          onReadyForServerCompletion: (paymentId, txid) => {
            // TODO(pi): تحقق من اكتمال الدفع على الخادم ثم امنح المكافأة
            console.log('[PiBridge] ready for completion', paymentId, txid);
            resolve({ status: 'completed', txid, amount: item.piPrice });
          },
          onCancel: (paymentId) => {
            resolve({ status: 'cancelled', paymentId });
          },
          onError: (error, payment) => {
            console.error('[PiBridge] payment error', error, payment);
            resolve({ status: 'error', error });
          },
        });
      });
    }

    // Mock Mode — محاكاة دفع دقيق وفوري (يُضاف الرصيد للعبة مباشرة من خلال engine)
    await new Promise((r) => setTimeout(r, 250)); // محاكاة زمن شبكة بسيط
    const txid = `mock-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
    const micro = piToMicroUnits(item.piPrice).toFixed(4);
    console.log(
      `[PiBridge][mock] paid ${item.piPrice} Pi (≈ ${micro} µ-units) -> credited instantly`
    );
    return { status: 'completed', txid, amount: item.piPrice, mock: true };
  },
};

// ممنوع نهائياً: أي حقل إدخال يطلب Passphrase أو Private Key.
