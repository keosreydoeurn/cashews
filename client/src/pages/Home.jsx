import { Link } from "react-router-dom";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, ArrowDown, Sparkles, Truck, Check, Coffee, ShoppingBasket, Croissant, Store, Hotel, UtensilsCrossed, Leaf, Wheat } from "lucide-react";
import { api, asArray } from "../utils/api";
import { useReveal } from "../hooks/useReveal";
import { ProductCard } from "../components";

const PHOTOS = {
  hero: "/images/cashew-hero.jpg1",
  raw: "/images/cashew-raw-bowl.jpg1",
  butter: "/images/cashew-butter.jpg1.png",
  gift: "/images/cashew-box.png",
  story: "/images/cashew3.jpg",
  guide: "/images/cashew-roast-tray.jpg",
  wholesale: "/images/cashew-burlap.jpg",
  about: "/images/cashew-stack.jpg"
};

const partners = [
  { name: "The Daily Grind", icon: Coffee, variant: "serif" },
  { name: "SOMA Grocers", icon: ShoppingBasket, variant: "caps" },
  { name: "Bloom Bakery", icon: Croissant },
  { name: "Riverbend Market", icon: Store },
  { name: "Kroma Hotels", icon: Hotel, variant: "caps" },
  { name: "Malai Café", icon: UtensilsCrossed, variant: "serif" },
  { name: "Verdant Organics", icon: Leaf },
  { name: "Golden Grain Co.", icon: Wheat, variant: "caps" }
];

const GUIDE_VIDEO_URL = "https://www.tiktok.com/@reaktrip/video/7714656939656957236?is_from_webapp=1&sender_device=pc";

function embedUrlFor(url) {
  if (!url) return null;
  const tiktok = url.match(/tiktok\.com\/(?:@[\w.-]+\/)?video\/(\d+)/);
  if (tiktok) return `https://www.tiktok.com/embed/v2/${tiktok[1]}?autoplay=1`;
  const youtube = url.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{6,})/);
  if (youtube) return `https://www.youtube.com/embed/${youtube[1]}?autoplay=1&mute=1&loop=1&playlist=${youtube[1]}&controls=0&playsinline=1&rel=0`;
  return null;
}

