import { Link, useNavigate } from "react-router-dom";
import { useState, useEffect } from "react";
import { ArrowRight, Check, Minus, Plus } from "lucide-react";
import { useCurrency } from "../context/CurrencyContext";
import { useCart } from "../context/CartContext";
import { useAuth } from "../context/AuthContext";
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

export function Checkout() {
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
    api("/marketing/shipping-methods").then((result) => {
      const methods = asArray(result, "methods");
      setShippingMethods(methods);
      setShippingMethodId((current) => current || String(methods[0]?.id ?? ""));
    }).catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    if (!user) return;
    api("/auth/me/addresses").then((result) => {
      const saved = asArray(result, "addresses");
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
  if (!user && !done) return (
    <section className="section checkout-login-required">
      <p className="eyebrow">YOUR GOOD THINGS ARE SAVED</p>
      <h1>One little step before <em>checkout.</em></h1>
      <p>Sign in or create an account to place your order and follow its delivery updates. Your shopping bag will stay right here.</p>
      <div className="checkout-login-actions">
        <Link className="button button-dark" to="/login?next=%2Fcheckout">Sign in to continue <ArrowRight size={16} /></Link>
        <Link className="button button-outline" to="/register?next=%2Fcheckout">Create an account</Link>
        <Link className="continue-link" to="/cart">Return to your bag</Link>
      </div>
      <div className="checkout-login-items">{items.map((item) => <div key={item.key}><span>{item.name} · {item.packageSize} × {item.quantity}</span><strong>{format(item.price * item.quantity)}</strong></div>)}</div>
    </section>
  );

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
      const { order } = await api("/orders", {
        method: "POST",
        body: {
          items: items.map((item) => ({ productId: item.productId, quantity: item.quantity, packageSize: item.packageSize })),
          shippingAddress: form, paymentMethod: "Cash on delivery", shippingMethodId: Number(shippingMethodId),
          discountCode: discount?.code ?? ""
        }
      });
      clear();
      setDone(order);
    } catch (e) { setError(e.message); }
  }

  if (done) return (
    <div className="section success-panel">
      <div className="success-icon"><Check /></div>
      <p className="eyebrow">A LITTLE SOMETHING TO LOOK FORWARD TO</p>
      <h1>Thank you, {form.name.split(" ")[0]}.</h1>
      <p>Your order <strong>#{done.orderNumber ?? done.id}</strong> is confirmed. We'll be in touch as it makes its way to you.</p>
      <span className="status-pill">Cash on delivery · {done.status}</span>
      <Link className="button button-dark" to={`/track-order/${done.id}`}>Track this order <ArrowRight size={16} /></Link>
    </div>
  );

  return (
    <div className="section checkout-page">
      <div>
        <p className="eyebrow">THE LAST LITTLE STEP</p>
        <h1>Let's get the good things <em>to you.</em></h1>
        {!user && <div className="notice">Already have an account? <Link to="/login?next=/checkout">Sign in</Link> — checkout needs an account so you can follow your order.</div>}
        {error && <div className="notice error">{error}</div>}
        <div className="checkout-guidance">
          <h2>What happens next?</h2>
          <ol>
            <li>We save your order to your account so you can follow its status.</li>
            <li>Our team confirms the order and local delivery details with you.</li>
            <li>Pay the courier in cash when your order arrives.</li>
          </ol>
          <p>Delivery fees come from the current KROYA delivery settings. International carrier rates and online payments are not set up yet.</p>
        </div>
        <DiscountField items={items} subtotal={subtotal} />
        <form className="checkout-form" onSubmit={placeOrder}>
          <h2>Your details</h2>
          {user && (
            <label>Choose a saved address
              <select value={selectedAddressId} onChange={(event) => chooseSavedAddress(event.target.value)}>
                <option value="">Enter a new delivery address</option>
                {addresses.map((saved) => <option key={saved.id} value={saved.id}>{saved.recipient} · {saved.city}, {saved.country}{saved.isDefault ? " · Default" : ""}</option>)}
              </select>
            </label>
          )}
          <div className="form-grid">
            <label>Full name<input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
            <label>Email address<input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
            <label className="full">Street address<input required value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></label>
            <label>City / province<input required value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} /></label>
            <label>Country<select value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })}><option value="Cambodia">Cambodia</option><option value="United States" disabled>United States (quote required)</option><option value="Australia" disabled>Australia (quote required)</option><option value="France" disabled>France (quote required)</option><option value="Singapore" disabled>Singapore (quote required)</option></select></label>
            <label>Postal code <span className="optional">(optional)</span><input value={form.postalCode} onChange={(e) => setForm({ ...form, postalCode: e.target.value })} /></label>
            <label>Phone <span className="optional">(optional)</span><input type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></label>
          </div>
          {user && !selectedAddressId && (
            <label className="save-address-choice"><input type="checkbox" checked={saveAddress} onChange={(e) => setSaveAddress(e.target.checked)} /> Save this as my default address</label>
          )}
          <h2>Delivery method</h2>
          <div className="form-grid">
            <label className="full">Choose delivery option
              <select value={shippingMethodId} onChange={(e) => setShippingMethodId(e.target.value)}>
                {shippingMethods.map((method) => <option key={method.id} value={method.id}>{method.name} — {method.freeThreshold !== null && method.freeThreshold !== undefined ? `Free over $${Number(method.freeThreshold).toFixed(2)}` : `${format(method.fee)} fee`}</option>)}
              </select>
            </label>
          </div>
          <button className="button button-dark checkout-button" type="submit">Place order <ArrowRight size={16} /></button>
        </form>
      </div>
      <aside className="order-summary">
        <h2>A little summary</h2>
        {items.map((item) => <div key={item.key} className="checkout-item"><span>{item.name} · {item.packageSize} × {item.quantity}</span><strong>{format(item.price * item.quantity)}</strong></div>)}
        {discount && <div className="checkout-discount"><span>Discount · {discount.code}</span><span>−{format(savings)}</span></div>}
        <div><span>Delivery</span><span>{shipping === 0 ? "Free" : format(shipping)}</span></div>
        <p>{subtotal >= 50 ? "Complimentary delivery for this order." : `Add ${format(Math.max(0, 50 - subtotal))} more for free delivery.`}</p>
        <div className="summary-total"><strong>Total</strong><strong>{format(subtotal - savings + shipping)}</strong></div>
      </aside>
    </div>
  );
}
