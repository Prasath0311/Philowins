import { useCallback, useEffect, useState } from 'react';
import {
  api,
  type AdminProduct,
  type AdminProductDetail,
  type AdminRatingRow,
  type ProductSegment,
} from '../api';
import { Drawer, fmtDate, inr, LoadingOrError, RequirementNotice, SellerSelect, StatusBadge, TableFrame } from '../components/ui';

type ProductTab = 'all' | 'out_of_stock' | 'inactive' | 'pending_approval' | 'ratings';

export function ProductsPage({ initialSearch = '' }: { initialSearch?: string }) {
  const [tab, setTab] = useState<ProductTab>('all');
  const [segment, setSegment] = useState<ProductSegment>('all');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [search, setSearch] = useState(initialSearch);
  const [sortBy, setSortBy] = useState('newest');
  const [pageIndex, setPageIndex] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [data, setData] = useState<{ totalRecords: number; items: AdminProduct[] } | null>(null);
  const [ratings, setRatings] = useState<{ totalRecords: number; items: AdminRatingRow[] } | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [inspectId, setInspectId] = useState<string | null>(null);
  const [inspectDetail, setInspectDetail] = useState<AdminProductDetail | null>(null);

  useEffect(() => {
    if (initialSearch) {
      setSearch(initialSearch);
      setPageIndex(1);
    }
  }, [initialSearch]);

  const load = useCallback(async () => {
    if (tab === 'pending_approval') {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      if (tab === 'ratings') {
        setRatings(
          await api.ratings({
            search: search.trim() || undefined,
            pageIndex,
            pageSize,
          })
        );
      } else {
        setData(
          await api.products({
            segment,
            status: tab === 'inactive' ? 'inactive' : 'all',
            stockStatus: tab === 'out_of_stock' ? 'out_of_stock' : 'all',
            ownerEmail: ownerEmail.trim() || undefined,
            search: search.trim() || undefined,
            sortBy,
            pageIndex,
            pageSize,
          })
        );
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [tab, segment, ownerEmail, search, sortBy, pageIndex, pageSize]);

  useEffect(() => {
    void load();
  }, [load]);

  const toggleProduct = async (p: AdminProduct) => {
    const nextState = p.isActive === 'Yes' ? 'No' : 'Yes';
    setBusyId(p.categoryId);
    setError(null);
    setNotice(null);
    try {
      await api.productUpdateStatus(p.categoryId, nextState);
      setNotice(`Product ${p.categoryId} (${p.productName}) marked ${nextState === 'Yes' ? 'Active' : 'Inactive'}.`);
      await load();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  const openInspect = async (categoryId: string) => {
    setInspectId(categoryId);
    setInspectDetail(null);
    try {
      setInspectDetail(await api.productDetail(categoryId));
    } catch (err) {
      setError((err as Error).message);
      setInspectId(null);
    }
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h2>Product Management</h2>
          <div className="muted small">
            Marketplace-wide product monitor across Women, Men, Girls, Boys & Electronics (all sellers).
          </div>
        </div>
        <button onClick={() => void load()} disabled={loading}>
          {loading ? 'Loading…' : 'Refresh'}
        </button>
      </div>

      <div className="tabs">
        {(
          [
            ['all', 'All Products'],
            ['out_of_stock', 'Out of Stock'],
            ['inactive', 'Inactive / Deactivated'],
            ['pending_approval', 'Pending Approval'],
            ['ratings', 'Customer Ratings'],
          ] as Array<[ProductTab, string]>
        ).map(([k, label]) => (
          <button
            key={k}
            className={tab === k ? 'active' : ''}
            onClick={() => {
              setTab(k);
              setPageIndex(1);
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {notice && <div className="okbox">{notice}</div>}
      <LoadingOrError loading={false} error={error} />

      {tab === 'pending_approval' ? (
        <div className="card">
          <h3>Product Pre-Approval Queue</h3>
          <RequirementNotice
            title="Direct Publishing Active"
            body="Seller listings currently publish with Active / Inactive visibility controls. Formal Draft, Pending Approval, and Rejection workflows will appear here when pre-approval moderation is enabled. You can activate or deactivate any listing right now from All Products."
          />
        </div>
      ) : tab === 'ratings' ? (
        <>
          <div className="filter-bar">
            <label className="filter-field grow">
              <span>Search Customer Reviews (Product ID, Comment, Reviewer Email)</span>
              <input
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPageIndex(1); }}
                placeholder="Search SKU ID, keyword or reviewer…"
              />
            </label>
          </div>
          {loading && !ratings ? (
            <LoadingOrError loading={true} />
          ) : ratings ? (
            <TableFrame
              pageIndex={pageIndex}
              pageSize={pageSize}
              totalRecords={ratings.totalRecords}
              onPageChange={setPageIndex}
              onPageSizeChange={(sz) => { setPageSize(sz); setPageIndex(1); }}
              loading={loading}
            >
              <table>
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Product ID</th>
                    <th>Rating</th>
                    <th>Review</th>
                    <th>Customer Email</th>
                    <th>Created Date</th>
                  </tr>
                </thead>
                <tbody>
                  {ratings.items.map((r) => (
                    <tr key={r.id}>
                      <td className="mono">#{r.id}</td>
                      <td className="mono">{r.productId}</td>
                      <td><b>{'★'.repeat(Math.max(1, Math.min(5, r.ratingValue)))}</b> ({r.ratingValue})</td>
                      <td>{r.reviewMessage || '—'}</td>
                      <td className="small">{r.reviewerEmail || '—'}</td>
                      <td className="small">{fmtDate(r.createdDate)}</td>
                    </tr>
                  ))}
                  {ratings.items.length === 0 && <tr><td colSpan={6} className="muted">No ratings match this search.</td></tr>}
                </tbody>
              </table>
            </TableFrame>
          ) : null}
        </>
      ) : (
        <>
          <div className="filter-bar">
            <label className="filter-field grow">
              <span>Search (SKU, Product Name, Brand, Seller, Color)</span>
              <input
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPageIndex(1); }}
                placeholder="Search SKU ID, title, brand, seller email…"
              />
            </label>
            <label className="filter-field">
              <span>Segment</span>
              <select value={segment} onChange={(e) => { setSegment(e.target.value as ProductSegment); setPageIndex(1); }}>
                <option value="all">All Segments</option>
                <option value="womens">Womens</option>
                <option value="mens">Mens</option>
                <option value="girls">Girls (Kids F)</option>
                <option value="boys">Boys (Kids M)</option>
                <option value="electronics">Electronics</option>
              </select>
            </label>
            <SellerSelect
              value={ownerEmail}
              onChange={(val) => {
                setOwnerEmail(val);
                setPageIndex(1);
              }}
            />
            <label className="filter-field">
              <span>Sort By</span>
              <select value={sortBy} onChange={(e) => { setSortBy(e.target.value); setPageIndex(1); }}>
                <option value="newest">Newest</option>
                <option value="oldest">Oldest</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="stock_asc">Stock: Low to High</option>
                <option value="stock_desc">Stock: High to Low</option>
                <option value="name_asc">Name A–Z</option>
              </select>
            </label>
          </div>

          {loading && !data ? (
            <LoadingOrError loading={true} />
          ) : data ? (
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
                    <th>Image</th>
                    <th>Product ID & Info</th>
                    <th>Seller</th>
                    <th>Category</th>
                    <th className="num">Price</th>
                    <th className="num">Stock</th>
                    <th className="num">Rating</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((p) => (
                    <tr key={`${p.segment}-${p.categoryId}`}>
                      <td>{p.imageUrl && <img className="thumb" src={p.imageUrl} alt="" loading="lazy" />}</td>
                      <td>
                        <b>{p.productName}</b>
                        <div className="muted small mono">
                          {p.categoryId} · {p.segment}
                        </div>
                        <div className="muted small">{p.brandName || 'No brand'} · Added {p.dateAdded || '—'}</div>
                      </td>
                      <td>
                        <b>{p.ownerName || p.ownerEmail}</b>
                        <div className="muted small">{p.ownerEmail}</div>
                      </td>
                      <td>{p.categoryName || p.categoryType}</td>
                      <td className="num">
                        <b>{inr(p.finalPrice)}</b>
                        {p.discount > 0 && <div className="muted small">MRP {inr(p.price)} ({p.discount}% off)</div>}
                      </td>
                      <td className="num">
                        <b>{p.totalStock}</b>
                        {p.totalStock <= 0 && <div className="chip bad">Out of Stock</div>}
                      </td>
                      <td className="num">
                        {p.reviewCount > 0 ? `${p.rating}★ (${p.reviewCount})` : '—'}
                      </td>
                      <td>
                        <StatusBadge value={p.isActive || 'Unknown'} />
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button onClick={() => void openInspect(p.categoryId)}>View</button>
                          <button
                            className={p.isActive === 'Yes' ? 'danger' : 'success'}
                            disabled={busyId === p.categoryId}
                            onClick={() => void toggleProduct(p)}
                          >
                            {busyId === p.categoryId ? '…' : p.isActive === 'Yes' ? 'Deactivate' : 'Activate'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {data.items.length === 0 && (
                    <tr><td colSpan={9} className="muted">No products match this filter.</td></tr>
                  )}
                </tbody>
              </table>
            </TableFrame>
          ) : null}
        </>
      )}

      {inspectId && (
        <Drawer
          title={inspectDetail?.productName || inspectId}
          subtitle={`${inspectId}${inspectDetail ? ` · Owned by ${inspectDetail.ownerEmail}` : ''}`}
          onClose={() => setInspectId(null)}
        >
          {!inspectDetail ? (
            <LoadingOrError loading={true} />
          ) : (
            <>
              {inspectDetail.imageSlots.length > 0 && (
                <div className="gallery-row">
                  {inspectDetail.imageSlots.map((img) => (
                    <img key={img.slot} className="gallery-img" src={img.imageUrl} alt={`Slot ${img.slot}`} />
                  ))}
                </div>
              )}
              <div className="kv-grid">
                <div className="kv-item"><span>Category ID</span><b>{inspectDetail.categoryId}</b></div>
                <div className="kv-item"><span>Segment</span><b>{inspectDetail.segment}</b></div>
                <div className="kv-item"><span>Owner Email</span><b>{inspectDetail.ownerEmail}</b></div>
                <div className="kv-item"><span>Brand</span><b>{inspectDetail.brandName || '—'}</b></div>
                <div className="kv-item"><span>Category</span><b>{inspectDetail.categoryName || '—'}</b></div>
                <div className="kv-item"><span>Price / Final</span><b>{inr(inspectDetail.price)} / {inr(inspectDetail.finalPrice)} ({inspectDetail.discount}%)</b></div>
                <div className="kv-item"><span>Stock</span><b>{inspectDetail.totalStock}</b></div>
                <div className="kv-item"><span>IsActive / Available</span><b>{inspectDetail.isActive} / {inspectDetail.isAvailable}</b></div>
                <div className="kv-item"><span>Rating</span><b>{inspectDetail.rating}★ ({inspectDetail.reviewCount} reviews)</b></div>
                <div className="kv-item"><span>Color</span><b>{inspectDetail.color || '—'}</b></div>
                {inspectDetail.material && <div className="kv-item"><span>Material</span><b>{inspectDetail.material}</b></div>}
                {inspectDetail.modelNumber && <div className="kv-item"><span>Model #</span><b>{inspectDetail.modelNumber}</b></div>}
                {inspectDetail.warrantyDescription && <div className="kv-item"><span>Warranty</span><b>{inspectDetail.warrantyDescription}</b></div>}
              </div>
              {inspectDetail.description && (
                <div className="card">
                  <h3>Description</h3>
                  <p style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{inspectDetail.description}</p>
                </div>
              )}
            </>
          )}
        </Drawer>
      )}
    </>
  );
}
