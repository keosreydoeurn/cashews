import { Link } from "react-router-dom";
import { useCurrency } from "../context/CurrencyContext";
import { asArray } from "../utils/api";

export function OrderHistory({ orders, loading = false }) {
  const { format } = useCurrency();
  const safeOrders = asArray(orders, "orders").map((order) => ({ ...order, items: asArray(order?.items, "items") }));
  return (
    <section className="account-panel">
      <h2>Your orders</h2>
      <p className="account-help">Follow order status updates here. For a hand with an order, <Link to="/contact">contact our team</Link>.</p>
      {loading ? <p>Loading your orders…</p> : safeOrders.length ? (
        <div className="table-wrap"><table>
          <thead><tr><th>Order</th><th>Date</th><th>Good things</th><th>Total</th><th>Status</th><th>Track</th></tr></thead>
          <tbody>{safeOrders.map((order) => (
            <tr key={order.id}>
              <td>#{order.orderNumber ?? order.id}</td>
              <td>{new Date(order.createdAt).toLocaleDateString()}</td>
              <td>{order.items.map((item) => `${item.name} · ${item.packageSize} × ${item.quantity}`).join(", ")}</td>
              <td>{format(order.total)}</td>
              <td><span className={`status-pill status-${order.status}`}>{order.status}</span></td>
              <td><Link to={`/track-order/${order.id}`}>Track order</Link></td>
            </tr>
          ))}</tbody>
        </table></div>
      ) : (
        <div className="empty-state"><span>♥</span><h2>No orders to track yet.</h2><p>Your order status and delivery progress will appear here after checkout.</p></div>
      )}
    </section>
  );
}
