import { useCallback, useEffect, useState } from 'react';
import { api, type RefundQueue, type RefundStatusFilter } from '../api';
import { KpiCard, RequirementNotice, StatusBadge } from '../components/ui';

export function RefundsPage() {
  const [status, setStatus] = useState<RefundStatusFilter>('PENDING');
  const [data, setData] = useState<RefundQueue | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.refunds(status, 1);
      setData(res);
      setUnavailable(false);
    } catch (err) {
      const msg = (err as Error).message;
      if (/not supported|not installed|not enabled|FEATURE_REQUIRES/i.test(msg)) {
        setUnavailable(true);
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <>
      <div className="page-head">
        <div>
          <h2>Returns & Refunds</h2>
          <div className="muted small">
            Centralized tracking for customer cancellations, return requests, and payment refunds.
          </div>
        </div>
        <button onClick={() => void load()} disabled={loading}>
          {loading ? 'Checking…' : 'Refresh'}
        </button>
      </div>

      <RequirementNotice
        tone="info"
        title="Return & Refund Integration Pending"
        body="Automated return request tracking and online payment gateway refund processing have not been connected yet. Refund queues will populate here once payment gateway refund credentials and cancellation workflows are enabled."
      />

      {error && <div className="error">{error}</div>}

      <div className="grid">
        <KpiCard label="Waiting for Refund" value={data ? String(data.summary.pendingCount) : 'Not Enabled'} pendingTag={unavailable ? 'Setup' : undefined} />
        <KpiCard label="Refunded" value={data ? String(data.summary.refundedCount) : 'Not Enabled'} pendingTag={unavailable ? 'Setup' : undefined} />
        <KpiCard label="Return Requests" value="Not Enabled" pendingTag="Setup" />
        <KpiCard label="Cancelled Orders" value="Not Enabled" pendingTag="Setup" />
      </div>

      <div className="card">
        <h3>Return & Refund Readiness</h3>
        <div className="tabs" style={{ marginTop: 4 }}>
          {(['PENDING', 'REFUNDED', 'ALL'] as RefundStatusFilter[]).map((s) => (
            <button key={s} className={status === s ? 'active' : ''} onClick={() => setStatus(s)}>
              {s}
            </button>
          ))}
        </div>
        <table>
          <thead>
            <tr>
              <th>Workflow Step</th>
              <th>Status</th>
              <th>Details</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Customer Return & Cancellation Request Intake</td>
              <td><StatusBadge value="Planned" /></td>
              <td className="small muted">Captures customer return reason, item details, and review state.</td>
            </tr>
            <tr>
              <td>Payment Gateway Refund Sync</td>
              <td><StatusBadge value="Planned" /></td>
              <td className="small muted">Issues refunds through the active payment gateway with transaction tracking.</td>
            </tr>
            <tr>
              <td>Seller Earnings Adjustment</td>
              <td><StatusBadge value="Planned" /></td>
              <td className="small muted">Deducts refunded order values from seller net settlement amounts.</td>
            </tr>
          </tbody>
        </table>
      </div>
    </>
  );
}
