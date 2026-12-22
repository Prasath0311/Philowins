import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  api,
  type AdminSellerDetail,
  type AdminSellerRow,
  type OrderFilter,
  type OrderLine,
  type ProductSegment,
  type AdminProduct,
} from '../api';
import { fmtDate, inr, KpiCard, LoadingOrError, RequirementNotice, StatusBadge, TableFrame } from '../components/ui';
import { getSellerProfilePath, MODULE_PATHS } from '../routes';

type SellerListTab = 'all' | 'pending' | 'inactive';
type DetailTab = 'overview' | 'products' | 'orders' | 'earnings' | 'payments' | 'documents' | 'activity';

export function SellersPage() {
  const { email: routeEmailParam } = useParams<{ email?: string }>();
  const navigate = useNavigate();
  const selectedEmail = routeEmailParam ? decodeURIComponent(routeEmailParam) : null;

  const [listTab, setListTab] = useState<SellerListTab>('all');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const [pageIndex, setPageIndex] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [data, setData] = useState<{
    totalRecords: number;
    summary: { total: number; active: number; inactive: number; pendingApprovals: number | null };
    items: AdminSellerRow[];
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadList = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const statusParam = listTab === 'inactive' ? 'inactive' : 'all';
      const res = await api.sellers({
        status: statusParam,
        search: search.trim() || undefined,
        sortBy,
        pageIndex,
        pageSize,
      });
      setData(res);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [listTab, search, sortBy, pageIndex, pageSize]);

  useEffect(() => {
    if (!selectedEmail) void loadList();
  }, [selectedEmail, loadList]);

  if (selectedEmail) {
    return (
      <SellerProfileView
        email={selectedEmail}
        onBack={() => {
          navigate(MODULE_PATHS.sellers);
        }}
      />
    );
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h2>Seller Management</h2>
          <div className="muted small">
            Manage registered seller accounts, catalogs, fulfillment performance, and account status.
          </div>
        </div>
        <button onClick={() => void loadList()} disabled={loading}>
          {loading ? 'Refreshing…' : 'Refresh'}
        </button>
      </div>

      {data && (
        <div className="grid">
          <KpiCard label="Total Registered Sellers" value={String(data.summary.total)} />
          <KpiCard label="Active Sellers" value={String(data.summary.active)} tone="good" />
          <KpiCard label="Inactive / Deactivated" value={String(data.summary.inactive)} tone="warn" />
          <KpiCard
            label="Pending KYC Approvals"
            value="Not Enabled"
            sub="Seller KYC onboarding is not active yet"
            pendingTag="Setup"
          />
        </div>
      )}

      <div className="tabs">
        <button className={listTab === 'all' ? 'active' : ''} onClick={() => { setListTab('all'); setPageIndex(1); }}>
          All Sellers
        </button>
        <button className={listTab === 'pending' ? 'active' : ''} onClick={() => setListTab('pending')}>
          Pending Approvals
        </button>
        <button className={listTab === 'inactive' ? 'active' : ''} onClick={() => { setListTab('inactive'); setPageIndex(1); }}>
          Suspended / Inactive
        </button>
      </div>

      {listTab === 'pending' ? (
        <div className="card">
          <h3>Pending Seller Onboarding & KYC Queue</h3>
          <RequirementNotice
            title="Seller KYC Workflow Not Yet Active"
            body="New seller accounts activate automatically upon mobile OTP verification. Document verification (GSTIN, PAN, bank account upload), formal application review, and rejection reason workflows will appear here once seller onboarding KYC is enabled."
          />
        </div>
      ) : (
        <>
          <div className="filter-bar">
            <label className="filter-field grow">
              <span>Search Seller (ID, Name, Email, Mobile)</span>
              <input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPageIndex(1);
                }}
                placeholder="Search e.g. godwin, vtmgodwin@gmail.com…"
              />
            </label>
            <label className="filter-field">
              <span>Sort By</span>
              <select
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value);
                  setPageIndex(1);
                }}
              >
                <option value="newest">Newest Registered</option>
                <option value="oldest">Oldest Registered</option>
                <option value="sales_desc">Highest Paid Sales</option>
                <option value="orders_desc">Most Orders</option>
                <option value="products_desc">Most Active SKUs</option>
                <option value="name_asc">Name A–Z</option>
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
              onPageSizeChange={(sz) => {
                setPageSize(sz);
                setPageIndex(1);
              }}
              loading={loading}
            >
              <table>
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Seller / Contact</th>
                    <th>Shop / Business</th>
                    <th>Registered</th>
                    <th>Status</th>
                    <th className="num">Products (Act / Tot)</th>
                    <th className="num">Orders</th>
                    <th className="num">Paid Gross Sales</th>
                    <th>Net Earnings</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((s) => (
                    <tr key={s.id}>
                      <td className="mono">#{s.id}</td>
                      <td>
                        <b>{s.userName || '(no username)'}</b>
                        <div className="muted small">{s.email}</div>
                        <div className="muted small">{s.mobile}</div>
                      </td>
                      <td>
                        <span className="muted small">Not collected</span>
                      </td>
                      <td className="small">{s.registrationDate || '—'}</td>
                      <td>
                        <StatusBadge value={s.activeStatus} />
                      </td>
                      <td className="num">
                        <b>{s.products.active}</b> / {s.products.total}
                        {s.products.outOfStock > 0 && (
                          <div className="muted small">{s.products.outOfStock} OOS</div>
                        )}
                      </td>
                      <td className="num">
                        <b>{s.orders.totalOrders}</b>
                        <div className="muted small">{s.orders.notPackedLines} unpacked</div>
                      </td>
                      <td className="num">
                        <b>{inr(s.orders.paidGrossSales)}</b>
                        {s.orders.legacyActiveGrossSales > 0 && (
                          <div className="muted small">+{inr(s.orders.legacyActiveGrossSales)} legacy</div>
                        )}
                      </td>
                      <td className="small muted">Pending Policy</td>
                      <td>
                        <button className="primary" onClick={() => navigate(getSellerProfilePath(s.email))}>
                          Open Profile
                        </button>
                      </td>
                    </tr>
                  ))}
                  {data.items.length === 0 && (
                    <tr>
                      <td colSpan={10} className="muted">
                        No sellers match this filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </TableFrame>
          )}
        </>
      )}
    </>
  );
}

