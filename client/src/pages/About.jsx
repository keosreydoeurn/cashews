import { Link } from "react-router-dom";
import { useLayoutEffect, useRef } from "react";
import { ArrowRight, Check, Sprout, Flame, Package, Truck, MapPin } from "lucide-react";
import { useTranslation } from "../context/TranslationContext";

const PHOTOS = {
  about: "/images/cashew-market.jpg",
  story: "/images/cashew-stack.jpg"
};

export function About() {
  const { t } = useTranslation();
  const pageRef = useRef(null);

  useLayoutEffect(() => {
    const root = pageRef.current;
    if (!root) return undefined;
    const targets = root.querySelectorAll(".story-title-banner, .story-hero-copy, .story-iconband, .story-stats>div, .about-text, .story-photo, .story-promise .value-grid>div, .story-approach>div, .story-steps article, .story-regions h2, .story-region-grid article, .story-transparency>.eyebrow, .story-check-card .value-grid>div");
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

  return (
    <div className="about-page" ref={pageRef}>
      <section className="story-title-banner"><p className="eyebrow">KROYA CASHEW</p><h1>Our story</h1><p>Good food, grown with care — from Cambodia’s cashew harvest to your table.</p><Link className="shared-hero-cta" to="/shop">Explore our cashews <ArrowRight size={16} /></Link></section>
      <section className="about-hero story-hero">
        <div className="story-hero-copy">
          <p className="eyebrow">{t("storyRootedInHome")}</p>
          <h1 dangerouslySetInnerHTML={{ __html: t("goodnessGrows") }} />
          <p>{t("fromFarmsToTable")}</p>
        </div>
        <div className="story-banner story-iconband" aria-hidden="true"><span className="story-seal"><Sprout size={42} strokeWidth={1.75} /></span></div>
        <div className="story-stats">
          <div><span className="stat-icon"><MapPin size={20} /></span><strong>{t("storyStatOrigin")}</strong><span className="stat-desc">{t("storyStatOriginDesc")}</span></div>
          <div><span className="stat-icon"><Flame size={20} /></span><strong>{t("storyStatBatch")}</strong><span className="stat-desc">{t("storyStatBatchDesc")}</span></div>
          <div><span className="stat-icon"><Package size={20} /></span><strong>{t("storyStatTraceable")}</strong><span className="stat-desc">{t("storyStatTraceableDesc")}</span></div>
        </div>
      </section>
      <section className="section about-story">
        <div className="about-text">
          <p className="eyebrow">{t("ourLittleBeginning")}</p>
          <h2 dangerouslySetInnerHTML={{ __html: t("moreThanHandful") }} />
          <p>{t("kroyaMeansFood")}</p>
          <p>{t("ourAim")}</p>
          <p>{t("ourPromise")}</p>
          <Link className="story-cta" to="/shop">{t("tasteWhatWeMean")} <ArrowRight size={16} /></Link>
        </div>
        <div className="story-photo">
          <img src={PHOTOS.about} alt="Cashew kernels arranged for a product photograph" />
          <span className="story-photo-badge">{t("singleOriginBadge")}</span>
        </div>
      </section>
      <section className="story-promise">
        <p className="eyebrow">{t("ourPromiseThreeThings")}</p>
        <div className="value-grid">
          <div><span>01</span><h3>{t("respectHarvest")}</h3><p>{t("respectHarvestDesc")}</p></div>
          <div><span>02</span><h3>{t("keepItHonest")}</h3><p>{t("keepItHonestDesc")}</p></div>
          <div><span>03</span><h3>{t("shareTheGood")}</h3><p>{t("shareTheGoodDesc")}</p></div>
        </div>
      </section>
      <section className="about-process section story-approach">
        <div>
          <p className="eyebrow">{t("ourApproach")}</p>
          <h2 dangerouslySetInnerHTML={{ __html: t("careAtEveryStep") }} />
        </div>
        <div className="about-process-list story-steps">
          <svg className="story-wave-line" viewBox="0 0 60 1200" preserveAspectRatio="none" aria-hidden="true"><path vectorEffect="non-scaling-stroke" d="M30 0 C58 100 2 200 30 300 C58 400 2 500 30 600 C58 700 2 800 30 900 C58 1000 2 1100 30 1200" /></svg>
          <article><span className="step-icon"><Sprout size={22} /></span><b>{t("stepSourcing")}</b><p>{t("stepSourcingDesc")}</p></article>
          <article><span className="step-icon"><Flame size={22} /></span><b>{t("stepPreparation")}</b><p>{t("stepPreparationDesc")}</p></article>
          <article><span className="step-icon"><Package size={22} /></span><b>{t("stepPackaging")}</b><p>{t("stepPackagingDesc")}</p></article>
          <article><span className="step-icon"><Truck size={22} /></span><b>{t("stepDelivery")}</b><p>{t("stepDeliveryDesc")}</p></article>
        </div>
      </section>
      <section className="section story-regions">
        <h2>{t("whereCashewsGrow")}</h2>
        <div className="story-region-grid">
          <article><span className="region-pin"><MapPin size={18} /></span><h3>{t("kampongThom")}</h3><p>{t("kampongThomDesc")}</p></article>
          <article><span className="region-pin"><MapPin size={18} /></span><h3>{t("mondulkiriRatanakiri")}</h3><p>{t("mondulkiriDesc")}</p></article>
          <article><span className="region-pin"><MapPin size={18} /></span><h3>{t("phnomPenhKitchen")}</h3><p>{t("phnomPenhDesc")}</p></article>
        </div>
      </section>
      <section className="story-transparency">
        <p className="eyebrow">{t("transparencyNote")}</p>
        <div className="story-check-card">
          <div className="value-grid">
            <div><span className="check-badge"><Check size={15} /></span><h3>{t("originClaims")}</h3><p>{t("originClaimsDesc")}</p></div>
            <div><span className="check-badge"><Check size={15} /></span><h3>{t("ingredientsAllergens")}</h3><p>{t("ingredientsAllergensDesc")}</p></div>
            <div><span className="check-badge"><Check size={15} /></span><h3>{t("nutrition")}</h3><p>{t("nutritionDesc")}</p></div>
          </div>
        </div>
      </section>
    </div>
  );
}
