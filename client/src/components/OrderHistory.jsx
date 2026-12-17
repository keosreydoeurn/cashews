import { Link } from "react-router-dom";
import { useCurrency } from "../context/CurrencyContext";

export function OrderHistory({ orders, loading = false }) {
  const { format } = useCurrency();
  return (
    <section className="account-panel">
      <h2>Your orders</h2>
      <p className="account-help">Follow order status updates here. For a hand with an order, <Link to="/contact">contact our team</Link>.</p>
      {loading ? <p>Loading your orders…</p> : orders.length ? (
        <div className="table-wrap"><table>
          <thead><tr><th>Order</th><th>Date</th><th>Good things</th><th>Total</th><th>Status</th><th>Track</th></tr></thead>
          <tbody>{orders.map((order) => (
            <tr key={order.id}>
              <td>#{order.id}</td>
              <td>{new Date(order.createdAt).toLocaleDateString()}</td>
              <td>{order.items.map((item) => `${item.name} · ${item.packageSize} × ${item.quantity}`).join(", ")}</td>
              <td>{format(order.total)}</td>
              <td><span className={`status-pill status-${order.status}`}>{order.status}</span></td>
              <td><Link to={`/track-order/${order.id}`}>Track order</Link></td>
            </tr>
          ))}</tbody>
        </table></div>
      ) : (
        <div className="empty-state"><span>♥</span><h2>No orders just yet.</h2><p>When you place an order, the date, items, total and fulfillment status will be gathered here.</p><Link to="/shop" className="button button-dark">Find your favorites</Link></div>
      )}
    </section>
  );
}