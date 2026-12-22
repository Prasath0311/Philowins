import { useCallback, useEffect, useState } from 'react';
import { api, type AdminLogsData } from '../api';
import { fmtDate, LoadingOrError, StatusBadge, TableFrame } from '../components/ui';

export function ActivityLogsPage() {
  const [typeFilter, setTypeFilter] = useState<'all' | 'order' | 'seller' | 'customer' | 'rating' | 'policy'>('all');
  const [pageIndex, setPageIndex] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [data, setData] = useState<AdminLogsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await api.activityLogs({ type: typeFilter, pageIndex, pageSize }));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [typeFilter, pageIndex, pageSize]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <>
      <div className="page-head">
        <div>
          <h2>Marketplace Activity Feed</h2>
          <div className="muted small">
            Chronological log of customer orders, seller signups, customer registrations, reviews, and rule updates.
          </div>
        </div>
        <button onClick={() => void load()} disabled={loading}>
          {loading ? 'Refreshing…' : 'Refresh'}
        </button>
      </div>

      <div className="filter-bar">
        <label className="filter-field">
          <span>Activity Type</span>
          <select
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value as 'all' | 'order' | 'seller' | 'customer' | 'rating' | 'policy');
              setPageIndex(1);
            }}
          >
            <option value="all">All Activity</option>
            <option value="order">Customer Orders</option>
            <option value="seller">Seller Accounts</option>
            <option value="customer">Customer Signups</option>
            <option value="rating">Product Reviews</option>
            <option value="policy">Admin Rules & Profile</option>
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
                <th>Event Type</th>
                <th>Actor</th>
                <th>Activity Details</th>
                <th>Timestamp</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((item) => (
                <tr key={item.id}>
                  <td><StatusBadge value={item.type} /></td>
                  <td><b>{item.actor}</b></td>
                  <td>{item.action}</td>
                  <td className="small">{fmtDate(item.timestamp)}</td>
                </tr>
              ))}
              {data.items.length === 0 && (
                <tr>
                  <td colSpan={4} className="muted">No activity recorded for this filter.</td>
                </tr>
              )}
            </tbody>
          </table>
        </TableFrame>
      )}
    </>
  );
}
