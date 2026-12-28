import { useLayoutEffect, useRef, useState } from "react";
import { ArrowRight, Package, Flame, Tag, Globe, Info, MapPin } from "lucide-react";
import { api } from "../utils/api";
import { useTranslation } from "../context/TranslationContext";
import { useAuth } from "../context/AuthContext";
import { Link } from "react-router-dom";

export function Wholesale() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [form, setForm] = useState({ company: "", country: "Cambodia", quantity: "", message: "" });
  const pageRef = useRef(null);

  useLayoutEffect(() => {
    const root = pageRef.current;
    if (!root) return undefined;
    const targets = root.querySelectorAll(".wholesale-hero-copy, .partner-tags span, .wholesale-overview>.eyebrow, .wholesale-overview h2, .wholesale-overview-intro, .capability-card, .wholesale-terms, .wholesale-form-card, .wholesale-map h2, .wholesale-map-text, .wholesale-map-panel, .wholesale-step");
    targets.forEach((el) => el.classList.add("pop"));
    if (!("IntersectionObserver" in window)) {
      targets.forEach((el) => el.classList.add("is-visible"));
      return undefined;
    }
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => entry.target.classList.toggle("is-visible", entry.isIntersecting));
    }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
    targets.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  const partnerTags = [t("partnerGrocers"), t("partnerCafes"), t("partnerHotels"), t("partnerGifting"), t("partnerDistributors")];
  const quantityChips = [t("qtySampleKit"), t("qty10to50"), t("qty50to200"), t("qty200plus")];
  const capabilities = [
    { icon: <Package size={19} />, text: t("flexibleCaseSizes"), img: "/images/cashew1.jpg" },
    { icon: <Flame size={19} />, text: t("rawRoastedOptions"), img: "/images/cashew-roast-tray.jpg" },
    { icon: <Tag size={19} />, text: t("privateLabel"), img: "/images/cahsew2.jpg" },
    { icon: <Globe size={19} />, text: t("exportDocs"), img: "/images/cashew-burlap.jpg" }
  ];

  async function submit(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    try {
      if (!user) return;
      const result = await api("/wholesale/inquiries", { method: "POST", body: form });
      setMessage(result.message);
      setForm({ company: "", country: "Cambodia", quantity: "", message: "" });
    } catch (e) { setError(e.message); }
  }

  return (
    <div className="page-shell wholesale-page" ref={pageRef}>
      <section className="wholesale-hero wholesale-hero-clean">
        <div className="wholesale-hero-copy">
          <p className="eyebrow">{t("goodThingGoodCompany")}</p>
          <h1 dangerouslySetInnerHTML={{ __html: t("letsMakeRoom") }} />
          <p className="wholesale-hero-sub">{t("forShopsCafes")}</p>
          <div className="partner-tags">{partnerTags.map((tag) => <span key={tag}>{tag}</span>)}</div>
          <a className="shared-hero-cta" href="#wholesale-inquiry">Start a wholesale inquiry <ArrowRight size={16} /></a>
        </div>
      </section>
      <section className="section wholesale-content wholesale-split">
        <div className="wholesale-overview">
          <p className="eyebrow">{t("grownWithCare")}</p>
          <h2 dangerouslySetInnerHTML={{ __html: t("aLittleCloser") }} />
          <p className="wholesale-overview-intro">{t("workDirectlyWithGrowers")}</p>
          <div className="capability-grid">
            {capabilities.map((capability) => (
              <article className="capability-card" key={capability.text}>
                <span className="capability-media"><img className="capability-img" src={capability.img} alt="" loading="lazy" /></span>
                <span className="capability-icon">{capability.icon}</span>
                <p>{capability.text}</p>
              </article>
            ))}
          </div>
          <div className="wholesale-terms"><Info size={16} /><p className="small-muted">{t("wholesaleMinimums")}</p></div>
        </div>
        <form className="inquiry-form wholesale-form-card" id="wholesale-inquiry" onSubmit={submit}>
          <p className="eyebrow">{t("tellUsALittle")}</p>
          <h2>{t("requestConversation")}</h2>
          <p className="form-intro">{t("formIntro")}</p>
          {!user && <div className="notice">Sign in or create an account to apply. Your application will use your account email. <Link to="/login?next=%2Fwholesale">Sign in</Link> · <Link to="/register?next=%2Fwholesale">Create account</Link></div>}
          {user && <p className="small-muted">Applying as {user.name} ({user.email})</p>}
          {message && <div className="notice success">{message}</div>}
          {error && <div className="notice error">{error}</div>}
          <div className="form-grid wholesale-form-grid">
            <label>{t("company")}<input required value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} /></label>
            <label>{t("country")}<select value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })}><option value="Cambodia">Cambodia</option><option value="United States">United States</option><option value="Australia">Australia</option><option value="France">France</option><option value="Singapore">Singapore</option><option value="Other">Other</option></select></label>
          </div>
          <label className="full">{t("estimatedQuantity")}<input required value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} placeholder="e.g., 50 cases/month" /></label>
          <div className="qty-chips">{quantityChips.map((chip) => <button type="button" key={chip} className={form.quantity === chip ? "is-active" : ""} onClick={() => setForm({ ...form, quantity: chip })}>{chip}</button>)}</div>
          <label className="full">{t("yourMessage")}<textarea required minLength="10" maxLength="2000" rows="4" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} placeholder="Tell us about your business, preferred products, timeline and any questions..." /></label>
          <button className="button button-dark" type="submit" disabled={!user}>{t("sendInquiry")} <ArrowRight size={16} /></button>
        </form>
      </section>
      <section className="wholesale-map">
        <div className="wholesale-map-text">
          <p className="eyebrow">{t("wholesaleMapEyebrow")}</p>
          <h2>{t("whereCashewsGrow")}</h2>
          <p>{t("wholesaleMapText")}</p>
          <p className="wholesale-map-address"><MapPin size={16} /> BP 511, Phum Tropeang Chhuk (Borey Sorla) Sangtak, Street 371, Phnom Penh</p>
        </div>
        <div className="wholesale-map-panel">
          <div className="wholesale-map-frame">
            <iframe title="KROYA — BP 511, Phum Tropeang Chhuk (Borey Sorla) Sangtak, Street 371, Phnom Penh" src="https://www.google.com/maps?q=BP%20511%2C%20Phum%20Tropeang%20Chhuk%20(Borey%20Sorla)%2C%20Sangtak%2C%20Street%20371%2C%20Phnom%20Penh&output=embed" loading="lazy" referrerPolicy="no-referrer-when-downgrade" allowFullScreen />
          </div>
        </div>
      </section>
      <section className="wholesale-steps-track">
        <div className="wholesale-steps-grid">
          <article className="wholesale-step"><span>01</span><h3>{t("stepTellUs")}</h3><p>{t("stepTellUsDesc")}</p></article>
          <article className="wholesale-step"><span>02</span><h3>{t("stepPutTogether")}</h3><p>{t("stepPutTogetherDesc")}</p></article>
          <article className="wholesale-step"><span>03</span><h3>{t("stepStartConversation")}</h3><p>{t("stepStartConversationDesc")}</p></article>
        </div>
      </section>
    </div>
  );
}
