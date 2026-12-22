import { useCallback, useEffect, useState } from 'react';
import { api, type AdminModuleKey, type AdminNotificationsData } from '../api';
import { KpiCard, LoadingOrError, StatusBadge } from '../components/ui';

export function NotificationsPage({
  onNavigate,
}: {
  onNavigate: (mod: AdminModuleKey) => void;
}) {
  const [data, setData] = useState<AdminNotificationsData | null>(null);
  const [severityFilter, setSeverityFilter] = useState<'all' | 'bad' | 'warn' | 'info' | 'good'>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await api.notifications());
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = (data?.alerts || []).filter((a) => severityFilter === 'all' || a.severity === severityFilter);

  return (
    <>
      <div className="page-head">
        <div>
          <h2>Notifications Center</h2>
          <div className="muted small">
            Operational alerts across pending orders, unpacked shipments, low stock, and account activations.
          </div>
        </div>
        <button onClick={() => void load()} disabled={loading}>
          {loading ? 'Checking…' : 'Refresh Alerts'}
        </button>
      </div>

      <LoadingOrError loading={loading && !data} error={error} />

      {data && (
        <>
          <div className="grid">
            <KpiCard label="Total Active Alerts" value={String(data.summary.totalAlerts)} />
            <KpiCard label="Low / Out of Stock SKUs" value={String(data.summary.lowStockCount)} tone={data.summary.lowStockCount > 0 ? 'warn' : 'good'} onClick={() => onNavigate('products')} />
            <KpiCard label="Inactive Sellers" value={String(data.summary.inactiveSellers)} onClick={() => onNavigate('sellers')} />
            <KpiCard label="Unverified Customers" value={String(data.summary.unverifiedCustomers)} onClick={() => onNavigate('customers')} />
          </div>

          <div className="filter-bar">
            <label className="filter-field">
              <span>Priority Filter</span>
              <select
                value={severityFilter}
                onChange={(e) => setSeverityFilter(e.target.value as 'all' | 'bad' | 'warn' | 'info' | 'good')}
              >
                <option value="all">All Notifications</option>
                <option value="bad">Critical / Out of Stock</option>
                <option value="warn">Warnings</option>
                <option value="info">Action Needed</option>
                <option value="good">Completed</option>
              </select>
            </label>
          </div>

          <div className="card">
            <div className="timeline">
              {filtered.map((a) => (
                <div className="timeline-item" key={a.id}>
                  <div>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 3 }}>
                      <StatusBadge value={a.severity.toUpperCase()} />
                      <b>{a.title}</b>
                    </div>
                    <div className="muted small">{a.detail}</div>
                  </div>
                  <button onClick={() => onNavigate(a.targetModule)}>Open Module →</button>
                </div>
              ))}
              {filtered.length === 0 && <p className="muted">No notifications in this priority level.</p>}
            </div>
          </div>
        </>
      )}
    </>
  );
}
