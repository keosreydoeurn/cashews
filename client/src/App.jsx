import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Route, Routes, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowDown, ArrowLeft, ArrowRight, Check, ChevronDown, Menu, Minus, Plus, ShoppingBag, Sparkles, Truck, X } from "lucide-react";
import { api, assetUrl, cashewImage, downloadFile, fetchFileUrl, uploadImage } from "./api";
import { useAuth, useCart, useCurrency } from "./store";

const photos = {
  hero: "/images/cashew-hero.jpg",
  raw: "/images/cashew-raw-bowl.jpg",
  butter: "/images/cashew-butter.jpg",
  gift: "/images/cashew-box.jpg",
  story: "/images/cashew-market.jpg",
  guide: "/images/cashew-roast-tray.jpg",
  wholesale: "/images/cashew-burlap.jpg",
  about: "/images/cashew-stack.jpg"
};
const copy = {
  en: { home: "Home", shop: "Shop", orders: "Orders", about: "Our story", wholesale: "Wholesale", journal: "Journal", account: "My account", add: "Add to bag", cart: "Your bag", checkout: "Checkout", signIn: "Sign in", signOut: "Sign out", currency: "Currency", categories: "Categories" },
  km: { home: "ទំព័រដើម", shop: "ទិញទំនិញ", orders: "ការបញ្ជាទិញ", about: "រឿងរ៉ាវរបស់យើង", wholesale: "លក់ដុំ", journal: "ទស្សនាវដ្តី", account: "គណនីរបស់ខ្ញុំ", add: "ដាក់ក្នុងកាបូប", cart: "កាបូបរបស់អ្នក", checkout: "ទូទាត់", signIn: "ចូលគណនី", signOut: "ចាកចេញ", currency: "រូបិយប័ណ្ណ", categories: "ប្រភេទ" }
};

function useLanguage() {
  const [language, setLanguage] = useState(() => localStorage.getItem("kroya_language") ?? "en");
  const choose = (next) => {
    localStorage.setItem("kroya_language", next);
    setLanguage(next);
  };
  return { language, choose, t: (key) => copy[language]?.[key] ?? copy.en[key] ?? key };
}

function shippingFee(method, subtotal) {
  if (!method) return 0;
  return method.freeThreshold !== null && method.freeThreshold !== undefined && subtotal >= Number(method.freeThreshold)
    ? 0
    : Number(method.fee);
}

function Header() {
  const { user } = useAuth();
  const { count } = useCart();
  const { currency, setCurrency } = useCurrency();
  const { language, choose, t } = useLanguage();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const nav = [["/", t("home")], ["/shop", t("shop")], ...(user?.role === "customer" ? [["/orders", t("orders")]] : []), ["/about", t("about")], ["/wholesale", t("wholesale")], ["/journal", t("journal")], ["/contact", "Contact"]];
  return <>
    <div className="announcement">A little goodness from Cambodia — complimentary delivery over $50 <span>✳</span></div>
    <header className="header">
      <button className="icon-btn mobile-menu" aria-label="Open menu" onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</button>
      <Link to="/" className="brand"><span className="brand-mark">K</span><span>KROYA<small>CASHEW</small></span></Link>
      <nav className={`main-nav ${open ? "nav-open" : ""}`}>
        {nav.map(([to, label]) => <NavLink key={to} to={to} onClick={() => setOpen(false)}>{label}</NavLink>)}
      </nav>
      <div className="header-tools">
        <label className="select-wrap"><span className="sr-only">Language</span><select value={language} onChange={(e) => choose(e.target.value)} aria-label="Language"><option value="en">EN</option><option value="km">ខ្មែរ</option></select><ChevronDown size={12} /></label>
        <label className="select-wrap currency-select"><span className="sr-only">Currency</span><select value={currency} onChange={(e) => setCurrency(e.target.value)} aria-label="Currency"><option value="USD">USD</option><option value="KHR">KHR</option></select><ChevronDown size={12} /></label>
        <button className={`text-icon account-link ${user?.role === "admin" ? "admin-return-link" : ""}`} aria-label={user?.role === "admin" ? "Back to admin system" : undefined} onClick={() => navigate(user?.role === "admin" ? "/admin" : user ? "/account" : "/login")}>{user?.role === "admin" ? "Back to admin" : user ? user.name.split(" ")[0] : t("signIn")}</button>
        <Link to="/cart" className="bag-link" aria-label={`Shopping bag, ${count} items`}><ShoppingBag size={19} /><span>{count}</span></Link>
      </div>
    </header>
  </>;
}

function Footer() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  async function subscribe(event) {
    event.preventDefault();
    try { setMessage((await api("/misc/newsletter", { method: "POST", body: { email } })).message); setEmail(""); }
    catch (error) { setMessage(error.message); }
  }
  return <footer>
    <section className="newsletter">
      <div><p className="eyebrow">A note from the grove</p><h2>Good things, <em>occasionally.</em></h2><p>Seasonal stories, new harvests and a little something for your next order.</p></div>
      <form className="newsletter-form" onSubmit={subscribe}><label className="sr-only" htmlFor="newsletter-email">Email address</label><input id="newsletter-email" type="email" placeholder="Your email address" value={email} onChange={(e) => setEmail(e.target.value)} required /><button className="button button-dark">Join us <ArrowRight size={16} /></button>{message && <small className="form-note">{message}</small>}</form>
    </section>
    <div className="footer-main">
      <div className="footer-brand"><Link to="/" className="brand brand-light"><span className="brand-mark">K</span><span>KROYA<small>CASHEW</small></span></Link><p>Good food, grown with care.<br />From Cambodia's farms to your table.</p></div>
      <div><h4>Explore</h4><Link to="/shop">Shop all</Link><Link to="/about">Our story</Link><Link to="/journal">Journal & recipes</Link><Link to="/wholesale">Wholesale</Link></div>
      <div><h4>Help</h4><Link to="/contact">Contact us</Link><Link to="/contact">Shipping information</Link><Link to="/contact">Returns & care</Link><Link to="/account">My account</Link></div>
      <div><h4>Find us</h4><p>Phnom Penh, Cambodia</p><a href="mailto:hello@kroyacashew.com">hello@kroyacashew.com</a><p className="socials">Instagram&nbsp;&nbsp; Pinterest&nbsp;&nbsp; Facebook</p></div>
    </div>
    <div className="footer-bottom"><span>© 2025 KROYA CASHEW · Proudly Cambodian</span><span>Privacy · Terms · Made with care</span></div>
  </footer>;
}

function Layout({ children }) {
  const location = useLocation();
  if (location.pathname.startsWith("/admin") || ["/login", "/register"].includes(location.pathname)) return children;
  return <><Header /><main>{children}</main><Footer /></>;
}

function ProductCard({ product, index = 0 }) {
  const { format } = useCurrency();
  const { add } = useCart();
  const [added, setAdded] = useState(false);
  return <article className="product-card" style={{ animationDelay: `${index * 70}ms` }}>
    <Link to={`/product/${product.slug}`} className="product-image"><img src={cashewImage(product)} alt={`${product.name} cashews`} loading="lazy" />{(product.availableStock ?? product.stock) < 1 ? <span className="product-badge">Sold out</span> : product.featured && <span className="product-badge">Farm favorite</span>}</Link>
    <div className="product-meta"><span>{product.category}</span><span title="Illustrative rating from the sample catalog">Demo score · {Number(product.rating).toFixed(1)}</span></div>
    <div className="product-title-row"><Link to={`/product/${product.slug}`}><h3>{product.name}</h3></Link><strong>{format(product.discountPrices?.[product.packageSizes?.[0]] ?? product.packagePrices?.[product.packageSizes?.[0]] ?? product.price)}</strong></div>
    <button className="quick-add" disabled={(product.availableStock ?? product.stock) < 1} onClick={() => { add(product); setAdded(true); window.setTimeout(() => setAdded(false), 1400); }}>{added ? <><Check size={14} /> Added to bag</> : <><Plus size={14} /> Add to bag</>}</button>
  </article>;
}

function Home() {
  const [products, setProducts] = useState([]);
  const [banners, setBanners] = useState([]);
  useEffect(() => {
    api("/products?featured=true").then((data) => setProducts(data.products)).catch(console.error);
    api("/marketing/banners").then((data) => setBanners(data.banners)).catch(console.error);
  }, []);
  const categories = [
    { title: "Cashew nuts", text: "Raw, gently roasted, honey-finished and simply salted kernels.", img: photos.raw, href: "/shop?category=Cashew%20Nuts" },
    { title: "Cashew butter", text: "Smooth and crunchy spreads made from roasted cashews.", img: photos.butter, href: "/shop?category=Cashew%20Butter" },
    { title: "Gift & good things", text: "A generous assortment of cashew favorites to share.", img: photos.gift, href: "/shop?category=Gift%20Sets" }
  ];
  return <>
    <section className="hero">
      <img className="hero-photo" src={photos.hero} alt="Golden cashews, thoughtfully gathered" />
      <div className="hero-shade"></div>
      <div className="hero-copy"><span className="eyebrow eyebrow-light"><Sparkles size={14} /> GOOD FOOD, GROWN WITH CARE</span><h1>Discover the goodness of <em>Cambodian cashews.</em></h1><p>Thoughtfully sourced, gently crafted, and always worth sharing.</p><div className="hero-actions"><Link className="button button-gold" to="/shop">Shop the harvest <ArrowRight size={16} /></Link><Link className="underlined light-link" to="/about">A little about us <ArrowDown size={14} /></Link></div><div className="hero-note">Grown in Cambodia <span>·</span> Made to be shared</div></div>
      <div className="hero-stamp"><span>FROM THE</span><b>KHMER</b><span>HARVEST</span><i>✳</i></div>
    </section>
    <section className="intro-strip"><span>✳</span><p>Good for you. Good for the people who grow it. <em>Good, all around.</em></p><span>✳</span></section>
    {banners.length > 0 && <section className="home-campaigns" aria-label="Current promotions">{banners.map((banner) => <Link to={banner.linkUrl?.startsWith("/") && !banner.linkUrl.startsWith("//") ? banner.linkUrl : "/shop"} key={banner.id}>{banner.imagePath && <img src={banner.imagePath} alt="" />}<span><strong>{banner.title}</strong>{banner.subtitle && <small>{banner.subtitle}</small>}</span><ArrowRight size={18} /></Link>)}</section>}
    <section className="section category-section"><div className="section-heading"><div><p className="eyebrow">A good place to begin</p><h2>Little things, <em>grown well.</em></h2></div><Link className="underlined" to="/shop">Shop all the good stuff <ArrowRight size={15} /></Link></div><div className="category-grid">{categories.map((category, i) => <Link className="category-tile" to={category.href} key={category.title}><img src={category.img} alt="" /><span className="category-number">0{i + 1} / 03</span><div><h3>{category.title}</h3><p>{category.text}</p><span className="circle-arrow"><ArrowRight size={18} /></span></div></Link>)}</div></section>
    <section className="section bestsellers"><div className="section-heading"><div><p className="eyebrow">Made for your pantry</p><h2>The ones you <em>come back to.</em></h2></div><Link className="underlined" to="/shop">Meet all our products <ArrowRight size={15} /></Link></div><div className="product-grid">{products.slice(0, 4).map((product, index) => <ProductCard key={product.id} product={product} index={index} />)}</div></section>
    <section className="story-band"><div className="story-image"><img src={photos.story} alt="Cashews photographed at a local market" /></div><div className="story-copy"><p className="eyebrow eyebrow-light">ROOTED IN CAMBODIA</p><h2>Good things grow<br />when we <em>grow together.</em></h2><p>Behind every handful is a farmer, a family and a little piece of Cambodian earth. We work closely with local growers to bring you cashews with a story worth sharing.</p><Link to="/about" className="button button-outline-light">Get to know our roots <ArrowRight size={16} /></Link><span className="story-flower">✳</span></div></section>
    <section className="values section"><p className="eyebrow">Why KROYA feels different</p><h2>Simple ingredients.<br /><em>Thoughtful at every step.</em></h2><div className="value-grid"><div><span>01</span><h3>From our home</h3><p>Cashews sourced from Cambodian farmers, grown in rich local soil.</p></div><div><span>02</span><h3>Nothing to hide</h3><p>Short ingredient lists and honest food, made in small batches.</p></div><div><span>03</span><h3>Good goes around</h3><p>Building lasting partnerships that help local farming communities thrive.</p></div></div></section>
    <section className="harvest-section section"><div className="section-heading"><div><p className="eyebrow">FROM KERNEL TO PANTRY</p><h2>Goodness, in <em>good hands.</em></h2></div><p className="section-lead">A little care at every step helps keep the cashew itself at the heart of every KROYA product.</p></div><div className="harvest-steps"><article><span>01</span><h3>Choose the harvest</h3><p>We start with carefully selected Cambodian cashew kernels and keep their origin central to the story.</p></article><article><span>02</span><h3>Make it simply</h3><p>Roasting, seasoning and grinding are matched to the product, with ingredients shown clearly on its label.</p></article><article><span>03</span><h3>Pack with care</h3><p>Each product is packed for pantry storage. Check the package for its ingredients, batch details and best-before date.</p></article><article><span>04</span><h3>Share the good</h3><p>Choose a favorite for your pantry, a thoughtful gift or a wholesale conversation.</p></article></div></section>
    <section className="quote-band"><div className="quote-mark">“</div><blockquote>Every little thing tastes better when you know where it came from.</blockquote><span>A note from the KROYA family</span><div className="quote-dots">✳ &nbsp; ✳ &nbsp; ✳</div></section>
    <section className="home-guide section"><div className="home-guide-copy"><p className="eyebrow">A LITTLE CASHEW KNOW-HOW</p><h2>One good kernel,<br /><em>so many ways.</em></h2><p>Keep a handful nearby for a snack, add a little crunch to breakfast, or blend cashews into sauces and dressings. Cashew butter is lovely on toast, stirred into oats or spooned into a smoothie.</p><p>For the freshest flavor, store sealed cashews in a cool, dry place away from direct sunlight. Follow the storage and best-before guidance printed on each pack.</p><Link to="/shop" className="underlined">Find your pantry favorite <ArrowRight size={15} /></Link></div><img src={photos.guide} alt="Roasted cashews ready to serve" /></section>
    <section className="wholesale-banner"><div><p className="eyebrow eyebrow-light">FOR THE GOOD-THINGS PEOPLE</p><h2>Something lovely<br />for your <em>store or table.</em></h2><p>Thoughtful bulk orders for shops, cafes and the people who share good food.</p><Link className="button button-gold" to="/wholesale">Let's talk wholesale <ArrowRight size={16} /></Link></div><img src={photos.wholesale} alt="Cashews photographed on a warm woven backdrop" /></section>
  </>;
}

