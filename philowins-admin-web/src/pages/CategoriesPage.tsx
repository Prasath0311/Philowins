import { useCallback, useEffect, useState } from 'react';
import { api, type AdminCategoriesOverview } from '../api';
import { LoadingOrError, RequirementNotice } from '../components/ui';

type CatTab = 'live_groups' | 'taxonomy' | 'attributes';

export function CategoriesPage() {
  const [data, setData] = useState<AdminCategoriesOverview | null>(null);
  const [tab, setTab] = useState<CatTab>('live_groups');
  const [segmentFilter, setSegmentFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await api.categories());
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const q = search.trim().toLowerCase();
  const filteredGroups = (data?.skuGroups || []).filter((g) => {
    if (segmentFilter !== 'all' && g.segment !== segmentFilter) return false;
    if (!q) return true;
    return (
      g.categoryName.toLowerCase().includes(q) ||
      g.productName.toLowerCase().includes(q) ||
      g.segment.toLowerCase().includes(q)
    );
  });

  return (
    <>
      <div className="page-head">
        <div>
          <h2>Category Management</h2>
          <div className="muted small">
            Marketplace catalog structure across Women, Men, Girls, Boys & Electronics + attribute lookup tables.
          </div>
        </div>
        <button onClick={() => void load()} disabled={loading}>
          {loading ? 'Loading…' : 'Refresh'}
        </button>
      </div>

      <LoadingOrError loading={loading && !data} error={error} />

      {data && (
        <>
          <RequirementNotice
            tone="info"
            title="Category Read-Only Protection"
            body={data.writeNote}
          />

          <div className="grid">
            {data.segmentSummary.map((s) => (
              <div className="card kpi tone-info" key={s.segment}>
                <div className="kpi-label" style={{ textTransform: 'uppercase' }}>{s.segment}</div>
                <div className="kpi-value">{s.activeSkus} / {s.totalSkus} SKUs</div>
                <div className="muted small">
                  {s.distinctProductCategories} live groups · {s.configuredTaxonomyCount} lookup tags · {s.totalStock} stock units
                </div>
              </div>
            ))}
          </div>

          <div className="tabs">
            <button className={tab === 'live_groups' ? 'active' : ''} onClick={() => setTab('live_groups')}>
              Live SKU Category Groups ({data.skuGroups.length})
            </button>
            <button className={tab === 'taxonomy' ? 'active' : ''} onClick={() => setTab('taxonomy')}>
              Catalog Directory
            </button>
            <button className={tab === 'attributes' ? 'active' : ''} onClick={() => setTab('attributes')}>
              Catalog Attributes ({data.attributeTables.length})
            </button>
          </div>

          {tab === 'live_groups' && (
            <>
              <div className="filter-bar">
                <label className="filter-field grow">
                  <span>Filter Categories</span>
                  <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search category or product group…" />
                </label>
                <label className="filter-field">
                  <span>Segment</span>
                  <select value={segmentFilter} onChange={(e) => setSegmentFilter(e.target.value)}>
                    <option value="all">All Segments</option>
                    <option value="womens">Womens</option>
                    <option value="mens">Mens</option>
                    <option value="girls">Girls</option>
                    <option value="boys">Boys</option>
                    <option value="electronics">Electronics</option>
                  </select>
                </label>
              </div>
              <div className="card">
                <table>
                  <thead>
                    <tr>
                      <th>Segment</th>
                      <th>Category</th>
                      <th>Subcategory / Product Group</th>
                      <th className="num">Total SKUs</th>
                      <th className="num">Active SKUs</th>
                      <th className="num">Inactive</th>
                      <th className="num">Out of Stock</th>
                      <th className="num">Total Stock Units</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredGroups.map((g, idx) => (
                      <tr key={`${g.segment}-${g.categoryName}-${g.productName}-${idx}`}>
                        <td style={{ textTransform: 'capitalize', fontWeight: 600 }}>{g.segment}</td>
                        <td>{g.categoryName}</td>
                        <td><b>{g.productName}</b>{g.productType ? <span className="muted small"> · {g.productType}</span> : null}</td>
                        <td className="num">{g.totalSkus}</td>
                        <td className="num"><b>{g.activeSkus}</b></td>
                        <td className="num">{g.inactiveSkus}</td>
                        <td className="num">{g.outOfStockSkus}</td>
                        <td className="num">{g.totalStock}</td>
                      </tr>
                    ))}
                    {filteredGroups.length === 0 && (
                      <tr><td colSpan={8} className="muted">No matching categories.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {tab === 'taxonomy' && (
            <div className="grid-2">
              {Object.entries(data.taxonomyBySegment).map(([seg, items]) => (
                <div className="card" key={seg}>
                  <h3 style={{ textTransform: 'capitalize' }}>{seg} ({items.length})</h3>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {items.map((t) => (
                      <span className="chip muted" key={`${seg}-${t.id}`}>{t.name}</span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'attributes' && (
            <div className="card">
              <h3>Catalog Attributes & Search Filters</h3>
              <table>
                <thead>
                  <tr>
                    <th>Attribute Group</th>
                    <th className="num">Options Count</th>
                  </tr>
                </thead>
                <tbody>
                  {data.attributeTables.map((a) => (
                    <tr key={a.name}>
                      <td><b>{a.name}</b></td>
                      <td className="num"><b>{a.count}</b></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </>
  );
}
