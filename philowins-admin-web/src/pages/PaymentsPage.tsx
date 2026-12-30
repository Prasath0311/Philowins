import { useCallback, useEffect, useState } from 'react';
import { api, type AdminPaymentTxn } from '../api';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import {
  fmtDate,
  formatPaymentMode,
  inr,
  KpiCard,
  LoadingOrError,
  RequirementNotice,
  SellerSelect,
  StatusBadge,
  TableFrame,
} from '../components/ui';

export function PaymentsPage() {
  const [paymentStatus, setPaymentStatus] = useState<'all' | 'PAID' | 'Pending' | 'ACTIVE'>('all');
  const [paymentMode, setPaymentMode] = useState('all');
  const [sellerEmail, setSellerEmail] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 280);
  const [pageIndex, setPageIndex] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [data, setData] = useState<{
    totalRecords: number;
    summary: {
      totalTransactions: number;
      paidCount: number;
      paidAmount: number;
      legacyActiveCount: number;
      legacyActiveAmount: number;
      pendingCount: number;
      pendingAmount: number;
    };
    items: AdminPaymentTxn[];
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(
        await api.payments({
          paymentStatus,
          paymentMode,
          sellerEmail: sellerEmail.trim() || undefined,
          fromDate: fromDate || undefined,
          toDate: toDate || undefined,
          search: debouncedSearch.trim() || undefined,
          pageIndex,
          pageSize,
        })
      );
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [paymentStatus, paymentMode, sellerEmail, fromDate, toDate, debouncedSearch, pageIndex, pageSize]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <>
      <div className="page-head">
        <div>
          <h2>Payments & Transactions</h2>
          <div className="muted small">
            Customer checkout transaction ledger traced across payment modes and associated sellers.
          </div>
        </div>
        <button onClick={() => void load()} disabled={loading}>
          {loading ? 'Loading…' : 'Refresh'}
        </button>
      </div>

      <RequirementNotice
        tone="info"
        title="Payment Status Reconciliation"
        body="Orders marked Pending have not been completed by the customer yet. Detailed payment gateway reconciliation references require live payment gateway credentials."
      />

      {data && (
        <div className="grid">
          <KpiCard label="Total Order Transactions" value={String(data.summary.totalTransactions)} />
          <KpiCard label="Confirmed (Paid / COD)" value={inr(data.summary.paidAmount)} sub={`${data.summary.paidCount} orders`} tone="good" />
          <KpiCard label="Legacy ACTIVE" value={inr(data.summary.legacyActiveAmount)} sub={`${data.summary.legacyActiveCount} orders`} tone="info" />
          <KpiCard label="Pending Payment" value={inr(data.summary.pendingAmount)} sub={`${data.summary.pendingCount} orders`} tone="warn" />
          <KpiCard label="Refunded Transactions" value="Not Enabled" sub="Awaiting refund gateway integration" pendingTag="Setup" />
        </div>
      )}

      <div className="filter-bar">
        <label className="filter-field grow">
          <span>Search (Order ID, Customer, Phone, Message, Seller)</span>
          <input
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPageIndex(1); }}
            placeholder="Order ID, customer, gateway message…"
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
          <span>Status</span>
          <select value={paymentStatus} onChange={(e) => { setPaymentStatus(e.target.value as 'all' | 'PAID' | 'Pending' | 'ACTIVE'); setPageIndex(1); }}>
            <option value="all">All Statuses</option>
            <option value="PAID">Confirmed (Paid / COD)</option>
            <option value="Pending">Pending</option>
            <option value="ACTIVE">ACTIVE (Legacy)</option>
          </select>
        </label>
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
                <th>Order ID & Timestamp</th>
                <th>Customer</th>
                <th>Associated Sellers</th>
                <th>Payment Mode</th>
                <th>Status</th>
                <th>Gateway / Message</th>
                <th className="num">Items Subtotal</th>
                <th className="num">Delivery</th>
                <th className="num">Order Total</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((p) => (
                <tr key={p.orderId}>
                  <td>
                    <b className="mono">{p.orderId}</b>
                    <div className="muted small">{fmtDate(p.createdOn)}</div>
                  </td>
                  <td>
                    <b>{p.customerName}</b>
                    <div className="muted small">{p.customerPhone}</div>
                  </td>
                  <td className="small">{p.sellers.join(', ') || '—'}</td>
                  <td>{formatPaymentMode(p.paymentMode)}</td>
                  <td><StatusBadge value={p.paymentStatus} paymentMode={p.paymentMode} /></td>
                  <td className="small">{p.message || '—'}</td>
                  <td className="num">{inr(p.itemsSubtotal)}</td>
                  <td className="num">{inr(p.deliveryCharges)}</td>
                  <td className="num"><b>{inr(p.orderTotal)}</b></td>
                </tr>
              ))}
              {data.items.length === 0 && (
                <tr><td colSpan={9} className="muted">No payment transactions match these filters.</td></tr>
              )}
            </tbody>
          </table>
        </TableFrame>
      )}
    </>
  );
}
