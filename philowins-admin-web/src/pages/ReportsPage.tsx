import { useCallback, useEffect, useState } from 'react';
import { api, type AdminReportData } from '../api';
import { LoadingOrError, RequirementNotice } from '../components/ui';

const REPORT_TYPES = [
  { id: 'sales', label: 'Sales Performance Overview' },
  { id: 'sellers', label: 'Seller Performance' },
  { id: 'products', label: 'Product Inventory & Stock' },
  { id: 'categories', label: 'Category Performance' },
  { id: 'orders', label: 'Order Register' },
  { id: 'customers', label: 'Customer Activity' },
];

export function ReportsPage() {
  const [type, setType] = useState('sales');
  const [groupBy, setGroupBy] = useState<'day' | 'week' | 'month'>('day');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [data, setData] = useState<AdminReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(
        await api.reports({
          type,
          groupBy,
          fromDate: fromDate || undefined,
          toDate: toDate || undefined,
        })
      );
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [type, groupBy, fromDate, toDate]);

  useEffect(() => {
    void load();
  }, [load]);

  const downloadCsv = () => {
    if (!data?.csv) return;
    const blob = new Blob([data.csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `philowins-${data.type}-report.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h2>Reports & Analytics</h2>
          <div className="muted small">
            Generate marketplace reports across sales, sellers, products, categories, orders, and customers with CSV export.
          </div>
        </div>
        <div className="page-actions">
          <button className="primary" onClick={downloadCsv} disabled={!data || data.rows.length === 0}>
            Download CSV
          </button>
          <button onClick={() => void load()} disabled={loading}>
            {loading ? 'Generating…' : 'Refresh'}
          </button>
        </div>
      </div>

      <RequirementNotice
        tone="info"
        title="Available Report Datasets"
        body="Sales, Seller, Product, Category, Order, and Customer reports reflect real marketplace records and export directly to CSV. Payout & Refund reports will activate once settlement and return integrations are enabled."
      />

      <div className="filter-bar">
        <label className="filter-field">
          <span>Report Type</span>
          <select value={type} onChange={(e) => setType(e.target.value)}>
            {REPORT_TYPES.map((rt) => (
              <option key={rt.id} value={rt.id}>{rt.label}</option>
            ))}
          </select>
        </label>
        {type === 'sales' && (
          <label className="filter-field">
            <span>Group By</span>
            <select value={groupBy} onChange={(e) => setGroupBy(e.target.value as 'day' | 'week' | 'month')}>
              <option value="day">Daily</option>
              <option value="week">Weekly</option>
              <option value="month">Monthly</option>
            </select>
          </label>
        )}
        <label className="filter-field">
          <span>From Date</span>
          <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
        </label>
        <label className="filter-field">
          <span>To Date</span>
          <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} />
        </label>
        {(fromDate || toDate) && (
          <button onClick={() => { setFromDate(''); setToDate(''); }}>Clear dates</button>
        )}
      </div>

      <LoadingOrError loading={loading && !data} error={error} />

      {data && (
        <div className="table-shell">
          <div className="table-scroll" style={{ maxHeight: 'calc(100vh - 340px)' }}>
            <table>
              <thead>
                <tr>
                  {data.columns.map((c) => (
                    <th key={c.key}>{c.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.rows.map((row, rIdx) => (
                  <tr key={rIdx}>
                    {data.columns.map((c) => (
                      <td key={c.key}>
                        {row[c.key] === null || row[c.key] === undefined || row[c.key] === ''
                          ? '—'
                          : String(row[c.key])}
                      </td>
                    ))}
                  </tr>
                ))}
                {data.rows.length === 0 && (
                  <tr>
                    <td colSpan={Math.max(1, data.columns.length)} className="muted">
                      No report rows returned for this selection.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="table-pager-bar">
            <span className="muted small">Showing {data.rows.length} record(s) · Report: {data.type}</span>
          </div>
        </div>
      )}
    </>
  );
}
