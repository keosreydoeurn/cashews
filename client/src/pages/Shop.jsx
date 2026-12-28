import { useState, useEffect, useRef } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowRight, Search, X } from "lucide-react";
import { useCurrency } from "../context/CurrencyContext";
import { api, asArray } from "../utils/api";
import { cashewImage } from "../utils/imageUtils";
import { ProductCard } from "../components";

const savedShopFilters = () => {
  try {
    if (!sessionStorage.getItem("kroya-shop-scroll")) return {};
    return JSON.parse(sessionStorage.getItem("kroya-shop-filters") || "{}");
  } catch { return {}; }
};

export function Shop() {
  const { currency } = useCurrency();
  const [search, setSearch] = useState(() => savedShopFilters().search ?? "");
  const [category, setCategory] = useState(() => savedShopFilters().category ?? "");
  const [minPrice, setMinPrice] = useState(() => savedShopFilters().minPrice ?? "");
  const [maxPrice, setMaxPrice] = useState(() => savedShopFilters().maxPrice ?? "");
  const [sort, setSort] = useState(() => savedShopFilters().sort ?? "popular");
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [error, setError] = useState("");
  const [params] = useSearchParams();
  const gridRef = useRef(null);

  const priceMultiplier = currency === "KHR" ? 4100 : 1;

  const filteredProducts = products.filter((product) => {
    const price = Number(product.discountPrices?.[product.packageSizes?.[0]] ?? product.packagePrices?.[product.packageSizes?.[0]] ?? product.price);
    const minimum = minPrice === "" ? null : Number(minPrice) / priceMultiplier;
    const maximum = maxPrice === "" ? null : Number(maxPrice) / priceMultiplier;
    return (minimum === null || price >= minimum) && (maximum === null || price <= maximum);
  });

  useEffect(() => { const c = params.get("category"); if (c !== null) setCategory(c); }, [params]);

  useEffect(() => {
    try { sessionStorage.setItem("kroya-shop-filters", JSON.stringify({ search, category, minPrice, maxPrice, sort })); } catch { /* storage unavailable */ }
  }, [search, category, minPrice, maxPrice, sort]);

  useEffect(() => () => {
    try { sessionStorage.setItem("kroya-shop-scroll", String(window.scrollY)); } catch { /* storage unavailable */ }
  }, []);

  const productIds = filteredProducts.map((product) => product.id).join(",");
  useEffect(() => {
    const root = gridRef.current;
    if (!root) return;
    const cards = root.querySelectorAll(".product-card");
    if (!("IntersectionObserver" in window)) {
      cards.forEach((card) => card.classList.add("is-visible"));
      return;
    }
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => entry.target.classList.toggle("is-visible", entry.isIntersecting));
    }, { threshold: 0.08, rootMargin: "0px 0px -6% 0px" });
    cards.forEach((card) => observer.observe(card));
    return () => observer.disconnect();
  }, [productIds]);

  const scrollRestored = useRef(false);
  useEffect(() => {
    if (scrollRestored.current || !filteredProducts.length) return;
    let y = 0;
    try { y = Number(sessionStorage.getItem("kroya-shop-scroll") || 0); } catch { y = 0; }
    if (y > 0) {
      window.scrollTo(0, y);
      scrollRestored.current = true;
      try { sessionStorage.removeItem("kroya-shop-scroll"); } catch { /* storage unavailable */ }
    }
  }, [productIds, filteredProducts.length]);
  useEffect(() => { api("/marketing/categories").then((result) => setCategories(asArray(result, "categories"))).catch(console.error); }, []);
  useEffect(() => {
    const query = new URLSearchParams({ q: search, category, sort });
    api(`/products?${query}`).then((result) => { setProducts(asArray(result, "products")); setError(""); }).catch((e) => { setProducts([]); setError(e.message); });
  }, [search, category, sort]);

  const clearFilters = () => { setSearch(""); setCategory(""); setMinPrice(""); setMaxPrice(""); };
  const hasActiveFilters = Boolean(category || search || minPrice || maxPrice);

  return (
    <div className="page-shell shop-page">
      <section className="page-intro shop-intro">
        <p className="eyebrow">THE KROYA PANTRY</p>
        <h1>Good things, <em>gathered.</em></h1>
        <p>Small-batch Cambodian cashews and the simple pleasures that go with them.</p>
        <span className="shop-count">{filteredProducts.length} lovely things to discover</span>
        <div className="shop-pills">
          <button type="button" className={`shop-pill${category === "Cashew Nuts" ? " is-active" : ""}`} onClick={() => setCategory(category === "Cashew Nuts" ? "" : "Cashew Nuts")} aria-pressed={category === "Cashew Nuts"}>Cashew nuts <span>Raw, roasted &amp; seasoned</span></button>
          <button type="button" className={`shop-pill${category === "Cashew Butter" ? " is-active" : ""}`} onClick={() => setCategory(category === "Cashew Butter" ? "" : "Cashew Butter")} aria-pressed={category === "Cashew Butter"}>Cashew butter <span>Smooth &amp; crunchy</span></button>
          <button type="button" className={`shop-pill${category === "Gift Sets" ? " is-active" : ""}`} onClick={() => setCategory(category === "Gift Sets" ? "" : "Gift Sets")} aria-pressed={category === "Gift Sets"}>Gift sets <span>A little good to share</span></button>
        </div>
        <Link className="shop-explore underlined" to="/categories">Explore all categories <ArrowRight size={14} /></Link>
      </section>
      <section className="section shop-section">
        <div className="shop-toolbar">
          <label className="search-box">
            <Search size={16} aria-hidden="true" />
            <span className="sr-only">Search products</span>
            <input placeholder="Find something good..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </label>
          <select aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">All categories</option>
            {categories.map((item) => <option key={item.name} value={item.name}>{item.name}</option>)}
          </select>
          <div className="shop-price-filter" role="group" aria-label={`Price range in ${currency}`}>
            <label><span>Min</span><input aria-label={`Minimum price in ${currency}`} type="number" min="0" step="1" value={minPrice} onChange={(e) => setMinPrice(e.target.value)} /></label>
            <span aria-hidden="true">–</span>
            <label><span>Max</span><input aria-label={`Maximum price in ${currency}`} type="number" min="0" step="1" value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} /></label>
          </div>
          <label className="sort-select">Sort by <select value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="popular">Most loved</option>
            <option value="newest">Just arrived</option>
            <option value="price-asc">Price: low to high</option>
            <option value="price-desc">Price: high to low</option>
          </select></label>
        </div>
        {hasActiveFilters && (
          <div className="shop-chips" aria-label="Active filters">
            {category && <button type="button" className="shop-chip" onClick={() => setCategory("")}>{category} <X size={13} /></button>}
            {search && <button type="button" className="shop-chip" onClick={() => setSearch("")}>“{search}” <X size={13} /></button>}
            {(minPrice || maxPrice) && <button type="button" className="shop-chip" onClick={() => { setMinPrice(""); setMaxPrice(""); }}>{currency} {minPrice || "0"} – {maxPrice || "∞"} <X size={13} /></button>}
            <button type="button" className="shop-chip-clear" onClick={clearFilters}>Clear all</button>
          </div>
        )}
        {error && <div className="notice error">{error}</div>}
        {filteredProducts.length ? (
          <div className="product-grid shop-grid" ref={gridRef}>{filteredProducts.map((product, index) => <ProductCard key={product.id} product={product} index={index} />)}</div>
        ) : (
          <div className="empty-state"><span>✳</span><h2>Nothing on the shelf just yet.</h2><p>Try a different search or category.</p></div>
        )}
      </section>
      {products.length > 0 && (
        <>
          <div className="shop-marquee-head">
            <p className="eyebrow">A closer look</p>
            <h2>From our pantry to yours</h2>
            <p>Slow-roasted, small-batch, and packed with care in Cambodia. Tap any picture to meet that cashew.</p>
          </div>
          <section className="shop-marquee" aria-label="From our pantry">
          <div className="shop-marquee-track">
            {[0, 1].map((copy) => (
              <div className="shop-marquee-group" key={copy} aria-hidden={copy === 1}>
                {products.map((product) => (
                  <Link key={`${copy}-${product.id}`} to={`/product/${product.slug}`} className="shop-marquee-item" tabIndex={copy === 1 ? -1 : undefined}>
                    <img src={cashewImage(product)} alt={copy === 1 ? "" : `${product.name} cashews`} loading="lazy" />
                    <span>{product.name}</span>
                  </Link>
                ))}
              </div>
            ))}
          </div>
          </section>
        </>
      )}
    </div>
  );
}
