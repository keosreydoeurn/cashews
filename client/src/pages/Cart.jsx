import { Link } from "react-router-dom";
import { useState, useEffect } from "react";
import { Minus, Plus, ArrowRight, Check } from "lucide-react";
import { useCurrency } from "../context/CurrencyContext";
import { useCart } from "../context/CartContext";
import { api, asArray } from "../utils/api";
import { cashewImage } from "../utils/imageUtils";

function shippingFee(method, subtotal) {
  if (!method) return 0;
  return method.freeThreshold !== null && method.freeThreshold !== undefined && subtotal >= Number(method.freeThreshold)
    ? 0
    : Number(method.fee);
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

  return (
    <div className="discount-field">
      <form onSubmit={apply}><label htmlFor="discount-code">Discount code</label><div><input id="discount-code" value={code} onChange={(event) => setCode(event.target.value)} placeholder="Enter a code" maxLength="40" /><button className="button button-outline" disabled={!code.trim()}>Apply</button></div></form>
      <small>Demo codes: WELCOME10 (10% off) · PANTRY5 ($5 off $30+).</small>
      {discount && <button className="remove-link" type="button" onClick={remove}>Remove {discount.code}</button>}
      {message && <p className="discount-success">{message}</p>}
      {error && <p className="discount-error">{error}</p>}
    </div>
  );
}

export function Cart() {
  const { items, update, remove, subtotal, discount } = useCart();
  const { format } = useCurrency();
  const [shippingMethods, setShippingMethods] = useState([]);

  useEffect(() => { api("/marketing/shipping-methods").then((result) => setShippingMethods(asArray(result, "methods"))).catch(console.error); }, []);
  const shippingMethod = shippingMethods[0];
  const shipping = shippingFee(shippingMethod, subtotal);
  const savings = discountSavings(discount, subtotal);

  return (
    <div className="section cart-page">
      <p className="eyebrow">A GOOD LITTLE HAUL</p>
      <h1>Your bag, <em>your good things.</em></h1>
      {!items.length ? (
        <div className="empty-state"><span>♥</span><h2>Your bag's taking a little breather.</h2><p>There's something lovely waiting in the pantry.</p><Link className="button button-dark" to="/shop">Explore the shop <ArrowRight size={16} /></Link></div>
      ) : (
        <div className="cart-layout">
          <div className="cart-items">
            {items.map((item) => (
              <article className="cart-line" key={item.key}>
                <Link to={`/product/${item.slug}`}><img src={cashewImage(item)} alt={`${item.name} cashews`} /></Link>
                <div className="cart-product"><Link to={`/product/${item.slug}`}><h3>{item.name}</h3></Link><span>{item.packageSize}</span><button className="remove-link" onClick={() => remove(item.key)}>Remove</button></div>
                <div className="cart-qty"><button onClick={() => update(item.key, item.quantity - 1)} aria-label="Decrease quantity"><Minus size={13} /></button><span>{item.quantity}</span><button onClick={() => update(item.key, item.quantity + 1)} aria-label="Increase quantity"><Plus size={13} /></button></div>
                <strong>{format(item.price * item.quantity)}</strong>
              </article>
            ))}
          </div>
          <aside className="order-summary">
            <h2>A little summary</h2>
            <div><span>Subtotal</span><span>{format(subtotal)}</span></div>
            <DiscountField items={items} subtotal={subtotal} />
            {discount && <div><span>Discount · {discount.code}</span><span>−{format(savings)}</span></div>}
            <div><span>Delivery</span><span>{shipping === 0 ? "On us" : format(shipping)}</span></div>
            <p>{subtotal >= 50 ? "Lovely — your delivery is on us." : `You're ${format(Math.max(0, 50 - subtotal))} away from complimentary delivery.`}</p>
            <div className="summary-total"><strong>Total</strong><strong>{format(subtotal - savings + shipping)}</strong></div>
            <Link className="button button-dark checkout-button" to="/checkout">Make it yours <ArrowRight size={16} /></Link>
            <Link className="continue-link" to="/shop">← Keep browsing</Link>
          </aside>
        </div>
      )}
      <div className="cart-help">
        <h2>Delivery, in a nutshell</h2>
        <p>Orders below $50 currently show a $3.50 Cambodia delivery estimate. Orders over $50 qualify for complimentary delivery within Cambodia. Payment is cash on delivery. For international shipping, contact our team for a quote.</p>
        <p>Delivery fees come from the current KROYA delivery settings. International carrier rates and online payments are not set up yet.</p>
      </div>
    </div>
  );
}