function Categories() {
  const [categories, setCategories] = useState([]);
  useEffect(() => { api("/marketing/categories").then(({ categories: rows }) => setCategories(rows)).catch(console.error); }, []);
  const imageForCategory = (name) => name.toLowerCase().includes("butter") ? photos.butter : name.toLowerCase().includes("gift") ? photos.gift : photos.raw;
  return <div className="page-shell">
    <section className="page-intro"><p className="eyebrow">FIND YOUR PANTRY FAVORITE</p><h1>Shop by <em>category.</em></h1><p>Explore the KROYA range by the way you like to enjoy cashews.</p></section>
    <section className="section category-page-grid"><div className="category-grid">{categories.map((category, index) => <Link className="category-tile" to={`/shop?category=${encodeURIComponent(category.name)}`} key={category.name}><img src={imageForCategory(category.name)} alt={`${category.name} cashews`} /><span className="category-number">0{index + 1} / {String(categories.length).padStart(2, "0")}</span><div><h3>{category.name}</h3><p>{category.description || "Explore products in this collection."}</p><span className="circle-arrow"><ArrowRight size={18} /></span></div></Link>)}</div><Link className="underlined" to="/shop">Browse every product <ArrowRight size={15} /></Link></section>
  </div>;
}

function Shop() {
  const { currency } = useCurrency();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [sort, setSort] = useState("popular");
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [error, setError] = useState("");
  const [params] = useSearchParams();
  const priceMultiplier = currency === "KHR" ? 4100 : 1;
  const filteredProducts = products.filter((product) => {
    const price = Number(product.discountPrices?.[product.packageSizes?.[0]] ?? product.packagePrices?.[product.packageSizes?.[0]] ?? product.price);
    const minimum = minPrice === "" ? null : Number(minPrice) / priceMultiplier;
    const maximum = maxPrice === "" ? null : Number(maxPrice) / priceMultiplier;
    return (minimum === null || price >= minimum) && (maximum === null || price <= maximum);
  });
  useEffect(() => { setCategory(params.get("category") ?? ""); }, [params]);
  useEffect(() => { api("/marketing/categories").then(({ categories: rows }) => setCategories(rows)).catch(console.error); }, []);
  useEffect(() => {
    const query = new URLSearchParams({ q: search, category, sort });
    api(`/products?${query}`).then(({ products: rows }) => { setProducts(rows); setError(""); }).catch((e) => setError(e.message));
  }, [search, category, sort]);
  return <div className="page-shell">
    <section className="page-intro shop-intro"><p className="eyebrow">THE KROYA PANTRY</p><h1>Good things, <em>gathered.</em></h1><p>Small-batch Cambodian cashews and the simple pleasures that go with them.</p><span className="shop-count">{filteredProducts.length} lovely things to discover</span><div className="shop-intro-notes"><span>Cashew nuts · Raw, roasted & seasoned</span><span>Cashew butter · Smooth & crunchy</span><span>Gift sets · A little good to share</span></div><Link className="underlined" to="/categories">Explore all categories <ArrowRight size={14} /></Link></section>
    <section className="section shop-section"><div className="shop-toolbar"><div className="shop-filters"><label className="search-box"><span className="sr-only">Search products</span><input placeholder="Find something good..." value={search} onChange={(e) => setSearch(e.target.value)} /></label><select aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value)}><option value="">All categories</option>{categories.map((item) => <option key={item.name} value={item.name}>{item.name}</option>)}</select><div className="shop-price-filter" role="group" aria-label={`Price range in ${currency}`}><label><span>Min</span><input aria-label={`Minimum price in ${currency}`} type="number" min="0" step="1" value={minPrice} onChange={(e) => setMinPrice(e.target.value)} /></label><span aria-hidden="true">–</span><label><span>Max</span><input aria-label={`Maximum price in ${currency}`} type="number" min="0" step="1" value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} /></label></div></div><label className="sort-select">Sort by <select value={sort} onChange={(e) => setSort(e.target.value)}><option value="popular">Most loved</option><option value="newest">Just arrived</option><option value="price-asc">Price: low to high</option><option value="price-desc">Price: high to low</option></select></label></div>
      {error && <div className="notice error">{error}</div>}{filteredProducts.length ? <div className="product-grid">{filteredProducts.map((product, index) => <ProductCard key={product.id} product={product} index={index} />)}</div> : <div className="empty-state"><span>✳</span><h2>Nothing on the shelf just yet.</h2><p>Try a different search or category.</p></div>}
    </section>
  </div>;
}

function ProductDetail() {
  const { slug } = useParams();
  const { format } = useCurrency();
  const { add } = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [product, setProduct] = useState(null);
  const [variants, setVariants] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [averageRating, setAverageRating] = useState(null);
  const [error, setError] = useState("");
  const [size, setSize] = useState("");
  const [activeImage, setActiveImage] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);
  const [reviewRating, setReviewRating] = useState("5");
  const [reviewComment, setReviewComment] = useState("");
  const [reviewMessage, setReviewMessage] = useState("");
  const [reviewError, setReviewError] = useState("");
  const [reviewBusy, setReviewBusy] = useState(false);
  useEffect(() => {
    setProduct(null);
    setError("");
    Promise.all([api(`/products/${slug}`), api(`/products/${slug}/reviews`)])
      .then(([{ product: current }, result]) => {
        setProduct(current);
        setSize(current.packageSizes?.[0] ?? "250g");
        setActiveImage(cashewImage(current));
        setReviews(result.reviews);
        setAverageRating(result.averageRating);
        return api(`/products?category=${encodeURIComponent(current.category)}`);
      })
      .then(({ products }) => setVariants(products.filter((item) => item.slug !== slug)))
      .catch((e) => setError(e.message));
  }, [slug]);
  if (error) return <div className="section empty-state"><h2>We couldn't find that good thing.</h2><p>{error}</p><Link className="button button-dark" to="/shop">Back to the pantry</Link></div>;
  if (!product) return <div className="loading-state">Finding something good for you…</div>;
  const selectedPrice = Number(product.discountPrices?.[size] ?? product.packagePrices?.[size] ?? product.price);
  const availableStock = Number(product.availableStock ?? product.stock);
  const gallery = product.images?.length ? product.images : [cashewImage(product)];
  async function submitReview(event) {
    event.preventDefault();
    if (!user) { navigate(`/login?next=${encodeURIComponent(`/product/${slug}`)}`); return; }
    setReviewError("");
    setReviewMessage("");
    setReviewBusy(true);
    try {
      const result = await api(`/products/${slug}/reviews`, {
        method: "POST",
        body: { rating: Number(reviewRating), comment: reviewComment }
      });
      setReviews(result.reviews);
      setAverageRating(result.averageRating);
      setReviewComment("");
      setReviewMessage("Thank you — your review has been saved.");
    } catch (e) { setReviewError(e.message); }
    finally { setReviewBusy(false); }
  }
  function addToCart(buyNow = false) {
    add(product, size, quantity);
    if (buyNow) navigate("/checkout");
    else {
      setAdded(true);
      window.setTimeout(() => setAdded(false), 1800);
    }
  }
  return <div className="product-detail-page">
    <div className="section product-detail">
      <div><div className="detail-image"><img src={activeImage || gallery[0]} alt={`${product.name} cashews`} /></div>{gallery.length > 1 && <div className="product-gallery-thumbnails">{gallery.map((image, index) => <button className={activeImage === image ? "active" : ""} type="button" key={image} onClick={() => setActiveImage(image)} aria-label={`View product image ${index + 1}`}><img src={image} alt="" /></button>)}</div>}</div>
      <div className="detail-copy">
        <p className="eyebrow">{product.category} · CAMBODIAN HARVEST</p>
        <h1>{product.name}</h1>
        <div className="detail-rating"><span>★★★★★</span> {averageRating ? `${averageRating.toFixed(1)} / 5 · ${reviews.length} customer review${reviews.length === 1 ? "" : "s"}` : "No customer reviews yet"}</div>
        <strong className="detail-price">{format(selectedPrice)}</strong>
        <p className="detail-description">{product.description}</p>
        <div className="product-at-a-glance"><div><span>Category</span><strong>{product.category}</strong></div><div><span>Pack options</span><strong>{product.packageSizes?.join(" · ") || "Ask us"}</strong></div><div><span>Availability</span><strong>{availableStock > 0 ? "In stock" : "Currently unavailable"}</strong></div></div>
        <label className="field-label">Choose your size</label>
        <div className="size-options">{product.packageSizes?.map((option) => <button key={option} className={size === option ? "size-option selected" : "size-option"} onClick={() => setSize(option)}>{option}</button>)}</div>
        <div className="stock-status">{availableStock > 0 ? <><span className="stock-dot"></span> {availableStock} available now</> : "Currently out of stock"}</div>
        <div className="detail-actions"><div className="quantity-control"><button aria-label="Decrease quantity" onClick={() => setQuantity(Math.max(1, quantity - 1))}><Minus size={14} /></button><span>{quantity}</span><button aria-label="Increase quantity" onClick={() => setQuantity(Math.min(availableStock || 1, quantity + 1))}><Plus size={14} /></button></div><button className="button button-dark add-wide" disabled={!availableStock} onClick={() => addToCart()}>{added ? <><Check size={17} /> In your bag</> : <>Add to bag <ArrowRight size={16} /></>}</button></div>
        <button className="button button-outline buy-now-button" disabled={!availableStock} onClick={() => addToCart(true)}>Buy now <ArrowRight size={16} /></button>
        {variants.length > 0 && <div className="product-variants"><span className="field-label">Other {product.category.toLowerCase()} varieties</span><div>{variants.map((variant) => <Link key={variant.id} to={`/product/${variant.slug}`}>{variant.name}</Link>)}</div></div>}
        <div className="detail-promises"><div><Truck size={18} /><span>Free Cambodia delivery on orders over $50</span></div><div><Check size={18} /><span>Product ingredients are listed clearly below</span></div></div>
        <div className="product-info">
          <details open><summary>Flavor & how to enjoy</summary><p>{product.description} Enjoy by the handful, add a little crunch to breakfast or pair with fresh fruit. Cashew butter is lovely on toast, oats or in a simple sauce.</p></details>
          <details><summary>Ingredients & nutrition</summary><p>{product.ingredients}<br />{product.nutrition}<br /><small>Nutrition values shown here are sample listing information. Always check the final product label for verified nutrition and allergen details.</small></p></details>
          <details><summary>Storage & freshness</summary><p>Keep the package sealed in a cool, dry place away from direct sunlight. Follow the best-before date and storage guidance printed on the product packaging.</p></details>
          <details><summary>Delivery & returns</summary><p>Local delivery is estimated at $3.50 for orders below $50 and complimentary above that threshold. Payment is cash on delivery. Contact hello@kroyacashew.com for help with a damaged or incorrect order.</p></details>
        </div>
      </div>
    </div>
    <section className="section review-section">
      <div className="review-heading"><div><p className="eyebrow">FROM OUR CUSTOMERS</p><h2>Little notes from <em>your table.</em></h2></div><span>{reviews.length} review{reviews.length === 1 ? "" : "s"}</span></div>
      <div className="review-list">{reviews.map((review) => <article key={review.id}><div><strong>{review.customerName}</strong><span>{"★".repeat(review.rating)}{"☆".repeat(5 - review.rating)}</span></div><p>{review.comment}</p><time>{new Date(review.createdAt).toLocaleDateString()}</time></article>)}{reviews.length === 0 && <p className="small-muted">No customer reviews yet. If you have tried this product, share a helpful note.</p>}</div>
      <form className="review-form" onSubmit={submitReview}><h3>{user ? "Share your experience" : "Sign in to leave a review"}</h3>{reviewMessage && <div className="notice success">{reviewMessage}</div>}{reviewError && <div className="notice error">{reviewError}</div>}<div className="form-grid"><label>Rating<select value={reviewRating} onChange={(event) => setReviewRating(event.target.value)}>{[5, 4, 3, 2, 1].map((rating) => <option key={rating} value={rating}>{rating} star{rating === 1 ? "" : "s"}</option>)}</select></label><label className="full">Your review<textarea required minLength="10" maxLength="1000" rows="4" value={reviewComment} onChange={(event) => setReviewComment(event.target.value)} placeholder="What did you enjoy? Any serving or storage tips?" /></label></div><button className="button button-dark" disabled={reviewBusy}>{reviewBusy ? "Saving…" : user ? "Submit review" : "Sign in to review"} <ArrowRight size={15} /></button></form>
    </section>
    <section className="product-story-strip"><p className="eyebrow">A GOOD LITTLE REMINDER</p><h2>Real food, real ingredients, <em>read the label.</em></h2><p>Our sample catalog helps you explore KROYA. Before buying or serving, confirm ingredients, allergen information, nutrition and package size against the current product label.</p></section>
  </div>;
}

function discountSavings(discount, subtotal) {
  if (!discount || subtotal < Number(discount.minimumSubtotal ?? 0)) return 0;
  const amount = discount.type === "percent" ? subtotal * Number(discount.value) / 100 : Number(discount.value);
  return Math.round(Math.min(subtotal, amount) * 100) / 100;
}

function DiscountField({ items, subtotal }) {
  const { discount, setDiscount } = useCart();
  const { format } = useCurrency();
  const [code, setCode] = useState(discount?.code ?? "");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  async function apply(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    try {
      const result = await api("/orders/discounts/validate", {
        method: "POST",
        body: { code, items: items.map((item) => ({ productId: item.productId, quantity: item.quantity, packageSize: item.packageSize })) }
      });
      setDiscount(result.discount);
      setMessage(`${result.discount.code} applied — saving ${format(result.discount.amount)} at today's cart total.`);
    } catch (e) { setError(e.message); }
  }
  function remove() {
    setDiscount(null);
    setCode("");
    setError("");
    setMessage("Discount removed.");
  }
  return <div className="discount-field">
    <form onSubmit={apply}><label htmlFor="discount-code">Discount code</label><div><input id="discount-code" value={code} onChange={(event) => setCode(event.target.value)} placeholder="Enter a code" maxLength="40" /><button className="button button-outline" disabled={!code.trim()}>Apply</button></div></form>
    <small>Demo codes: WELCOME10 (10% off) · PANTRY5 ($5 off $30+).</small>
    {discount && <button className="remove-link" type="button" onClick={remove}>Remove {discount.code}</button>}
    {message && <p className="discount-success">{message}</p>}
    {error && <p className="discount-error">{error}</p>}
  </div>;
}

