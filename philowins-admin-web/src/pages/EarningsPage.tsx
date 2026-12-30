import { useCallback, useEffect, useState } from 'react';
import { api, type AdminEarningsData } from '../api';
import {
  formatPaymentMode,
  inr,
  KpiCard,
  LoadingOrError,
  RequirementNotice,
  SellerSelect,
  StatusBadge,
} from '../components/ui';

export function EarningsPage({
  onSelectSeller,
  onOpenSettings,
}: {
  onSelectSeller: (email: string) => void;
  onOpenSettings?: () => void;
}) {
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [sellerEmail, setSellerEmail] = useState('');
  const [data, setData] = useState<AdminEarningsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(
        await api.earnings({
          fromDate: fromDate || undefined,
          toDate: toDate || undefined,
          sellerEmail: sellerEmail.trim() || undefined,
        })
      );
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [fromDate, toDate, sellerEmail]);

  useEffect(() => {
    void load();
  }, [load]);

  const commPct = data?.commissionPercent ?? 0;

  return (
    <>
      <div className="page-head">
        <div>
          <h2>Seller Earnings & Commission</h2>
          <div className="muted small">
            Verified gross item sales per seller and month, with dynamic commission estimation from Marketplace Rules.
          </div>
        </div>
        <div className="page-actions">
          {onOpenSettings && (
            <button onClick={onOpenSettings}>Configure Commission Rate</button>
          )}
          <button onClick={() => void load()} disabled={loading}>
            {loading ? 'Loading…' : 'Refresh'}
          </button>
        </div>
      </div>

      {data && (
        <RequirementNotice
          tone="info"
          title={commPct > 0 ? `Applied Platform Commission Rule: ${commPct}%` : 'Commission Rate Is 0%'}
          body={data.policyNote}
        />
      )}

      <div className="filter-bar">
        <SellerSelect value={sellerEmail} onChange={setSellerEmail} />
        <label className="filter-field">
          <span>From Date</span>
          <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
        </label>
        <label className="filter-field">
          <span>To Date</span>
          <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} />
        </label>
        {(fromDate || toDate || sellerEmail) && (
          <button onClick={() => { setFromDate(''); setToDate(''); setSellerEmail(''); }}>
            Reset
          </button>
        )}
      </div>

      <LoadingOrError loading={loading && !data} error={error} />

      {data && (
        <>
          <div className="grid">
            <KpiCard label="Verified Paid Gross Sales" value={inr(data.totals.paidGrossSales)} sub={`${data.totals.paidOrders} orders · ${data.totals.paidUnits} units`} tone="good" />
            <KpiCard label="Legacy ACTIVE Sales" value={inr(data.totals.legacyActiveGrossSales)} tone="info" />
            <KpiCard label="Pending Payment Sales" value={inr(data.totals.pendingGrossSales)} tone="warn" />
            <KpiCard
              label={`Platform Commission (${commPct}%)`}
              value={data.totals.estimatedCommission !== null && data.totals.estimatedCommission !== undefined ? inr(data.totals.estimatedCommission) : '0% Rule'}
              sub={commPct > 0 ? 'Estimated from active Marketplace Rule' : 'Set commission % in Marketplace Rules'}
              pendingTag={commPct === 0 ? 'Settings' : undefined}
              onClick={onOpenSettings}
            />
            <KpiCard
              label="Estimated Net Seller Payable"
              value={data.totals.estimatedNetPayable !== null && data.totals.estimatedNetPayable !== undefined ? inr(data.totals.estimatedNetPayable) : '0% Rule'}
              sub={commPct > 0 ? 'Gross Paid minus active commission' : 'Set commission % in Marketplace Rules'}
              tone={commPct > 0 ? 'good' : 'default'}
              onClick={onOpenSettings}
            />
          </div>

          <div className="card" style={{ marginBottom: 16 }}>
            <h3>Seller-Wise Earnings Ledger</h3>
            <table>
              <thead>
                <tr>
                  <th>Seller</th>
                  <th>Status</th>
                  <th className="num">Paid Orders (Units)</th>
                  <th className="num">Paid Gross</th>
                  <th className="num">Legacy Active</th>
                  <th className="num">Pending</th>
                  <th className="num">Est. Commission</th>
                  <th className="num">Est. Net Payable</th>
                </tr>
              </thead>
              <tbody>
                {data.sellers.map((s) => (
                  <tr key={s.sellerEmail}>
                    <td>
                      <button
                        type="button"
                        onClick={() => onSelectSeller(s.sellerEmail)}
                        style={{ padding: 0, border: 0, background: 'none', color: '#1d4ed8', fontWeight: 700, textAlign: 'left' }}
                      >
                        {s.userName || s.sellerEmail}
                      </button>
                      <div className="muted small">{s.sellerEmail}</div>
                    </td>
                    <td><StatusBadge value={s.activeStatus} /></td>
                    <td className="num">{s.paidOrders} ({s.paidUnits})</td>
                    <td className="num"><b>{inr(s.paidGrossSales)}</b></td>
                    <td className="num">{inr(s.legacyActiveGrossSales)}</td>
                    <td className="num">{inr(s.pendingGrossSales)}</td>
                    <td className="num">{s.commissionAmount !== null ? inr(s.commissionAmount, 2) : '—'}</td>
                    <td className="num"><b>{s.netPayable !== null ? inr(s.netPayable, 2) : '—'}</b></td>
                  </tr>
                ))}
                {data.sellers.length === 0 && (
                  <tr><td colSpan={8} className="muted">No seller earnings match this filter.</td></tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="grid-2">
            <div className="card">
              <h3>Monthly Earnings History</h3>
              <table>
                <thead>
                  <tr>
                    <th>Month</th>
                    <th>Seller</th>
                    <th className="num">Paid Gross</th>
                    <th className="num">Legacy Active</th>
                    <th className="num">Pending</th>
                  </tr>
                </thead>
                <tbody>
                  {data.monthly.map((m, idx) => (
                    <tr key={`${m.month}-${m.sellerEmail}-${idx}`}>
                      <td className="mono">{m.month}</td>
                      <td className="small">{m.sellerEmail}</td>
                      <td className="num"><b>{inr(m.paidGrossSales)}</b></td>
                      <td className="num">{inr(m.legacyActiveSales)}</td>
                      <td className="num">{inr(m.pendingSales)}</td>
                    </tr>
                  ))}
                  {data.monthly.length === 0 && <tr><td colSpan={5} className="muted">No monthly rows.</td></tr>}
                </tbody>
              </table>
            </div>

            <div className="card">
              <h3>Revenue by Payment Mode & Status</h3>
              <table>
                <thead>
                  <tr>
                    <th>Payment Mode</th>
                    <th>Status</th>
                    <th className="num">Orders</th>
                    <th className="num">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {data.byPaymentMode.map((m, idx) => (
                    <tr key={`${m.paymentMode}-${m.paymentStatus}-${idx}`}>
                      <td>{formatPaymentMode(m.paymentMode)}</td>
                      <td><StatusBadge value={m.paymentStatus} paymentMode={m.paymentMode} /></td>
                      <td className="num">{m.ordersCount}</td>
                      <td className="num"><b>{inr(m.amount)}</b></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </>
  );
}
