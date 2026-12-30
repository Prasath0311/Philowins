import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, type AdminDashboard, type AdminModuleKey } from '../api';
import { fmtDate, inr, KpiCard, LoadingOrError, SellerAvatar, StatusBadge } from '../components/ui';
import { MODULE_PATHS } from '../routes';

export function DashboardPage({
  onNavigate,
  onSelectSeller,
}: {
  onNavigate: (mod: AdminModuleKey) => void;
  onSelectSeller: (email: string) => void;
}) {
  const navigate = useNavigate();
  const [period, setPeriod] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [data, setData] = useState<AdminDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(
        await api.dashboard({
          period,
          fromDate: fromDate || undefined,
          toDate: toDate || undefined,
        })
      );
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [period, fromDate, toDate]);

  useEffect(() => {
    void load();
  }, [load]);

  const k = data?.kpis;
  const maxTrendSales = Math.max(1, ...(data?.salesTrend || []).map((t) => t.paidSales + t.legacyActiveSales + t.pendingSales));

  return (
    <>
      <div className="page-head">
        <div>
          <h2>Marketplace Dashboard</h2>
          <div className="muted small">
            Real-time overview of sales, orders, sellers, customers, and catalog inventory.
          </div>
        </div>
        <div className="page-actions">
          <div className="filter-field">
            <span>View</span>
            <select value={period} onChange={(e) => setPeriod(e.target.value as 'daily' | 'weekly' | 'monthly')}>
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
            </select>
          </div>
          <div className="filter-field">
            <span>From Date</span>
            <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
          </div>
          <div className="filter-field">
            <span>To Date</span>
            <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} />
          </div>
          {(fromDate || toDate) && (
            <button
              onClick={() => {
                setFromDate('');
                setToDate('');
              }}
            >
              Clear dates
            </button>
          )}
          <button className="primary" onClick={() => void load()} disabled={loading}>
            {loading ? 'Refreshing…' : 'Refresh'}
          </button>
        </div>
      </div>

      <LoadingOrError loading={loading && !data} error={error} />

      {data && k && (
        <>
          <div className="grid">
            <KpiCard
              label="Confirmed Order Sales"
              value={inr(k.confirmedPaidSales)}
              sub={`${k.paidOrders} confirmed orders (Paid / COD) · Item subtotal ${inr(k.confirmedPaidItemSales)}`}
              tone="good"
              onClick={() => onNavigate('payments')}
            />
            <KpiCard
              label="Legacy Active Sales"
              value={inr(k.legacyActiveSales)}
              sub={`${k.legacyActiveOrders} completed legacy orders`}
              tone="info"
              onClick={() => onNavigate('orders')}
            />
            <KpiCard
              label="Pending Payment Value"
              value={inr(k.pendingPaymentValue)}
              sub={`${k.pendingOrders} awaiting payment`}
              tone="warn"
              onClick={() => onNavigate('orders')}
            />
            <KpiCard
              label="Total Marketplace Orders"
              value={String(k.totalOrders)}
              sub={`${k.fullyPackedPaidOrders} packed · ${k.awaitingPackPaidOrders} awaiting pack · ${k.multiSellerOrders} multi-seller`}
              onClick={() => onNavigate('orders')}
            />
            <KpiCard
              label="Customers"
              value={String(k.totalCustomers)}
              sub={`${k.activeCustomers} active verified · ${k.activeCartLines} active cart items`}
              onClick={() => onNavigate('customers')}
            />
            <KpiCard
              label="Registered Sellers"
              value={String(k.totalSellers)}
              sub={`${k.activeSellers} active · ${k.inactiveSellers} inactive`}
              tone="good"
              onClick={() => onNavigate('sellers')}
            />
            <KpiCard
              label="Active / Total Products"
              value={`${k.activeProducts} / ${k.totalProducts}`}
              sub={`${k.outOfStockProducts} out of stock · ${k.lowStockProducts} low stock (1–5)`}
              tone={k.outOfStockProducts > 0 ? 'warn' : 'good'}
              onClick={() => onNavigate('products')}
            />
            <KpiCard
              label="Customer Product Reviews"
              value={String(k.totalReviews)}
              sub="Verified marketplace ratings"
              onClick={() => onNavigate('products')}
            />
            <KpiCard
              label="Pending Seller Approvals"
              value={k.pendingSellerApprovals !== null ? String(k.pendingSellerApprovals) : 'Not Enabled'}
              sub={
                k.pendingSellerApprovals !== null
                  ? k.pendingSellerApprovals > 0
                    ? 'Business registrations awaiting Admin review'
                    : 'All submitted seller KYC applications reviewed'
                  : 'BusinessRegistrationDetails not available in DB'
              }
              tone={
                k.pendingSellerApprovals === null
                  ? 'default'
                  : k.pendingSellerApprovals > 0
                    ? 'warn'
                    : 'good'
              }
              pendingTag={k.pendingSellerApprovals === null ? 'Setup' : undefined}
              onClick={() => onNavigate('sellers')}
            />
            <KpiCard
              label="Pending Product Approvals"
              value={k.pendingProductApprovals !== null ? String(k.pendingProductApprovals) : 'Not Enabled'}
              sub={
                k.pendingProductApprovals !== null
                  ? k.pendingProductApprovals > 0
                    ? `${k.rejectedProductApprovals || 0} rejected · Review new seller listings`
                    : 'All submitted product listings reviewed'
                  : 'Marketplace product pre-approval not yet enabled'
              }
              tone={
                k.pendingProductApprovals === null
                  ? 'default'
                  : k.pendingProductApprovals > 0
                    ? 'warn'
                    : 'good'
              }
              pendingTag={k.pendingProductApprovals === null ? 'Setup' : undefined}
              onClick={() =>
                k.pendingProductApprovals !== null
                  ? navigate(`${MODULE_PATHS.products}?tab=pending_approval`)
                  : onNavigate('products')
              }
            />
            <KpiCard
              label="Estimated Platform Commission"
              value={k.totalPlatformCommission !== null ? inr(k.totalPlatformCommission) : '0% Rule'}
              sub={
                k.totalPlatformCommission !== null
                  ? `${data.commissionPercent || 0}% active rule · Adjust in Settings`
                  : 'Configure commission rate in Settings'
              }
              tone={k.totalPlatformCommission !== null ? 'info' : 'default'}
              pendingTag={k.totalPlatformCommission === null ? 'Settings' : undefined}
              onClick={() => onNavigate('settings')}
            />
            <KpiCard
              label="Pending Seller Payouts"
              value="Not Enabled"
              sub="Awaiting payout gateway integration"
              pendingTag="Pending"
              onClick={() => onNavigate('settlements')}
            />
          </div>

          <div className="grid-2">
            <div className="card">
              <h3>{period[0].toUpperCase() + period.slice(1)} Sales Trend (Real Orders)</h3>
              {data.salesTrend.length === 0 ? (
                <p className="muted">No orders recorded in this date range.</p>
              ) : (
                <div className="bar-list">
                  {data.salesTrend.map((t) => {
                    const total = t.paidSales + t.legacyActiveSales + t.pendingSales;
                    const paidPct = Math.round((t.paidSales / maxTrendSales) * 100);
                    const legacyPct = Math.round((t.legacyActiveSales / maxTrendSales) * 100);
                    const pendPct = Math.round((t.pendingSales / maxTrendSales) * 100);
                    return (
                      <div className="bar-row" key={t.bucket}>
                        <span className="mono">{t.bucket}</span>
                        <div className="bar-track" title={`Paid ${inr(t.paidSales)} | Active ${inr(t.legacyActiveSales)} | Pending ${inr(t.pendingSales)}`}>
                          <div className="bar-fill good" style={{ width: `${paidPct}%` }} />
                          <div className="bar-fill" style={{ width: `${legacyPct}%` }} />
                          <div className="bar-fill amber" style={{ width: `${pendPct}%` }} />
                        </div>
                        <span className="num">
                          <b>{inr(total)}</b>
                          <span className="muted small"> ({t.totalOrders})</span>
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
              <div className="muted small" style={{ marginTop: 10 }}>
                Legend: Green = Confirmed (Paid / COD) · Blue = Legacy ACTIVE · Amber = Pending Payment
              </div>
            </div>

            <div className="card">
              <h3>Orders by Status & Catalog Inventory</h3>
              <table style={{ marginBottom: 14 }}>
                <thead>
                  <tr>
                    <th>Order State</th>
                    <th className="num">Orders</th>
                  </tr>
                </thead>
                <tbody>
                  {data.ordersByStatus.map((s) => (
                    <tr key={s.status}>
                      <td>{s.status}</td>
                      <td className="num">
                        <b>{s.count}</b>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <table>
                <thead>
                  <tr>
                    <th>Segment</th>
                    <th className="num">Active / Total</th>
                    <th className="num">Out of Stock</th>
                    <th className="num">Low Stock</th>
                  </tr>
                </thead>
                <tbody>
                  {(['womens', 'mens', 'girls', 'boys', 'electronics'] as const).map((seg) => {
                    const st = data.segmentStats[seg];
                    return (
                      <tr key={seg}>
                        <td style={{ textTransform: 'capitalize', fontWeight: 600 }}>{seg}</td>
                        <td className="num">
                          {st.active} / {st.total}
                        </td>
                        <td className="num">{st.outOfStock}</td>
                        <td className="num">{st.lowStock}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid-2">
            <div className="card">
              <h3>Seller Performance</h3>
              <table>
                <thead>
                  <tr>
                    <th>Seller</th>
                    <th>Status</th>
                    <th className="num">Active SKUs</th>
                    <th className="num">Orders</th>
                    <th className="num">Paid Gross</th>
                  </tr>
                </thead>
                <tbody>
                  {data.sellerPerformance.map((s) => (
                    <tr key={s.email}>
                      <td>
                        <div className="seller-cell-row">
                          <SellerAvatar src={s.profilePhotoUrl} name={s.userName || s.email} size={32} />
                          <div>
                            <button
                              type="button"
                              onClick={() => onSelectSeller(s.email)}
                              style={{ padding: 0, border: 0, background: 'none', color: '#1d4ed8', fontWeight: 700, textAlign: 'left' }}
                            >
                              {s.userName || s.email}
                            </button>
                            <div className="muted small">{s.email}</div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <StatusBadge value={s.activeStatus} />
                      </td>
                      <td className="num">{s.activeProducts}</td>
                      <td className="num">{s.orders}</td>
                      <td className="num">
                        <b>{inr(s.paidGrossSales)}</b>
                        {s.legacyActiveGrossSales > 0 && (
                          <div className="muted small">+{inr(s.legacyActiveGrossSales)} legacy</div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="card">
              <h3>Top Selling Products</h3>
              <table>
                <thead>
                  <tr>
                    <th></th>
                    <th>Product</th>
                    <th className="num">Orders</th>
                    <th className="num">Units</th>
                    <th className="num">Gross Sales</th>
                  </tr>
                </thead>
                <tbody>
                  {data.topProducts.map((p) => (
                    <tr key={p.categoryId}>
                      <td>{p.imageUrl && <img className="thumb" src={p.imageUrl} alt="" loading="lazy" />}</td>
                      <td>
                        <b>{p.productTitle}</b>
                        <div className="muted small">
                          {p.categoryId} · {p.ownerEmail}
                        </div>
                      </td>
                      <td className="num">{p.orderCount}</td>
                      <td className="num">{p.unitsSold}</td>
                      <td className="num">
                        <b>{inr(p.grossSales)}</b>
                      </td>
                    </tr>
                  ))}
                  {data.topProducts.length === 0 && (
                    <tr>
                      <td colSpan={5} className="muted">
                        No order lines found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card">
            <h3>Recent Marketplace Activity</h3>
            <div className="timeline">
              {data.recentActivities.map((a) => (
                <div className="timeline-item" key={a.id}>
                  <div>
                    {a.kind === 'product' ? (
                      <button
                        type="button"
                        onClick={() => navigate(`${MODULE_PATHS.products}?tab=pending_approval`)}
                        style={{ padding: 0, border: 0, background: 'none', color: '#1d4ed8', fontWeight: 700, textAlign: 'left' }}
                      >
                        {a.title}
                      </button>
                    ) : (
                      <b>{a.title}</b>
                    )}
                    <div className="muted small">{a.subtitle}</div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <StatusBadge value={a.status} />
                    <div className="muted small">{fmtDate(a.timestamp)}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </>
  );
}
