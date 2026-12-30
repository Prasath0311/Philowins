import { useCallback, useEffect, useState } from 'react';
import { api, type AdminCustomerDetail, type AdminCustomerRow } from '../api';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import {
  Drawer,
  fmtDate,
  formatPaymentMode,
  inr,
  KpiCard,
  LoadingOrError,
  RequirementNotice,
  StatusBadge,
  TableFrame,
} from '../components/ui';

export function CustomersPage({ initialSearch = '' }: { initialSearch?: string }) {
  const [status, setStatus] = useState<'all' | 'active' | 'inactive'>('all');
  const [search, setSearch] = useState(initialSearch);
  const debouncedSearch = useDebouncedValue(search, 280);
  const [sortBy, setSortBy] = useState('newest');
  const [pageIndex, setPageIndex] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [data, setData] = useState<{
    totalRecords: number;
    summary: { total: number; active: number; inactive: number };
    items: AdminCustomerRow[];
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedMobile, setSelectedMobile] = useState<string | null>(null);
  const [detail, setDetail] = useState<AdminCustomerDetail | null>(null);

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
        await api.customers({
          status,
          search: debouncedSearch.trim() || undefined,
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
  }, [status, debouncedSearch, sortBy, pageIndex, pageSize]);

  useEffect(() => {
    void load();
  }, [load]);

  const openCustomer = async (mobile: string) => {
    setSelectedMobile(mobile);
    setDetail(null);
    try {
      setDetail(await api.customerDetail(mobile));
    } catch (err) {
      setError((err as Error).message);
      setSelectedMobile(null);
    }
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h2>Customer Management</h2>
          <div className="muted small">
            Registered marketplace buyers, saved delivery locations, and order purchase history.
          </div>
        </div>
        <button onClick={() => void load()} disabled={loading}>
          {loading ? 'Loading…' : 'Refresh'}
        </button>
      </div>

      {data && (
        <div className="grid">
          <KpiCard label="Total Registered Customers" value={String(data.summary.total)} />
          <KpiCard label="Active / Verified" value={String(data.summary.active)} tone="good" />
          <KpiCard label="Inactive / Unverified OTP" value={String(data.summary.inactive)} tone="warn" />
        </div>
      )}

      <div className="tabs">
        {(['all', 'active', 'inactive'] as const).map((t) => (
          <button key={t} className={status === t ? 'active' : ''} onClick={() => { setStatus(t); setPageIndex(1); }}>
            {t === 'all' ? 'All Customers' : t === 'active' ? 'Active' : 'Inactive / Unverified'}
          </button>
        ))}
      </div>

      <div className="filter-bar">
        <label className="filter-field grow">
          <span>Search Customer (Name, Email, Mobile, City)</span>
          <input
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPageIndex(1); }}
            placeholder="Name, email, phone or city…"
          />
        </label>
        <label className="filter-field">
          <span>Sort By</span>
          <select value={sortBy} onChange={(e) => { setSortBy(e.target.value); setPageIndex(1); }}>
            <option value="newest">Newest Registered</option>
            <option value="oldest">Oldest Registered</option>
            <option value="spend_desc">Highest Completed Spend</option>
            <option value="orders_desc">Most Orders</option>
            <option value="email_asc">Email A–Z</option>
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
                <th>ID</th>
                <th>Customer</th>
                <th>Contact</th>
                <th>Location</th>
                <th>Status</th>
                <th className="num">Orders</th>
                <th className="num">Paid Spend</th>
                <th>Last Order</th>
                <th>Profile</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((c) => (
                <tr key={c.id}>
                  <td className="mono">#{c.id}</td>
                  <td>
                    <b>{c.name || '(No saved address name)'}</b>
                    <div className="muted small">Joined {c.createdAt || '—'} · {c.savedAddresses} address(es)</div>
                  </td>
                  <td>
                    <div>{c.email}</div>
                    <div className="muted small">{c.mobile}</div>
                  </td>
                  <td className="small">{[c.city, c.state].filter(Boolean).join(', ') || '—'}</td>
                  <td>
                    <StatusBadge value={c.isActive} />
                    <div className="muted small">{c.otpVerified}</div>
                  </td>
                  <td className="num">
                    <b>{c.totalOrders}</b>
                    <div className="muted small">{c.paidOrders} paid · {c.pendingOrders} pend</div>
                  </td>
                  <td className="num">
                    <b>{inr(c.paidSpend)}</b>
                    {c.completedSpend > c.paidSpend && (
                      <div className="muted small">{inr(c.completedSpend)} incl. legacy</div>
                    )}
                  </td>
                  <td className="small">{fmtDate(c.lastOrderDate)}</td>
                  <td>
                    <button className="primary" onClick={() => void openCustomer(c.mobile)}>
                      Open Profile
                    </button>
                  </td>
                </tr>
              ))}
              {data.items.length === 0 && (
                <tr><td colSpan={9} className="muted">No customers match these filters.</td></tr>
              )}
            </tbody>
          </table>
        </TableFrame>
      )}

      {selectedMobile && (
        <Drawer
          title={detail?.customer.name || `Customer ${selectedMobile}`}
          subtitle={detail ? `${detail.customer.email} · ${detail.customer.mobile}` : 'Loading…'}
          onClose={() => setSelectedMobile(null)}
        >
          {!detail ? (
            <LoadingOrError loading={true} />
          ) : (
            <>
              <div className="kv-grid">
                <div className="kv-item"><span>Account Status</span><b>{detail.customer.isActive} ({detail.customer.otpVerified})</b></div>
                <div className="kv-item"><span>Registered</span><b>{detail.customer.createdAt || '—'}</b></div>
                <div className="kv-item"><span>Total Orders</span><b>{detail.summary.totalOrders} ({detail.summary.paidOrders} PAID)</b></div>
                <div className="kv-item"><span>Paid / Completed Spend</span><b>{inr(detail.summary.paidSpend)} / {inr(detail.summary.completedSpend)}</b></div>
              </div>

              <RequirementNotice
                tone="info"
                title="Customer Privacy & Support"
                body="Account passwords and verification codes are never exposed to the Admin portal. Support ticket tracking will appear here when helpdesk ticketing is enabled."
              />

              <h3>Saved Delivery Addresses ({detail.addresses.length})</h3>
              {detail.addresses.length === 0 ? (
                <p className="muted">No addresses saved.</p>
              ) : (
                <div className="grid" style={{ marginBottom: 16 }}>
                  {detail.addresses.map((a) => (
                    <div className="card" key={a.id}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                        <b>{a.name}</b>
                        {a.isDefault && <span className="chip good">Default</span>}
                      </div>
                      <div className="small muted">
                        {[a.houseNo, a.street, a.village, a.city, a.district, a.state, a.country, a.pincode].filter(Boolean).join(', ')}
                      </div>
                      <div className="small" style={{ marginTop: 4 }}>Phone: {a.phone1}</div>
                    </div>
                  ))}
                </div>
              )}

              <h3>Order History ({detail.orders.length})</h3>
              {detail.orders.map((o) => (
                <div className="card" key={o.orderId} style={{ marginBottom: 10 }}>
                  <div className="page-head" style={{ marginBottom: 6 }}>
                    <div>
                      <b className="mono">{o.orderId}</b>
                      <div className="muted small">{fmtDate(o.createdOn)} · {formatPaymentMode(o.paymentMode)}</div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <StatusBadge value={o.paymentStatus} paymentMode={o.paymentMode} /> <b>{inr(o.orderTotal)}</b>
                    </div>
                  </div>
                  <div className="small">
                    {o.items.map((it, idx) => (
                      <div key={idx}>
                        • {it.productTitle} ({it.categoryId}) × {it.quantity} — {inr(it.amount)} <span className="muted">({it.ownerEmail || 'unassigned'})</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </>
          )}
        </Drawer>
      )}
    </>
  );
}
