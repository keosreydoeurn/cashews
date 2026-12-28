import { Link, useNavigate, useParams } from "react-router-dom";
import { useState, useEffect } from "react";
import { Minus, Plus, Check, ArrowRight, ArrowLeft, Star, Info, Heart, Truck, ZoomIn, Share2, ChevronLeft, ChevronRight } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { useCurrency } from "../context/CurrencyContext";
import { api, asArray } from "../utils/api";
import { cashewImage } from "../utils/imageUtils";

export function ProductDetail() {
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
  const [ratingHover, setRatingHover] = useState(0);
  const [reviewComment, setReviewComment] = useState("");
  const [reviewMessage, setReviewMessage] = useState("");
  const [reviewError, setReviewError] = useState("");
  const [reviewBusy, setReviewBusy] = useState(false);
  const [activeTab, setActiveTab] = useState("flavor");
  const [wishlisted, setWishlisted] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const [shared, setShared] = useState(false);
  const [recStart, setRecStart] = useState(0);
  const [featuredIndex, setFeaturedIndex] = useState(0);

  useEffect(() => {
    setProduct(null);
    setError("");
    setWishlisted(false);
    setZoomed(false);
    setShared(false);
    setRecStart(0);
    setFeaturedIndex(0);
    Promise.all([api(`/products/${slug}`), api(`/products/${slug}/reviews`)])
      .then(([{ product: current }, result]) => {
        setProduct(current);
        setSize(current.packageSizes?.[0] ?? "250g");
        setActiveImage(cashewImage(current));
        setReviews(asArray(result, "reviews"));
        setAverageRating(result.averageRating);
        return api(`/products?category=${encodeURIComponent(current.category)}`);
      })
      .then((result) => setVariants(asArray(result, "products").filter((item) => item.slug !== slug)))
      .catch((e) => setError(e.message));
  }, [slug]);

  if (error) return <div className="section empty-state"><h2>We couldn't find that good thing.</h2><p>{error}</p><Link className="button button-dark" to="/shop">Back to the pantry</Link></div>;
  if (!product) return <div className="loading-state">Finding something good for you\u2026</div>;

  const selectedPrice = Number(product.discountPrices?.[size] ?? product.packagePrices?.[size] ?? product.price);
  const availableStock = Number(product.availableStock ?? product.stock);
  const gallery = product.images?.length ? product.images : [cashewImage(product)];
  const recWindow = variants.length ? Array.from({ length: Math.min(4, variants.length) }, (_, offset) => variants[(recStart + offset) % variants.length]) : [];
  const featuredReview = reviews.length ? reviews[featuredIndex % reviews.length] : null;
  const filledScore = averageRating ? Math.round(averageRating) : 0;
  const reviewBars = [5, 4, 3, 2, 1].map((level) => {
    const count = reviews.filter((review) => review.rating === level).length;
    return { level, pct: reviews.length ? Math.round((count / reviews.length) * 100) : 0 };
  });
  const avatarInitials = featuredReview ? featuredReview.customerName.trim().split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase() : "";

  async function submitReview(event) {
    event.preventDefault();
    if (!user) { navigate(`/login?next=${encodeURIComponent(`/product/${slug}`)}`); return; }
    setReviewError("");
    setReviewMessage("");
    setReviewBusy(true);
    try {
      const result = await api(`/products/${slug}/reviews`, { method: "POST", body: { rating: Number(reviewRating), comment: reviewComment } });
      setReviews(asArray(result, "reviews"));
      setAverageRating(result.averageRating);
      setReviewComment("");
      setReviewMessage("Thank you — your review has been saved.");
    } catch (e) { setReviewError(e.message); }
    finally { setReviewBusy(false); }
  }

  function addToCart(buyNow = false) {
    add(product, size, quantity);
    if (buyNow) navigate("/checkout");
    else { setAdded(true); window.setTimeout(() => setAdded(false), 1800); }
  }

  function goBack() {
    navigate("/shop");
  }

  async function shareProduct() {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title: product.name, url });
      else {
        await navigator.clipboard.writeText(url);
        setShared(true);
        window.setTimeout(() => setShared(false), 1500);
      }
    } catch { /* share cancelled or clipboard unavailable */ }
  }

  return (
    <div className="product-detail-page">
      <div className="detail-back-row">
        <button type="button" className="detail-back" onClick={goBack}><ArrowLeft size={15} /> Back</button>
      </div>
      <div className="section product-detail">
        <div>
          <div className={`detail-image${zoomed ? " is-zoomed" : ""}`}><img src={activeImage || gallery[0]} alt={`${product.name} cashews`} /><button type="button" className="zoom-button" onClick={() => setZoomed((value) => !value)} aria-pressed={zoomed} aria-label={zoomed ? "Zoom out" : "Zoom in"}><ZoomIn size={17} /></button></div>
          {gallery.length > 1 && (
            <div className="product-gallery-thumbnails">
              {gallery.map((image, index) => (
                <button className={activeImage === image ? "active" : ""} type="button" key={image} onClick={() => setActiveImage(image)} aria-label={`View product image ${index + 1}`}>
                  <img src={image} alt="" />
                </button>
              ))}
            </div>
          )}
          <div className="detail-promises"><div><Truck size={17} /><span>Free Cambodia delivery on orders over $50</span></div><div><Check size={17} /><span>Product ingredients are listed clearly below</span></div></div>
        </div>
        <div className="detail-copy">
          <div className="detail-toprow">
            <nav className="detail-breadcrumb" aria-label="Breadcrumb">
              <Link to="/">Home</Link><span className="crumb-sep" aria-hidden="true">/</span>
              <Link to="/shop">Shop</Link><span className="crumb-sep" aria-hidden="true">/</span>
              <Link to={`/shop?category=${encodeURIComponent(product.category)}`}>{product.category}</Link><span className="crumb-sep" aria-hidden="true">/</span>
              <span className="crumb-current" aria-current="page">{product.name}</span>
            </nav>
            <div className="detail-top-actions">
              <button type="button" className={`wishlist-button${wishlisted ? " is-active" : ""}`} onClick={() => setWishlisted((value) => !value)} aria-pressed={wishlisted} aria-label={wishlisted ? "Remove from wishlist" : "Add to wishlist"}><Heart size={17} fill={wishlisted ? "currentColor" : "none"} /></button>
              <button type="button" className="top-icon-button" onClick={shareProduct} aria-label={shared ? "Link copied" : "Share product"}>{shared ? <Check size={17} /> : <Share2 size={17} />}</button>
            </div>
          </div>
          <p className="eyebrow">{product.category} · CAMBODIAN HARVEST</p>
          <h1>{product.name}</h1>
          <div className="detail-rating"><span>★★★★★</span> {averageRating ? `${averageRating.toFixed(1)} / 5 · {reviews.length} customer review{reviews.length === 1 ? "" : "s"}` : "No customer reviews yet"}</div>
          <strong className="detail-price">{format(selectedPrice)}</strong>
          <p className="detail-description">{product.description}</p>
          <div className="product-at-a-glance">
            <div><span>Category:</span><strong>{product.category}</strong></div>
            <div><span>Pack options:</span><strong>{product.packageSizes?.join(" · ") || "Ask us"}</strong></div>
            <div><span>Availability:</span><strong>{availableStock > 0 ? <><span className="stock-dot"></span>In stock ({availableStock} available now)</> : "Currently unavailable"}</strong></div>
          </div>
          <label className="field-label">Choose your size</label>
          <div className="size-qty-row">
            <div className="size-options">{product.packageSizes?.map((option) => <button key={option} className={size === option ? "size-option selected" : "size-option"} onClick={() => setSize(option)}>{option}</button>)}</div>
            <div className="quantity-control">
              <button aria-label="Decrease quantity" onClick={() => setQuantity(Math.max(1, quantity - 1))}><Minus size={14} /></button>
              <span>{quantity}</span>
              <button aria-label="Increase quantity" onClick={() => setQuantity(Math.min(availableStock || 1, quantity + 1))}><Plus size={14} /></button>
            </div>
          </div>
          <div className="detail-actions">
            <button className="button buy-now-primary" disabled={!availableStock} onClick={() => addToCart(true)}>Buy now <ArrowRight size={16} /></button>
            <button className={`button add-to-bag-secondary${added ? " is-added" : ""}`} disabled={!availableStock} onClick={() => addToCart()}>{added ? <><Check size={17} /> Added</> : <>Add to bag <ArrowRight size={16} /></>}</button>
          </div>
        </div>
      </div>
      {recWindow.length > 0 && (
        <section className="section rec-section">
          <div className="rec-inner">
            <span className="field-label">Other {product.category.toLowerCase()} varieties</span>
            <div className="rec-rail">
              {recWindow.map((variant, index) => {
                const variantPrice = Number(variant.discountPrices?.[variant.packageSizes?.[0]] ?? variant.packagePrices?.[variant.packageSizes?.[0]] ?? variant.price);
                return index < 3 ? (
                  <Link key={variant.id} to={`/product/${variant.slug}`} className="rec-card">
                    <span className="rec-img-wrap"><img src={cashewImage(variant)} alt="" loading="lazy" /></span>
                    <span className="rec-name">{variant.name}</span>
                    <span className="rec-price">{format(variantPrice)}</span>
                  </Link>
                ) : (
                  <div key={variant.id} className="rec-card is-blurred">
                    <span className="rec-img-wrap">
                      <img src={cashewImage(variant)} alt="" loading="lazy" aria-hidden="true" />
                      <button type="button" className="rec-more-btn" onClick={() => setRecStart((value) => (value + 1) % variants.length)} aria-label="Show next recommended product"><Plus size={18} /></button>
                    </span>
                    <span className="rec-name">{variant.name}</span>
                    <span className="rec-price">{format(variantPrice)}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}
      <section className="section detail-tabs-section">
          <div className="product-info">
            <div className="info-tabs" role="tablist" aria-label="Product information">
              <button type="button" role="tab" aria-selected={activeTab === "flavor"} className={activeTab === "flavor" ? "is-active" : ""} onClick={() => setActiveTab("flavor")}>Flavor &amp; how to enjoy</button>
              <button type="button" role="tab" aria-selected={activeTab === "ingredients"} className={activeTab === "ingredients" ? "is-active" : ""} onClick={() => setActiveTab("ingredients")}>Ingredients &amp; nutrition</button>
              <button type="button" role="tab" aria-selected={activeTab === "storage"} className={activeTab === "storage" ? "is-active" : ""} onClick={() => setActiveTab("storage")}>Storage &amp; freshness</button>
              <button type="button" role="tab" aria-selected={activeTab === "delivery"} className={activeTab === "delivery" ? "is-active" : ""} onClick={() => setActiveTab("delivery")}>Delivery &amp; returns</button>
            </div>
            {activeTab === "flavor" && <div className="info-panel" role="tabpanel"><p>{product.description} Enjoy by the handful, add a little crunch to breakfast or pair with fresh fruit. Cashew butter is lovely on toast, oats or in a simple sauce.</p></div>}
            {activeTab === "ingredients" && <div className="info-panel" role="tabpanel"><p>{product.ingredients}<br />{product.nutrition}<br /><small>Nutrition values shown here are sample listing information. Always check the final product label for verified nutrition and allergen details.</small></p></div>}
            {activeTab === "storage" && <div className="info-panel" role="tabpanel"><p>Keep the package sealed in a cool, dry place away from direct sunlight. Follow the best-before date and storage guidance printed on the product packaging.</p></div>}
            {activeTab === "delivery" && <div className="info-panel" role="tabpanel"><p>Local delivery is estimated at $3.50 for orders below $50 and complimentary above that threshold. Payment is cash on delivery. Contact hello@kroyacashew.com for help with a damaged or incorrect order.</p></div>}
          </div>
      </section>
      <section className="section review-section">
        <div className="review-head">
          <p className="eyebrow">FROM OUR CUSTOMERS</p>
          <h2>Little notes from <em>your table.</em></h2>
        </div>
        <div className="review-showcase">
          <div className="review-score">
            <div className="score-big"><span className="score-num">{averageRating ? averageRating.toFixed(1) : "0.0"}</span><span className="score-of">/5</span></div>
            <div className="score-stars" aria-hidden="true"><span className="stars-on">{"★".repeat(filledScore)}</span><span className="stars-off">{"☆".repeat(5 - filledScore)}</span></div>
            <p className="score-count">{reviews.length} review{reviews.length === 1 ? "" : "s"}</p>
          </div>
          <div className="review-bars" aria-label="Rating breakdown">
            {reviewBars.map(({ level, pct }) => (
              <div className="review-bar-row" key={level}>
                <span className="bar-level">{level}</span>
                <Star size={13} className="bar-star" fill="currentColor" aria-hidden="true" />
                <div className="bar-track"><div className="bar-fill" style={{ width: `${pct}%` }} /></div>
                <span className="bar-pct">{pct}%</span>
              </div>
            ))}
          </div>
          <div className="review-featured">
            {featuredReview ? (
              <>
                <div className="featured-head">
                  <span className="featured-avatar" aria-hidden="true">{avatarInitials}</span>
                  <div className="featured-who">
                    <strong>{featuredReview.customerName}</strong>
                    <span className="featured-stars" aria-label={`${featuredReview.rating} out of 5 stars`}><span className="stars-on">{"★".repeat(featuredReview.rating)}</span><span className="stars-off">{"☆".repeat(5 - featuredReview.rating)}</span></span>
                  </div>
                  {reviews.length > 1 && (
                    <div className="featured-nav">
                      <button type="button" onClick={() => setFeaturedIndex((value) => (value - 1 + reviews.length) % reviews.length)} aria-label="Previous review"><ChevronLeft size={16} /></button>
                      <button type="button" onClick={() => setFeaturedIndex((value) => (value + 1) % reviews.length)} aria-label="Next review"><ChevronRight size={16} /></button>
                    </div>
                  )}
                </div>
                <p className="featured-quote">“{featuredReview.comment}”</p>
                <time>{new Date(featuredReview.createdAt).toLocaleDateString()}</time>
              </>
            ) : (
              <p className="featured-empty">No customer reviews yet. If you have tried this product, share a helpful note.</p>
            )}
          </div>
        </div>
          <form className="review-form" onSubmit={submitReview}>
            <h3>{user ? "Share your experience" : "Sign in to leave a review"}</h3>
            {reviewMessage && <div className="notice success">{reviewMessage}</div>}
            {reviewError && <div className="notice error">{reviewError}</div>}
            <div className="form-grid">
              <label>Rating<span className="rating-stars" role="radiogroup" aria-label="Rating" onMouseLeave={() => setRatingHover(0)}>{[1, 2, 3, 4, 5].map((value) => { const active = (ratingHover || Number(reviewRating)) >= value; return <button key={value} type="button" className={`rating-star${active ? " is-filled" : ""}`} onMouseEnter={() => setRatingHover(value)} onFocus={() => setRatingHover(value)} onBlur={() => setRatingHover(0)} onClick={() => setReviewRating(String(value))} aria-label={`${value} star${value === 1 ? "" : "s"}`} aria-pressed={Number(reviewRating) === value}><Star size={26} fill={active ? "currentColor" : "none"} /></button>; })}<span className="rating-value">{reviewRating} star{Number(reviewRating) === 1 ? "" : "s"}</span></span></label>
              <label className="full">Your review<textarea required minLength="10" maxLength="1000" rows="4" value={reviewComment} onChange={(event) => setReviewComment(event.target.value)} placeholder="What did you enjoy? Any serving or storage tips?" /></label>
            </div>
            <button className="button button-dark" disabled={reviewBusy}>{reviewBusy ? "Saving…" : user ? "Submit review" : "Sign in to review"} <ArrowRight size={15} /></button>
          </form>
      </section>
      <section className="product-story-strip"><span className="reminder-icon" aria-hidden="true"><Info size={20} /></span><div className="reminder-text"><p className="eyebrow">A GOOD LITTLE REMINDER</p><h2>Real food, real ingredients, <em>read the label.</em></h2><p>Our sample catalog helps you explore KROYA. Before buying or serving, confirm ingredients, allergen information, nutrition and package size against the current product label.</p></div></section>
    </div>
  );
}