function Cart() {
  const { items, update, remove, subtotal, discount } = useCart();
  const { format } = useCurrency();
  const [shippingMethods, setShippingMethods] = useState([]);
  useEffect(() => { api("/marketing/shipping-methods").then(({ methods }) => setShippingMethods(methods)).catch(console.error); }, []);
  const shippingMethod = shippingMethods[0];
  const shipping = shippingFee(shippingMethod, subtotal);
  const savings = discountSavings(discount, subtotal);
  return <div className="section cart-page"><p className="eyebrow">A GOOD LITTLE HAUL</p><h1>Your bag, <em>your good things.</em></h1>
    {!items.length ? <div className="empty-state"><span>♡</span><h2>Your bag's taking a little breather.</h2><p>There's something lovely waiting in the pantry.</p><Link className="button button-dark" to="/shop">Explore the shop <ArrowRight size={16} /></Link></div> : <div className="cart-layout"><div className="cart-items">{items.map((item) => <article className="cart-line" key={item.key}><Link to={`/product/${item.slug}`}><img src={cashewImage(item)} alt={`${item.name} cashews`} /></Link><div className="cart-product"><Link to={`/product/${item.slug}`}><h3>{item.name}</h3></Link><span>{item.packageSize}</span><button className="remove-link" onClick={() => remove(item.key)}>Remove</button></div><div className="cart-qty"><button onClick={() => update(item.key, item.quantity - 1)} aria-label="Decrease quantity"><Minus size={13} /></button><span>{item.quantity}</span><button onClick={() => update(item.key, item.quantity + 1)} aria-label="Increase quantity"><Plus size={13} /></button></div><strong>{format(item.price * item.quantity)}</strong></article>)}</div><aside className="order-summary"><h2>A little summary</h2><div><span>Subtotal</span><span>{format(subtotal)}</span></div><DiscountField items={items} subtotal={subtotal} />{discount && <div><span>Discount · {discount.code}</span><span>−{format(savings)}</span></div>}<div><span>Delivery</span><span>{shipping === 0 ? "On us" : format(shipping)}</span></div><p>{subtotal >= 50 ? "Lovely — your delivery is on us." : `You're ${format(Math.max(0, 50 - subtotal))} away from complimentary delivery.`}</p><div className="summary-total"><strong>Total</strong><strong>{format(subtotal - savings + shipping)}</strong></div><Link className="button button-dark checkout-button" to="/checkout">Make it yours <ArrowRight size={16} /></Link><Link className="continue-link" to="/shop">← Keep browsing</Link></aside><div className="cart-help"><h2>Delivery, in a nutshell</h2><p>Orders below $50 currently show a $3.50 Cambodia delivery estimate. Spend $50 or more for complimentary delivery. International shipping rates are not configured yet.</p><p>We currently accept cash on delivery only. Need help with an order? <Link to="/contact">Contact our team</Link>.</p></div></div>}
  </div>;
}

function Checkout() {
  const { items, subtotal, clear, discount } = useCart();
  const { format } = useCurrency();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [done, setDone] = useState(null);
  const [addresses, setAddresses] = useState([]);
  const [shippingMethods, setShippingMethods] = useState([]);
  const [shippingMethodId, setShippingMethodId] = useState("");
  const [selectedAddressId, setSelectedAddressId] = useState("");
  const [saveAddress, setSaveAddress] = useState(false);
  const [form, setForm] = useState({ name: user?.name ?? "", email: user?.email ?? "", phone: "", address: "", city: "", country: "Cambodia", postalCode: "" });
  useEffect(() => {
    api("/marketing/shipping-methods").then(({ methods }) => {
      setShippingMethods(methods);
      setShippingMethodId((current) => current || String(methods[0]?.id ?? ""));
    }).catch((e) => setError(e.message));
  }, []);
  useEffect(() => {
    if (!user) return;
    api("/auth/me/addresses").then(({ addresses: saved }) => {
      setAddresses(saved);
      const preferred = saved.find((address) => address.isDefault);
      if (preferred) {
        setSelectedAddressId(String(preferred.id));
        setForm((current) => ({
          ...current, name: preferred.recipient, phone: preferred.phone, address: preferred.address,
          city: preferred.city, country: preferred.country, postalCode: preferred.postalCode
        }));
      }
    }).catch((e) => setError(e.message));
  }, [user?.id]);
  if (!items.length && !done) return <div className="section empty-state"><h2>Your bag is waiting for something good.</h2><Link to="/shop" className="button button-dark">Browse the pantry</Link></div>;
  if (!user && !done) return <section className="section checkout-login-required">
    <p className="eyebrow">YOUR GOOD THINGS ARE SAVED</p>
    <h1>One little step before <em>checkout.</em></h1>
    <p>Sign in or create an account to place your order and follow its delivery updates. Your shopping bag will stay right here.</p>
    <div className="checkout-login-actions">
      <Link className="button button-dark" to="/login?next=%2Fcheckout">Sign in to continue <ArrowRight size={16} /></Link>
      <Link className="button button-outline" to="/register?next=%2Fcheckout">Create an account</Link>
      <Link className="continue-link" to="/cart">Return to your bag</Link>
    </div>
    <div className="checkout-login-items">{items.map((item) => <div key={item.key}><span>{item.name} · {item.packageSize} × {item.quantity}</span><strong>{format(item.price * item.quantity)}</strong></div>)}</div>
  </section>;
  const savings = discountSavings(discount, subtotal);
  const shippingMethod = shippingMethods.find((method) => String(method.id) === shippingMethodId);
  const shipping = shippingFee(shippingMethod, subtotal);
  function chooseSavedAddress(value) {
    setSelectedAddressId(value);
    const saved = addresses.find((address) => String(address.id) === value);
    if (!saved) {
      setForm((current) => ({ ...current, name: user?.name ?? current.name, email: user?.email ?? current.email, phone: "", address: "", city: "", country: "Cambodia", postalCode: "" }));
      return;
    }
    setForm((current) => ({
      ...current, name: saved.recipient, phone: saved.phone, address: saved.address,
      city: saved.city, country: saved.country, postalCode: saved.postalCode
    }));
  }
  async function placeOrder(event) {
    event.preventDefault();
    if (!user) { navigate("/login?next=/checkout"); return; }
    setError("");
    if (!shippingMethod) { setError("Delivery is not configured for this address yet. Contact our team for a quote."); return; }
    try {
      if (saveAddress && !selectedAddressId) {
        await api("/auth/me/addresses", { method: "POST", body: {
          recipient: form.name, phone: form.phone, address: form.address, city: form.city,
          country: form.country, postalCode: form.postalCode, isDefault: true
        } });
      }
      const { order } = await api("/orders", { method: "POST", body: {
        items: items.map((item) => ({ productId: item.productId, quantity: item.quantity, packageSize: item.packageSize })),
        shippingAddress: form, paymentMethod: "Cash on delivery", shippingMethodId: Number(shippingMethodId),
        discountCode: discount?.code ?? ""
      } });
      clear();
      setDone(order);
    } catch (e) { setError(e.message); }
  }
  if (done) return <div className="section success-panel"><div className="success-icon"><Check /></div><p className="eyebrow">A LITTLE SOMETHING TO LOOK FORWARD TO</p><h1>Thank you, {form.name.split(" ")[0]}.</h1><p>Your order <strong>#{done.id}</strong> is confirmed. We'll be in touch as it makes its way to you.</p><span className="status-pill">Cash on delivery · {done.status}</span><Link className="button button-dark" to={`/track-order/${done.id}`}>Track this order <ArrowRight size={16} /></Link></div>;
  return <div className="section checkout-page"><div><p className="eyebrow">THE LAST LITTLE STEP</p><h1>Let's get the good things <em>to you.</em></h1>{!user && <div className="notice">Already have an account? <Link to="/login?next=/checkout">Sign in</Link> — checkout needs an account so you can follow your order.</div>}{error && <div className="notice error">{error}</div>}
    <div className="checkout-guidance"><h2>What happens next?</h2><ol><li>We save your order to your account so you can follow its status.</li><li>Our team confirms the order and local delivery details with you.</li><li>Pay the courier in cash when your order arrives.</li></ol><p>Delivery fees come from the current KROYA delivery settings. International carrier rates and online payments are not set up yet.</p></div>
    <DiscountField items={items} subtotal={subtotal} />
    <form className="checkout-form" onSubmit={placeOrder}><h2>Your details</h2>{user && <label>Choose a saved address<select value={selectedAddressId} onChange={(event) => chooseSavedAddress(event.target.value)}><option value="">Enter a new delivery address</option>{addresses.map((saved) => <option key={saved.id} value={saved.id}>{saved.recipient} · {saved.city}, {saved.country}{saved.isDefault ? " · Default" : ""}</option>)}</select></label>}<div className="form-grid"><label>Full name<input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label><label>Email address<input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label><label className="full">Street address<input required value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></label><label>City / province<input required value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} /></label><label>Country<select value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })}><option value="Cambodia">Cambodia</option><option value="United States" disabled>United States (quote required)</option><option value="Australia" disabled>Australia (quote required)</option><option value="France" disabled>France (quote required)</option><option value="Singapore" disabled>Singapore (quote required)</option></select></label><label>Postal code <span className="optional">(optional)</span><input value={form.postalCode} onChange={(e) => setForm({ ...form, postalCode: e.target.value })} /></label><label>Phone <span className="optional">(optional)</span><input type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></label></div>{user && !selectedAddressId && <label className="save-address-choice"><input type="checkbox" checked={saveAddress} onChange={(e) => setSaveAddress(e.target.checked)} /> Save this as my default address</label>}<h2>Shipping & payment</h2>{shippingMethods.length ? <label>Delivery method<select value={shippingMethodId} onChange={(event) => setShippingMethodId(event.target.value)}>{shippingMethods.map((method) => <option key={method.id} value={method.id}>{method.name} · {shippingFee(method, subtotal) === 0 ? "Free" : format(shippingFee(method, subtotal))}</option>)}</select></label> : <p className="notice">No delivery method is configured. Please contact our team for a quote.</p>}<p className="small-muted">International delivery needs a manual quote—contact us before ordering.</p><label>Payment method<select value="Cash on delivery" disabled><option value="Cash on delivery">Cash on delivery — available</option></select></label><p className="small-muted">KHQR / Bakong, bank transfers, cards and PayPal stay unavailable until their secure provider integrations and business accounts are configured.</p><button className="button button-dark checkout-button" disabled={!shippingMethod}>Place my order <ArrowRight size={16} /></button></form></div><aside className="order-summary"><h2>Your good things</h2>{items.map((item) => <div key={item.key}><span>{item.name} · {item.packageSize} × {item.quantity}</span><span>{format(item.price * item.quantity)}</span></div>)}<div><span>Subtotal</span><span>{format(subtotal)}</span></div>{discount && <div><span>Discount · {discount.code}</span><span>−{format(savings)}</span></div>}<div><span>Delivery{shippingMethod ? ` · ${shippingMethod.name}` : ""}</span><span>{shipping === 0 ? "On us" : format(shipping)}</span></div><div className="summary-total"><strong>Total</strong><strong>{format(subtotal - savings + shipping)}</strong></div><p className="small-muted">The server checks prices, stock, promotion validity and delivery costs when you place the order.</p></aside></div>;
}