export function Home() {
  const [products, setProducts] = useState([]);
  const [banners, setBanners] = useState([]);
  const [categoryGridRef, categoryInView] = useReveal();
  const [guideRef, guideInView] = useReveal();
  const guideVideoRef = useRef(null);

  useEffect(() => {
    const video = guideVideoRef.current;
    if (!video) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          video.play().catch(() => {});
        } else {
          video.pause();
        }
      },
      { threshold: 0.25 }
    );
    observer.observe(video);
    return () => observer.disconnect();
  }, []);
  const [introRef, introInView] = useReveal();
  const [bestsellersRef, bestsellersInView] = useReveal();
  const [storyRef, storyInView] = useReveal();
  const [valuesRef, valuesInView] = useReveal();
  const [harvestRef, harvestInView] = useReveal();
  const [quoteRef, quoteInView] = useReveal();
  const [wholesaleRef, wholesaleInView] = useReveal();
  const guideEmbedUrl = embedUrlFor(GUIDE_VIDEO_URL);

  useEffect(() => {
    api("/products?featured=true").then((data) => setProducts(asArray(data, "products"))).catch(console.error);
    api("/marketing/banners").then((data) => setBanners(asArray(data, "banners"))).catch(console.error);
  }, []);

  const categories = [
    { title: "Cashew nuts", text: "Raw, gently roasted, honey-finished and simply salted kernels.", img: PHOTOS.raw, href: "/shop?category=Cashew%20Nuts" },
    { title: "Cashew butter", text: "Smooth and crunchy spreads made from roasted cashews.", img: PHOTOS.butter, href: "/shop?category=Cashew%20Butter" },
    { title: "Gift & good things", text: "A generous assortment of cashew favorites to share.", img: PHOTOS.gift, href: "/shop?category=Gift%20Sets" }
  ];

  return (
    <>
      <section className="hero">
        <img className="hero-photo" src={PHOTOS.hero} alt="Golden cashews, thoughtfully gathered" />
        <div className="hero-shade"></div>
        <div className="hero-copy">
          <span className="eyebrow eyebrow-light"><Sparkles size={14} /> GOOD FOOD, GROWN WITH CARE</span>
          <h1>Discover the goodness of <em>Cambodian cashews.</em></h1>
          <p>Thoughtfully sourced, gently crafted, and always worth sharing.</p>
          <div className="hero-actions">
            <Link className="button button-gold" to="/shop">Shop the harvest <ArrowRight size={16} /></Link>
            <Link className="underlined light-link" to="/about">A little about us <ArrowDown size={14} /></Link>
          </div>
          <div className="hero-note">Grown in Cambodia <span>·</span> Made to be shared</div>
        </div>
        <div className="hero-stamp"><span>FROM THE</span><b>KHMER</b><span>HARVEST</span><i>✳</i></div>
      </section>
      <section ref={introRef} className={`intro-strip${introInView ? " is-visible" : ""}`}><span>✳</span><p>Good for you. Good for the people who grow it. <em>Good, all around.</em></p><span>✳</span></section>
      {banners.length > 0 && (
        <section className="home-campaigns" aria-label="Current promotions">
          {banners.map((banner) => (
            <Link to={banner.linkUrl?.startsWith("/") && !banner.linkUrl.startsWith("//") ? banner.linkUrl : "/shop"} key={banner.id}>
              {banner.imagePath && <img src={banner.imagePath} alt="" />}
              <span><strong>{banner.title}</strong>{banner.subtitle && <small>{banner.subtitle}</small>}</span>
              <ArrowRight size={18} />
            </Link>
          ))}
        </section>
      )}
      <section className="section category-section">
        <div className="section-heading centered">
          <div><p className="eyebrow">A good place to begin</p><h2>Little things, <em>grown well.</em></h2></div>
          <Link className="underlined" to="/shop">Shop all the good stuff <ArrowRight size={15} /></Link>
        </div>
        <div ref={categoryGridRef} className={`category-grid${categoryInView ? " is-visible" : ""}`}>
          {categories.map((category, i) => (
            <Link className="category-tile" to={category.href} key={category.title}>
              <img src={category.img} alt="" />
              <span className="category-number">0{i + 1} / 03</span>
              <div>
                <h3>{category.title}</h3>
                <p>{category.text}</p>
                <span className="category-cta">Explore the collection <ArrowRight size={14} /></span>
                <span className="circle-arrow"><ArrowRight size={18} /></span>
              </div>
            </Link>
          ))}
        </div>
      </section>
      <section className="section bestsellers">
        <div className="section-heading centered">
          <div><p className="eyebrow">Made for your pantry</p><h2>The ones you <em>come back to.</em></h2></div>
          <Link className="underlined" to="/shop">Meet all our products <ArrowRight size={15} /></Link>
        </div>
        <div ref={bestsellersRef} className={`product-grid reveal-grid${bestsellersInView ? " is-visible" : ""}`}>
          {products.slice(0, 4).map((product, index) => <ProductCard key={product.id} product={product} index={index} />)}
        </div>
      </section>
      <section ref={storyRef} className={`story-band${storyInView ? " is-visible" : ""}`}>
        <div className="story-image"><img src={PHOTOS.story} alt="Cashews photographed at a local market" /></div>
        <div className="story-copy">
          <p className="eyebrow eyebrow-light">ROOTED IN CAMBODIA</p>
          <h2>Good things grow<br />when we <em>grow together.</em></h2>
          <p>Behind every handful is a farmer, a family and a little piece of Cambodian earth. We work closely with local growers to bring you cashews with a story worth sharing.</p>
          <Link to="/about" className="button button-outline-light">Get to know our roots <ArrowRight size={16} /></Link>
          <span className="story-flower">✳</span>
        </div>
      </section>
      <section ref={valuesRef} className={`values section${valuesInView ? " is-visible" : ""}`}>
        <p className="eyebrow">Why KROYA feels different</p>
        <h2>Simple ingredients.<br /><em>Thoughtful at every step.</em></h2>
        <div className="value-grid">
          <div><span>01</span><h3>From our home</h3><p>Cashews sourced from Cambodian farmers, grown in rich local soil.</p></div>
          <div><span>02</span><h3>Nothing to hide</h3><p>Short ingredient lists and honest food, made in small batches.</p></div>
          <div><span>03</span><h3>Good goes around</h3><p>Building lasting partnerships that help local farming communities thrive.</p></div>
        </div>
      </section>
      <section ref={harvestRef} className={`harvest-section section${harvestInView ? " is-visible" : ""}`}>
        <div className="section-heading centered"><div><p className="eyebrow">FROM KERNEL TO PANTRY</p><h2>Goodness, in <em>good hands.</em></h2></div></div>
        <p className="section-lead">A little care at every step helps keep the cashew itself at the heart of every KROYA product.</p>
        <div className="harvest-steps">
          <article><span>01</span><h3>Choose the harvest</h3><p>We start with carefully selected Cambodian cashew kernels and keep their origin central to the story.</p></article>
          <article><span>02</span><h3>Make it simply</h3><p>Roasting, seasoning and grinding are matched to the product, with ingredients shown clearly on its label.</p></article>
          <article><span>03</span><h3>Pack with care</h3><p>Each product is packed for pantry storage. Check the package for its ingredients, batch details and best-before date.</p></article>
          <article><span>04</span><h3>Share the good</h3><p>Choose a favorite for your pantry, a thoughtful gift or a wholesale conversation.</p></article>
        </div>
      </section>
      <section ref={quoteRef} className={`quote-band${quoteInView ? " is-visible" : ""}`}><div className="quote-mark">"</div><blockquote>Every little thing tastes better when you know where it came from.</blockquote><span>A note from the KROYA family</span><div className="quote-dots">✳ &nbsp; ✳ &nbsp; ✳</div></section>
      <section ref={guideRef} className={`home-guide section${guideInView ? " is-visible" : ""}`}>
        <div className="home-guide-copy">
          <p className="eyebrow">A LITTLE CASHEW KNOW-HOW</p>
          <h2>One good kernel,<br /><em>so many ways.</em></h2>
          <p>Keep a handful nearby for a snack, add a little crunch to breakfast, or blend cashews into sauces and dressings. Cashew butter is lovely on toast, stirred into oats or spooned into a smoothie.</p>
          <p>For the freshest flavor, store sealed cashews in a cool, dry place away from direct sunlight. Follow the storage and best-before guidance printed on each pack.</p>
          <Link to="/shop" className="underlined">Find your pantry favorite <ArrowRight size={15} /></Link>
        </div>
        {guideEmbedUrl ? (
          <iframe className="home-guide-video" src={guideEmbedUrl} title="Cashew video" loading="lazy" allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen />
        ) : (
          <video ref={guideVideoRef} className="home-guide-video" autoPlay muted loop playsInline preload="metadata" poster={PHOTOS.guide} aria-label="Roasted cashews ready to serve">
            <source src={GUIDE_VIDEO_URL || "/videos/cashew-guide-loop.mp4"} type="video/mp4" />
          </video>
        )}
      </section>
      <section ref={wholesaleRef} className={`wholesale-banner partner-section${wholesaleInView ? " is-visible" : ""}`}>
        <div className="partner-copy">
          <p className="eyebrow eyebrow-light">FOR THE GOOD-THINGS PEOPLE</p>
          <h2>Something lovely<br />for your <em>store or table.</em></h2>
          <p>Thoughtful bulk orders for shops, cafes and the people who share good food.</p>
          <Link className="button button-gold" to="/wholesale">Become a partner <ArrowRight size={16} /></Link>
        </div>
        <div className="partner-marquee" aria-label="Our partners">
          <div className="partner-track">
            {[0, 1].map((copy) => (
              <div className="partner-group" key={copy} aria-hidden={copy === 1 ? true : undefined}>
                {partners.map((partner) => (
                  <span className="partner-logo" key={partner.name}>
                    <partner.icon size={18} />
                    <span className={`wl-name${partner.variant ? ` wl-${partner.variant}` : ""}`}>{partner.name}</span>
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
