import { useCallback, useEffect, useState } from 'react';
import { api, type AdminOrderDetail, type AdminOrderHeader } from '../api';
import {
  Drawer,
  fmtDate,
  formatPaymentMode,
  formatPaymentStatusLabel,
  inr,
  LoadingOrError,
  RequirementNotice,
  SellerSelect,
  StatusBadge,
  TableFrame,
} from '../components/ui';

type OrderTab = 'all' | 'paid' | 'not_packed' | 'packed' | 'pending' | 'active' | 'multi_seller';

export function OrdersPage({ initialSearch = '' }: { initialSearch?: string }) {
  const [tab, setTab] = useState<OrderTab>('all');
  const [paymentMode, setPaymentMode] = useState('all');
  const [sellerEmail, setSellerEmail] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [search, setSearch] = useState(initialSearch);
  const [sortBy, setSortBy] = useState('newest');
  const [pageIndex, setPageIndex] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [data, setData] = useState<{ totalRecords: number; items: AdminOrderHeader[] } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [orderDetail, setOrderDetail] = useState<AdminOrderDetail | null>(null);

  useEffect(() => {
    if (initialSearch) {
      setSearch(initialSearch);
      setPageIndex(1);
    }
  }, [initialSearch]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(
        await api.orders({
          status: tab,
          paymentMode,
          sellerEmail: sellerEmail.trim() || undefined,
          fromDate: fromDate || undefined,
          toDate: toDate || undefined,
          search: search.trim() || undefined,
          sortBy,
          pageIndex,
          pageSize,
        })
      );
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [tab, paymentMode, sellerEmail, fromDate, toDate, search, sortBy, pageIndex, pageSize]);

  useEffect(() => {
    void load();
  }, [load]);

  const openOrder = async (orderId: string) => {
    setSelectedOrderId(orderId);
    setOrderDetail(null);
    try {
      setOrderDetail(await api.orderDetail(orderId));
    } catch (err) {
      setError((err as Error).message);
      setSelectedOrderId(null);
    }
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h2>Order Management</h2>
          <div className="muted small">
            Monitor marketplace customer orders, associated sellers, and item packing fulfillment.
          </div>
        </div>
        <button onClick={() => void load()} disabled={loading}>
          {loading ? 'Loading…' : 'Refresh'}
        </button>
      </div>

      <RequirementNotice
        tone="info"
        title="Fulfillment Tracking Scope"
        body="Orders track payment verification and per-seller packing progress. Courier delivery tracking, cancellations, and return requests will appear here once shipping partner integration is connected."
      />

      <div className="tabs">
        {(
          [
            ['all', 'All Orders'],
            ['paid', 'Confirmed (Paid / COD)'],
            ['not_packed', 'To Pack'],
            ['packed', 'Packed'],
            ['pending', 'Pending Payment'],
            ['active', 'Legacy ACTIVE'],
            ['multi_seller', 'Multi-Seller Orders'],
          ] as Array<[OrderTab, string]>
        ).map(([k, label]) => (
          <button key={k} className={tab === k ? 'active' : ''} onClick={() => { setTab(k); setPageIndex(1); }}>
            {label}
          </button>
        ))}
      </div>

      <div className="filter-bar">
        <label className="filter-field grow">
          <span>Search (Order ID, Customer, Phone, SKU, Seller)</span>
          <input
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPageIndex(1); }}
            placeholder="ORD..., customer phone/email, product title…"
          />
        </label>
        <SellerSelect
          value={sellerEmail}
          onChange={(val) => {
            setSellerEmail(val);
            setPageIndex(1);
          }}
        />
        <label className="filter-field">
          <span>Payment Mode</span>
          <select value={paymentMode} onChange={(e) => { setPaymentMode(e.target.value); setPageIndex(1); }}>
            <option value="all">All Modes</option>
            <option value="cash">Cash / COD</option>
            <option value="UPI">UPI</option>
            <option value="upi_credit_card">UPI / Credit Card</option>
            <option value="Pending">Pending</option>
            <option value="UNKNOWN">UNKNOWN</option>
          </select>
        </label>
        <label className="filter-field">
          <span>From</span>
          <input type="date" value={fromDate} onChange={(e) => { setFromDate(e.target.value); setPageIndex(1); }} />
        </label>
        <label className="filter-field">
          <span>To</span>
          <input type="date" value={toDate} onChange={(e) => { setToDate(e.target.value); setPageIndex(1); }} />
        </label>
        <label className="filter-field">
          <span>Sort</span>
          <select value={sortBy} onChange={(e) => { setSortBy(e.target.value); setPageIndex(1); }}>
            <option value="newest">Newest First</option>
            <option value="oldest">Oldest First</option>
            <option value="amount_desc">Highest Amount</option>
            <option value="amount_asc">Lowest Amount</option>
          </select>
        </label>
      </div>

      <LoadingOrError loading={loading && !data} error={error} />

      {data && (
        <TableFrame
          pageIndex={pageIndex}
          pageSize={pageSize}
          totalRecords={data.totalRecords}
          onPageChange={setPageIndex}
          onPageSizeChange={(sz) => { setPageSize(sz); setPageIndex(1); }}
          loading={loading}
        >
          <table>
            <thead>
              <tr>
                <th>Order ID & Date</th>
                <th>Customer</th>
                <th>Associated Sellers</th>
                <th className="num">Items (Qty)</th>
                <th className="num">Order Total</th>
                <th>Payment</th>
                <th>Packing Progress</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((o) => (
                <tr key={o.orderId}>
                  <td>
                    <b className="mono">{o.orderId}</b>
                    <div className="muted small">{fmtDate(o.createdOn)}</div>
                  </td>
                  <td>
                    <b>{o.customerName}</b>
                    <div className="muted small">{o.customerPhone} · {o.deliveryCity || '—'}</div>
                  </td>
                  <td>
                    {o.isMultiSeller && <span className="chip info" style={{ marginBottom: 4 }}>Multi-Seller ({o.sellerCount})</span>}
                    {o.sellers.map((s) => (
                      <div className="small" key={s.sellerEmail}>
                        {s.sellerEmail} <span className="muted">({s.lineCount} item · {inr(s.grossAmount)})</span>
                      </div>
                    ))}
                  </td>
                  <td className="num">
                    <b>{o.lineCount}</b> ({o.totalQty})
                  </td>
                  <td className="num">
                    <b>{inr(o.orderTotal)}</b>
                    {o.deliveryCharges > 0 && <div className="muted small">incl. {inr(o.deliveryCharges)} del</div>}
                  </td>
                  <td>
                    <StatusBadge value={o.paymentStatus} paymentMode={o.paymentMode} />
                    <div className="muted small">{formatPaymentMode(o.paymentMode)}</div>
                  </td>
                  <td>
                    <StatusBadge value={o.packingSummary} />
                    <div className="muted small">{o.packedLines}/{o.lineCount} lines packed</div>
                  </td>
                  <td>
                    <button className="primary" onClick={() => void openOrder(o.orderId)}>
                      Inspect
                    </button>
                  </td>
                </tr>
              ))}
              {data.items.length === 0 && (
                <tr><td colSpan={8} className="muted">No orders match these filters.</td></tr>
              )}
            </tbody>
          </table>
        </TableFrame>
      )}

      {selectedOrderId && (
        <Drawer
          title={`Order #${selectedOrderId}`}
          subtitle={orderDetail ? `Placed ${fmtDate(orderDetail.createdOn)} · ${orderDetail.sellerCount} seller(s)` : 'Loading…'}
          onClose={() => setSelectedOrderId(null)}
        >
          {!orderDetail ? (
            <LoadingOrError loading={true} />
          ) : (
            <>
              <div className="kv-grid">
                <div className="kv-item"><span>Customer</span><b>{orderDetail.customer.name}</b></div>
                <div className="kv-item"><span>Phone / Email</span><b>{orderDetail.customer.phone} · {orderDetail.customer.email || '—'}</b></div>
                <div className="kv-item">
                  <span>Payment</span>
                  <b>
                    {formatPaymentStatusLabel(orderDetail.paymentStatus, orderDetail.paymentMode)} ({formatPaymentMode(orderDetail.paymentMode)})
                  </b>
                </div>
                <div className="kv-item"><span>Packing Summary</span><b>{orderDetail.packingSummary}</b></div>
                <div className="kv-item"><span>Items Subtotal</span><b>{inr(orderDetail.itemsSubtotal)}</b></div>
                <div className="kv-item"><span>Delivery / Order Total</span><b>{inr(orderDetail.deliveryCharges)} / {inr(orderDetail.orderTotal)}</b></div>
              </div>

              <div className="card" style={{ marginBottom: 14 }}>
                <h3>Delivery Snapshot</h3>
                <div>
                  {[
                    orderDetail.deliveryAddress.houseNo,
                    orderDetail.deliveryAddress.city,
                    orderDetail.deliveryAddress.district,
                    orderDetail.deliveryAddress.state,
                    orderDetail.deliveryAddress.country,
                    orderDetail.deliveryAddress.pincode,
                  ]
                    .filter(Boolean)
                    .join(', ') || 'No delivery address snapshot recorded on order.'}
                </div>
                {orderDetail.message && <div className="muted small" style={{ marginTop: 6 }}>Gateway/Message: {orderDetail.message}</div>}
              </div>

              <h3>Seller Fulfillment Breakdown ({orderDetail.sellerGroups.length})</h3>
              {orderDetail.sellerGroups.map((grp) => (
                <div className="card" key={grp.sellerEmail} style={{ marginBottom: 12 }}>
                  <div className="page-head" style={{ marginBottom: 8 }}>
                    <div>
                      <b>Seller: {grp.sellerName}</b>
                      <div className="muted small">{grp.sellerEmail}</div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <b>Subtotal: {inr(grp.subtotal)}</b>
                      <div className="muted small">{grp.packedCount}/{grp.items.length} packed</div>
                    </div>
                  </div>
                  <table>
                    <thead>
                      <tr>
                        <th></th>
                        <th>Product</th>
                        <th>Variant</th>
                        <th className="num">Qty</th>
                        <th className="num">Line Amount</th>
                        <th>Packing</th>
                      </tr>
                    </thead>
                    <tbody>
                      {grp.items.map((item) => (
                        <tr key={item.id}>
                          <td>{item.imageUrl && <img className="thumb" src={item.imageUrl} alt="" />}</td>
                          <td>
                            <b>{item.productTitle}</b>
                            <div className="muted small mono">{item.categoryId}</div>
                          </td>
                          <td className="small">{[item.size, item.color].filter(Boolean).join(' · ') || '—'}</td>
                          <td className="num">{item.quantity}</td>
                          <td className="num"><b>{inr(item.amount)}</b></td>
                          <td>
                            <StatusBadge value={item.packingStatus || 'Not Packed'} />
                            {item.packingDate && <div className="muted small">{item.packingDate}</div>}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ))}
            </>
          )}
        </Drawer>
      )}
    </>
  );
}