function AuthPage({ mode }) {
  const isRegister = mode === "register";
  const { signIn } = useAuth();
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const [params] = useSearchParams();
  async function submit(event) {
    event.preventDefault(); setError(""); setBusy(true);
    try {
      const data = await api(`/auth/${isRegister ? "register" : "login"}`, { method: "POST", body: form });
      signIn(data);
      navigate(params.get("next") || (data.user.role === "admin" ? "/admin" : "/account"));
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  }
  return <main className="auth-standalone">
    <div className="auth-brand-block">
      <Link to="/" className="brand"><span className="brand-mark">K</span><span>KROYA<small>CASHEW</small></span></Link>
      <p>From Cambodia's farms to your table.</p>
    </div>
    <section className="auth-card">
      <p className="auth-site-note">PREMIUM CAMBODIAN CASHEWS · GROWN WITH CARE</p>
      <p className="eyebrow">{isRegister ? "A PLACE AT OUR TABLE" : "WELCOME BACK"}</p>
      <h1>{isRegister ? "Come on in." : "Lovely to see you."}</h1>
      <p>{isRegister ? "Create an account to save your details and follow your orders." : "Sign in to find your orders and favorite pantry things."}</p>
      {error && <div className="notice error">{error}</div>}
      <form onSubmit={submit}>
        {isRegister && <label>Your name<input required minLength="2" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>}
        <label>Email address<input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
        <label>Password<input required type="password" minLength="8" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></label>
        <button className="button button-dark checkout-button" disabled={busy}>{busy ? "One moment…" : isRegister ? "Create your account" : "Sign in"} <ArrowRight size={16} /></button>
      </form>
      <p className="auth-switch">{isRegister ? "Already have a little spot here?" : "New to our table?"} <Link to={isRegister ? "/login" : "/register"}>{isRegister ? "Sign in" : "Create an account"}</Link></p>
      <p className="auth-security">Your password is protected using a one-way password hash. We use your account to keep your order history together; never share your password with anyone.</p>
    </section>
    <Link to="/" className="auth-back-link">Back to the website</Link>
  </main>;
}

function OrderHistory({ orders, loading = false }) {
  const { format } = useCurrency();
  return <section className="account-panel">
    <h2>Your orders</h2>
    <p className="account-help">Follow order status updates here. For a hand with an order, <Link to="/contact">contact our team</Link>.</p>
    {loading ? <p>Loading your orders…</p> : orders.length ? <div className="table-wrap"><table><thead><tr><th>Order</th><th>Date</th><th>Good things</th><th>Total</th><th>Status</th><th>Track</th></tr></thead><tbody>{orders.map((order) => <tr key={order.id}><td>#{order.id}</td><td>{new Date(order.createdAt).toLocaleDateString()}</td><td>{order.items.map((item) => `${item.name} · ${item.packageSize} × ${item.quantity}`).join(", ")}</td><td>{format(order.total)}</td><td><span className={`status-pill status-${order.status}`}>{order.status}</span></td><td><Link to={`/track-order/${order.id}`}>Track order</Link></td></tr>)}</tbody></table></div> : <div className="empty-state"><span>♡</span><h2>No orders just yet.</h2><p>When you place an order, the date, items, total and fulfillment status will be gathered here.</p><Link to="/shop" className="button button-dark">Find your favorites</Link></div>}
  </section>;
}

function OrdersPage() {
  const { user } = useAuth();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(Boolean(user));
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user) {
      setOrders([]);
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    setError("");
    api("/orders/mine")
      .then(({ orders: rows }) => { if (active) setOrders(rows); })
      .catch((e) => { if (active) setError(e.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [user?.id]);

  if (!user) return <div className="section empty-state"><span>♡</span><h1>Your orders are waiting.</h1><p>Sign in to see order updates and tracking details.</p><Link to="/login?next=%2Forders" className="button button-dark">Sign in to view orders</Link><p>New here? <Link to="/register?next=%2Forders">Create an account</Link></p></div>;
  return <div className="section account-page">
    <div className="account-heading"><div><p className="eyebrow">ORDER HISTORY</p><h1>Your <em>orders.</em></h1><p>Order updates for {user.email}</p></div><Link to="/account" className="button button-outline">My account</Link></div>
    {error && <div className="notice error">{error}</div>}
    <OrderHistory orders={orders} loading={loading} />
  </div>;
}

function Account() {
  const { user, signOut, updateUser } = useAuth();
  const [addresses, setAddresses] = useState([]);
  const [error, setError] = useState("");
  const [profile, setProfile] = useState({ name: user?.name ?? "", email: user?.email ?? "" });
  const [profileMessage, setProfileMessage] = useState("");
  const [addressMessage, setAddressMessage] = useState("");
  const [addressForm, setAddressForm] = useState({ recipient: "", phone: "", address: "", city: "", country: "Cambodia", postalCode: "", isDefault: false });
  const [busy, setBusy] = useState(false);
  async function loadAddresses() {
    const result = await api("/auth/me/addresses");
    setAddresses(result.addresses);
  }
  useEffect(() => {
    if (!user) return;
    setProfile({ name: user.name, email: user.email });
    api("/auth/me/addresses")
      .then(({ addresses: saved }) => setAddresses(saved))
      .catch((e) => setError(e.message));
  }, [user?.id]);
  if (!user) return <div className="section empty-state"><h2>Your account is just around the corner.</h2><Link to="/login" className="button button-dark">Sign in</Link></div>;
  async function updateProfile(event) {
    event.preventDefault();
    setError("");
    setProfileMessage("");
    try {
      const { user: saved } = await api("/auth/me", { method: "PATCH", body: profile });
      updateUser(saved);
      setProfileMessage("Your profile has been updated.");
    } catch (e) { setError(e.message); }
  }
  async function addAddress(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setAddressMessage("");
    try {
      await api("/auth/me/addresses", { method: "POST", body: addressForm });
      await loadAddresses();
      setAddressForm({ recipient: "", phone: "", address: "", city: "", country: "Cambodia", postalCode: "", isDefault: false });
      setAddressMessage("Your delivery address has been saved.");
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }
  async function makeDefault(address) {
    try {
      await api(`/auth/me/addresses/${address.id}`, { method: "PATCH", body: { isDefault: true } });
      await loadAddresses();
    } catch (e) { setError(e.message); }
  }
  async function deleteAddress(address) {
    try {
      await api(`/auth/me/addresses/${address.id}`, { method: "DELETE" });
      await loadAddresses();
    } catch (e) { setError(e.message); }
  }
  return <div className="section account-page">
    <div className="account-heading"><div><p className="eyebrow">YOUR LITTLE CORNER</p><h1>Good to see you, <em>{user.name.split(" ")[0]}.</em></h1><p>{user.email}</p></div><div className="account-heading-actions"><Link to="/orders" className="button button-outline">View orders</Link><button className="button button-outline" onClick={() => { signOut(); window.location.href = "/"; }}>Sign out</button></div></div>
    <div className="account-summary"><div><span>Account name</span><strong>{user.name}</strong></div><div><span>Email for order updates</span><strong>{user.email}</strong></div></div>
    {error && <div className="notice error">{error}</div>}
    <section className="account-panel"><h2>Your profile</h2>{profileMessage && <div className="notice success">{profileMessage}</div>}<form className="account-profile-form" onSubmit={updateProfile}><label>Your name<input required minLength="2" maxLength="100" value={profile.name} onChange={(event) => setProfile({ ...profile, name: event.target.value })} /></label><label>Email address<input required type="email" value={profile.email} onChange={(event) => setProfile({ ...profile, email: event.target.value })} /></label><button className="button button-outline">Save profile</button></form></section>
    <section className="account-panel"><h2>Delivery addresses</h2><p className="account-help">Save an address to select it quickly at checkout. Cambodia delivery is active; international addresses can be saved but need a manual shipping quote.</p>{addressMessage && <div className="notice success">{addressMessage}</div>}{addresses.length > 0 && <div className="saved-addresses">{addresses.map((address) => <article key={address.id}><div><strong>{address.recipient}{address.isDefault && <span className="default-label">Default</span>}</strong><p>{address.address}, {address.city}, {address.country} {address.postalCode}</p>{address.phone && <small>{address.phone}</small>}</div><div>{!address.isDefault && <button className="remove-link" onClick={() => makeDefault(address)}>Make default</button>}<button className="remove-link" onClick={() => deleteAddress(address)}>Remove</button></div></article>)}</div>}<form className="admin-form address-form" onSubmit={addAddress}><h3>Add a delivery address</h3><div className="form-grid"><label>Recipient<input required maxLength="100" value={addressForm.recipient} onChange={(event) => setAddressForm({ ...addressForm, recipient: event.target.value })} /></label><label>Phone<input type="tel" maxLength="40" value={addressForm.phone} onChange={(event) => setAddressForm({ ...addressForm, phone: event.target.value })} /></label><label className="full">Street address<input required maxLength="250" value={addressForm.address} onChange={(event) => setAddressForm({ ...addressForm, address: event.target.value })} /></label><label>City / province<input required maxLength="100" value={addressForm.city} onChange={(event) => setAddressForm({ ...addressForm, city: event.target.value })} /></label><label>Country<input required maxLength="100" value={addressForm.country} onChange={(event) => setAddressForm({ ...addressForm, country: event.target.value })} /></label><label>Postal code<input maxLength="30" value={addressForm.postalCode} onChange={(event) => setAddressForm({ ...addressForm, postalCode: event.target.value })} /></label></div><label className="save-address-choice"><input type="checkbox" checked={addressForm.isDefault} onChange={(event) => setAddressForm({ ...addressForm, isDefault: event.target.checked })} /> Make this my default address</label><button className="button button-dark" disabled={busy}>{busy ? "Saving…" : "Save address"}</button></form></section>
  </div>;
}

function OrderTracking() {
  const { id } = useParams();
  const { format } = useCurrency();
  const [order, setOrder] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    setOrder(null);
    api(`/orders/mine/${id}`).then(({ order: result }) => setOrder(result)).catch((e) => setError(e.message));
  }, [id]);
  if (error) return <div className="section empty-state"><h2>We couldn't find that order.</h2><p>{error}</p><Link to="/account" className="button button-dark">Back to your account</Link></div>;
  if (!order) return <div className="loading-state">Finding your order…</div>;
  const steps = ["pending", "confirmed", "processing", "packed", "shipped", "delivered"];
  const currentStep = steps.indexOf(order.status);
  return <div className="section tracking-page"><Link to="/account" className="underlined"><ArrowLeft size={15} /> My account</Link><p className="eyebrow">ORDER UPDATE</p><h1>Your order <em>#{order.id}</em></h1><p>Placed {new Date(order.createdAt).toLocaleString()} · {order.paymentMethod}</p>{order.status === "cancelled" || order.status === "refunded" ? <div className="notice error">This order is {order.status}. Contact our team if you have questions.</div> : <ol className="tracking-steps">{steps.map((step, index) => <li className={index <= currentStep ? "complete" : ""} key={step}><span>{index < currentStep ? "✓" : index + 1}</span><div><strong>{step[0].toUpperCase() + step.slice(1)}</strong><small>{index === currentStep ? "Current status" : index < currentStep ? "Completed" : "Not started"}</small></div></li>)}</ol>}{order.trackingNumber && <div className="tracking-number"><span>Carrier tracking number</span><strong>{order.trackingNumber}</strong></div>}<div className="tracking-summary"><h2>Order summary</h2>{order.items.map((item) => <div key={`${item.productId}-${item.packageSize}`}><span>{item.name} · {item.packageSize} × {item.quantity}</span><span>{format(item.price * item.quantity)}</span></div>)}<div><span>Delivery address</span><span>{order.shippingAddress.address}, {order.shippingAddress.city}, {order.shippingAddress.country}</span></div><div><span>Delivery fee</span><span>{order.shipping === 0 ? "Free" : format(order.shipping)}</span></div>{order.discountAmount > 0 && <div><span>Discount · {order.discountCode}</span><span>−{format(order.discountAmount)}</span></div>}<div className="summary-total"><strong>Total</strong><strong>{format(order.total)}</strong></div></div></div>;
}

function Wholesale() {
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [form, setForm] = useState({ name: "", email: "", company: "", country: "", quantity: "", message: "" });
  async function submit(event) {
    event.preventDefault(); setError(""); setMessage("");
    try { const result = await api("/wholesale/inquiries", { method: "POST", body: form }); setMessage(result.message); setForm({ name: "", email: "", company: "", country: "", quantity: "", message: "" }); }
    catch (e) { setError(e.message); }
  }
  return <><section className="wholesale-hero"><div><p className="eyebrow eyebrow-light">A GOOD THING, IN GOOD COMPANY</p><h1>Let's make room<br />for <em>something good.</em></h1><p>For shops, cafes, thoughtful businesses and people who believe good food should travel.</p></div></section><section className="section wholesale-content"><div><p className="eyebrow">GROWN WITH CARE, SHARED WITH YOU</p><h2>A little closer<br />to the <em>source.</em></h2><p>We work directly with Cambodian growers and make our products in small, considered batches. Tell us a little about your business and we'll put together something that feels right.</p><ul className="check-list"><li><Check size={16} /> Flexible case sizes and product selection</li><li><Check size={16} /> Raw, roasted, seasoned and cashew butter options</li><li><Check size={16} /> Private label conversations welcome</li><li><Check size={16} /> Export documentation support by request</li></ul><p className="small-muted">Wholesale minimums, case packs, pricing, lead times and export arrangements are confirmed individually. International shipping and import requirements depend on the destination and are not quoted automatically.</p></div><form className="inquiry-form" onSubmit={submit}><p className="eyebrow">TELL US A LITTLE</p><h2>Request a conversation</h2><p className="form-intro">Share your company, destination and estimated volume. Our team can follow up about available products, samples, pricing and delivery options.</p>{message && <div className="notice success">{message}</div>}{error && <div className="notice error">{error}</div>}<label>Your name<input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label><label>Work email<input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label><label>Company<input required value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} /></label><div className="form-grid"><label>Country<input required value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} /></label><label>Estimated quantity<input required placeholder="e.g. cases per month" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} /></label></div><label>What do you have in mind?<textarea rows="4" required minLength="10" placeholder="Products, package sizes, delivery needs or questions…" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} /></label><button className="button button-dark">Send a little note <ArrowRight size={16} /></button></form></section><section className="wholesale-steps"><div className="wholesale-step"><span>01</span><h3>Tell us what you need</h3><p>Include your destination, product interests and estimated order volume.</p></div><div className="wholesale-step"><span>02</span><h3>We review the details</h3><p>Our team follows up to discuss availability, pack formats, lead times and pricing.</p></div><div className="wholesale-step"><span>03</span><h3>Confirm before ordering</h3><p>Get a written quotation with delivery and export terms before committing.</p></div></section></>;
}

function Contact() {
  const [form, setForm] = useState({ name: "", email: "", subject: "", message: "" });
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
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
  return <div className="page-shell">
    <section className="page-intro"><p className="eyebrow">WE’RE HERE TO HELP</p><h1>Let’s have a <em>conversation.</em></h1><p>Questions about an order, a product or working together? Send our team a note.</p></section>
    <section className="section contact-layout"><div><p className="eyebrow">A REAL PERSON, PLEASE</p><h2>We’d love to <em>hear from you.</em></h2><p>For order and product questions, write to us and include your order number if you have one.</p><a className="contact-email" href="mailto:hello@kroyacashew.com">hello@kroyacashew.com</a><p className="small-muted">Our contact form is saved securely for the KROYA team to follow up. Social media account links will be added when official brand profiles are available.</p></div>
      <form className="inquiry-form" onSubmit={submit}><p className="eyebrow">SEND A LITTLE NOTE</p><h2>How can we help?</h2>{message && <div className="notice success">{message}</div>}{error && <div className="notice error">{error}</div>}<label>Your name<input required maxLength="100" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label><label>Email address<input required type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} /></label><label>Subject<input required maxLength="150" value={form.subject} onChange={(event) => setForm({ ...form, subject: event.target.value })} /></label><label>Your message<textarea required minLength="10" maxLength="2000" rows="5" value={form.message} onChange={(event) => setForm({ ...form, message: event.target.value })} /></label><button className="button button-dark" disabled={busy}>{busy ? "Sending…" : "Send message"} <ArrowRight size={16} /></button></form>
    </section>
  </div>;
}

function About() {
  return <><section className="about-hero"><div><p className="eyebrow eyebrow-light">A STORY ROOTED IN HOME</p><h1>Goodness grows<br />from <em>where we begin.</em></h1><p>From Cambodia's farms to your table — made with care, and shared with love.</p></div></section><section className="section about-story"><div className="about-text"><p className="eyebrow">OUR LITTLE BEGINNING</p><h2>More than a<br />handful of <em>good.</em></h2><p>KROYA means food, and a meal shared is one of the ways we say we care. We started with a simple thought: Cambodia's cashews deserve to be known, enjoyed and celebrated far beyond their home.</p><p>Our aim is to make the origin of each cashew part of the experience: clear product information, careful preparation and a direct connection to the people and place behind the harvest.</p><p>We keep our promise simple: celebrate Cambodian cashews, make products that let their flavor lead, and treat every partnership with respect.</p><Link className="underlined" to="/shop">Taste what we mean <ArrowRight size={15} /></Link></div><img src={photos.about} alt="Cashew kernels arranged for a product photograph" /></section><section className="values values-green"><p className="eyebrow eyebrow-light">OUR PROMISE, IN THREE LITTLE THINGS</p><div className="value-grid"><div><span>01</span><h3>Respect the harvest</h3><p>Good ingredients come from good relationships with the people who grow them.</p></div><div><span>02</span><h3>Keep it honest</h3><p>Carefully made food, ingredient lists you can read, and no clever shortcuts.</p></div><div><span>03</span><h3>Share the good</h3><p>Every order helps more people discover the richness of Cambodia's harvest.</p></div></div></section><section className="about-process section"><div><p className="eyebrow">OUR APPROACH</p><h2>Care at every <em>little step.</em></h2></div><div className="about-process-list"><article><b>01 · Sourcing</b><p>Choose and communicate the product's Cambodian cashew origin as clearly as possible.</p></article><article><b>02 · Preparation</b><p>Match the product style — raw, roasted, seasoned or ground — to the ingredients on its label.</p></article><article><b>03 · Sharing</b><p>Give customers the details they need to make an informed choice, including package size, ingredients and storage.</p></article></div></section></>;
}

