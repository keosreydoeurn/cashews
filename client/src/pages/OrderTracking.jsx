import { Link, useParams } from "react-router-dom";
import { useState, useEffect } from "react";
import { ArrowLeft, Check } from "lucide-react";
import { useCurrency } from "../context/CurrencyContext";
import { api, asArray } from "../utils/api";

export function OrderTracking() {
  const { id } = useParams();
  const { format } = useCurrency();
  const [order, setOrder] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    setOrder(null);
    setError("");
    api(`/orders/mine/${id}`).then((response) => {
      const result = response?.order;
      setOrder(result && typeof result === "object" ? { ...result, items: asArray(result.items, "items") } : null);
    }).catch((e) => { setOrder(null); setError(e.message); });
  }, [id]);

  if (error) return <div className="section empty-state"><h2>We couldn't find that order.</h2><p>{error}</p><Link to="/account" className="button button-dark">Back to your account</Link></div>;
  if (!order) return <div className="loading-state">Finding your order…</div>;

  const steps = ["pending", "confirmed", "processing", "packed", "shipped", "delivered"];
  const currentStep = steps.indexOf(order.status);

  return (
    <div className="section tracking-page">
      <Link to="/account" className="underlined"><ArrowLeft size={15} /> My account</Link>
      <p className="eyebrow">ORDER UPDATE</p>
      <h1>Your order <em>#{order.orderNumber ?? order.id}</em></h1>
      <p>Placed {new Date(order.createdAt).toLocaleString()} · {order.paymentMethod}</p>
      {order.status === "cancelled" || order.status === "refunded" ? (
        <div className="notice error">This order is {order.status}. Contact our team if you have questions.</div>
      ) : (
        <ol className="tracking-steps">
          {steps.map((step, index) => (
            <li className={index <= currentStep ? "complete" : ""} key={step}>
              <span>{index < currentStep ? "✓" : index + 1}</span>
              <div>
                <strong>{step[0].toUpperCase() + step.slice(1)}</strong>
                <small>{index === currentStep ? "Current status" : index < currentStep ? "Completed" : "Not started"}</small>
              </div>
            </li>
          ))}
        </ol>
      )}
      {order.trackingNumber && <div className="tracking-number"><span>Carrier tracking number</span><strong>{order.trackingNumber}</strong></div>}
      <div className="tracking-summary">
        <h2>Order summary</h2>
        {order.items.map((item) => <div key={`${item.productId}-${item.packageSize}`}><span>{item.name} · {item.packageSize} × {item.quantity}</span><span>{format(item.price * item.quantity)}</span></div>)}
        <div><span>Delivery address</span><span>{order.shippingAddress.address}, {order.shippingAddress.city}, {order.shippingAddress.country}</span></div>
        <div><span>Delivery fee</span><span>{order.shipping === 0 ? "Free" : format(order.shipping)}</span></div>
        {order.discountAmount > 0 && <div><span>Discount · {order.discountCode}</span><span>−{format(order.discountAmount)}</span></div>}
        <div className="summary-total"><strong>Total</strong><strong>{format(order.total)}</strong></div>
      </div>
    </div>
  );
}
