import { useCallback, useEffect, useState } from 'react';
import {
  api,
  type AdminProduct,
  type AdminProductDetail,
  type AdminRatingRow,
  type ProductSegment,
} from '../api';
import { Drawer, fmtDate, inr, KpiCard, LoadingOrError, RequirementNotice, SellerSelect, StatusBadge, TableFrame } from '../components/ui';

type ProductTab = 'all' | 'pending_approval' | 'rejected' | 'out_of_stock' | 'inactive' | 'ratings';
type ApprovalFilter = 'all' | 'pending' | 'approved' | 'rejected' | 'suspended';

export function ProductsPage({
  initialSearch = '',
  initialTab = 'all',
}: {
  initialSearch?: string;
  initialTab?: ProductTab;
}) {
  const [tab, setTab] = useState<ProductTab>(initialTab);
  const [segment, setSegment] = useState<ProductSegment>('all');
  const [approvalFilter, setApprovalFilter] = useState<ApprovalFilter>('all');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [search, setSearch] = useState(initialSearch);
  const [sortBy, setSortBy] = useState('newest');
  const [pageIndex, setPageIndex] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [data, setData] = useState<{
    totalRecords: number;
    approvalTableSupported?: boolean;
    approvalSummary?: { pending: number; approvedTracked: number; rejected: number; suspended: number };
    items: AdminProduct[];
  } | null>(null);
  const [ratings, setRatings] = useState<{ totalRecords: number; items: AdminRatingRow[] } | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [inspectId, setInspectId] = useState<string | null>(null);
  const [inspectDetail, setInspectDetail] = useState<AdminProductDetail | null>(null);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');

  useEffect(() => {
    if (initialSearch) {
      setSearch(initialSearch);
      setPageIndex(1);
    }
  }, [initialSearch]);

  useEffect(() => {
    setTab(initialTab);
    setPageIndex(1);
  }, [initialTab]);

  const effectiveApprovalFilter: ApprovalFilter =
    tab === 'pending_approval'
      ? 'pending'
      : tab === 'rejected'
        ? 'rejected'
        : tab === 'all'
          ? approvalFilter
          : 'all';

  const load = useCallback(async () => {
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
            approvalStatus: effectiveApprovalFilter,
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
  }, [tab, segment, effectiveApprovalFilter, ownerEmail, search, sortBy, pageIndex, pageSize]);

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
      window.dispatchEvent(new Event('philowins:refresh-badges'));
      if (inspectId === p.categoryId) {
        setInspectDetail(await api.productDetail(p.categoryId));
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  const handleApproveProduct = async (categoryId: string) => {
    setBusyId(categoryId);
    setError(null);
    setNotice(null);
    try {
      const res = await api.productApprove(categoryId);
      setNotice(res.effect);
      setRejectOpen(false);
      setRejectReason('');
      await load();
      window.dispatchEvent(new Event('philowins:refresh-badges'));
      if (inspectId === categoryId) {
        setInspectDetail(await api.productDetail(categoryId));
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmRejectProduct = async (categoryId: string) => {
    const reason = rejectReason.trim();
    if (reason.length < 3) {
      setError('Please enter a clear rejection reason (at least 3 characters).');
      return;
    }
    setBusyId(categoryId);
    setError(null);
    setNotice(null);
    try {
      const res = await api.productReject(categoryId, reason);
      setNotice(res.effect);
      setRejectOpen(false);
      setRejectReason('');
      await load();
      window.dispatchEvent(new Event('philowins:refresh-badges'));
      if (inspectId === categoryId) {
        setInspectDetail(await api.productDetail(categoryId));
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  const handleSuspendProduct = async (categoryId: string) => {
    const note = window.prompt('Optional suspension note (visible to seller):', '') ?? '';
    setBusyId(categoryId);
    setError(null);
    setNotice(null);
    try {
      const res = await api.productUpdateApproval(categoryId, 'Suspended', note.trim() || null);
      setNotice(res.effect);
      setRejectOpen(false);
      await load();
      window.dispatchEvent(new Event('philowins:refresh-badges'));
      if (inspectId === categoryId) {
        setInspectDetail(await api.productDetail(categoryId));
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  const openInspect = async (categoryId: string, openReject = false) => {
    setInspectId(categoryId);
    setInspectDetail(null);
    setRejectOpen(openReject);
    setRejectReason('');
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
          <h2>Product Management & Approvals</h2>
          <div className="muted small">
            Review new seller product submissions, monitor inventory across Women, Men, Girls, Boys & Electronics, and control storefront visibility.
          </div>
        </div>
        <button
          onClick={() => {
            void load();
            window.dispatchEvent(new Event('philowins:refresh-badges'));
          }}
          disabled={loading}
        >
          {loading ? 'Loading…' : 'Refresh'}
        </button>
      </div>

      {data && tab !== 'ratings' && (
        <div className="grid">
          <KpiCard
            label="Matching Products"
            value={String(data.totalRecords)}
            sub={`Current view (${tab.replace('_', ' ')})`}
            onClick={() => {
              setTab('all');
              setApprovalFilter('all');
              setPageIndex(1);
            }}
          />
          <KpiCard
            label="Pending Product Approvals"
            value={
              data.approvalTableSupported !== false
                ? String(data.approvalSummary?.pending ?? 0)
                : 'Not Enabled'
            }
            sub={
              data.approvalTableSupported !== false
                ? (data.approvalSummary?.pending ?? 0) > 0
                  ? 'New & resubmitted listings awaiting review'
                  : 'All submitted product listings reviewed'
                : 'Pre-approval workflow awaiting setup'
            }
            tone={
              data.approvalTableSupported === false
                ? 'default'
                : (data.approvalSummary?.pending ?? 0) > 0
                  ? 'warn'
                  : 'good'
            }
            pendingTag={data.approvalTableSupported === false ? 'Setup' : undefined}
            onClick={() => {
              setTab('pending_approval');
              setPageIndex(1);
            }}
          />
          <KpiCard
            label="Approved (Reviewed)"
            value={
              data.approvalTableSupported !== false
                ? String(data.approvalSummary?.approvedTracked ?? 0)
                : 'Direct Live'
            }
            sub={
              data.approvalTableSupported !== false
                ? 'Newly approved listings published to store'
                : 'Existing catalog publishes directly'
            }
            tone="good"
            onClick={() => {
              setTab('all');
              setApprovalFilter('approved');
              setPageIndex(1);
            }}
          />
          <KpiCard
            label="Rejected / Suspended"
            value={
              data.approvalTableSupported !== false
                ? String((data.approvalSummary?.rejected ?? 0) + (data.approvalSummary?.suspended ?? 0))
                : '—'
            }
            sub={
              data.approvalTableSupported !== false
                ? `${data.approvalSummary?.rejected ?? 0} rejected · ${data.approvalSummary?.suspended ?? 0} suspended`
                : 'Hidden until pre-approval enabled'
            }
            tone={
              ((data.approvalSummary?.rejected ?? 0) + (data.approvalSummary?.suspended ?? 0)) > 0
                ? 'bad'
                : 'default'
            }
            onClick={() => {
              setTab('rejected');
              setPageIndex(1);
            }}
          />
        </div>
      )}

      <div className="tabs">
        {(
          [
            ['all', 'All Products'],
            [
              'pending_approval',
              data?.approvalSummary?.pending
                ? `Pending Approval (${data.approvalSummary.pending})`
                : 'Pending Approval',
            ],
            [
              'rejected',
              data?.approvalSummary?.rejected
                ? `Rejected (${data.approvalSummary.rejected})`
                : 'Rejected',
            ],
            ['out_of_stock', 'Out of Stock'],
            ['inactive', 'Inactive / Deactivated'],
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

      {(tab === 'pending_approval' || tab === 'rejected') && data && data.approvalTableSupported === false ? (
        <div className="card">
          <h3>Product Pre-Approval Queue</h3>
          <RequirementNotice
            title="Product Pre-Approval Queue Not Yet Active"
            body="Marketplace product pre-approval tracking is not yet enabled in the connected database. Until enabled, existing products use Active / Inactive controls under All Products."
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
            {tab === 'all' && (
              <label className="filter-field">
                <span>Approval Status</span>
                <select
                  value={approvalFilter}
                  onChange={(e) => {
                    setApprovalFilter(e.target.value as ApprovalFilter);
                    setPageIndex(1);
                  }}
                >
                  <option value="all">All Approval States</option>
                  <option value="pending">Pending Approval</option>
                  <option value="approved">Approved</option>
                  <option value="rejected">Rejected</option>
                  <option value="suspended">Suspended</option>
                </select>
              </label>
            )}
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
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          <StatusBadge value={p.isActive || 'Unknown'} />
                          {p.approvalTableSupported && p.approvalStatus && (p.approvalStatus !== 'Approved' || p.submissionType !== 'Legacy') && (
                            <StatusBadge value={p.approvalStatus} />
                          )}
                        </div>
                        {p.approvalStatus === 'Rejected' && p.rejectionReason && (
                          <div className="muted small" style={{ color: '#991b1b', marginTop: 4 }}>
                            {p.rejectionReason}
                          </div>
                        )}
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          <button onClick={() => void openInspect(p.categoryId)}>View</button>
                          {p.approvalTableSupported && p.approvalStatus !== 'Approved' ? (
                            <>
                              <button
                                className="success"
                                disabled={busyId === p.categoryId}
                                onClick={() => void handleApproveProduct(p.categoryId)}
                              >
                                {busyId === p.categoryId ? '…' : 'Approve'}
                              </button>
                              {p.approvalStatus !== 'Rejected' && (
                                <button
                                  className="danger"
                                  disabled={busyId === p.categoryId}
                                  onClick={() => void openInspect(p.categoryId, true)}
                                >
                                  Reject
                                </button>
                              )}
                            </>
                          ) : (
                            <button
                              className={p.isActive === 'Yes' ? 'danger' : 'success'}
                              disabled={busyId === p.categoryId}
                              onClick={() => void toggleProduct(p)}
                            >
                              {busyId === p.categoryId ? '…' : p.isActive === 'Yes' ? 'Deactivate' : 'Activate'}
                            </button>
                          )}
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
              {inspectDetail.approvalTableSupported && (
                <div className="card" style={{ marginBottom: 14 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <div>
                      <h3 style={{ margin: 0 }}>Admin Product Moderation</h3>
                      <div className="muted small" style={{ marginTop: 2 }}>
                        Submission: {inspectDetail.submissionType || 'Legacy'}
                        {inspectDetail.submittedDate ? ` · Submitted ${fmtDate(inspectDetail.submittedDate)}` : ''}
                        {inspectDetail.reviewedDate ? ` · Reviewed ${fmtDate(inspectDetail.reviewedDate)}` : ''}
                        {inspectDetail.reviewedBy ? ` by ${inspectDetail.reviewedBy}` : ''}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <StatusBadge value={inspectDetail.approvalStatus || 'Approved'} />
                      <StatusBadge value={inspectDetail.isActive || 'Unknown'} />
                    </div>
                  </div>

                  {inspectDetail.rejectionReason && (
                    <div
                      className="errbox"
                      style={{ marginTop: 10, marginBottom: 0, background: '#fef2f2', color: '#991b1b', padding: 10, borderRadius: 8 }}
                    >
                      <b>Reason:</b> {inspectDetail.rejectionReason}
                    </div>
                  )}

                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
                    {inspectDetail.approvalStatus !== 'Approved' && (
                      <button
                        className="success"
                        disabled={busyId === inspectDetail.categoryId}
                        onClick={() => void handleApproveProduct(inspectDetail.categoryId)}
                      >
                        {busyId === inspectDetail.categoryId ? 'Updating…' : 'Approve & Publish Live'}
                      </button>
                    )}
                    {inspectDetail.approvalStatus !== 'Rejected' && (
                      <button
                        className="danger"
                        disabled={busyId === inspectDetail.categoryId}
                        onClick={() => setRejectOpen((o) => !o)}
                      >
                        Reject with Reason
                      </button>
                    )}
                    {inspectDetail.approvalStatus === 'Approved' && (
                      <button
                        className="danger"
                        disabled={busyId === inspectDetail.categoryId}
                        onClick={() => void handleSuspendProduct(inspectDetail.categoryId)}
                      >
                        Suspend Product
                      </button>
                    )}
                  </div>

                  {rejectOpen && (
                    <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
                      <label className="filter-field">
                        <span>Rejection Reason (visible to seller)</span>
                        <input
                          value={rejectReason}
                          onChange={(e) => setRejectReason(e.target.value)}
                          placeholder="e.g., Clear product photos or MRP correction needed"
                          maxLength={500}
                        />
                      </label>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button
                          className="danger"
                          disabled={busyId === inspectDetail.categoryId}
                          onClick={() => void handleConfirmRejectProduct(inspectDetail.categoryId)}
                        >
                          Confirm Reject
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setRejectOpen(false);
                            setRejectReason('');
                          }}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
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