const journalEntries = [
  {
    slug: "cashew-nutrition",
    category: "CASHEW NUTRITION",
    topic: "Nutrition",
    title: "A little nut, a whole lot of goodness",
    description: "Get to know cashews' nutrients, serving ideas and what to check on the label.",
    image: "/images/cashew-unpeeled.jpg",
    date: "A note from our kitchen",
    minutes: 3,
    sections: [
      { heading: "What’s in a cashew?", paragraphs: ["Cashews provide plant-based protein, dietary fat and carbohydrates, along with nutrients such as copper and magnesium. The amount in a serving depends on the portion, variety and how the cashews are prepared.", "Roasting, added oil, salt, sugar, honey or other seasonings can change the nutrition information. For accurate numbers, use the nutrition panel on the package you have rather than a general estimate."] },
      { heading: "Make the portion work for you", paragraphs: ["A small handful can add crunch to breakfast, salads, noodles or grain bowls. Pairing cashews with fruit or vegetables is an easy way to make a snack feel more filling and varied.", "If you are comparing products, check the serving size as well as the calories and nutrients per serving. A package may list values for a portion that differs from how much you usually eat."] },
      { heading: "A note about allergies", paragraphs: ["Cashews are tree nuts and can cause serious allergic reactions. Read the allergen statement every time, especially on mixed or flavored products, and follow advice from your healthcare professional. Nutrition information is general and is not personal medical advice."] }
    ]
  },
  {
    slug: "cambodian-cashew-agriculture",
    category: "CAMBODIAN AGRICULTURE",
    topic: "Cambodian agriculture",
    title: "Where our Cambodian harvest begins",
    description: "A closer look at the cashew tree, the harvest journey and the details that make an origin story trustworthy.",
    image: "/images/cashew-fruit.jpg",
    date: "Stories from home",
    minutes: 4,
    sections: [
      { heading: "From tree to kernel", paragraphs: ["Cashews grow on cashew trees. The nut develops outside the cashew apple, attached beneath it. After harvest, the nuts need careful processing before the familiar edible kernel is ready to eat.", "The journey from harvest to pantry can include drying, sorting, shelling, grading and packing. Each step affects quality and requires care; the exact process depends on the grower and processor."] },
      { heading: "Celebrating Cambodia with care", paragraphs: ["Cambodia has a strong agricultural tradition, and Cambodian cashews are an important part of the country’s food and farming story. Supporting local producers can help bring more attention to the people and skills behind the harvest.", "A meaningful origin claim should be backed by traceable supplier and batch information. We want customers to be able to learn where a product was grown and processed, so specific farm, province and sourcing details should be confirmed for each batch rather than assumed from a general brand story."] },
      { heading: "What to look for", paragraphs: ["Look for clear origin information, a named producer or importer, and a way to contact the seller with questions. For wholesale purchases, buyers can ask about harvest timing, processing, food-safety documentation and export requirements before placing an order."] }
    ]
  },
  {
    slug: "cashew-butter-breakfast",
    category: "CASHEW RECIPES",
    topic: "Recipes",
    title: "The simplest cashew butter breakfast",
    description: "Make a quick banana and cashew butter toast, with a little crunch on top.",
    image: photos.butter,
    date: "A little recipe",
    minutes: 2,
    sections: [
      { heading: "What you’ll need", paragraphs: ["Makes one serving. Gather one slice of toast, one tablespoon of cashew butter, half a banana and one teaspoon of chopped cashews. Cinnamon is optional; a small drizzle of honey is optional too."] },
      { heading: "Put it together", items: ["Toast the bread until it is as crisp as you like.", "Spread the cashew butter over the warm toast.", "Add sliced banana and sprinkle with chopped cashews.", "Finish with cinnamon or a little honey, if you like, and enjoy straight away."] },
      { heading: "Easy variations", paragraphs: ["Try sliced pear instead of banana, add a spoonful of plain yogurt on the side, or stir cashew butter into warm oats. For a savory option, skip the fruit and pair the spread with toast and sliced cucumber.", "Cashews are tree nuts. Check product packaging for allergen warnings, ingredients and storage instructions; use a clean utensil when serving from the jar."] }
    ]
  },
  {
    slug: "everyday-cashew-ideas",
    category: "HEALTHY LIVING",
    topic: "Healthy living",
    title: "A few easy ways to enjoy cashews",
    description: "Simple snack and meal ideas for adding cashews to everyday cooking.",
    image: "/images/cashew-hand.jpg",
    date: "Everyday ideas",
    minutes: 3,
    sections: [
      { heading: "Add crunch to familiar meals", paragraphs: ["Scatter chopped roasted cashews over roasted vegetables, rice bowls or noodle dishes just before serving. A small amount adds texture and a mild, buttery flavor.", "For a quick snack, combine cashews with dried fruit or plain popcorn. Keep portions in mind, and check the labels on every ingredient if you are managing an allergy or dietary restriction."] },
      { heading: "Blend into sauces and spreads", paragraphs: ["Soaked cashews can be blended with water and seasonings to make a creamy base for sauces. Adjust the texture gradually and refrigerate leftovers promptly in a clean, covered container.", "Cashew butter is an easy addition to oatmeal, smoothies and toast. Stir the jar if natural oil has separated, and follow the package directions after opening."] },
      { heading: "Keep it balanced and safe", paragraphs: ["Cashews can be one part of a varied diet; no single food is a shortcut to health. Choose plain or seasoned varieties based on your preferences, and compare the ingredient and nutrition panels when that matters to you.", "Tree-nut allergies can be serious. Avoid cashews if you have been told to do so, and take cross-contact warnings on packaging seriously."] }
    ]
  },
  {
    slug: "read-a-cashew-label",
    category: "BRAND NOTES",
    topic: "Brand notes",
    title: "What to look for on a cashew label",
    description: "A practical guide to ingredients, allergens, pack sizes, dates and storage details.",
    image: "/images/cashew-salted.jpg",
    date: "From the KROYA pantry",
    minutes: 3,
    sections: [
      { heading: "Start with the ingredients", paragraphs: ["A short ingredient list makes it easier to see what is in the pack. Plain cashews may list just cashews; flavored varieties can include salt, honey, spices, cacao, sweeteners or oils.", "Check the allergen statement even when a product looks familiar. Recipes and manufacturing processes can change, and some products may be made in facilities that also handle other allergens."] },
      { heading: "Check the details before buying", items: ["Net weight and package size, so you can compare value fairly.", "Best-before date and any batch or lot code.", "Nutrition information per serving, including the serving size.", "Storage instructions, particularly after opening.", "Seller or manufacturer contact details for questions or concerns."] },
      { heading: "A transparent note from KROYA", paragraphs: ["Product descriptions and nutrition examples on this website are starter catalog information. Always treat the current physical package as the source of truth for ingredients, allergens, nutrition, origin and dates. If any product detail is missing or unclear, contact the seller before eating or ordering."] }
    ]
  }
];
function Journal() {
  return <div className="page-shell"><section className="page-intro"><p className="eyebrow">NOTES FROM OUR TABLE</p><h1>A little more <em>good to know.</em></h1><p>Stories, simple recipes and little things we've learned along the way.</p><div className="journal-topics">{journalEntries.map((entry) => <Link key={entry.slug} to={`/journal/${entry.slug}`}>{entry.topic}</Link>)}</div></section><section className="section journal-grid">{journalEntries.map((entry) => <Link className="journal-card" key={entry.slug} to={`/journal/${entry.slug}`}><img src={entry.image} alt={entry.title} /><p className="eyebrow">{entry.category}</p><h2>{entry.title}</h2><p>{entry.description}</p><span>{entry.minutes} min read · {entry.date}</span><span className="journal-read">Read full article <ArrowRight size={14} /></span></Link>)}</section><p className="journal-disclaimer">General food information only. Nutrition and allergen details vary by product; check the current packaging and consult a qualified health professional for personal dietary guidance.</p></div>;
}

