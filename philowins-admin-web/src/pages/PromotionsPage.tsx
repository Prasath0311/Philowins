import { useCallback, useEffect, useState } from 'react';
import { api, type AdminPromotionsData } from '../api';
import { inr, LoadingOrError, RequirementNotice } from '../components/ui';

export function PromotionsPage() {
  const [data, setData] = useState<AdminPromotionsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await api.promotions());
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <>
      <div className="page-head">
        <div>
          <h2>Offers & Promotions</h2>
          <div className="muted small">
            Active storefront banners, promotional strips, and discounted catalog offers.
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
            title="Storefront Promotions Overview"
            body={data.missingTablesNote}
          />

          <div className="grid-2">
            <div className="card">
              <h3>Active Homepage Hero Slides ({data.heroSlides.length})</h3>
              <table>
                <thead>
                  <tr>
                    <th>Headline</th>
                    <th>Target</th>
                    <th>CTA</th>
                  </tr>
                </thead>
                <tbody>
                  {data.heroSlides.map((h) => (
                    <tr key={h.id}>
                      <td>
                        <b>{h.title}</b>
                        <div className="muted small">{h.subtitle}</div>
                      </td>
                      <td><span className="chip info">{h.targetSegment}</span></td>
                      <td className="small">{h.ctaLabel}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="card">
              <h3>Promotional Strips & Featured Categories</h3>
              <table style={{ marginBottom: 14 }}>
                <thead>
                  <tr>
                    <th>Promo Strip</th>
                    <th>Highlight</th>
                    <th>Target</th>
                  </tr>
                </thead>
                <tbody>
                  {data.promoStrips.map((p) => (
                    <tr key={p.id}>
                      <td><b>{p.title}</b></td>
                      <td><span className="chip warn">{p.highlight}</span></td>
                      <td><span className="chip info">{p.targetSegment}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {data.quickCategories.map((qc) => (
                  <span className="chip muted" key={qc.id}>{qc.label}</span>
                ))}
              </div>
            </div>
          </div>

          <div className="card">
            <h3>Live Discounted Catalog SKUs ({data.discountedProducts.length})</h3>
            <table>
              <thead>
                <tr>
                  <th>Image</th>
                  <th>SKU & Product</th>
                  <th>Segment</th>
                  <th>Seller</th>
                  <th className="num">MRP</th>
                  <th className="num">Discount %</th>
                  <th className="num">Final Price</th>
                  <th className="num">Stock</th>
                </tr>
              </thead>
              <tbody>
                {data.discountedProducts.map((p) => (
                  <tr key={`${p.segment}-${p.categoryId}`}>
                    <td>{p.imageUrl && <img className="thumb" src={p.imageUrl} alt="" loading="lazy" />}</td>
                    <td>
                      <b>{p.productName}</b>
                      <div className="muted small mono">{p.categoryId} · {p.brandName || 'No brand'}</div>
                    </td>
                    <td style={{ textTransform: 'capitalize' }}>{p.segment}</td>
                    <td className="small">{p.ownerEmail}</td>
                    <td className="num">{inr(p.price)}</td>
                    <td className="num"><span className="chip good">{p.discount}% OFF</span></td>
                    <td className="num"><b>{inr(p.finalPrice)}</b></td>
                    <td className="num">{p.totalStock}</td>
                  </tr>
                ))}
                {data.discountedProducts.length === 0 && (
                  <tr><td colSpan={8} className="muted">No active discounted SKUs found.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}
