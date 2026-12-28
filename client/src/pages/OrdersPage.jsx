import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { api, asArray } from "../utils/api";
import { OrderHistory } from "../components/OrderHistory";

export function OrdersPage() {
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
      .then((result) => { if (active) setOrders(asArray(result, "orders").map((order) => ({ ...order, items: asArray(order?.items, "items") }))); })
      .catch((e) => { if (active) { setOrders([]); setError(e.message); } })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [user?.id]);

  if (!user) return (
    <div className="section empty-state">
      <span>♥</span>
      <h1>Your orders are waiting.</h1>
      <p>Sign in to see order updates and tracking details.</p>
      <Link to="/login?next=%2Forders" className="button button-dark">Sign in to view orders</Link>
      <p>New here? <Link to="/register?next=%2Forders">Create an account</Link></p>
    </div>
  );

  return (
    <div className="section account-page">
      <div className="account-heading">
        <div><p className="eyebrow">ORDER HISTORY</p><h1>Your <em>orders.</em></h1><p>Order updates for {user.email}</p></div>
        <Link to="/account" className="button button-outline">My account</Link>
      </div>
      {error && <div className="notice error">{error}</div>}
      <OrderHistory orders={orders} loading={loading} />
    </div>
  );
}