function JournalArticle() {
  const { slug } = useParams();
  const entry = journalEntries.find((item) => item.slug === slug);
  if (!entry) return <NotFound />;

  return <div className="journal-article page-shell">
    <Link className="journal-back underlined" to="/journal"><ArrowLeft size={14} /> Back to the journal</Link>
    <article>
      <header className="journal-article-header">
        <p className="eyebrow">{entry.category}</p>
        <h1>{entry.title}</h1>
        <p className="journal-article-summary">{entry.description}</p>
        <span>{entry.minutes} min read · {entry.date}</span>
      </header>
      <img className="journal-article-image" src={entry.image} alt={entry.title} />
      <div className="journal-article-content">
        {entry.sections.map((section) => <section key={section.heading}>
          <h2>{section.heading}</h2>
          {section.paragraphs?.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
          {section.items && <ul>{section.items.map((item) => <li key={item}>{item}</li>)}</ul>}
        </section>)}
        <aside className="journal-article-note"><strong>A little reminder</strong><p>Product ingredients, nutrition, origin and storage details can vary by batch. Check the current package for verified information.</p></aside>
      </div>
    </article>
    <section className="journal-more"><p className="eyebrow">MORE FROM OUR TABLE</p><h2>Keep reading <em>something good.</em></h2><div>{journalEntries.filter((item) => item.slug !== entry.slug).slice(0, 3).map((item) => <Link key={item.slug} to={`/journal/${item.slug}`}><img src={item.image} alt="" /><span>{item.topic}</span><strong>{item.title}</strong></Link>)}</div></section>
  </div>;
}

function Admin() {
  const [tab, setTab] = useState("overview");
  const [data, setData] = useState({});
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [period, setPeriod] = useState("monthly");
  const [productForm, setProductForm] = useState({ name: "", category: "Cashew Nuts", description: "", price: "", stock: "", packageSizes: "250g, 500g", packagePrices: "", discountPrices: "{}", ingredients: "", nutrition: "", stockThreshold: "10", published: true, featured: false });
  const [editingProductId, setEditingProductId] = useState(null);
  const [categoryForm, setCategoryForm] = useState({ name: "", description: "" });
  const [movementForm, setMovementForm] = useState({ productId: "", type: "incoming", quantity: "", delta: "", batchCode: "", expiryDate: "", notes: "" });
  const [orderDrafts, setOrderDrafts] = useState({});
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [customerDetail, setCustomerDetail] = useState(null);
  const [paymentDrafts, setPaymentDrafts] = useState({});
  const [refundDrafts, setRefundDrafts] = useState({});
  const [paymentEvents, setPaymentEvents] = useState({});
  const [receiptUrls, setReceiptUrls] = useState({});
  const receiptUrlsRef = useRef(new Map());
  const [zoneForm, setZoneForm] = useState({ name: "", country: "", manualQuote: true });
  const [shippingForm, setShippingForm] = useState({ zoneId: "", name: "", fee: "", freeThreshold: "" });
  const [discountForm, setDiscountForm] = useState({ code: "", type: "percent", amount: "", minimumSubtotal: "0", expiresAt: "", maxRedemptions: "" });
  const [campaignForm, setCampaignForm] = useState({ name: "", description: "" });
  const [bannerForm, setBannerForm] = useState({ title: "", subtitle: "", imagePath: "", linkUrl: "/shop", sortOrder: "0" });
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const { format } = useCurrency();
  useEffect(() => () => {
    receiptUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    receiptUrlsRef.current.clear();
  }, []);
  async function load(section = tab) {
    try {
      let next;
      if (section === "overview") next = await api(`/admin/overview?period=${period}`);
      else if (section === "products") {
        const [catalog, categories] = await Promise.all([api("/products?includeUnpublished=true"), api("/admin/categories")]);
        next = { ...catalog, ...categories };
      } else if (section === "inventory") {
        const [inventory, history] = await Promise.all([api("/admin/inventory"), api("/admin/inventory/movements")]);
        next = { ...inventory, ...history };
      } else if (section === "orders") next = await api("/orders");
      else if (section === "customers") next = await api("/admin/customers");
      else if (section === "payments") next = await api("/admin/payments");
      else if (section === "shipping") next = await api("/admin/shipping/zones");
      else if (section === "marketing") {
        const [discounts, campaigns, banners] = await Promise.all([
          api("/admin/marketing/discount-codes"), api("/admin/marketing/campaigns"), api("/admin/marketing/banners")
        ]);
        next = { ...discounts, ...campaigns, ...banners };
      } else if (section === "reports") next = await api(`/admin/reports?period=${period}`);
      else if (section === "inquiries") next = await api("/admin/inquiries");
      else if (section === "contacts") next = await api("/admin/contact-messages");
      else next = await api("/admin/subscribers");
      setData(next);
      setError("");
    } catch (e) { setError(e.message); }
  }
  useEffect(() => { if (user?.role === "admin") load(); }, [tab, user?.id, period]);
  if (!user) return <div className="section empty-state"><h2>Admin access is just around the corner.</h2><Link to="/login" className="button button-dark">Sign in</Link></div>;
  if (user.role !== "admin") return <div className="section empty-state"><h2>This little corner is for the KROYA team.</h2><p>Your customer account is safe and sound.</p><Link to="/account" className="button button-dark">Back to your account</Link></div>;
  const refresh = () => load(tab);
  const tabs = ["overview", "products", "inventory", "orders", "customers", "payments", "shipping", "marketing", "reports", "inquiries", "contacts", "subscribers"];
  const help = {
    overview: "Sales, order activity, best sellers and stock warnings update from the live order and inventory database.",
    products: "Manage product copy, image galleries, package prices, sale prices, availability and featured placement.",
    inventory: "Receive stock by batch, track expiry, record damaged stock and review every stock movement. Pending orders reserve stock; confirmation deducts it.",
    orders: "Confirm or reject new orders, follow each fulfillment step, assign delivery contacts and print invoices.",
    customers: "Review customer profiles, saved addresses, purchase history and account access.",
    payments: "Record and verify payments manually. Refund entries are records only; actual provider refunds are not processed here.",
    shipping: "Only active Cambodia methods appear at checkout. International deliveries require a carrier integration; until then, collect manual quotes.",
    marketing: "Manage discount codes, campaign notes and homepage banners. Featured products are controlled in Products.",
    reports: "Review sales, inventory, customer and payment summaries, then export CSV files.",
    inquiries: "Wholesale requests are stored here with company, destination, estimated quantity and the buyer's message.",
    contacts: "Read messages sent through the public contact form and reply directly to the customer's email.",
    subscribers: "Newsletter signups are listed here. Contact subscribers only with the updates they asked to receive."
  };
  const transitions = { pending: ["confirmed", "cancelled"], confirmed: ["processing", "cancelled"], processing: ["packed", "cancelled"], packed: ["shipped", "cancelled"], shipped: ["delivered"], delivered: [], cancelled: [], refunded: [] };
  function setProductField(key, value) { setProductForm((current) => ({ ...current, [key]: value })); }
  function beginEditProduct(product) {
    setEditingProductId(product.id);
    setProductForm({
      name: product.name, category: product.category, description: product.description, price: String(product.price),
      stock: "", packageSizes: product.packageSizes.join(", "), packagePrices: JSON.stringify(product.packagePrices, null, 2),
      discountPrices: JSON.stringify(product.discountPrices ?? {}, null, 2), ingredients: product.ingredients,
      nutrition: product.nutrition, stockThreshold: String(product.stock_threshold ?? product.stockThreshold ?? 10),
      published: product.published, featured: product.featured
    });
  }
  function resetProductForm() {
    setEditingProductId(null);
    setProductForm({ name: "", category: "Cashew Nuts", description: "", price: "", stock: "", packageSizes: "250g, 500g", packagePrices: "", discountPrices: "{}", ingredients: "", nutrition: "", stockThreshold: "10", published: true, featured: false });
  }
  async function saveProduct(event) {
    event.preventDefault(); setNotice(""); setError("");
    try {
      let packagePrices = {};
      let discountPrices = {};
      try { packagePrices = productForm.packagePrices.trim() ? JSON.parse(productForm.packagePrices) : {}; discountPrices = JSON.parse(productForm.discountPrices || "{}"); }
      catch { throw new Error("Package and sale prices must be valid JSON objects, for example {\"250g\":12.5}."); }
      const packageSizes = productForm.packageSizes.split(",").map((size) => size.trim()).filter(Boolean);
      if (!packagePrices || Array.isArray(packagePrices) || typeof packagePrices !== "object" || !discountPrices || Array.isArray(discountPrices) || typeof discountPrices !== "object") {
        throw new Error("Package and sale prices must be JSON objects.");
      }
      const body = {
        name: productForm.name, category: productForm.category, description: productForm.description,
        price: Number(productForm.price), ingredients: productForm.ingredients, nutrition: productForm.nutrition,
        packageSizes, packagePrices: Object.keys(packagePrices).length ? packagePrices : undefined,
        discountPrices, stockThreshold: Number(productForm.stockThreshold),
        published: productForm.published, featured: productForm.featured
      };
      if (!editingProductId) body.stock = Number(productForm.stock);
      if (editingProductId) {
        await api(`/products/${editingProductId}`, { method: "PATCH", body });
        setNotice("Product details saved.");
      } else {
        await api("/products", { method: "POST", body });
        setNotice("The product is now on the shelf.");
      }
      resetProductForm();
      refresh();
    } catch (e) { setError(e.message); }
  }
  async function archiveProduct(product) {
    if (!window.confirm(`Hide ${product.name} from the storefront? Existing order history will be preserved.`)) return;
    try { await api(`/products/${product.id}`, { method: "DELETE" }); setNotice("Product archived; past order records were preserved."); refresh(); }
    catch (e) { setError(e.message); }
  }
  async function uploadProductImages(product, event) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (!files.length) return;
    try {
      for (const file of files) await uploadImage(`/products/${product.id}/images`, file);
      setNotice(`${files.length} product image${files.length === 1 ? "" : "s"} uploaded.`);
      refresh();
    } catch (e) { setError(e.message); }
  }
  async function addCategory(event) {
    event.preventDefault();
    try { await api("/admin/categories", { method: "POST", body: categoryForm }); setCategoryForm({ name: "", description: "" }); setNotice("Category created."); refresh(); }
    catch (e) { setError(e.message); }
  }
  async function submitInventoryMovement(event) {
    event.preventDefault();
    try {
      const quantity = movementForm.type === "adjustment" ? Math.abs(Number(movementForm.delta)) : Number(movementForm.quantity);
      const body = { ...movementForm, productId: Number(movementForm.productId), quantity, delta: movementForm.type === "adjustment" ? Number(movementForm.delta) : undefined };
      await api("/admin/inventory/movements", { method: "POST", body });
      setMovementForm({ ...movementForm, quantity: "", delta: "", batchCode: "", expiryDate: "", notes: "" });
      setNotice("Inventory movement recorded.");
      refresh();
    } catch (e) { setError(e.message); }
  }
  async function updateOrder(order, status) {
    const draft = orderDrafts[order.id] ?? {};
    try {
      await api(`/orders/${order.id}/status`, {
        method: "PATCH",
        body: {
          status,
          trackingNumber: draft.trackingNumber ?? order.trackingNumber ?? "",
          deliveryStaffName: draft.deliveryStaffName ?? order.deliveryStaffName ?? "",
          deliveryStaffPhone: draft.deliveryStaffPhone ?? order.deliveryStaffPhone ?? ""
        }
      });
      setNotice(`Order #${order.id} moved to ${status}.`);
      if (selectedOrder?.id === order.id) setSelectedOrder((await api(`/orders/${order.id}`)).order);
      refresh();
    }
    catch (e) { setError(e.message); }
  }
  async function openOrder(order) {
    if (selectedOrder?.id === order.id) { setSelectedOrder(null); return; }
    try { setSelectedOrder((await api(`/orders/${order.id}`)).order); }
    catch (e) { setError(e.message); }
  }
  function printInvoice(order) {
    const safe = (value) => String(value ?? "").replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[character]));
    const address = order.shippingAddress ?? {};
    const popup = window.open("", "_blank", "width=800,height=700");
    if (!popup) { setError("Allow pop-ups to print the invoice."); return; }
    popup.opener = null;
    const rows = order.items.map((item) => `<tr><td>${safe(item.name)} · ${safe(item.packageSize)}</td><td>${item.quantity}</td><td>$${Number(item.price).toFixed(2)}</td><td>$${(Number(item.price) * item.quantity).toFixed(2)}</td></tr>`).join("");
    popup.document.write(`<!doctype html><html><head><title>KROYA invoice #${order.id}</title><style>body{font:16px Arial,sans-serif;margin:40px;color:#292d29}h1{color:#244b36}table{width:100%;border-collapse:collapse;margin:24px 0}td,th{padding:10px;border-bottom:1px solid #ddd;text-align:left}.total{text-align:right;font-size:20px;font-weight:bold}</style></head><body><h1>KROYA CASHEW</h1><p>Invoice #${order.id} · ${safe(new Date(order.createdAt).toLocaleDateString())}</p><h2>Customer</h2><p>${safe(order.customerName)} · ${safe(order.customerEmail)}<br>${safe(address.address)}, ${safe(address.city)}, ${safe(address.country)}<br>${safe(address.phone)}</p><table><thead><tr><th>Product</th><th>Qty</th><th>Unit price</th><th>Total</th></tr></thead><tbody>${rows}</tbody></table><p>Subtotal: $${Number(order.subtotal).toFixed(2)}<br>Delivery: $${Number(order.shipping).toFixed(2)}</p><p class="total">Total: $${Number(order.total).toFixed(2)}</p><p>Payment: ${safe(order.paymentMethod)} · ${safe(order.payment?.status)}<br>Status: ${safe(order.status)}</p><script>window.onload=()=>window.print()</script></body></html>`);
    popup.document.close();
  }
  async function updateCustomerStatus(customer, status) {
    try { await api(`/admin/customers/${customer.id}/status`, { method: "PATCH", body: { status } }); setNotice(`Account ${status}.`); refresh(); }
    catch (e) { setError(e.message); }
  }
  async function updatePayment(payment, status) {
    const draft = paymentDrafts[payment.id] ?? {};
    try {
      await api(`/admin/payments/${payment.id}`, { method: "PATCH", body: { status, reference: draft.reference ?? payment.reference, notes: draft.notes ?? payment.notes } });
      setNotice(`Payment for order #${payment.orderId} marked ${status}.`);
      refresh();
    }
    catch (e) { setError(e.message); }
  }
  async function uploadReceipt(payment, event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      await uploadImage(`/admin/payments/${payment.id}/receipt`, file);
      const previousUrl = receiptUrlsRef.current.get(payment.id);
      if (previousUrl) URL.revokeObjectURL(previousUrl);
      receiptUrlsRef.current.delete(payment.id);
      setReceiptUrls((current) => {
        const next = { ...current };
        delete next[payment.id];
        return next;
      });
      setNotice("Receipt uploaded for manual review.");
      refresh();
    }
    catch (e) { setError(e.message); }
  }
  async function recordRefund(payment) {
    const draft = refundDrafts[payment.id] ?? {};
    try {
      await api(`/admin/payments/${payment.id}/refunds`, { method: "POST", body: { ...draft, amount: Number(draft.amount) } });
      setNotice("Refund record saved. Complete the actual refund in your payment provider separately.");
      refresh();
    }
    catch (e) { setError(e.message); }
  }
  async function loadPaymentEvents(paymentId) {
    try {
      const events = await api(`/admin/payments/${paymentId}/events`);
      setPaymentEvents((current) => ({ ...current, [paymentId]: events }));
    } catch (e) { setError(e.message); }
  }
  async function loadReceipt(paymentId) {
    try {
      const url = await fetchFileUrl(`/admin/payments/${paymentId}/receipt`);
      const previousUrl = receiptUrlsRef.current.get(paymentId);
      if (previousUrl) URL.revokeObjectURL(previousUrl);
      receiptUrlsRef.current.set(paymentId, url);
      setReceiptUrls((current) => ({ ...current, [paymentId]: url }));
    } catch (e) { setError(e.message); }
  }
  async function addShippingZone(event) {
    event.preventDefault();
    try { await api("/admin/shipping/zones", { method: "POST", body: zoneForm }); setZoneForm({ name: "", country: "", manualQuote: true }); setNotice("Delivery zone added."); refresh(); }
    catch (e) { setError(e.message); }
  }
  async function updateShippingZone(zone, changes) {
    try {
      await api(`/admin/shipping/zones/${zone.id}`, { method: "PATCH", body: changes });
      setNotice("Delivery zone updated.");
      refresh();
    } catch (e) { setError(e.message); }
  }
  async function addShippingMethod(event) {
    event.preventDefault();
    try {
      await api("/admin/shipping/methods", { method: "POST", body: { ...shippingForm, zoneId: Number(shippingForm.zoneId), fee: Number(shippingForm.fee), freeThreshold: shippingForm.freeThreshold === "" ? null : Number(shippingForm.freeThreshold) } });
      setShippingForm({ ...shippingForm, name: "", fee: "", freeThreshold: "" }); setNotice("Delivery method added."); refresh();
    } catch (e) { setError(e.message); }
  }
  async function saveShippingMethod(method, event) {
    const form = new FormData(event.currentTarget);
    try {
      await api(`/admin/shipping/methods/${method.id}`, { method: "PATCH", body: { fee: Number(form.get("fee")), freeThreshold: form.get("freeThreshold") === "" ? null : Number(form.get("freeThreshold")), active: form.get("active") === "on" } });
      setNotice("Delivery method updated."); refresh();
    } catch (e) { setError(e.message); }
  }
  async function addDiscount(event) {
    event.preventDefault();
    try {
      await api("/admin/marketing/discount-codes", { method: "POST", body: { ...discountForm, amount: Number(discountForm.amount), minimumSubtotal: Number(discountForm.minimumSubtotal), maxRedemptions: discountForm.maxRedemptions === "" ? null : Number(discountForm.maxRedemptions), expiresAt: discountForm.expiresAt || null } });
      setDiscountForm({ code: "", type: "percent", amount: "", minimumSubtotal: "0", expiresAt: "", maxRedemptions: "" }); setNotice("Discount code created."); refresh();
    } catch (e) { setError(e.message); }
  }
  async function addCampaign(event) {
    event.preventDefault();
    try { await api("/admin/marketing/campaigns", { method: "POST", body: campaignForm }); setCampaignForm({ name: "", description: "" }); setNotice("Campaign created."); refresh(); }
    catch (e) { setError(e.message); }
  }
  async function addBanner(event) {
    event.preventDefault();
    try { await api("/admin/marketing/banners", { method: "POST", body: { ...bannerForm, sortOrder: Number(bannerForm.sortOrder) } }); setBannerForm({ title: "", subtitle: "", imagePath: "", linkUrl: "/shop", sortOrder: "0" }); setNotice("Homepage banner created."); refresh(); }
    catch (e) { setError(e.message); }
  }
  return <div className="admin-system">
    <aside className="admin-sidebar">
      <Link to="/" className="admin-brand"><span className="brand-mark">K</span><span>KROYA<small>ADMIN</small></span></Link>
      <p className="admin-sidebar-label">BUSINESS MANAGEMENT</p>
      <nav className="admin-sidebar-nav" aria-label="Admin sections">{tabs.map((name) => <button className={tab === name ? "active" : ""} aria-current={tab === name ? "page" : undefined} key={name} onClick={() => { setData({}); setTab(name); setNotice(""); setError(""); }}>{name}</button>)}</nav>
      <section className="admin-profile" aria-label="Admin account">
        <span className="admin-profile-avatar">{user.name.trim().charAt(0).toUpperCase()}</span>
        <div className="admin-profile-details"><strong>{user.name}</strong><small>{user.email}</small><span>Administrator</span></div>
        <button className="admin-sidebar-signout" onClick={() => { signOut(); navigate("/"); }}>Sign out</button>
      </section>
    </aside>
    <main className="admin-main">
      <div className="admin-header"><div><p className="eyebrow">KROYA · BUSINESS MANAGEMENT</p><h1>{tab === "overview" ? <>Good morning, <em>{user.name.split(" ")[0]}.</em></> : <span>{tab}</span>}</h1></div><Link to="/" className="button button-outline admin-storefront-link">View website <ArrowRight size={15} /></Link></div>
      <p className="admin-tab-help">{help[tab]}</p>{error && <div className="notice error">{error}</div>}{notice && <div className="notice success">{notice}</div>}
    {(tab === "overview" || tab === "reports") && <section className="admin-panel admin-period"><label>Report period<select value={period} onChange={(event) => setPeriod(event.target.value)}><option value="daily">Daily · last 7 days</option><option value="weekly">Weekly · last 8 weeks</option><option value="monthly">Monthly · last 12 months</option><option value="yearly">Yearly · last 5 years</option></select></label></section>}
    {tab === "overview" && <>
      <div className="metric-grid">{[["Total revenue", format(data.sales ?? 0)], ["Total orders", data.orders ?? 0], ["Pending orders", data.pendingOrders ?? 0], ["Completed orders", data.completedOrders ?? 0], ["Customers", data.customers ?? 0], ["Products", data.products ?? 0], ["Low stock alerts", data.lowStock?.length ?? 0]].map(([label, value]) => <div className="metric-card" key={label}><span>{label}</span><strong>{value}</strong></div>)}</div>
      <div className="admin-two-col"><section className="admin-panel"><h2>Sales activity · {data.period}</h2><div className="sales-chart">{(data.series ?? []).map((point) => <div className="sales-bar" key={point.bucket} title={`${point.bucket}: ${format(point.revenue)}`}><span style={{ height: `${Math.max(3, Number(point.revenue) / Math.max(1, ...data.series.map((item) => Number(item.revenue))) * 100)}%` }}></span><small>{point.bucket}</small></div>)}{!data.series?.length && <p>No sales in this period yet.</p>}</div></section>
        <section className="admin-panel"><h2>Best sellers</h2>{data.bestSelling?.length ? data.bestSelling.map((product) => <div className="low-stock" key={product.productId ?? product.name}><span>{product.name}</span><strong>{product.units} sold</strong><small>{format(product.revenue)}</small></div>) : <p>Product performance will appear after the first order.</p>}</section></div>
      <section className="admin-panel"><h2>Low-stock alerts</h2>{data.lowStock?.length ? data.lowStock.map((product) => <div className="low-stock" key={product.id}><span>{product.name}</span><strong>{product.availableStock} available · threshold {product.threshold}</strong><button onClick={() => setTab("inventory")}>Manage stock</button></div>) : <p>Nothing is below its configured stock threshold.</p>}</section>
    </>}
    {tab === "products" && <div className="admin-stack">
      <div className="admin-two-col"><section className="admin-panel"><h2>Products & availability</h2><div className="admin-product-list">{data.products?.map((product) => <div key={product.id}><img src={cashewImage(product)} alt="" /><span><b>{product.name}</b><small>{product.category} · {format(product.price)} · {product.published ? "Published" : "Hidden"}</small></span><strong>{product.availableStock ?? product.stock} available</strong><button onClick={() => beginEditProduct(product)}>Edit</button><button onClick={() => archiveProduct(product)}>Hide</button><label className="upload-control">Add images<input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={(event) => uploadProductImages(product, event)} /></label></div>)}</div></section>
        <form className="admin-panel admin-form" onSubmit={saveProduct}><h2>{editingProductId ? "Edit product" : "Add a product"}</h2><label>Name<input required maxLength="160" value={productForm.name} onChange={(event) => setProductField("name", event.target.value)} /></label><label>Category<select value={productForm.category} onChange={(event) => setProductField("category", event.target.value)}>{(data.categories ?? []).filter((category) => category.active).map((category) => <option key={category.id} value={category.name}>{category.name}</option>)}{!data.categories?.some((category) => category.name === productForm.category) && <option>{productForm.category}</option>}</select></label><label>Description<textarea required value={productForm.description} onChange={(event) => setProductField("description", event.target.value)} /></label><div className="form-grid"><label>Base price (USD)<input required type="number" min="0" step="0.01" value={productForm.price} onChange={(event) => setProductField("price", event.target.value)} /></label><label>Package sizes<input required value={productForm.packageSizes} onChange={(event) => setProductField("packageSizes", event.target.value)} placeholder="100g, 250g, 500g, 1kg" /></label></div><label>Prices by package (JSON)<textarea value={productForm.packagePrices} onChange={(event) => setProductField("packagePrices", event.target.value)} placeholder='{"250g":12.5,"500g":22}' /></label><label>Discount prices by package (JSON)<textarea value={productForm.discountPrices} onChange={(event) => setProductField("discountPrices", event.target.value)} placeholder='{"250g":10}' /></label><div className="form-grid">{!editingProductId && <label>Initial stock<input required type="number" min="0" step="1" value={productForm.stock} onChange={(event) => setProductField("stock", event.target.value)} /></label>}<label>Low-stock threshold<input required type="number" min="0" step="1" value={productForm.stockThreshold} onChange={(event) => setProductField("stockThreshold", event.target.value)} /></label></div>{editingProductId && <p className="small-muted">Stock changes are recorded in Inventory, so batch history stays accurate.</p>}<label>Ingredients<input value={productForm.ingredients} onChange={(event) => setProductField("ingredients", event.target.value)} /></label><label>Nutrition<input value={productForm.nutrition} onChange={(event) => setProductField("nutrition", event.target.value)} /></label><label className="save-address-choice"><input type="checkbox" checked={productForm.published} onChange={(event) => setProductField("published", event.target.checked)} /> Published in the storefront</label><label className="save-address-choice"><input type="checkbox" checked={productForm.featured} onChange={(event) => setProductField("featured", event.target.checked)} /> Feature on the homepage</label><button className="button button-dark">{editingProductId ? "Save product" : "Add to catalog"} <ArrowRight size={15} /></button>{editingProductId && <button type="button" className="button button-outline" onClick={resetProductForm}>Cancel editing</button>}</form></div>
      <div className="admin-two-col"><form className="admin-panel admin-form" onSubmit={addCategory}><h2>Product categories</h2><label>Category name<input required value={categoryForm.name} onChange={(event) => setCategoryForm({ ...categoryForm, name: event.target.value })} /></label><label>Description<input value={categoryForm.description} onChange={(event) => setCategoryForm({ ...categoryForm, description: event.target.value })} /></label><button className="button button-outline">Add category</button></form><section className="admin-panel"><h2>Available categories</h2>{data.categories?.map((category) => <div className="low-stock" key={category.id}><span>{category.name}</span><small>{category.active ? "Active" : "Archived"}</small>{category.active && <button onClick={async () => { try { await api(`/admin/categories/${category.id}`, { method: "PATCH", body: { active: false } }); refresh(); } catch (e) { setError(e.message); } }}>Archive</button>}</div>)}</section></div>
    </div>}
    {tab === "inventory" && <div className="admin-stack"><div className="admin-two-col"><section className="admin-panel"><h2>Stock overview</h2><div className="table-wrap"><table><thead><tr><th>Product</th><th>On hand</th><th>Reserved</th><th>Available</th><th>Threshold</th></tr></thead><tbody>{data.products?.map((product) => <tr key={product.id}><td>{product.name}</td><td>{product.stock}</td><td>{product.reservedStock}</td><td>{product.availableStock}</td><td>{product.threshold}</td></tr>)}</tbody></table></div></section>
        <form className="admin-panel admin-form" onSubmit={submitInventoryMovement}><h2>Record stock movement</h2><label>Product<select required value={movementForm.productId} onChange={(event) => setMovementForm({ ...movementForm, productId: event.target.value })}><option value="">Choose product</option>{data.products?.map((product) => <option key={product.id} value={product.id}>{product.name}</option>)}</select></label><label>Movement type<select value={movementForm.type} onChange={(event) => setMovementForm({ ...movementForm, type: event.target.value })}><option value="incoming">Stock in · new batch</option><option value="adjustment">Stock adjustment</option><option value="damaged">Damaged stock out</option><option value="expired">Expired stock out</option></select></label>{movementForm.type === "adjustment" ? <label>Adjustment delta (+ or −)<input required type="number" step="1" value={movementForm.delta} onChange={(event) => setMovementForm({ ...movementForm, delta: event.target.value })} /></label> : <label>Quantity<input required type="number" min="1" step="1" value={movementForm.quantity} onChange={(event) => setMovementForm({ ...movementForm, quantity: event.target.value })} /></label>}{(movementForm.type === "incoming" || movementForm.type === "adjustment") && <><label>Batch code<input required={movementForm.type === "incoming"} value={movementForm.batchCode} onChange={(event) => setMovementForm({ ...movementForm, batchCode: event.target.value })} /></label><label>Expiry date<input type="date" value={movementForm.expiryDate} onChange={(event) => setMovementForm({ ...movementForm, expiryDate: event.target.value })} /></label></>}<label>Notes<input value={movementForm.notes} onChange={(event) => setMovementForm({ ...movementForm, notes: event.target.value })} /></label><button className="button button-dark">Save movement</button></form></div>
      <section className="admin-panel"><h2>Batch & expiry register</h2><div className="table-wrap"><table><thead><tr><th>Product</th><th>Batch</th><th>Expires</th><th>Remaining</th><th>Reserved</th><th>Damaged</th></tr></thead><tbody>{data.batches?.map((batch) => <tr key={batch.id}><td>{batch.productName}</td><td>{batch.batchCode}</td><td>{batch.expiryDate || "Not recorded"}</td><td>{batch.remainingQuantity}</td><td>{batch.reservedQuantity}</td><td>{batch.damagedQuantity}</td></tr>)}</tbody></table></div></section>
      <section className="admin-panel"><h2>Recent stock history</h2>{data.movements?.length ? <div className="table-wrap"><table><thead><tr><th>Date</th><th>Product</th><th>Movement</th><th>Qty change</th><th>Notes</th></tr></thead><tbody>{data.movements.map((item) => <tr key={item.id}><td>{new Date(item.createdAt).toLocaleString()}</td><td>{item.productName}</td><td>{item.type}</td><td>{item.quantityDelta > 0 ? "+" : ""}{item.quantityDelta}</td><td>{item.notes}</td></tr>)}</tbody></table></div> : <p>No stock movements recorded.</p>}</section>
    </div>}
    {tab === "orders" && <section className="admin-panel"><h2>Order management</h2>{data.orders?.length ? <div className="table-wrap"><table><thead><tr><th>Order</th><th>Customer</th><th>Items</th><th>Total</th><th>Payment</th><th>Status</th><th>Details</th></tr></thead><tbody>{data.orders.map((order) => <tr key={order.id}><td>#{order.id}<small>{new Date(order.createdAt).toLocaleDateString()}</small></td><td>{order.customerName}<small>{order.customerEmail}</small></td><td>{order.items.map((item) => `${item.name} · ${item.packageSize} × ${item.quantity}`).join(", ")}</td><td>{format(order.total)}</td><td>{order.payment?.status ?? order.paymentStatus ?? "unpaid"}</td><td><select value={order.status} onChange={(event) => updateOrder(order, event.target.value)}>{[order.status, ...(transitions[order.status] ?? [])].filter((value, index, values) => values.indexOf(value) === index).map((status) => <option key={status} value={status}>{status}</option>)}</select></td><td><button className="button button-outline" onClick={() => openOrder(order)}>{selectedOrder?.id === order.id ? "Close" : "Open"}</button></td></tr>)}</tbody></table></div> : <p>No orders to manage just yet.</p>}{selectedOrder && <div className="admin-order-detail"><h3>Order #{selectedOrder.id} details</h3><p>{selectedOrder.shippingAddress.name} · {selectedOrder.shippingAddress.email} · {selectedOrder.shippingAddress.phone}</p><p>{selectedOrder.shippingAddress.address}, {selectedOrder.shippingAddress.city}, {selectedOrder.shippingAddress.country} {selectedOrder.shippingAddress.postalCode}</p><div className="admin-detail-items">{selectedOrder.items.map((item) => <span key={`${item.productId}-${item.packageSize}`}>{item.name} · {item.packageSize} × {item.quantity}</span>)}</div><div className="form-grid"><label>Tracking number<input value={orderDrafts[selectedOrder.id]?.trackingNumber ?? selectedOrder.trackingNumber ?? ""} onChange={(event) => setOrderDrafts({ ...orderDrafts, [selectedOrder.id]: { ...orderDrafts[selectedOrder.id], trackingNumber: event.target.value } })} /></label><label>Delivery staff name<input value={orderDrafts[selectedOrder.id]?.deliveryStaffName ?? selectedOrder.deliveryStaffName ?? ""} onChange={(event) => setOrderDrafts({ ...orderDrafts, [selectedOrder.id]: { ...orderDrafts[selectedOrder.id], deliveryStaffName: event.target.value } })} /></label><label>Delivery staff phone<input value={orderDrafts[selectedOrder.id]?.deliveryStaffPhone ?? selectedOrder.deliveryStaffPhone ?? ""} onChange={(event) => setOrderDrafts({ ...orderDrafts, [selectedOrder.id]: { ...orderDrafts[selectedOrder.id], deliveryStaffPhone: event.target.value } })} /></label></div><div className="admin-action-row"><button className="button button-outline" onClick={async () => { try { const result = await api(`/orders/${selectedOrder.id}`); printInvoice(result.order); } catch (e) { setError(e.message); } }}>Print invoice</button><button className="button button-outline" onClick={() => updateOrder(selectedOrder, selectedOrder.status)}>Save delivery details</button></div><h4>Status history</h4>{selectedOrder.statusHistory?.map((event, index) => <p className="status-history-row" key={`${event.status}-${event.createdAt}-${index}`}>{event.status} · {new Date(event.createdAt).toLocaleString()} {event.note && `· ${event.note}`}</p>)}</div>}</section>}
    {tab === "customers" && <section className="admin-panel"><h2>Customer accounts</h2><div className="table-wrap"><table><thead><tr><th>Name & email</th><th>Joined</th><th>Orders</th><th>Total spend</th><th>Access</th><th>Profile</th></tr></thead><tbody>{data.customers?.map((person) => <tr key={person.id}><td>{person.name}<small>{person.email}</small></td><td>{new Date(person.createdAt).toLocaleDateString()}</td><td>{person.orders}</td><td>{format(person.spent)}</td><td><select value={person.status} onChange={(event) => updateCustomerStatus(person, event.target.value)}><option value="active">Active</option><option value="suspended">Suspended</option></select></td><td><button className="button button-outline" onClick={async () => { try { setCustomerDetail((await api(`/admin/customers/${person.id}`))); } catch (e) { setError(e.message); } }}>View</button></td></tr>)}</tbody></table></div>{customerDetail && <div className="admin-order-detail"><button className="remove-link" onClick={() => setCustomerDetail(null)}>Close profile</button><h3>{customerDetail.customer.name} · {customerDetail.customer.email}</h3><h4>Saved addresses</h4>{customerDetail.addresses.length ? customerDetail.addresses.map((address) => <p key={address.id}>{address.recipient} · {address.address}, {address.city}, {address.country} {address.phone}</p>) : <p>No saved addresses.</p>}<h4>Recent orders</h4>{customerDetail.orders.map((order) => <p key={order.id}>#{order.id} · {order.status} · {format(order.total)} · {new Date(order.createdAt).toLocaleDateString()}</p>)}</div>}</section>}
    {tab === "payments" && <section className="admin-panel"><h2>Payment verification & records</h2><p>Mark funds as received only after checking your bank or payment account. Refund entries document the action; no provider refund is initiated by this dashboard.</p>{data.payments?.length ? <div className="table-wrap"><table><thead><tr><th>Order</th><th>Customer</th><th>Amount</th><th>Payment</th><th>Reference & notes</th><th>Receipt</th><th>Actions</th></tr></thead><tbody>{data.payments.map((payment) => <tr key={payment.id}><td>#{payment.orderId}</td><td>{payment.customerName}<small>{payment.customerEmail}</small></td><td>{format(payment.amount)}<small>Refunded {format(payment.refundedAmount)}</small></td><td><select value={payment.status} onChange={(event) => updatePayment(payment, event.target.value)}><option value="unpaid">Unpaid</option><option value="paid">Verified / paid</option><option value="failed">Failed</option><option value="refunded" disabled>Refunded</option></select><small>{payment.method}</small></td><td><input placeholder="Transaction reference" value={paymentDrafts[payment.id]?.reference ?? payment.reference ?? ""} onChange={(event) => setPaymentDrafts({ ...paymentDrafts, [payment.id]: { ...paymentDrafts[payment.id], reference: event.target.value } })} /><input placeholder="Verification notes" value={paymentDrafts[payment.id]?.notes ?? payment.notes ?? ""} onChange={(event) => setPaymentDrafts({ ...paymentDrafts, [payment.id]: { ...paymentDrafts[payment.id], notes: event.target.value } })} /><button className="save-tracking" onClick={() => updatePayment(payment, payment.status)}>Save payment notes</button></td><td>{payment.hasReceipt ? receiptUrls[payment.id] ? <a href={receiptUrls[payment.id]} target="_blank" rel="noreferrer">Open receipt</a> : <button className="save-tracking" onClick={() => loadReceipt(payment.id)}>View receipt</button> : <small>No receipt</small>}<label className="upload-control">Upload receipt<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => uploadReceipt(payment, event)} /></label></td><td><button className="save-tracking" onClick={() => updatePayment(payment, "paid")}>Verify paid</button><button className="save-tracking" onClick={() => loadPaymentEvents(payment.id)}>Payment history</button><div className="refund-controls"><input type="number" min="0.01" step="0.01" placeholder="Refund amount" value={refundDrafts[payment.id]?.amount ?? ""} onChange={(event) => setRefundDrafts({ ...refundDrafts, [payment.id]: { ...refundDrafts[payment.id], amount: event.target.value } })} /><input placeholder="Refund reference" value={refundDrafts[payment.id]?.reference ?? ""} onChange={(event) => setRefundDrafts({ ...refundDrafts, [payment.id]: { ...refundDrafts[payment.id], reference: event.target.value } })} /><button className="save-tracking" onClick={() => recordRefund(payment)}>Record refund</button></div>{paymentEvents[payment.id] && <div className="payment-history">{paymentEvents[payment.id].events.map((item) => <small key={item.id}>{item.status} · {new Date(item.createdAt).toLocaleString()}</small>)}{paymentEvents[payment.id].refunds.map((item) => <small key={`refund-${item.id}`}>Refund {format(item.amount)} · {item.status}</small>)}</div>}</td></tr>)}</tbody></table></div> : <p>No payment records yet.</p>}</section>}
    {tab === "shipping" && <div className="admin-stack"><div className="admin-two-col"><form className="admin-panel admin-form" onSubmit={addShippingZone}><h2>Add delivery zone</h2><label>Zone name<input required value={zoneForm.name} onChange={(event) => setZoneForm({ ...zoneForm, name: event.target.value })} /></label><label>Country<input required value={zoneForm.country} onChange={(event) => setZoneForm({ ...zoneForm, country: event.target.value })} /></label><label className="save-address-choice"><input type="checkbox" checked={zoneForm.manualQuote} onChange={(event) => setZoneForm({ ...zoneForm, manualQuote: event.target.checked })} /> Manual quote only (not available at checkout)</label><button className="button button-outline">Add zone</button></form><form className="admin-panel admin-form" onSubmit={addShippingMethod}><h2>Add delivery method</h2><label>Zone<select required value={shippingForm.zoneId} onChange={(event) => setShippingForm({ ...shippingForm, zoneId: event.target.value })}><option value="">Choose zone</option>{data.zones?.map((zone) => <option value={zone.id} key={zone.id}>{zone.name} · {zone.manualQuote ? "manual quote" : zone.country}</option>)}</select></label><label>Method name<input required value={shippingForm.name} onChange={(event) => setShippingForm({ ...shippingForm, name: event.target.value })} /></label><div className="form-grid"><label>Fee (USD)<input required type="number" min="0" step="0.01" value={shippingForm.fee} onChange={(event) => setShippingForm({ ...shippingForm, fee: event.target.value })} /></label><label>Free delivery over (optional)<input type="number" min="0" step="0.01" value={shippingForm.freeThreshold} onChange={(event) => setShippingForm({ ...shippingForm, freeThreshold: event.target.value })} /></label></div><button className="button button-dark">Add method</button></form></div><section className="admin-panel"><h2>Delivery zones & methods</h2>{data.zones?.map((zone) => <article className="admin-shipping-zone" key={zone.id}><div className="admin-shipping-heading"><div><h3>{zone.name} · {zone.country}</h3><p>{zone.manualQuote ? "Manual quote only; no online checkout method is enabled." : zone.active ? (zone.country.toLowerCase() === "cambodia" ? "Active at Cambodia checkout." : "Active in admin; international checkout is disabled until a carrier integration is configured.") : "Inactive"}</p></div><div className="admin-action-row"><button className="save-tracking" onClick={() => updateShippingZone(zone, { active: !zone.active })}>{zone.active ? "Deactivate" : "Activate"}</button><button className="save-tracking" onClick={() => updateShippingZone(zone, { manualQuote: !zone.manualQuote })}>{zone.manualQuote ? "Stop requiring manual quote" : "Require manual quote"}</button></div></div>{data.methods?.filter((method) => method.zoneId === zone.id).map((method) => <form className="admin-shipping-method" key={method.id} onSubmit={(event) => { event.preventDefault(); saveShippingMethod(method, event); }}><strong>{method.name}</strong><label>Fee <input name="fee" type="number" min="0" step="0.01" defaultValue={method.fee} /></label><label>Free threshold <input name="freeThreshold" type="number" min="0" step="0.01" defaultValue={method.freeThreshold ?? ""} /></label><label><input name="active" type="checkbox" defaultChecked={Boolean(method.active)} /> Active</label><button className="save-tracking">Save</button></form>)}</article>)}</section></div>}
    {tab === "marketing" && <div className="admin-stack"><div className="admin-two-col"><form className="admin-panel admin-form" onSubmit={addDiscount}><h2>Create discount code</h2><label>Code<input required minLength="3" maxLength="30" value={discountForm.code} onChange={(event) => setDiscountForm({ ...discountForm, code: event.target.value.toUpperCase() })} /></label><div className="form-grid"><label>Type<select value={discountForm.type} onChange={(event) => setDiscountForm({ ...discountForm, type: event.target.value })}><option value="percent">Percent</option><option value="fixed">Fixed USD</option></select></label><label>Amount<input required type="number" min="0.01" step="0.01" value={discountForm.amount} onChange={(event) => setDiscountForm({ ...discountForm, amount: event.target.value })} /></label><label>Minimum subtotal<input type="number" min="0" step="0.01" value={discountForm.minimumSubtotal} onChange={(event) => setDiscountForm({ ...discountForm, minimumSubtotal: event.target.value })} /></label><label>Maximum redemptions<input type="number" min="1" step="1" value={discountForm.maxRedemptions} onChange={(event) => setDiscountForm({ ...discountForm, maxRedemptions: event.target.value })} /></label><label>Expiry<input type="date" value={discountForm.expiresAt} onChange={(event) => setDiscountForm({ ...discountForm, expiresAt: event.target.value })} /></label></div><button className="button button-dark">Create code</button></form>
        <section className="admin-panel"><h2>Discount codes</h2>{data.discountCodes?.map((code) => <div className="low-stock" key={code.code}><span><strong>{code.code}</strong><small>{code.type === "percent" ? `${code.amount}%` : format(code.amount)} · {code.redemptions} used</small></span><button onClick={async () => { try { await api(`/admin/marketing/discount-codes/${encodeURIComponent(code.code)}`, { method: "PATCH", body: { active: !code.active } }); refresh(); } catch (e) { setError(e.message); } }}>{code.active ? "Pause" : "Activate"}</button></div>)}</section></div>
      <div className="admin-two-col"><form className="admin-panel admin-form" onSubmit={addCampaign}><h2>Campaign notes</h2><label>Name<input required value={campaignForm.name} onChange={(event) => setCampaignForm({ ...campaignForm, name: event.target.value })} /></label><label>Description<textarea value={campaignForm.description} onChange={(event) => setCampaignForm({ ...campaignForm, description: event.target.value })} /></label><button className="button button-outline">Create campaign</button></form><section className="admin-panel"><h2>Campaigns</h2>{data.campaigns?.map((campaign) => <div className="low-stock" key={campaign.id}><span>{campaign.name}<small>{campaign.description}</small></span><button onClick={async () => { try { await api(`/admin/marketing/campaigns/${campaign.id}`, { method: "PATCH", body: { active: !campaign.active } }); refresh(); } catch (e) { setError(e.message); } }}>{campaign.active ? "Pause" : "Activate"}</button></div>)}</section></div>
      <div className="admin-two-col"><form className="admin-panel admin-form" onSubmit={addBanner}><h2>Homepage banner</h2><label>Title<input required value={bannerForm.title} onChange={(event) => setBannerForm({ ...bannerForm, title: event.target.value })} /></label><label>Subtitle<input value={bannerForm.subtitle} onChange={(event) => setBannerForm({ ...bannerForm, subtitle: event.target.value })} /></label><label>Image path<input value={bannerForm.imagePath} onChange={(event) => setBannerForm({ ...bannerForm, imagePath: event.target.value })} placeholder="/images/cashew-hero.jpg" /></label><label>Storefront link<input value={bannerForm.linkUrl} onChange={(event) => setBannerForm({ ...bannerForm, linkUrl: event.target.value })} /></label><label>Sort order<input type="number" step="1" value={bannerForm.sortOrder} onChange={(event) => setBannerForm({ ...bannerForm, sortOrder: event.target.value })} /></label><button className="button button-dark">Publish banner</button></form><section className="admin-panel"><h2>Homepage banners</h2>{data.banners?.map((banner) => <div className="low-stock" key={banner.id}><span>{banner.title}<small>{banner.subtitle}</small></span><button onClick={async () => { try { await api(`/admin/marketing/banners/${banner.id}`, { method: "PATCH", body: { active: !banner.active } }); refresh(); } catch (e) { setError(e.message); } }}>{banner.active ? "Hide" : "Publish"}</button></div>)}</section></div></div>}
    {tab === "reports" && <div className="admin-stack"><div className="metric-grid"><div className="metric-card"><span>Orders in period</span><strong>{data.sales?.orders ?? 0}</strong></div><div className="metric-card"><span>Revenue in period</span><strong>{format(data.sales?.revenue ?? 0)}</strong></div><div className="metric-card"><span>Products</span><strong>{data.inventory?.products ?? 0}</strong></div><div className="metric-card"><span>Low stock</span><strong>{data.inventory?.lowStock ?? 0}</strong></div></div><div className="admin-two-col"><section className="admin-panel"><h2>Top products</h2>{data.topProducts?.map((item) => <div className="low-stock" key={item.name}><span>{item.name}</span><strong>{item.units} units</strong><small>{format(item.revenue)}</small></div>)}</section><section className="admin-panel"><h2>Payments by status</h2>{data.payments?.map((item) => <div className="low-stock" key={item.status}><span>{item.status}</span><strong>{item.count} records</strong><small>{format(item.amount)}</small></div>)}</section></div><section className="admin-panel"><h2>Download CSV reports</h2><div className="report-downloads">{["sales", "orders", "products", "inventory", "customers", "payments"].map((type) => <button className="button button-outline" key={type} onClick={async () => { try { await downloadFile(`/admin/reports/export?type=${type}`); } catch (e) { setError(e.message); } }}>Export {type}</button>)}</div></section></div>}
    {tab === "inquiries" && <section className="admin-panel"><h2>Wholesale notes</h2>{data.inquiries?.length ? data.inquiries.map((item) => <article className="inquiry-row" key={item.id}><strong>{item.company} · {item.country}</strong><span>{item.name} · {item.email} · {item.quantity}</span><p>{item.message}</p></article>) : <p>No wholesale notes yet.</p>}</section>}
    {tab === "contacts" && <section className="admin-panel"><h2>Customer messages</h2>{data.messages?.length ? data.messages.map((item) => <article className="inquiry-row" key={item.id}><strong>{item.subject}</strong><span>{item.name} · <a href={`mailto:${item.email}`}>{item.email}</a> · {new Date(item.createdAt).toLocaleString()}</span><p>{item.message}</p></article>) : <p>No contact messages yet.</p>}</section>}
    {tab === "subscribers" && <section className="admin-panel"><h2>Notes from the grove</h2>{data.subscribers?.length ? data.subscribers.map((item) => <div className="low-stock" key={item.email}><span>{item.email}</span><small>{new Date(item.createdAt).toLocaleDateString()}</small><button onClick={async () => { try { await api(`/admin/subscribers/${encodeURIComponent(item.email)}`, { method: "DELETE" }); setNotice("Subscriber removed."); refresh(); } catch (e) { setError(e.message); } }}>Remove</button></div>) : <p>No subscribers yet.</p>}</section>}
    </main>
  </div>;
}

function NotFound() {
  return <div className="section empty-state"><span>✳</span><h1>A little detour.</h1><p>We couldn't find that page, but there's something lovely in the shop.</p><Link className="button button-dark" to="/shop">Find your way back <ArrowRight size={16} /></Link></div>;
}

export default function App() {
  return <Layout><Routes><Route path="/" element={<Home />} /><Route path="/shop" element={<Shop />} /><Route path="/orders" element={<OrdersPage />} /><Route path="/categories" element={<Categories />} /><Route path="/product/:slug" element={<ProductDetail />} /><Route path="/cart" element={<Cart />} /><Route path="/checkout" element={<Checkout />} /><Route path="/login" element={<AuthPage mode="login" />} /><Route path="/register" element={<AuthPage mode="register" />} /><Route path="/account" element={<Account />} /><Route path="/track-order/:id" element={<OrderTracking />} /><Route path="/admin" element={<Admin />} /><Route path="/wholesale" element={<Wholesale />} /><Route path="/about" element={<About />} /><Route path="/contact" element={<Contact />} /><Route path="/journal" element={<Journal />} /><Route path="/journal/:slug" element={<JournalArticle />} /><Route path="*" element={<NotFound />} /></Routes></Layout>;
}
