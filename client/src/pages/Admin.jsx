import { useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Check, Minus, Plus, X } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useCurrency } from "../context/CurrencyContext";
import { api, asArray, downloadFile, uploadImage, fetchFileUrl } from "../utils/api";
import { cashewImage } from "../utils/imageUtils";

function roundMoney(value) { return Math.round((Number(value) + Number.EPSILON) * 100) / 100; }
function displayText(value) {
  if (value === null || value === undefined) return "";
  if (["string", "number", "boolean"].includes(typeof value)) return String(value);
  if (Array.isArray(value)) return String(value.length);
  if (typeof value === "object") return String(value.name ?? value.label ?? value.count ?? value.total ?? "");
  return "";
}
function countValue(value) {
  if (Array.isArray(value)) return value.length;
  const scalar = value && typeof value === "object" ? value.count ?? value.total : value;
  const count = Number(scalar);
  return Number.isFinite(count) ? count : 0;
}

const TABS = ["overview", "products", "inventory", "orders", "customers", "payments", "shipping", "marketing", "reports", "inquiries", "contacts", "subscribers"];

const HELP_TEXT = {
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

const TRANSITIONS = { pending: ["confirmed", "cancelled"], confirmed: ["processing", "cancelled"], processing: ["packed", "cancelled"], packed: ["shipped", "cancelled"], shipped: ["delivered"], delivered: [], cancelled: [], refunded: [] };

function renderTabContent(tab, data, state, handlers) {
  const { format, period, setPeriod, refresh, setTab, selectedOrder, orderDrafts, customerDetail, paymentDrafts, refundDrafts, paymentEvents, receiptUrls, setReceiptUrls, paymentDraftsSet, refundDraftsSet, paymentEventsSet, receiptUrlsSet } = state;
  const { updateOrder, openOrder, printInvoice, updateCustomerStatus, updatePayment, uploadReceipt, recordRefund, loadPaymentEvents, loadReceipt, updateShippingZone, saveShippingMethod } = handlers;

  switch (tab) {
    case "overview": {
      const sales = data.sales ?? 0;
      const orders = data.orders ?? 0;
      const pendingOrders = data.pendingOrders ?? 0;
      const completedOrders = data.completedOrders ?? 0;
      const customers = data.customers ?? 0;
      const products = countValue(data.products);
      const lowStockCount = data.lowStock?.length ?? 0;
      const series = data.series ?? [];
      const bestSelling = data.bestSelling ?? [];
      const lowStock = data.lowStock ?? [];

      return (
        <>
          <div className="metric-grid">
            {[["Total revenue", format(sales)], ["Total orders", orders], ["Pending orders", pendingOrders], ["Completed orders", completedOrders], ["Customers", customers], ["Products", products], ["Low stock alerts", lowStockCount]].map(([label, value]) => <div className="metric-card" key={label}><span>{label}</span><strong>{displayText(value)}</strong></div>)}
          </div>
          <div className="admin-two-col">
             <section className="admin-panel">
               <h2>Sales activity · {data.period}</h2>
              <div className="sales-chart">
                {series.map((point) => {
                  const maxRevenue = Math.max(1, ...series.map((item) => Number(item.revenue)));
                  const height = Math.max(3, (Number(point.revenue) / maxRevenue) * 100);
                  return <div className="sales-bar" key={point.bucket} title={`${point.bucket}: ${format(point.revenue)}`}><span style={{ height: `${height}%` }}></span><small>{point.bucket}</small></div>;
                })}
                {!series.length && <p>No sales in this period yet.</p>}
              </div>
            </section>
            <section className="admin-panel">
              <h2>Best sellers</h2>
              {bestSelling.length ? bestSelling.map((product) => <div className="low-stock" key={product.productId ?? product.name}><span>{displayText(product.name)}</span><strong>{product.units} sold</strong><small>{format(product.revenue)}</small></div>) : <p>Product performance will appear after the first order.</p>}
            </section>
          </div>
             <section className="admin-panel">
               <h2>Low-stock alerts</h2>
               {lowStock.length ? lowStock.map((product) => <div className="low-stock" key={product.id}><span>{displayText(product.name)}</span><strong>{product.availableStock} available · threshold {product.threshold}</strong><button onClick={() => setTab("inventory")}>Manage stock</button></div>) : <p>Nothing is below its configured stock threshold.</p>}
             </section>
        </>
      );
    }

    case "products": {
      return (
        <div className="admin-stack">
          <div className="admin-two-col">
            <section className="admin-panel">
              <h2>Products & availability</h2>
               <div className="admin-product-list">
                 {data.products?.map((product) => <div key={product.id}><img src={cashewImage(product)} alt="" /><span><b>{displayText(product.name)}</b><small>{displayText(product.category)} · {format(product.price)} · {product.published ? "Visible in shop" : "Hidden from shop"}</small></span><strong>{displayText(product.availableStock ?? product.stock)} available</strong><button onClick={() => handlers.beginEditProduct(product)}>Edit</button><button onClick={() => handlers.toggleProductPublished(product)}>{product.published ? "Hide from shop" : "Publish to shop"}</button><button onClick={() => handlers.archiveProduct(product)}>Archive</button><label className="upload-control">Add images<input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={(event) => handlers.uploadProductImages(product, event)} /></label></div>)}
               </div>
            </section>
            <ProductForm 
              editingProductId={state.editingProductId} 
              productForm={state.productForm} 
              setProductForm={state.setProductForm} 
              categories={data.categories} 
              format={format}
              onSave={handlers.saveProduct}
              onReset={handlers.resetProductForm}
            />
          </div>
          <div className="admin-two-col">
            <CategoryForm categoryForm={state.categoryForm} setCategoryForm={state.setCategoryForm} onAdd={handlers.addCategory} />
            <CategoryList categories={data.categories} onArchive={handlers.archiveCategory} refresh={refresh} />
          </div>
        </div>
      );
    }

    case "inventory": {
      return (
        <div className="admin-stack">
          <div className="admin-two-col">
            <section className="admin-panel">
              <h2>Stock overview</h2>
              <div className="table-wrap"><table><thead><tr><th>Product</th><th>On hand</th><th>Reserved</th><th>Available</th><th>Threshold</th></tr></thead><tbody>{data.products?.map((product) => <tr key={product.id}><td>{product.name}</td><td>{product.stock}</td><td>{product.reservedStock}</td><td>{product.availableStock}</td><td>{product.threshold}</td></tr>)}</tbody></table></div>
            </section>
            <InventoryMovementForm movementForm={state.movementForm} setMovementForm={state.setMovementForm} products={data.products} onSubmit={handlers.submitInventoryMovement} />
          </div>
          <section className="admin-panel">
            <h2>Batch & expiry register</h2>
            <div className="table-wrap"><table><thead><tr><th>Product</th><th>Batch</th><th>Expires</th><th>Remaining</th><th>Reserved</th><th>Damaged</th></tr></thead><tbody>{data.batches?.map((batch) => <tr key={batch.id}><td>{batch.productName}</td><td>{batch.batchCode}</td><td>{batch.expiryDate || "Not recorded"}</td><td>{batch.remainingQuantity}</td><td>{batch.reservedQuantity}</td><td>{batch.damagedQuantity}</td></tr>)}</tbody></table></div>
          </section>
          <section className="admin-panel">
            <h2>Recent stock history</h2>
            {data.movements?.length ? <div className="table-wrap"><table><thead><tr><th>Date</th><th>Product</th><th>Movement</th><th>Qty change</th><th>Notes</th></tr></thead><tbody>{data.movements.map((item) => <tr key={item.id}><td>{new Date(item.createdAt).toLocaleString()}</td><td>{item.productName}</td><td>{item.type}</td><td>{item.quantityDelta > 0 ? "+" : ""}{item.quantityDelta}</td><td>{item.notes}</td></tr>)}</tbody></table></div> : <p>No stock movements recorded.</p>}
          </section>
        </div>
      );
    }

    case "orders": {
      return (
        <section className="admin-panel">
          <h2>Order management</h2>
          {data.orders?.length ? (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Order</th><th>Customer</th><th>Items</th><th>Total</th><th>Payment</th><th>Status</th><th>Details</th></tr></thead>
                <tbody>{data.orders.map((order) => <tr key={order.id}><td>#{order.id}<small>{new Date(order.createdAt).toLocaleDateString()}</small></td><td>{order.customerName}<small>{order.customerEmail}</small></td><td>{order.items.map((item) => `${item.name} · ${item.packageSize} × ${item.quantity}`).join(", ")}</td><td>{format(order.total)}</td><td>{order.payment?.status ?? order.paymentStatus ?? "unpaid"}</td><td><select value={order.status} onChange={(e) => updateOrder(order, e.target.value)}>{[order.status, ...(TRANSITIONS[order.status] ?? [])].filter((v, i, a) => a.indexOf(v) === i).map((status) => <option key={status} value={status}>{status}</option>)}</select></td><td><button className="button button-outline" onClick={() => openOrder(order)}>{selectedOrder?.id === order.id ? "Close" : "Open"}</button></td></tr>)}</tbody>
              </table>
            </div>
          ) : <p>No orders to manage just yet.</p>}
          {selectedOrder && (
            <div className="admin-order-detail">
              <h3>Order #{selectedOrder.id} details</h3>
              <p>{selectedOrder.shippingAddress.name} · {selectedOrder.shippingAddress.email} · {selectedOrder.shippingAddress.phone}</p>
              <p>{selectedOrder.shippingAddress.address}, {selectedOrder.shippingAddress.city}, {selectedOrder.shippingAddress.country} {selectedOrder.shippingAddress.postalCode}</p>
              <div className="admin-detail-items">{selectedOrder.items.map((item) => <span key={`${item.productId}-${item.packageSize}`}>{item.name} · {item.packageSize} × {item.quantity}</span>)}</div>
              <div className="form-grid">
                <label>Tracking number<input value={orderDrafts[selectedOrder.id]?.trackingNumber ?? selectedOrder.trackingNumber ?? ""} onChange={(e) => state.setOrderDrafts({ ...orderDrafts, [selectedOrder.id]: { ...orderDrafts[selectedOrder.id], trackingNumber: e.target.value } })} /></label>
                <label>Delivery staff name<input value={orderDrafts[selectedOrder.id]?.deliveryStaffName ?? selectedOrder.deliveryStaffName ?? ""} onChange={(e) => state.setOrderDrafts({ ...orderDrafts, [selectedOrder.id]: { ...orderDrafts[selectedOrder.id], deliveryStaffName: e.target.value } })} /></label>
                <label>Delivery staff phone<input value={orderDrafts[selectedOrder.id]?.deliveryStaffPhone ?? selectedOrder.deliveryStaffPhone ?? ""} onChange={(e) => state.setOrderDrafts({ ...orderDrafts, [selectedOrder.id]: { ...orderDrafts[selectedOrder.id], deliveryStaffPhone: e.target.value } })} /></label>
              </div>
              <button className="button button-dark" onClick={() => printInvoice(selectedOrder)}>Print invoice</button>
            </div>
          )}
        </section>
      );
    }

    case "customers": {
      return (
        <section className="admin-panel">
          <h2>Customer accounts</h2>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Name & email</th><th>Joined</th><th>Orders</th><th>Total spend</th><th>Access</th><th>Profile</th></tr></thead>
              <tbody>{data.customers?.map((person) => <tr key={person.id}><td>{person.name}<small>{person.email}</small></td><td>{new Date(person.createdAt).toLocaleDateString()}</td><td>{person.orders}</td><td>{format(person.spent)}</td><td><select value={person.status} onChange={(e) => updateCustomerStatus(person, e.target.value)}><option value="active">Active</option><option value="suspended">Suspended</option></select></td><td><button className="button button-outline" onClick={async () => { try { state.setCustomerDetail((await api(`/admin/customers/${person.id}`))); } catch (e) { state.setError(e.message); } }}>View</button></td></tr>)}</tbody>
            </table>
          </div>
          {customerDetail && (
            <div className="admin-order-detail">
              <button className="remove-link" onClick={() => state.setCustomerDetail(null)}>Close profile</button>
              <h3>{customerDetail.customer.name} · {customerDetail.customer.email}</h3>
              <h4>Saved addresses</h4>
              {asArray(customerDetail.addresses, "addresses").length ? asArray(customerDetail.addresses, "addresses").map((address) => <p key={address.id}>{address.recipient} · {address.address}, {address.city}, {address.country} {address.phone}</p>) : <p>No saved addresses.</p>}
              <h4>Recent orders</h4>
              {asArray(customerDetail.orders, "orders").map((order) => <p key={order.id}>#{order.id} · {order.status} · {format(order.total)} · {new Date(order.createdAt).toLocaleDateString()}</p>)}
            </div>
          )}
        </section>
      );
    }

    case "payments": {
      return (
        <section className="admin-panel">
          <h2>Payment verification & records</h2>
          <p>Mark funds as received only after checking your bank or payment account. Refund entries document the action; no provider refund is initiated by this dashboard.</p>
          {data.payments?.length ? (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Order</th><th>Customer</th><th>Amount</th><th>Payment</th><th>Reference & notes</th><th>Receipt</th><th>Actions</th></tr></thead>
                <tbody>
                  {data.payments.map((payment) => (
                    <tr key={payment.id}>
                      <td>#{payment.orderId}</td>
                      <td>{payment.customerName}<small>{payment.customerEmail}</small></td>
                      <td>{format(payment.amount)}<small>Refunded {format(payment.refundedAmount)}</small></td>
                      <td>
                        <select value={payment.status} onChange={(e) => updatePayment(payment, e.target.value)}>
                          <option value="unpaid">Unpaid</option>
                          <option value="paid">Verified / paid</option>
                          <option value="failed">Failed</option>
                          <option value="refunded" disabled>Refunded</option>
                        </select>
                        <small>{payment.method}</small>
                      </td>
                      <td>
                        <input placeholder="Transaction reference" value={paymentDrafts[payment.id]?.reference ?? payment.reference ?? ""} onChange={(e) => state.setPaymentDrafts({ ...paymentDrafts, [payment.id]: { ...paymentDrafts[payment.id], reference: e.target.value } })} />
                        <input placeholder="Verification notes" value={paymentDrafts[payment.id]?.notes ?? payment.notes ?? ""} onChange={(e) => state.setPaymentDrafts({ ...paymentDrafts, [payment.id]: { ...paymentDrafts[payment.id], notes: e.target.value } })} />
                        <button className="save-tracking" onClick={() => updatePayment(payment, payment.status)}>Save payment notes</button>
                      </td>
                      <td>
                        {payment.hasReceipt ? (
                          receiptUrls[payment.id] ? (
                            <a href={receiptUrls[payment.id]} target="_blank" rel="noreferrer">Open receipt</a>
                          ) : (
                            <button className="save-tracking" onClick={() => loadReceipt(payment.id)}>View receipt</button>
                          )
                        ) : (
                          <small>No receipt</small>
                        )}
                        <label className="upload-control">Upload receipt<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => uploadReceipt(payment, e)} /></label>
                      </td>
                      <td>
                        <div className="admin-detail-items">
                          <button className="button button-outline" onClick={() => {
                            if (paymentEvents[payment.id]) {
                              state.setPaymentEvents((current) => { const next = { ...current }; delete next[payment.id]; return next; });
                            } else {
                              loadPaymentEvents(payment.id);
                            }
                          }}>
                            {paymentEvents[payment.id] ? "Hide events" : "Show events"}
                          </button>
                          {paymentEvents[payment.id] && (
                                <div>
                                  {paymentEvents[payment.id].events.map((event) => (
                                    <div key={event.id}><small>{new Date(event.createdAt).toLocaleString()} · {event.status} · ${Number(event.amount).toFixed(2)} · {event.reference}</small><br /></div>
                                  ))}
                                </div>
                          )}
                        </div>
                        <div>
                          <label className="save-address-choice"><input type="checkbox" checked={refundDrafts[payment.id]?.isOpen} onChange={(e) => state.setRefundDrafts((current) => ({ ...current, [payment.id]: { ...current[payment.id], isOpen: e.target.checked } }))} /> Record refund</label>
                          {refundDrafts[payment.id]?.isOpen && (
                            <div className="admin-form">
                              <input placeholder="Amount" value={refundDrafts[payment.id]?.amount ?? ""} onChange={(e) => state.setRefundDrafts((current) => ({ ...current, [payment.id]: { ...current[payment.id], amount: e.target.value } }))} />
                              <input placeholder="Reference" value={refundDrafts[payment.id]?.reference ?? ""} onChange={(e) => state.setRefundDrafts((current) => ({ ...current, [payment.id]: { ...current[payment.id], reference: e.target.value } }))} />
                              <textarea placeholder="Notes" value={refundDrafts[payment.id]?.notes ?? ""} onChange={(e) => state.setRefundDrafts((current) => ({ ...current, [payment.id]: { ...current[payment.id], notes: e.target.value } }))} />
                              <button className="button button-outline" onClick={() => recordRefund(payment)}>Save refund record</button>
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <p>No payments recorded.</p>}
        </section>
      );
    }

    case "shipping": {
      return (
        <div className="admin-stack">
          <div className="admin-two-col">
            <ShippingZoneForm zoneForm={state.zoneForm} setZoneForm={state.setZoneForm} onAdd={handlers.addShippingZone} />
            <ShippingMethodForm shippingForm={state.shippingForm} setShippingForm={state.setShippingForm} zones={data.zones} onAdd={handlers.addShippingMethod} />
          </div>
          <section className="admin-panel">
            <h2>Delivery zones & methods</h2>
            {data.zones?.map((zone) => (
              <article className="admin-shipping-zone" key={zone.id}>
                <div><strong>{zone.name}</strong><small>{zone.country} · {zone.manualQuote ? "Manual quote only" : "Active at checkout"}</small></div>
                <div>
                  <button onClick={async () => { try { await updateShippingZone(zone, { active: !zone.active }); refresh(); } catch (e) { state.setError(e.message); } }}>{zone.active ? "Deactivate" : "Activate"}</button>
                  {!zone.manualQuote && <button onClick={async () => { try { await updateShippingZone(zone, { manualQuote: true }); refresh(); } catch (e) { state.setError(e.message); } }}>Set manual quote</button>}
                </div>
                <table>
                  <thead><tr><th>Method</th><th>Fee</th><th>Free over</th><th>Active</th><th>Update</th></tr></thead>
                  <tbody>
                    {data.methods?.filter((method) => method.zoneId === zone.id).map((method) => (
                      <tr key={method.id}>
                        <td>{method.name}</td>
                        <td><input type="number" min="0" step="0.01" value={method.fee} onChange={(e) => { const form = new FormData(); form.set("fee", e.target.value); form.set("freeThreshold", String(method.freeThreshold ?? "")); form.set("active", String(method.active)); saveShippingMethod(method, { currentTarget: form }); }} /></td>
                        <td><input type="number" min="0" step="0.01" value={method.freeThreshold ?? ""} onChange={(e) => { const form = new FormData(); form.set("fee", String(method.fee)); form.set("freeThreshold", e.target.value); form.set("active", String(method.active)); saveShippingMethod(method, { currentTarget: form }); }} /></td>
                        <td><input type="checkbox" checked={method.active} onChange={(e) => { const form = new FormData(); form.set("fee", String(method.fee)); form.set("freeThreshold", String(method.freeThreshold ?? "")); form.set("active", e.target.checked ? "on" : ""); saveShippingMethod(method, { currentTarget: form }); }} /></td>
                        <td><button className="save-tracking" onClick={() => { const form = new FormData(); form.set("fee", String(method.fee)); form.set("freeThreshold", String(method.freeThreshold ?? "")); form.set("active", String(method.active)); saveShippingMethod(method, { currentTarget: form }); }}>Save</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </article>
            ))}
          </section>
        </div>
      );
    }

    case "marketing": {
      return (
        <div className="admin-stack">
          <div className="admin-two-col">
            <DiscountCodeForm discountForm={state.discountForm} setDiscountForm={state.setDiscountForm} onAdd={handlers.addDiscount} />
            <DiscountCodeList discountCodes={data.discountCodes} onToggle={handlers.toggleDiscountCode} refresh={refresh} format={format} />
          </div>
          <div className="admin-two-col">
            <CampaignForm campaignForm={state.campaignForm} setCampaignForm={state.setCampaignForm} onAdd={handlers.addCampaign} />
            <CampaignList campaigns={data.campaigns} onToggle={handlers.toggleCampaign} refresh={refresh} />
          </div>
          <div className="admin-two-col">
            <BannerForm bannerForm={state.bannerForm} setBannerForm={state.setBannerForm} onAdd={handlers.addBanner} />
            <BannerList banners={data.banners} onToggle={handlers.toggleBanner} refresh={refresh} />
          </div>
        </div>
      );
    }

    case "reports": {
      return (
        <div className="admin-stack">
          <div className="metric-grid">
            <div className="metric-card"><span>Orders in period</span><strong>{data.sales?.orders ?? 0}</strong></div>
            <div className="metric-card"><span>Revenue in period</span><strong>{format(data.sales?.revenue ?? 0)}</strong></div>
            <div className="metric-card"><span>Products</span><strong>{displayText(countValue(data.inventory?.products))}</strong></div>
            <div className="metric-card"><span>Low stock</span><strong>{data.inventory?.lowStock ?? 0}</strong></div>
          </div>
          <div className="admin-two-col">
            <section className="admin-panel">
              <h2>Top products</h2>
              {data.topProducts?.map((item) => <div className="low-stock" key={item.name}><span>{item.name}</span><strong>{item.units} units</strong><small>{format(item.revenue)}</small></div>)}
            </section>
            <section className="admin-panel">
              <h2>Payments by status</h2>
              {data.payments?.map((item) => <div className="low-stock" key={item.status}><span>{item.status}</span><strong>{item.count} records</strong><small>{format(item.amount)}</small></div>)}
            </section>
          </div>
          <section className="admin-panel">
            <h2>Download CSV reports</h2>
            <div className="report-downloads">
              {["sales", "orders", "products", "inventory", "customers", "payments"].map((type) => <button className="button button-outline" key={type} onClick={async () => { try { await downloadFile(`/admin/reports/export?type=${type}`); } catch (e) { state.setError(e.message); } }}>Export {type}</button>)}
            </div>
          </section>
        </div>
      );
    }

    case "inquiries": {
      return (
        <section className="admin-panel">
          <h2>Wholesale notes</h2>
          {data.inquiries?.length ? data.inquiries.map((item) => <article className="inquiry-row" key={item.id}><strong>{item.company} · {item.country}</strong><span>{item.name} · {item.email} · {item.quantity}</span><p>{item.message}</p></article>) : <p>No wholesale notes yet.</p>}
        </section>
      );
    }

    case "contacts": {
      return (
        <section className="admin-panel">
          <h2>Customer messages</h2>
          {data.messages?.length ? data.messages.map((item) => <article className="inquiry-row" key={item.id}><strong>{item.subject}</strong><span>{item.name} · <a href={`mailto:${item.email}`}>{item.email}</a> · {new Date(item.createdAt).toLocaleString()}</span><p>{item.message}</p></article>) : <p>No contact messages yet.</p>}
        </section>
      );
    }

    case "subscribers": {
      return (
        <section className="admin-panel">
          <h2>Notes from the grove</h2>
          {data.subscribers?.length ? data.subscribers.map((item) => <div className="low-stock" key={item.email}><span>{item.email}</span><small>{new Date(item.createdAt).toLocaleDateString()}</small><button onClick={async () => { try { await api(`/admin/subscribers/${encodeURIComponent(item.email)}`, { method: "DELETE" }); state.setNotice("Subscriber removed."); refresh(); } catch (e) { state.setError(e.message); } }}>Remove</button></div>) : <p>No subscribers yet.</p>}
        </section>
      );
    }

    default:
      return <p>Select a tab</p>;
  }
}

// Tab Components
function ProductForm({ editingProductId, productForm, setProductForm, categories, format, onSave, onReset }) {
  return (
    <form className="admin-panel admin-form" onSubmit={onSave}>
      <h2>{editingProductId ? "Edit product" : "Add a product"}</h2>
      <label>Name<input required maxLength="160" value={productForm.name} onChange={(e) => setProductForm({ ...productForm, name: e.target.value })} /></label>
      <label>Category<select value={productForm.category} onChange={(e) => setProductForm({ ...productForm, category: e.target.value })}>{(categories ?? []).filter((c) => c.active).map((c) => <option key={c.id} value={c.name}>{c.name}</option>)}{!categories?.some((c) => c.name === productForm.category) && <option>{productForm.category}</option>}</select></label>
      <label>Description<textarea required value={productForm.description} onChange={(e) => setProductForm({ ...productForm, description: e.target.value })} /></label>
      <label>Image link<input type="text" value={productForm.imageUrl} onChange={(e) => setProductForm({ ...productForm, imageUrl: e.target.value })} placeholder="https://example.com/product.jpg or /images/product.jpg" /></label>
      <div className="form-grid">
        <label>Base price (USD)<input required type="number" min="0" step="0.01" value={productForm.price} onChange={(e) => setProductForm({ ...productForm, price: e.target.value })} /></label>
        <label>Package sizes<input required value={productForm.packageSizes} onChange={(e) => setProductForm({ ...productForm, packageSizes: e.target.value })} placeholder="100g, 250g, 500g, 1kg" /></label>
      </div>
      <label>Prices by package (JSON)<textarea value={productForm.packagePrices} onChange={(e) => setProductForm({ ...productForm, packagePrices: e.target.value })} placeholder='{"250g":12.5,"500g":22}' /></label>
      <label>Discount prices by package (JSON)<textarea value={productForm.discountPrices} onChange={(e) => setProductForm({ ...productForm, discountPrices: e.target.value })} placeholder='{"250g":10}' /></label>
      <div className="form-grid">
        {!editingProductId && <label>Initial stock<input required type="number" min="0" step="1" value={productForm.stock} onChange={(e) => setProductForm({ ...productForm, stock: e.target.value })} /></label>}
        <label>Low-stock threshold<input required type="number" min="0" step="1" value={productForm.stockThreshold} onChange={(e) => setProductForm({ ...productForm, stockThreshold: e.target.value })} /></label>
        <label className="save-address-choice"><input type="checkbox" checked={productForm.published} onChange={(e) => setProductForm({ ...productForm, published: e.target.checked })} /> Published</label>
        <label className="save-address-choice"><input type="checkbox" checked={productForm.featured} onChange={(e) => setProductForm({ ...productForm, featured: e.target.checked })} /> Featured</label>
      </div>
      <button className="button button-dark" type="submit">{editingProductId ? "Save changes" : "Add product"}</button>
      {editingProductId && <button className="button button-outline" type="button" onClick={onReset}>Cancel</button>}
    </form>
  );
}

function CategoryForm({ categoryForm, setCategoryForm, onAdd }) {
  return (
    <form className="admin-panel admin-form" onSubmit={onAdd}>
      <h2>Product categories</h2>
      <label>Category name<input required value={categoryForm.name} onChange={(e) => setCategoryForm({ ...categoryForm, name: e.target.value })} /></label>
      <label>Description<input value={categoryForm.description} onChange={(e) => setCategoryForm({ ...categoryForm, description: e.target.value })} /></label>
      <button className="button button-outline">Add category</button>
    </form>
  );
}

function CategoryList({ categories, onArchive, refresh }) {
  return (
    <section className="admin-panel">
      <h2>Available categories</h2>
      {categories?.map((category) => <div className="low-stock" key={category.id}><span>{category.name}</span><small>{category.active ? "Active" : "Archived"}</small>{category.active && <button onClick={async () => { try { await onArchive(category.id); refresh(); } catch (e) { console.error(e); } }}>Archive</button>}</div>)}
    </section>
  );
}

function InventoryMovementForm({ movementForm, setMovementForm, products, onSubmit }) {
  return (
    <form className="admin-panel admin-form" onSubmit={onSubmit}>
      <h2>Record stock movement</h2>
      <label>Product<select required value={movementForm.productId} onChange={(e) => setMovementForm({ ...movementForm, productId: e.target.value })}><option value="">Choose product</option>{products?.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
      <label>Movement type<select value={movementForm.type} onChange={(e) => setMovementForm({ ...movementForm, type: e.target.value })}><option value="incoming">Stock in · new batch</option><option value="adjustment">Stock adjustment</option><option value="damaged">Damaged stock out</option><option value="expired">Expired stock out</option></select></label>
      {movementForm.type === "adjustment" ? <label>Adjustment delta (+ or −)<input required type="number" step="1" value={movementForm.delta} onChange={(e) => setMovementForm({ ...movementForm, delta: e.target.value })} /></label> : <label>Quantity<input required type="number" min="1" step="1" value={movementForm.quantity} onChange={(e) => setMovementForm({ ...movementForm, quantity: e.target.value })} /></label>}
      {(movementForm.type === "incoming" || movementForm.type === "adjustment") && (
        <>
          <label>Batch code<input required={movementForm.type === "incoming"} value={movementForm.batchCode} onChange={(e) => setMovementForm({ ...movementForm, batchCode: e.target.value })} /></label>
          <label>Expiry date<input type="date" value={movementForm.expiryDate} onChange={(e) => setMovementForm({ ...movementForm, expiryDate: e.target.value })} /></label>
        </>
      )}
      <label>Notes<input value={movementForm.notes} onChange={(e) => setMovementForm({ ...movementForm, notes: e.target.value })} /></label>
      <button className="button button-dark">Save movement</button>
    </form>
  );
}

function ShippingZoneForm({ zoneForm, setZoneForm, onAdd }) {
  return (
    <form className="admin-panel admin-form" onSubmit={onAdd}>
      <h2>Add delivery zone</h2>
      <label>Zone name<input required value={zoneForm.name} onChange={(e) => setZoneForm({ ...zoneForm, name: e.target.value })} /></label>
      <label>Country<input required value={zoneForm.country} onChange={(e) => setZoneForm({ ...zoneForm, country: e.target.value })} /></label>
      <label className="save-address-choice"><input type="checkbox" checked={zoneForm.manualQuote} onChange={(e) => setZoneForm({ ...zoneForm, manualQuote: e.target.checked })} /> Manual quote only (not available at checkout)</label>
      <button className="button button-outline">Add zone</button>
    </form>
  );
}

function ShippingMethodForm({ shippingForm, setShippingForm, zones, onAdd }) {
  return (
    <form className="admin-panel admin-form" onSubmit={onAdd}>
      <h2>Add delivery method</h2>
      <label>Zone<select required value={shippingForm.zoneId} onChange={(e) => setShippingForm({ ...shippingForm, zoneId: e.target.value })}><option value="">Choose zone</option>{zones?.map((z) => <option value={z.id} key={z.id}>{z.name} · {z.manualQuote ? "manual quote" : z.country}</option>)}</select></label>
      <label>Method name<input required value={shippingForm.name} onChange={(e) => setShippingForm({ ...shippingForm, name: e.target.value })} /></label>
      <div className="form-grid">
        <label>Fee (USD)<input required type="number" min="0" step="0.01" value={shippingForm.fee} onChange={(e) => setShippingForm({ ...shippingForm, fee: e.target.value })} /></label>
        <label>Free delivery over (optional)<input type="number" min="0" step="0.01" value={shippingForm.freeThreshold} onChange={(e) => setShippingForm({ ...shippingForm, freeThreshold: e.target.value })} /></label>
      </div>
      <button className="button button-dark">Add method</button>
    </form>
  );
}

function DiscountCodeForm({ discountForm, setDiscountForm, onAdd }) {
  return (
    <form className="admin-panel admin-form" onSubmit={onAdd}>
      <h2>Create discount code</h2>
      <label>Code<input required minLength="3" maxLength="30" value={discountForm.code} onChange={(e) => setDiscountForm({ ...discountForm, code: e.target.value.toUpperCase() })} /></label>
      <div className="form-grid">
        <label>Type<select value={discountForm.type} onChange={(e) => setDiscountForm({ ...discountForm, type: e.target.value })}><option value="percent">Percent</option><option value="fixed">Fixed USD</option></select></label>
        <label>Amount<input required type="number" min="0.01" step="0.01" value={discountForm.amount} onChange={(e) => setDiscountForm({ ...discountForm, amount: e.target.value })} /></label>
        <label>Minimum subtotal<input type="number" min="0" step="0.01" value={discountForm.minimumSubtotal} onChange={(e) => setDiscountForm({ ...discountForm, minimumSubtotal: e.target.value })} /></label>
        <label>Maximum redemptions<input type="number" min="1" step="1" value={discountForm.maxRedemptions} onChange={(e) => setDiscountForm({ ...discountForm, maxRedemptions: e.target.value })} /></label>
        <label>Expiry<input type="date" value={discountForm.expiresAt} onChange={(e) => setDiscountForm({ ...discountForm, expiresAt: e.target.value })} /></label>
      </div>
      <button className="button button-dark">Create code</button>
    </form>
  );
}

function DiscountCodeList({ discountCodes, onToggle, refresh, format }) {
  return (
    <section className="admin-panel">
      <h2>Discount codes</h2>
      {discountCodes?.map((code) => <div className="low-stock" key={code.code}><span><strong>{code.code}</strong><small>{code.type === "percent" ? `${code.amount}%` : format(code.amount)} · {code.redemptions} used</small></span><button onClick={async () => { try { await onToggle(code.code); refresh(); } catch (e) { console.error(e); } }}>{code.active ? "Pause" : "Activate"}</button></div>)}
    </section>
  );
}

function CampaignForm({ campaignForm, setCampaignForm, onAdd }) {
  return (
    <form className="admin-panel admin-form" onSubmit={onAdd}>
      <h2>Campaign notes</h2>
      <label>Name<input required value={campaignForm.name} onChange={(e) => setCampaignForm({ ...campaignForm, name: e.target.value })} /></label>
      <label>Description<textarea value={campaignForm.description} onChange={(e) => setCampaignForm({ ...campaignForm, description: e.target.value })} /></label>
      <button className="button button-outline">Create campaign</button>
    </form>
  );
}

function CampaignList({ campaigns, onToggle, refresh }) {
  return (
    <section className="admin-panel">
      <h2>Campaigns</h2>
      {campaigns?.map((c) => <div className="low-stock" key={c.id}><span>{c.name}<small>{c.description}</small></span><button onClick={async () => { try { await onToggle(c.id); refresh(); } catch (e) { console.error(e); } }}>{c.active ? "Pause" : "Activate"}</button></div>)}
    </section>
  );
}

function BannerForm({ bannerForm, setBannerForm, onAdd }) {
  return (
    <form className="admin-panel admin-form" onSubmit={onAdd}>
      <h2>Homepage banner</h2>
      <label>Title<input required value={bannerForm.title} onChange={(e) => setBannerForm({ ...bannerForm, title: e.target.value })} /></label>
      <label>Subtitle<input value={bannerForm.subtitle} onChange={(e) => setBannerForm({ ...bannerForm, subtitle: e.target.value })} /></label>
      <label>Image path<input value={bannerForm.imagePath} onChange={(e) => setBannerForm({ ...bannerForm, imagePath: e.target.value })} placeholder="/images/cashew-hero.jpg" /></label>
      <label>Storefront link<input value={bannerForm.linkUrl} onChange={(e) => setBannerForm({ ...bannerForm, linkUrl: e.target.value })} /></label>
      <label>Sort order<input type="number" step="1" value={bannerForm.sortOrder} onChange={(e) => setBannerForm({ ...bannerForm, sortOrder: e.target.value })} /></label>
      <button className="button button-dark">Publish banner</button>
    </form>
  );
}

function BannerList({ banners, onToggle, refresh }) {
  return (
    <section className="admin-panel">
      <h2>Homepage banners</h2>
      {banners?.map((b) => <div className="low-stock" key={b.id}><span>{b.title}<small>{b.subtitle}</small></span><button onClick={async () => { try { await onToggle(b.id); refresh(); } catch (e) { console.error(e); } }}>{b.active ? "Hide" : "Publish"}</button></div>)}
    </section>
  );
}

export function Admin() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const { format } = useCurrency();
  const [tab, setTab] = useState("overview");
  const [data, setData] = useState({});
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [period, setPeriod] = useState("monthly");
  const receiptUrlsRef = useRef(new Map());

  // Form states
  const [productForm, setProductForm] = useState({ name: "", category: "Cashew Nuts", description: "", price: "", stock: "", packageSizes: "250g, 500g", packagePrices: "", discountPrices: "{}", ingredients: "", nutrition: "", imageUrl: "", originalImageUrl: "", stockThreshold: "10", published: true, featured: false });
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
  const [zoneForm, setZoneForm] = useState({ name: "", country: "", manualQuote: true });
  const [shippingForm, setShippingForm] = useState({ zoneId: "", name: "", fee: "", freeThreshold: "" });
  const [discountForm, setDiscountForm] = useState({ code: "", type: "percent", amount: "", minimumSubtotal: "0", expiresAt: "", maxRedemptions: "" });
  const [campaignForm, setCampaignForm] = useState({ name: "", description: "" });
  const [bannerForm, setBannerForm] = useState({ title: "", subtitle: "", imagePath: "", linkUrl: "/shop", sortOrder: "0" });
  const loadRequestRef = useRef(0);

  useEffect(() => () => {
    receiptUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    receiptUrlsRef.current.clear();
  }, []);

  async function load(section = tab) {
    const requestId = ++loadRequestRef.current;
    try {
      let next;
      if (section === "overview") next = await api(`/admin/overview?period=${period}`);
      else if (section === "products") {
        const [catalog, categories] = await Promise.all([api("/products?includeUnpublished=true&sort=newest"), api("/admin/categories")]);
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
      if (requestId !== loadRequestRef.current) return;
      const arrayFields = ["series", "bestSelling", "lowStock", "categories", "batches", "movements", "orders", "customers", "payments", "zones", "methods", "topProducts", "inquiries", "messages", "subscribers", "discountCodes", "campaigns", "banners"];
      const normalized = { ...(next && typeof next === "object" && !Array.isArray(next) ? next : {}) };
      for (const field of arrayFields) normalized[field] = asArray(normalized, field);
      if (section === "products" || section === "inventory") normalized.products = asArray(normalized, "products");
      normalized.orders = normalized.orders.map((order) => ({ ...order, items: asArray(order?.items, "items") }));
      setData(normalized);
      setError("");
    } catch (e) { if (requestId === loadRequestRef.current) setError(e.message); }
  }

  useEffect(() => { if (user?.role === "admin") load(); }, [tab, user?.id, period]);

  if (!user) return <div className="section empty-state"><h2>Admin access is just around the corner.</h2><Link to="/login" className="button button-dark">Sign in</Link></div>;
  if (user.role !== "admin") return <div className="section empty-state"><h2>This little corner is for the KROYA team.</h2><p>Your customer account is safe and sound.</p><Link to="/account" className="button button-dark">Back to your account</Link></div>;

  const refresh = () => load(tab);

  function setProductField(key, value) { setProductForm((current) => ({ ...current, [key]: value })); }

  function beginEditProduct(product) {
    setEditingProductId(product.id);
    setProductForm({
      name: product.name, category: product.category, description: product.description, price: String(product.price),
      stock: "", packageSizes: product.packageSizes.join(", "), packagePrices: JSON.stringify(product.packagePrices, null, 2),
      discountPrices: JSON.stringify(product.discountPrices ?? {}, null, 2), ingredients: product.ingredients,
      nutrition: product.nutrition, imageUrl: product.image ?? "", originalImageUrl: product.image ?? "",
      stockThreshold: String(product.stock_threshold ?? product.stockThreshold ?? 10),
      published: product.published, featured: product.featured
    });
  }

  function resetProductForm() {
    setEditingProductId(null);
    setProductForm({ name: "", category: "Cashew Nuts", description: "", price: "", stock: "", packageSizes: "250g, 500g", packagePrices: "", discountPrices: "{}", ingredients: "", nutrition: "", imageUrl: "", originalImageUrl: "", stockThreshold: "10", published: true, featured: false });
  }

  async function saveProduct(event) {
    event.preventDefault(); setNotice(""); setError("");
    try {
      let packagePrices = {};
      let discountPrices = {};
      try { packagePrices = productForm.packagePrices.trim() ? JSON.parse(productForm.packagePrices) : {}; discountPrices = JSON.parse(productForm.discountPrices || "{}"); }
      catch { throw new Error("Package and sale prices must be valid JSON objects, for example {\"250g\":12.5}."); }
      const packageSizes = productForm.packageSizes.split(",").map((size) => size.trim()).filter(Boolean);
      const imageUrl = productForm.imageUrl.trim();
      if (imageUrl && !/^https?:\/\/|^\//.test(imageUrl)) {
        throw new Error("Image link must start with http://, https://, or /.");
      }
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
      if (imageUrl) body.image = imageUrl;
      if (editingProductId && imageUrl && imageUrl !== productForm.originalImageUrl) body.images = [imageUrl];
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

  async function toggleProductPublished(product) {
    try {
      await api(`/products/${product.id}`, { method: "PATCH", body: { published: !product.published } });
      setNotice(`${product.name} ${product.published ? "hidden from" : "published to"} the shop.`);
      refresh();
    } catch (e) { setError(e.message); }
  }

  async function archiveCategory(id) {
    await api(`/admin/categories/${id}`, { method: "PATCH", body: { active: false } });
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
      if (selectedOrder?.id === order.id) {
        const result = (await api(`/orders/${order.id}`)).order;
        setSelectedOrder(result ? { ...result, items: asArray(result.items, "items") } : null);
      }
      refresh();
    }
    catch (e) { setError(e.message); }
  }

  async function openOrder(order) {
    if (selectedOrder?.id === order.id) { setSelectedOrder(null); return; }
    try {
      const result = (await api(`/orders/${order.id}`)).order;
      setSelectedOrder(result ? { ...result, items: asArray(result.items, "items") } : null);
    }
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
      setReceiptUrls((current) => { const next = { ...current }; delete next[payment.id]; return next; });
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
      setPaymentEvents((current) => ({ ...current, [paymentId]: { ...(events && typeof events === "object" ? events : {}), events: asArray(events, "events"), refunds: asArray(events, "refunds") } }));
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

  async function toggleDiscountCode(code) {
    await api(`/admin/marketing/discount-codes/${encodeURIComponent(code)}`, { method: "PATCH", body: { active: !data.discountCodes?.find((c) => c.code === code)?.active } });
  }

  async function addCampaign(event) {
    event.preventDefault();
    try { await api("/admin/marketing/campaigns", { method: "POST", body: campaignForm }); setCampaignForm({ name: "", description: "" }); setNotice("Campaign created."); refresh(); }
    catch (e) { setError(e.message); }
  }

  async function toggleCampaign(id) {
    await api(`/admin/marketing/campaigns/${id}`, { method: "PATCH", body: { active: !data.campaigns?.find((c) => c.id === id)?.active } });
  }

  async function addBanner(event) {
    event.preventDefault();
    try { await api("/admin/marketing/banners", { method: "POST", body: { ...bannerForm, sortOrder: Number(bannerForm.sortOrder) } }); setBannerForm({ title: "", subtitle: "", imagePath: "", linkUrl: "/shop", sortOrder: "0" }); setNotice("Homepage banner created."); refresh(); }
    catch (e) { setError(e.message); }
  }

  async function toggleBanner(id) {
    await api(`/admin/marketing/banners/${id}`, { method: "PATCH", body: { active: !data.banners?.find((b) => b.id === id)?.active } });
  }

  const state = {
    format, period, setPeriod, refresh, setTab, selectedOrder, orderDrafts, customerDetail, paymentDrafts, refundDrafts, paymentEvents, receiptUrls, setReceiptUrls,
    setOrderDrafts, setCustomerDetail, setPaymentDrafts, setRefundDrafts, setPaymentEvents,
    editingProductId, productForm, setProductForm, categoryForm, setCategoryForm, movementForm, setMovementForm,
    zoneForm, setZoneForm, shippingForm, setShippingForm, discountForm, setDiscountForm, campaignForm, setCampaignForm, bannerForm, setBannerForm,
    setError, setNotice,
    beginEditProduct, resetProductForm, archiveProduct, toggleProductPublished, archiveCategory, uploadProductImages,
    addCategory, submitInventoryMovement,
    addShippingZone, updateShippingZone, addShippingMethod, saveShippingMethod,
    addDiscount, toggleDiscountCode, addCampaign, toggleCampaign, addBanner, toggleBanner,
  };

  const handlers = {
    updateOrder, openOrder, printInvoice, updateCustomerStatus, updatePayment, uploadReceipt, recordRefund, loadPaymentEvents, loadReceipt,
    beginEditProduct, resetProductForm, saveProduct, archiveProduct, toggleProductPublished, archiveCategory, uploadProductImages,
    addCategory, submitInventoryMovement,
    addShippingZone, updateShippingZone, addShippingMethod, saveShippingMethod,
    addDiscount, toggleDiscountCode, addCampaign, toggleCampaign, addBanner, toggleBanner,
  };

  return (
    <div className="admin-system">
      <aside className="admin-sidebar">
        <Link to="/" className="admin-brand"><span className="brand-mark">K</span><span>KROYA<small>ADMIN</small></span></Link>
        <p className="admin-sidebar-label">BUSINESS MANAGEMENT</p>
        <nav className="admin-sidebar-nav" aria-label="Admin sections">{TABS.map((name) => <button className={tab === name ? "active" : ""} aria-current={tab === name ? "page" : undefined} key={name} onClick={() => { loadRequestRef.current += 1; setData({}); setTab(name); setNotice(""); setError(""); }}>{name}</button>)}</nav>
        <section className="admin-profile" aria-label="Admin account">
          <span className="admin-profile-avatar">{user.name.trim().charAt(0).toUpperCase()}</span>
          <div className="admin-profile-details"><strong>{user.name}</strong><small>{user.email}</small><span>Administrator</span></div>
          <button className="admin-sidebar-signout" onClick={() => { signOut(); navigate("/"); }}>Sign out</button>
        </section>
      </aside>
      <main className="admin-main">
        <div className="admin-header"><div><p className="eyebrow">KROYA · BUSINESS MANAGEMENT</p><h1>{tab === "overview" ? <>Good morning, <em>{user.name.split(" ")[0]}.</em></> : <span>{tab}</span>}</h1></div><Link to="/" className="button button-outline admin-storefront-link">View website <ArrowRight size={15} /></Link></div>
        <p className="admin-tab-help">{HELP_TEXT[tab]}</p>{error && <div className="notice error">{error}</div>}{notice && <div className="notice success">{notice}</div>}
        {(tab === "overview" || tab === "reports") && <section className="admin-panel admin-period"><label>Report period<select value={period} onChange={(event) => setPeriod(event.target.value)}><option value="daily">Daily · last 7 days</option><option value="weekly">Weekly · last 8 weeks</option><option value="monthly">Monthly · last 12 months</option><option value="yearly">Yearly · last 5 years</option></select></label></section>}
        {renderTabContent(tab, data, state, handlers)}
      </main>
    </div>
  );
}
