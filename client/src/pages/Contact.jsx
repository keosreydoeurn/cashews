import { useEffect, useRef, useState } from "react";
import { ArrowRight, Mail, Phone } from "lucide-react";
import { api } from "../utils/api";
import { useTranslation } from "../context/TranslationContext";

export function Contact() {
  const { t } = useTranslation();
  const pageRef = useRef(null);
  const [form, setForm] = useState({ name: "", email: "", subject: "", message: "" });
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const root = pageRef.current;
    if (!root) return undefined;
    const targets = root.querySelectorAll(".contact-title-banner, .page-intro, .contact-location, .contact-info, .contact-page .inquiry-form, .contact-harvest-story");
    if (!("IntersectionObserver" in window)) {
      targets.forEach((element) => element.classList.add("is-visible"));
      return undefined;
    }
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => entry.target.classList.toggle("is-visible", entry.isIntersecting));
    }, { threshold: 0.12, rootMargin: "0px 0px -5% 0px" });
    targets.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, []);

  async function submit(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    setBusy(true);
    try {
      const result = await api("/misc/contact", { method: "POST", body: form });
      setMessage(result.message);
      setForm({ name: "", email: "", subject: "", message: "" });
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }

  return (
    <div className="page-shell contact-page" ref={pageRef}>
      <section className="contact-title-banner"><div className="contact-banner-heading"><div><p className="eyebrow">KROYA CASHEW</p><h1>Contact us</h1><p>We’re here to help with orders, products, and wholesale inquiries.</p></div><div className="contact-banner-actions" aria-label="Contact KROYA Cashew"><a className="contact-banner-action" href="/contact#contact-info" aria-label="Phone contact information" title="Phone contact information"><Phone size={23} /><span className="phone-wave" aria-hidden="true" /><span className="contact-banner-action-name">Phone info</span></a><a className="contact-banner-action" href="mailto:hello@kroyacashew.com" aria-label="Email KROYA Cashew" title="Email us"><Mail size={23} /><span className="contact-banner-action-name">Email us</span></a></div></div></section>
      <section className="page-intro"><p className="eyebrow">{t("weAreHereToHelp")}</p><h1 dangerouslySetInnerHTML={{ __html: t("letsHaveConversation") }} /><p>{t("questionsAboutOrder")}</p></section>
      <section className="contact-location section" aria-labelledby="contact-location-title">
        <div className="contact-location-copy"><p className="eyebrow">ROOTED IN CAMBODIA</p><h2 id="contact-location-title">From Cambodia, with care.</h2><p>KROYA’s small-batch roasting and packing kitchen is in Phnom Penh. Our cashew story also reaches into Cambodia’s growing regions, connecting the care behind each harvest with the snacks we share.</p><p>We work from the capital while celebrating the people and places behind Cambodia’s cashew harvest. The map marks Phnom Penh; it does not represent individual farms or delivery coverage.</p><div className="contact-map-legend"><span aria-hidden="true" />Phnom Penh · KROYA kitchen</div></div>
        <div className="contact-location-visual"><div className="contact-map-frame"><img src="/images/cambodia-provinces.svg" alt="Map of Cambodia's provinces. Phnom Penh is highlighted in orange; other provinces are gray." /><p>Map data: amCharts · CC BY 4.0</p></div></div>
      </section>
      <section className="section contact-layout">
        <div className="contact-info" id="contact-info"><p className="eyebrow">KROYA CASHEW · CONTACT</p><h2>Get in touch with us easily.</h2><p>Questions about an order, our cashews, or working with KROYA? Choose the best way to reach us below.</p>
          <div className="contact-detail-grid">
            <a className="contact-detail-card" href="mailto:hello@kroyacashew.com"><span className="contact-detail-icon" aria-hidden="true">@</span><span><small>EMAIL OUR TEAM</small><strong>hello@kroyacashew.com</strong><em>For order and product questions</em></span></a>
            <div className="contact-detail-card"><span className="contact-detail-icon" aria-hidden="true">⌖</span><span><small>ONLINE STORE</small><strong>Serving Cambodia</strong><em>Delivery options are shown at checkout</em></span></div>
          </div>
          <p className="small-muted">Use the message form below for general questions, order support, product details, or wholesale inquiries.</p>
        </div>
        <form className="inquiry-form" onSubmit={submit}><p className="eyebrow">GENERAL CONTACT</p><h2>{t("howCanWeHelp")}</h2><p className="form-intro">Send us a message and include any details that will help us understand your question.</p>{message && <div className="notice success">{message}</div>}{error && <div className="notice error">{error}</div>}<label>{t("yourName")}<input required maxLength="100" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label><label>{t("emailAddress")}<input required type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} /></label><label>{t("subject")}<input required maxLength="150" value={form.subject} onChange={(event) => setForm({ ...form, subject: event.target.value })} /></label><label>{t("message")}<textarea required minLength="10" maxLength="2000" rows="5" value={form.message} onChange={(event) => setForm({ ...form, message: event.target.value })} /></label><p className="contact-form-privacy">Your details are used to respond to your inquiry. Please do not include passwords or payment card details.</p><button className="button button-dark" disabled={busy}>{busy ? t("sending") : t("sendMessage")} <ArrowRight size={16} /></button></form>
      </section>
      <section className="contact-harvest-story" aria-labelledby="contact-harvest-title"><figure className="contact-harvest-photo"><img src="/images/cashew-market.jpg" alt="Cashews displayed at a Cambodian market" /><figcaption>A closer connection to Cambodia’s cashew harvest.</figcaption></figure><div className="contact-harvest-copy"><p className="eyebrow">A GOOD PLACE TO START</p><h2 id="contact-harvest-title">Tell us what you need help with</h2><ul><li><strong>Orders:</strong> Include your order number so we can find the right details.</li><li><strong>Products:</strong> Ask about pack sizes or product information. Check the package for current ingredients and allergen details.</li><li><strong>Wholesale:</strong> Share the products and quantities you are interested in, plus your destination.</li></ul><p className="contact-harvest-privacy">We’ll use your details to respond to your message. Please don’t include payment card details or passwords.</p></div></section>
    </div>
  );
}
