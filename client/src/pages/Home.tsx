import { useState } from "react";
import { ArrowLeft, Check, Copy, Gamepad2, KeyRound, MessageCircle, Package, Send, ShieldCheck, Sparkles, Terminal, Zap } from "lucide-react";
import { toast } from "sonner";
import { APK_DOWNLOAD_URL, PRICE, PURCHASE_CODES, STORE_NAME } from "@/storeConfig";

const WA = "201002406273";
const TG = "https://t.me/+201002406273";
const HERO = "/assets/scene-hero.webp";
const CARD = "/assets/scene-redeem.webp";
const MAKER = "/assets/scene-maker.webp";
const USED_CODES_KEY = "elbashmobarmeg_used_codes";

function openWhatsApp() { window.open(`https://wa.me/${WA}?text=${encodeURIComponent(`مرحبًا حازم، أريد شراء Minecraft بسعر ${PRICE}`)}`, "_blank", "noopener,noreferrer"); }
function normalizeCode(value: string) { return value.trim().replace(/\s+/g, "").toUpperCase(); }
function usedCodes() { try { return JSON.parse(localStorage.getItem(USED_CODES_KEY) || "[]") as string[]; } catch { return []; } }

export default function Home() {
  const [code, setCode] = useState("");
  const [redeeming, setRedeeming] = useState(false);
  const [success, setSuccess] = useState(false);
  const available = Math.max(0, PURCHASE_CODES.length - usedCodes().filter(code => PURCHASE_CODES.includes(code)).length);

  function redeem(e: React.FormEvent) {
    e.preventDefault();
    setRedeeming(true); setSuccess(false);
    const normalized = normalizeCode(code);
    const valid = PURCHASE_CODES.map(normalizeCode).includes(normalized);
    const alreadyUsed = usedCodes().includes(normalized);
    if (!normalized || !valid || alreadyUsed) {
      toast.error(alreadyUsed ? "تم استخدام كود الشراء من قبل على هذا المتصفح" : "كود الشراء غير صالح");
      setRedeeming(false); return;
    }
    localStorage.setItem(USED_CODES_KEY, JSON.stringify([...usedCodes(), normalized]));
    setCode(""); setSuccess(true); setRedeeming(false);
    toast.success("تم قبول كود الشراء — يبدأ التنزيل الآن");
    window.setTimeout(() => { window.location.href = APK_DOWNLOAD_URL; }, 250);
  }

  return <div className="site-shell" dir="rtl">
    <header className="topbar"><a className="brand" href="#top"><span className="brand-mark"><span /></span><span>{STORE_NAME}</span></a><nav><a href="#how">كيف تعمل؟</a><a href="#redeem">استخدام الكود</a><a href="#contact">تواصل معنا</a></nav><button className="header-cta" onClick={openWhatsApp}><MessageCircle size={17}/> اطلب الآن</button></header>
    <main id="top">
      <section className="hero section-wrap"><div className="hero-copy"><div className="eyebrow"><Sparkles size={15}/> بوابتك لعالم لا ينتهي</div><h1>جاهز <em>تبني</em><br/>عالمك؟</h1><p className="hero-lead">احصل على كود شراء Minecraft وابدأ مغامرتك في دقائق. شراء مباشر، تسليم سريع، وبدون خطوات معقدة.</p><div className="hero-actions"><button className="primary-btn" onClick={openWhatsApp}>اطلب اللعبة <ArrowLeft size={18}/></button><a className="ghost-btn" href="#redeem"><KeyRound size={18}/> عندك كود شراء؟ استخدمه</a></div><div className="hero-trust"><span><ShieldCheck size={16}/> صفحة ثابتة</span><span><Zap size={16}/> تنزيل مباشر</span><span><Package size={16}/> {PRICE}</span></div></div><div className="hero-art"><div className="art-glow"/><img src={HERO} alt="عالم voxel مضيء"/><div className="price-card"><span>نسخة اللعبة</span><strong>14.99 <small>ج.م</small></strong><div><span className="live-dot"/> متاح الآن {PURCHASE_CODES.length > 0 && <b>· {available} كود</b>}</div></div><div className="floating-chip chip-one"><Gamepad2 size={17}/> Minecraft</div><div className="floating-chip chip-two"><span className="tiny-cube"/> كود شراء</div></div></section>
      <section className="marquee"><div><span>CRAFT</span><span>BUILD</span><span>EXPLORE</span><span>CRAFT</span><span>BUILD</span><span>EXPLORE</span></div></section>
      <section id="how" className="how section-wrap"><div className="section-kicker">ثلاث خطوات وتبدأ</div><div className="section-heading"><h2>من الرسالة إلى <span>المغامرة.</span></h2><p>أنت تطلب، تدفع، تستلم الكود، ثم تبدأ التنزيل.</p></div><div className="steps"><article><div className="step-num">01</div><div className="step-icon"><MessageCircle /></div><h3>اطلب اللعبة</h3><p>اضغط واتساب أو تيليجرام وأرسل لنا طلبك وسنرد عليك بالتفاصيل.</p><a href="#contact">طرق التواصل <ArrowLeft size={15}/></a></article><article><div className="step-num">02</div><div className="step-icon lime"><Copy /></div><h3>استلم كود الشراء</h3><p>بعد تأكيد الدفع يصلك كود خاص بك، احتفظ به حتى تستخدمه.</p><a href="#redeem">لدي كود شراء بالفعل <ArrowLeft size={15}/></a></article><article><div className="step-num">03</div><div className="step-icon coral"><Gamepad2 /></div><h3>استخدم وانطلق</h3><p>أدخل كود الشراء الصحيح وسيبدأ تنزيل ملف APK من الرابط المحدد.</p><a href="#redeem">استخدام كود الشراء <ArrowLeft size={15}/></a></article></div></section>
      <section id="redeem" className="redeem-section section-wrap"><div className="redeem-art"><img src={CARD} alt="مشهد كود شراء voxel"/><div className="scan-line"/></div><div className="redeem-panel"><div className="eyebrow"><Terminal size={15}/> منطقة كود الشراء</div><h2>كود الشراء<br/><span>يفتح عالمك.</span></h2><p>أدخل كود الشراء الذي وصلك بعد الدفع. بعد التحقق منه يبدأ تنزيل ملف APK مباشرة.</p><form onSubmit={redeem} className="code-form"><label htmlFor="code">كود شراء اللعبة</label><div className="input-row"><input id="code" value={code} onChange={e => setCode(e.target.value)} placeholder="مثال: BK-XXXX-XXXX" autoComplete="off"/><button disabled={redeeming}>{redeeming ? "جاري الفحص..." : "استخدام الكود"}<ArrowLeft size={17}/></button></div></form>{success && <div className="success-note"><Check size={18}/> تم قبول كود الشراء وبدأ التنزيل.</div>}<div className="secure-note"><ShieldCheck size={16}/> هذه نسخة Frontend ثابتة؛ استهلاك الكود يُحفظ على هذا المتصفح فقط</div></div></section>
      <section className="maker section-wrap"><div className="maker-copy"><div className="section-kicker">صنع بحب من لاعب للاعب</div><h2>كل عالم كبير<br/>يبدأ من <span>مفتاح صغير.</span></h2><p>صفحة خفيفة تعمل على أي استضافة ملفات ثابتة، بدون قاعدة بيانات أو لوحة إدارة أو خادم.</p><div className="maker-sign"><div className="avatar">ح</div><div><strong>حازم خالد</strong><small>المطور وصاحب المتجر</small></div></div></div><div className="maker-art"><img src={MAKER} alt="مطور voxel يجهز مفتاح لعبة"/></div></section>
      <section id="contact" className="contact section-wrap"><div><div className="section-kicker">موجودين عشانك</div><h2>عندك سؤال؟<br/><span>كلّمنا.</span></h2></div><div className="contact-actions"><button onClick={openWhatsApp}><MessageCircle size={21}/><span><b>واتساب</b><small>+20 100 240 6273</small></span><ArrowLeft/></button><a href={TG} target="_blank" rel="noreferrer"><Send size={21}/><span><b>تيليجرام</b><small>+20 100 240 6273</small></span><ArrowLeft/></a></div></section>
    </main><footer><div className="brand"><span className="brand-mark"><span /></span><span>{STORE_NAME}</span></div><span>© 2026 — تطوير حازم خالد</span><span>مصنوع للاعبين، من لاعب.</span></footer>
  </div>;
}