function SellerProfileView({ email, onBack }: { email: string; onBack: () => void }) {
  const [detail, setDetail] = useState<AdminSellerDetail | null>(null);
  const [tab, setTab] = useState<DetailTab>('overview');
  const [loading, setLoading] = useState(true);
  const [busyStatus, setBusyStatus] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setDetail(await api.sellerDetail(email));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [email]);

  useEffect(() => {
    void load();
  }, [load]);

  const toggleStatus = async () => {
    if (!detail) return;
    const nextStatus = detail.seller.activeStatus === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    if (!window.confirm(`Change account status for ${detail.seller.email} to ${nextStatus}?`)) {
      return;
    }
    setBusyStatus(true);
    setError(null);
    setNotice(null);
    try {
      const res = await api.sellerUpdateStatus(detail.seller.email, nextStatus);
      setNotice(res.effect);
      await load();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusyStatus(false);
    }
  };

  return (
    <>
      <div className="page-head">
        <div>
          <button onClick={onBack} style={{ marginBottom: 8 }}>
            ← Back to Sellers
          </button>
          <h2>{detail ? `${detail.seller.userName || detail.seller.email}` : email}</h2>
          <div className="muted small">Seller Profile · {email}</div>
        </div>
        {detail && (
          <div className="page-actions">
            <StatusBadge value={detail.seller.activeStatus} />
            <button
              className={detail.seller.activeStatus === 'ACTIVE' ? 'danger' : 'success'}
              disabled={busyStatus}
              onClick={() => void toggleStatus()}
            >
              {busyStatus
                ? 'Updating…'
                : detail.seller.activeStatus === 'ACTIVE'
                  ? 'Deactivate / Suspend Seller'
                  : 'Activate Seller'}
            </button>
          </div>
        )}
      </div>

      {notice && <div className="okbox">{notice}</div>}
      <LoadingOrError loading={loading && !detail} error={error} />

      {detail && (
        <>
          <div className="tabs">
            {(
              [
                ['overview', 'Overview'],
                ['products', `Products (${detail.products.total})`],
                ['orders', `Orders (${detail.orders.totalOrders})`],
                ['earnings', 'Earnings'],
                ['payments', 'Payments'],
                ['documents', 'Documents & KYC'],
                ['activity', 'Activity History'],
              ] as Array<[DetailTab, string]>
            ).map(([k, label]) => (
              <button key={k} className={tab === k ? 'active' : ''} onClick={() => setTab(k)}>
                {label}
              </button>
            ))}
          </div>

          {tab === 'overview' && (
            <>
              <div className="grid">
                <KpiCard label="Total / Active SKUs" value={`${detail.products.active} / ${detail.products.total}`} sub={`${detail.products.outOfStock} OOS · ${detail.products.lowStock} low stock`} />
                <KpiCard label="Total Orders" value={String(detail.orders.totalOrders)} sub={`${detail.orders.paidOrders} PAID · ${detail.orders.pendingOrders} Pending · ${detail.orders.legacyActiveOrders} Legacy ACTIVE`} />
                <KpiCard label="Paid Gross Sales" value={inr(detail.orders.paidGrossSales)} sub={`${detail.orders.paidUnits} units sold`} tone="good" />
                <KpiCard label="Legacy Active Sales" value={inr(detail.orders.legacyActiveGrossSales)} tone="info" />
                <KpiCard
                  label="Commission / Net Earnings"
                  value={detail.earnings.netEarnings !== null ? inr(detail.earnings.netEarnings) : '0% Rule'}
                  sub={
                    detail.earnings.commissionPolicyConfigured
                      ? `${detail.earnings.commissionPercent}% rate applied`
                      : 'Configure rate in Marketplace Rules'
                  }
                  pendingTag={!detail.earnings.commissionPolicyConfigured ? 'Settings' : undefined}
                />
                <KpiCard label="Pending Settlements" value="Not Enabled" pendingTag="Pending" />
              </div>
              <div className="grid-2">
                <div className="card">
                  <h3>Seller Account Information</h3>
                  <div className="kv-grid">
                    <div className="kv-item"><span>Seller ID</span><b>#{detail.seller.id}</b></div>
                    <div className="kv-item"><span>Username</span><b>{detail.seller.userName || '—'}</b></div>
                    <div className="kv-item"><span>Email</span><b>{detail.seller.email}</b></div>
                    <div className="kv-item"><span>Mobile</span><b>{detail.seller.mobile}</b></div>
                    <div className="kv-item"><span>Registered</span><b>{detail.seller.registrationDate || '—'}</b></div>
                    <div className="kv-item"><span>ActiveStatus</span><b>{detail.seller.activeStatus}</b></div>
                  </div>
                </div>
                <div className="card">
                  <h3>Catalog Split by Segment</h3>
                  <table>
                    <tbody>
                      {(['womens', 'mens', 'girls', 'boys', 'electronics'] as const).map((seg) => (
                        <tr key={seg}>
                          <td style={{ textTransform: 'capitalize' }}>{seg}</td>
                          <td className="num"><b>{detail.products.bySegment[seg]}</b> active SKUs</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}

          {tab === 'products' && <SellerProductsTab email={detail.seller.email} />}
          {tab === 'orders' && <SellerOrdersTab email={detail.seller.email} />}

          {tab === 'earnings' && (
            <div className="card">
              <h3>Monthly Gross Sales Breakdown</h3>
              <RequirementNotice title="Commission Policy Pending" body={detail.missingFieldsNote} />
              <table>
                <thead>
                  <tr>
                    <th>Month</th>
                    <th className="num">Orders</th>
                    <th className="num">Units</th>
                    <th className="num">Paid Gross Sales</th>
                    <th className="num">Legacy Active Sales</th>
                    <th className="num">Pending Payment</th>
                  </tr>
                </thead>
                <tbody>
                  {detail.earnings.monthly.map((m) => (
                    <tr key={m.month}>
                      <td className="mono">{m.month}</td>
                      <td className="num">{m.ordersCount}</td>
                      <td className="num">{m.units}</td>
                      <td className="num"><b>{inr(m.paidGrossSales)}</b></td>
                      <td className="num">{inr(m.legacyActiveSales)}</td>
                      <td className="num">{inr(m.pendingSales)}</td>
                    </tr>
                  ))}
                  {detail.earnings.monthly.length === 0 && (
                    <tr><td colSpan={6} className="muted">No seller sales recorded yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'payments' && (
            <div className="card">
              <h3>Payment Modes Breakdown & Settlements</h3>
              <RequirementNotice title="Bank Settlements Pending" body="Seller bank payout settlement is not yet enabled. Below is the verified payment mode summary for this seller's orders." />
              <table>
                <thead>
                  <tr>
                    <th>Payment Mode</th>
                    <th>Status</th>
                    <th className="num">Orders</th>
                    <th className="num">Line Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {detail.earnings.byPaymentMode.map((r, i) => (
                    <tr key={`${r.paymentMode}-${r.paymentStatus}-${i}`}>
                      <td>{r.paymentMode}</td>
                      <td><StatusBadge value={r.paymentStatus} /></td>
                      <td className="num">{r.ordersCount}</td>
                      <td className="num"><b>{inr(r.amount)}</b></td>
                    </tr>
                  ))}
                  {detail.earnings.byPaymentMode.length === 0 && (
                    <tr><td colSpan={4} className="muted">No payment records for this seller.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'documents' && (
            <div className="card">
              <h3>Business Information, KYC & Bank Documents</h3>
              <RequirementNotice title="KYC & Bank Setup Pending" body={detail.missingFieldsNote} />
            </div>
          )}

          {tab === 'activity' && (
            <div className="card">
              <h3>Recent Fulfillment Activity</h3>
              <div className="muted small" style={{ marginBottom: 10 }}>
                Last order date: {fmtDate(detail.orders.lastOrderDate)} · Packed lines: {detail.orders.packedLines} · Unpacked lines: {detail.orders.notPackedLines}
              </div>
              <SellerOrdersTab email={detail.seller.email} />
            </div>
          )}
        </>
      )}
    </>
  );
}

function SellerProductsTab({ email }: { email: string }) {
  const [segment, setSegment] = useState<ProductSegment>('all');
  const [pageIndex, setPageIndex] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [data, setData] = useState<{ totalRecords: number; items: AdminProduct[] } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    api.sellerProducts(email, segment, pageIndex, pageSize, 'all').then(
      (res) => { setData(res); setError(null); setLoading(false); },
      (err: Error) => { setError(err.message); setLoading(false); }
    );
  }, [email, segment, pageIndex, pageSize]);

  return (
    <>
      <div className="filter-bar">
        <label className="filter-field">
          <span>Segment</span>
          <select value={segment} onChange={(e) => { setSegment(e.target.value as ProductSegment); setPageIndex(1); }}>
            <option value="all">All Segments</option>
            <option value="womens">Womens</option>
            <option value="mens">Mens</option>
            <option value="girls">Girls</option>
            <option value="boys">Boys</option>
            <option value="electronics">Electronics</option>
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
                <th></th>
                <th>Category ID</th>
                <th>Product</th>
                <th>Category</th>
                <th className="num">MRP</th>
                <th className="num">Final</th>
                <th className="num">Stock</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((p) => (
                <tr key={p.categoryId}>
                  <td>{p.imageUrl && <img className="thumb" src={p.imageUrl} alt="" loading="lazy" />}</td>
                  <td className="mono">{p.categoryId}</td>
                  <td>
                    <b>{p.productName}</b>
                    <div className="muted small">{p.brandName || 'No brand'}</div>
                  </td>
                  <td>{p.categoryName}</td>
                  <td className="num">{inr(p.price)}</td>
                  <td className="num"><b>{inr(p.finalPrice)}</b></td>
                  <td className="num">{p.totalStock}</td>
                  <td><StatusBadge value={p.isActive || 'Unknown'} /></td>
                </tr>
              ))}
              {data.items.length === 0 && <tr><td colSpan={8} className="muted">No products found.</td></tr>}
            </tbody>
          </table>
        </TableFrame>
      )}
    </>
  );
}

function SellerOrdersTab({ email }: { email: string }) {
  const [filter, setFilter] = useState<OrderFilter>('all_paid');
  const [pageIndex, setPageIndex] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [data, setData] = useState<{ totalRecords: number; items: OrderLine[] } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    api.sellerOrders(email, filter, pageIndex, pageSize).then(
      (res) => { setData(res); setError(null); setLoading(false); },
      (err: Error) => { setError(err.message); setLoading(false); }
    );
  }, [email, filter, pageIndex, pageSize]);

  return (
    <>
      <div className="filter-bar">
        <label className="filter-field">
          <span>Order Filter</span>
          <select value={filter} onChange={(e) => { setFilter(e.target.value as OrderFilter); setPageIndex(1); }}>
            <option value="all_paid">All Paid</option>
            <option value="confirmed">Confirmed</option>
            <option value="not_packed">Not Packed</option>
            <option value="packed">Packed</option>
            <option value="pending">Pending Payment</option>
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
                <th>Created On</th>
                <th>Order ID</th>
                <th>Product</th>
                <th>Size</th>
                <th className="num">Qty</th>
                <th className="num">Amount</th>
                <th>Payment</th>
                <th>Packing</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((o) => (
                <tr key={o.id}>
                  <td className="small">{fmtDate(o.createdOn)}</td>
                  <td className="mono">{o.orderId}</td>
                  <td>{o.productTitle}</td>
                  <td>{o.size || '—'}</td>
                  <td className="num">{o.quantity}</td>
                  <td className="num"><b>{inr(o.amount)}</b></td>
                  <td><StatusBadge value={o.paymentStatus} /> <span className="muted small">{o.paymentMode}</span></td>
                  <td><StatusBadge value={o.packingStatus || 'Not Packed'} /></td>
                </tr>
              ))}
              {data.items.length === 0 && <tr><td colSpan={8} className="muted">No orders for this filter.</td></tr>}
            </tbody>
          </table>
        </TableFrame>
      )}
    </>
  );
}
