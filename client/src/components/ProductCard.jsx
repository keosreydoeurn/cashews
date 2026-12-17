import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { Check, Eye, X, ShoppingBag } from "lucide-react";
import { useCurrency } from "../context/CurrencyContext";
import { useCart } from "../context/CartContext";
import { cashewImage } from "../utils/imageUtils";

export function ProductCard({ product, index = 0 }) {
  const { format } = useCurrency();
  const { add } = useCart();
  const [addState, setAddState] = useState("idle"); // idle | loading | added
  const [showQuickView, setShowQuickView] = useState(false);
  const timers = useRef([]);

  useEffect(() => () => { timers.current.forEach(clearTimeout); }, []);

  useEffect(() => {
    if (!showQuickView) return undefined;
    const onKeyDown = (e) => { if (e.key === "Escape") setShowQuickView(false); };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showQuickView]);

  const price = product.discountPrices?.[product.packageSizes?.[0]] ?? product.packagePrices?.[product.packageSizes?.[0]] ?? product.price;
  const inStock = (product.availableStock ?? product.stock) > 0;
  const createdAt = product.createdAt ? new Date(product.createdAt).getTime() : 0;
  const isNew = createdAt > 0 && Date.now() - createdAt < 14 * 24 * 60 * 60 * 1000;
  const isPopular = Number(product.rating) >= 4.9;
  const badge = !inStock ? "Sold out" : isNew ? "New" : isPopular ? "Popular" : product.featured ? "Farm favorite" : null;
  const badgeClass = !inStock ? "is-soldout" : isNew ? "is-new" : isPopular ? "is-popular" : "is-featured";
  const firstSize = product.packageSizes?.[0];
  const regularPrice = Number(product.packagePrices?.[firstSize] ?? product.price);
  const discountPrice = product.discountPrices?.[firstSize] != null ? Number(product.discountPrices[firstSize]) : null;
  const discountPct = discountPrice != null && regularPrice > discountPrice ? Math.round((1 - discountPrice / regularPrice) * 100) : 0;

  const handleQuickView = (e) => {
    e.preventDefault();
    e.stopPropagation();
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setAddState("idle");
    setShowQuickView(true);
  };

  const handleAddToCart = (e, quantity = 1) => {
    e.preventDefault();
    e.stopPropagation();
    if (!inStock || addState !== "idle") return;
    setAddState("loading");
    timers.current.push(setTimeout(() => {
      add(product, undefined, quantity);
      setAddState("added");
      timers.current.push(setTimeout(() => setAddState("idle"), 1500));
    }, 400));
  };

  const addButtonContent = addState === "loading"
    ? (<><span className="btn-spinner" aria-hidden="true" /> Adding…</>)
    : addState === "added"
      ? (<><Check size={15} /> Added</>)
      : (<><ShoppingBag size={15} /> Add to bag</>);

  return (
    <>
      <article className="product-card" style={{ animationDelay: `${index * 70}ms` }}>
        <Link to={`/product/${product.slug}`} className="product-image">
          <img src={cashewImage(product)} alt={`${product.name} cashews`} loading="lazy" />
          {badge && <span className={`product-badge ${badgeClass}`}>{badge}</span>}
          {discountPct > 0 && <span className="product-discount">-{discountPct}%</span>}
          <button type="button" className="quick-view-btn" onClick={handleQuickView} aria-label={`Quick view ${product.name}`}><Eye size={16} /><span>Quick view</span></button>
        </Link>
        <div className="product-meta">
          <span>{product.category}</span>
          <span title="Illustrative rating from the sample catalog">Demo score · {Number(product.rating).toFixed(1)}</span>
        </div>
        <div className="product-title-row">
          <Link to={`/product/${product.slug}`}><h3>{product.name}</h3></Link>
          <strong>{format(price)}</strong>
        </div>
        <div className="product-card-actions">
          <button className={`quick-add${addState !== "idle" ? ` is-${addState}` : ""}${!inStock ? " sold-out" : ""}`} disabled={!inStock || addState !== "idle"} onClick={(e) => handleAddToCart(e)}>
            {!inStock ? "Sold out" : addButtonContent}
          </button>
          <Link to={`/product/${product.slug}`} className="view-details-btn">View details</Link>
        </div>
      </article>
      {showQuickView && createPortal(
        <div className="quick-view-overlay" onClick={() => setShowQuickView(false)} role="dialog" aria-modal="true" aria-labelledby="qv-title">
          <div className="quick-view-panel" onClick={(e) => e.stopPropagation()}>
            <button className="quick-view-close" onClick={() => setShowQuickView(false)} aria-label="Close quick view"><X size={20} /></button>
            <div className="qv-image">
              <img src={cashewImage(product)} alt={`${product.name} cashews`} />
              {badge && <span className={`qv-badge ${badgeClass}`}>{badge}</span>}
            </div>
            <div className="qv-content">
              <div className="qv-meta">
                <span>{product.category}</span>
                <span className="qv-rating" title="Illustrative rating from the sample catalog">Demo score · {Number(product.rating).toFixed(1)}</span>
              </div>
              <h2 id="qv-title">{product.name}</h2>
              <p className="qv-price">{format(price)}</p>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
