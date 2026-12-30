import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  api,
  type AdminProduct,
  type AdminSellerDetail,
  type AdminSellerRow,
  type OrderFilter,
  type OrderLine,
  type ProductSegment,
} from '../api';
import {
  fmtDate,
  formatPaymentMode,
  inr,
  KpiCard,
  LoadingOrError,
  RequirementNotice,
  SellerAvatar,
  StatusBadge,
  TableFrame,
} from '../components/ui';
import { getSellerProfilePath, MODULE_PATHS } from '../routes';

type SellerStatusFilter =
  | 'all'
  | 'active'
  | 'inactive'
  | 'pending_approval'
  | 'approved'
  | 'rejected'
  | 'not_submitted'
  | 'suspended';

type DetailTab = 'overview' | 'products' | 'orders' | 'earnings' | 'payments' | 'documents' | 'activity';

function maskAccountNumber(acc?: string | null): string {
  const clean = String(acc || '').trim();
  if (!clean) return '—';
  if (clean.length <= 4) return clean;
  return `${'*'.repeat(Math.min(8, clean.length - 4))}${clean.slice(-4)}`;
}

export function SellersPage() {
  const { email: routeEmailParam } = useParams<{ email?: string }>();
  const navigate = useNavigate();
  const selectedEmail = routeEmailParam ? decodeURIComponent(routeEmailParam) : null;

  const [statusFilter, setStatusFilter] = useState<SellerStatusFilter>('all');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const [pageIndex, setPageIndex] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [data, setData] = useState<{
    totalRecords: number;
    summary: {
      total: number;
      active: number;
      inactive: number;
      pendingApprovals: number | null;
      approvedCount?: number | null;
      rejectedCount?: number | null;
      notSubmittedCount?: number | null;
      suspendedCount?: number | null;
      businessTableSupported?: boolean;
    };
    items: AdminSellerRow[];
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyEmail, setBusyEmail] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadList = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.sellers({
        status: statusFilter,
        search: search.trim() || undefined,
        sortBy,
        pageIndex,
        pageSize,
      });
      setData(res);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search, sortBy, pageIndex, pageSize]);

  useEffect(() => {
    if (!selectedEmail) void loadList();
  }, [selectedEmail, loadList]);

  const handleQuickApprove = async (seller: AdminSellerRow) => {
    if (!window.confirm(`Approve Business Registration for ${seller.businessName || seller.email}?`)) {
      return;
    }
    setBusyEmail(seller.email);
    setError(null);
    setNotice(null);
    try {
      const res = await api.sellerApproveKyc(seller.email);
      setNotice(res.effect);
      await loadList();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusyEmail(null);
    }
  };

  if (selectedEmail) {
    return (
      <SellerProfileView
        email={selectedEmail}
        onBack={() => {
          navigate(MODULE_PATHS.sellers);
        }}
      />
    );
  }

  const pendingCount = data?.summary.pendingApprovals;

  return (
    <>
      <div className="page-head">
        <div>
          <h2>Seller Management & Approvals</h2>
          <div className="muted small">
            Monitor seller accounts, review Business Registration & Bank KYC submissions, and control store access.
          </div>
        </div>
        <button onClick={() => void loadList()} disabled={loading}>
          {loading ? 'Refreshing…' : 'Refresh'}
        </button>
      </div>

      {data && (
        <div className="grid">
          <KpiCard
            label="Total Registered Sellers"
            value={String(data.summary.total)}
            onClick={() => {
              setStatusFilter('all');
              setPageIndex(1);
            }}
          />
          <KpiCard
            label="Active Login Accounts"
            value={String(data.summary.active)}
            tone="good"
            onClick={() => {
              setStatusFilter('active');
              setPageIndex(1);
            }}
          />
          <KpiCard
            label="Pending Business Approvals"
            value={pendingCount !== null && pendingCount !== undefined ? String(pendingCount) : 'Not Enabled'}
            sub={
              pendingCount !== null && pendingCount !== undefined
                ? `${data.summary.approvedCount || 0} approved · ${data.summary.rejectedCount || 0} rejected`
                : 'BusinessRegistrationDetails not available in DB'
            }
            tone={pendingCount && pendingCount > 0 ? 'warn' : pendingCount === 0 ? 'good' : 'default'}
            onClick={() => {
              setStatusFilter('pending_approval');
              setPageIndex(1);
            }}
          />
          <KpiCard
            label="Inactive / Deactivated"
            value={String(data.summary.inactive)}
            sub={`${data.summary.notSubmittedCount || 0} awaiting KYC submission`}
            tone="warn"
            onClick={() => {
              setStatusFilter('inactive');
              setPageIndex(1);
            }}
          />
        </div>
      )}

      <div className="tabs">
        <button
          className={statusFilter === 'all' ? 'active' : ''}
          onClick={() => {
            setStatusFilter('all');
            setPageIndex(1);
          }}
        >
          All Sellers
        </button>
        <button
          className={statusFilter === 'pending_approval' ? 'active' : ''}
          onClick={() => {
            setStatusFilter('pending_approval');
            setPageIndex(1);
          }}
        >
          Pending Approvals{pendingCount !== null && pendingCount !== undefined ? ` (${pendingCount})` : ''}
        </button>
        <button
          className={statusFilter === 'approved' ? 'active' : ''}
          onClick={() => {
            setStatusFilter('approved');
            setPageIndex(1);
          }}
        >
          Approved
        </button>
        <button
          className={statusFilter === 'rejected' ? 'active' : ''}
          onClick={() => {
            setStatusFilter('rejected');
            setPageIndex(1);
          }}
        >
          Rejected
        </button>
        <button
          className={statusFilter === 'inactive' ? 'active' : ''}
          onClick={() => {
            setStatusFilter('inactive');
            setPageIndex(1);
          }}
        >
          Inactive Login
        </button>
      </div>

      <div className="filter-bar">
        <label className="filter-field grow">
          <span>Search Seller (ID, Name, Email, Mobile, Business, PAN, GSTIN)</span>
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPageIndex(1);
            }}
            placeholder="Search e.g. godwin, Philowins, FBHPS2666P…"
          />
        </label>
        <label className="filter-field">
          <span>Status Filter</span>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as SellerStatusFilter);
              setPageIndex(1);
            }}
          >
            <option value="all">All Sellers</option>
            <option value="pending_approval">Pending Business Approval</option>
            <option value="approved">Business Approved</option>
            <option value="rejected">Business Rejected</option>
            <option value="not_submitted">KYC Not Submitted</option>
            <option value="suspended">Business Suspended</option>
            <option value="active">Active Login Only</option>
            <option value="inactive">Inactive Login Only</option>
          </select>
        </label>
        <label className="filter-field">
          <span>Sort By</span>
          <select
            value={sortBy}
            onChange={(e) => {
              setSortBy(e.target.value);
              setPageIndex(1);
            }}
          >
            <option value="newest">Newest Registered</option>
            <option value="oldest">Oldest Registered</option>
            <option value="sales_desc">Highest Paid Sales</option>
            <option value="orders_desc">Most Orders</option>
            <option value="products_desc">Most Active SKUs</option>
            <option value="name_asc">Name A–Z</option>
          </select>
        </label>
      </div>

      {notice && <div className="okbox">{notice}</div>}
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
                <th>ID</th>
                <th>Seller / Contact</th>
                <th>Shop / Business Details</th>
                <th>Registered</th>
                <th>Login & Approval</th>
                <th className="num">Products (Act / Tot)</th>
                <th className="num">Orders</th>
                <th className="num">Paid Gross Sales</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((s) => (
                <tr key={s.id}>
                  <td className="mono">#{s.id}</td>
                  <td>
                    <div className="seller-cell-row">
                      <SellerAvatar src={s.profilePhotoUrl} name={s.userName || s.email} size={38} />
                      <div>
                        <b>{s.userName || '(no username)'}</b>
                        <div className="muted small">{s.email}</div>
                        <div className="muted small">{s.mobile}</div>
                      </div>
                    </div>
                  </td>
                  <td>
                    {s.businessName ? (
                      <>
                        <b>{s.businessName}</b>
                        <div className="muted small">
                          {[s.businessType, s.businessCategory].filter(Boolean).join(' · ') || '—'}
                        </div>
                        <div className="muted small mono">
                          PAN {s.businessPAN || '—'}
                          {s.gstin ? ` · GST ${s.gstin}` : ''}
                        </div>
                      </>
                    ) : (
                      <span className="muted small">Not submitted yet</span>
                    )}
                  </td>
                  <td className="small">{s.registrationDate || '—'}</td>
                  <td>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'flex-start' }}>
                      <StatusBadge value={s.activeStatus} />
                      <StatusBadge value={s.approvalStatus || 'NOT_SUBMITTED'} />
                      {s.approvalStatus === 'Rejected' && s.rejectionReason && (
                        <div className="muted small" style={{ maxWidth: 180 }}>
                          {s.rejectionReason}
                        </div>
                      )}
                    </div>
                  </td>
                  <td className="num">
                    <b>{s.products.active}</b> / {s.products.total}
                    {s.products.outOfStock > 0 && (
                      <div className="muted small">{s.products.outOfStock} OOS</div>
                    )}
                  </td>
                  <td className="num">
                    <b>{s.orders.totalOrders}</b>
                    <div className="muted small">{s.orders.notPackedLines} unpacked</div>
                  </td>
                  <td className="num">
                    <b>{inr(s.orders.paidGrossSales)}</b>
                    {s.orders.legacyActiveGrossSales > 0 && (
                      <div className="muted small">+{inr(s.orders.legacyActiveGrossSales)} legacy</div>
                    )}
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <button
                        className="primary"
                        onClick={() => navigate(getSellerProfilePath(s.email))}
                      >
                        {s.approvalStatus === 'Pending' ? 'Review KYC' : 'Open Profile'}
                      </button>
                      {s.approvalStatus === 'Pending' && (
                        <button
                          className="success"
                          disabled={busyEmail === s.email}
                          onClick={() => void handleQuickApprove(s)}
                        >
                          {busyEmail === s.email ? 'Approving…' : 'Approve'}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {data.items.length === 0 && (
                <tr>
                  <td colSpan={9} className="muted">
                    No sellers match this filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </TableFrame>
      )}
    </>
  );
}

function SellerProfileView({ email, onBack }: { email: string; onBack: () => void }) {
  const [detail, setDetail] = useState<AdminSellerDetail | null>(null);
  const [tab, setTab] = useState<DetailTab>('overview');
  const [loading, setLoading] = useState(true);
  const [busyStatus, setBusyStatus] = useState(false);
  const [busyApproval, setBusyApproval] = useState(false);
  const [rejectFormOpen, setRejectFormOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [showFullAccount, setShowFullAccount] = useState(false);
  const [photoLightboxOpen, setPhotoLightboxOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setDetail(await api.sellerDetail(email));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [email]);

  useEffect(() => {
    setPhotoLightboxOpen(false);
    void load();
  }, [load]);

  const toggleLoginStatus = async () => {
    if (!detail) return;
    const nextStatus = detail.seller.activeStatus === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    if (!window.confirm(`Change login status for ${detail.seller.email} to ${nextStatus}?`)) {
      return;
    }
    setBusyStatus(true);
    setError(null);
    setNotice(null);
    try {
      const res = await api.sellerUpdateStatus(detail.seller.email, nextStatus);
      setNotice(res.effect);
      await load();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusyStatus(false);
    }
  };

  const handleApproveBusiness = async () => {
    if (!detail) return;
    if (
      !window.confirm(
        `Approve Business Registration for ${detail.businessRegistration?.businessName || detail.seller.email}?`
      )
    ) {
      return;
    }
    setBusyApproval(true);
    setError(null);
    setNotice(null);
    try {
      const res = await api.sellerApproveKyc(detail.seller.email);
      setRejectFormOpen(false);
      setRejectReason('');
      setNotice(res.effect);
      await load();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusyApproval(false);
    }
  };

  const handleConfirmReject = async () => {
    if (!detail) return;
    const reason = rejectReason.trim();
    if (reason.length < 3) {
      setError('Enter a clear rejection reason (at least 3 characters).');
      return;
    }
    setBusyApproval(true);
    setError(null);
    setNotice(null);
    try {
      const res = await api.sellerRejectKyc(detail.seller.email, reason);
      setRejectFormOpen(false);
      setRejectReason('');
      setNotice(res.effect);
      await load();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusyApproval(false);
    }
  };

  const handleSuspendBusiness = async () => {
    if (!detail) return;
    const note = window.prompt('Optional suspension note (visible to seller):', '') ?? '';
    setBusyApproval(true);
    setError(null);
    setNotice(null);
    try {
      const res = await api.sellerUpdateApproval(
        detail.seller.email,
        'Suspended',
        note.trim() || null
      );
      setNotice(res.effect);
      await load();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusyApproval(false);
    }
  };

  const biz = detail?.businessRegistration || null;
  const appStatus = detail?.approvalStatus || biz?.approvalStatus || 'NOT_SUBMITTED';

  return (
    <>
      <div className="page-head">
        <div>
          <button onClick={onBack} style={{ marginBottom: 8 }}>
            ← Back to Sellers
          </button>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <SellerAvatar
              src={detail?.seller.profilePhotoUrl}
              name={biz?.businessName || detail?.seller.userName || email}
              size={64}
              onClick={
                detail?.seller.profilePhotoUrl ? () => setPhotoLightboxOpen(true) : undefined
              }
            />
            <div>
              <h2>
                {detail
                  ? `${biz?.businessName || detail.seller.userName || detail.seller.email}`
                  : email}
              </h2>
              <div className="muted small">
                Seller Profile · {email}
                {biz ? ` · Reg #${biz.businessRegistrationId}` : ''}
                {detail?.seller.hasProfilePhoto ? ' · Photo Uploaded' : ''}
              </div>
            </div>
          </div>
        </div>
        {detail && (
          <div className="page-actions">
            <button onClick={() => void load()} disabled={loading}>
              {loading ? 'Refreshing…' : 'Refresh'}
            </button>
            <StatusBadge value={detail.seller.activeStatus} />
            <StatusBadge value={appStatus} />
            {biz && appStatus !== 'Approved' && (
              <button
                className="success"
                disabled={busyApproval}
                onClick={() => void handleApproveBusiness()}
              >
                {busyApproval ? 'Saving…' : 'Approve Business'}
              </button>
            )}
            {biz && (
              <button
                className="danger"
                disabled={busyApproval}
                onClick={() => {
                  setRejectReason(detail.rejectionReason || '');
                  setRejectFormOpen((v) => !v);
                }}
              >
                Reject Business
              </button>
            )}
            {biz && appStatus === 'Approved' && (
              <button
                disabled={busyApproval}
                onClick={() => void handleSuspendBusiness()}
              >
                Suspend Business
              </button>
            )}
            <button
              className={detail.seller.activeStatus === 'ACTIVE' ? 'danger' : 'success'}
              disabled={busyStatus}
              onClick={() => void toggleLoginStatus()}
            >
              {busyStatus
                ? 'Updating…'
                : detail.seller.activeStatus === 'ACTIVE'
                  ? 'Deactivate Login'
                  : 'Activate Login'}
            </button>
          </div>
        )}
      </div>

      {rejectFormOpen && detail && (
        <div className="card" style={{ marginBottom: 14, borderColor: '#fca5a5', background: '#fef2f2' }}>
          <h3 style={{ color: '#991b1b' }}>Reject Business Registration ({detail.seller.email})</h3>
          <div className="small muted" style={{ marginBottom: 8 }}>
            The seller will see this rejection reason on login so they can fix their details and re-submit.
          </div>
          <textarea
            rows={3}
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="e.g. PAN number does not match legal business name or bank IFSC is invalid…"
            style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #f87171', marginBottom: 10 }}
          />
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              className="danger"
              disabled={busyApproval}
              onClick={() => void handleConfirmReject()}
            >
              {busyApproval ? 'Rejecting…' : 'Confirm Reject'}
            </button>
            <button onClick={() => setRejectFormOpen(false)} disabled={busyApproval}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {notice && <div className="okbox">{notice}</div>}
      <LoadingOrError loading={loading && !detail} error={error} />

      {detail && (
        <>
          <div className="tabs">
            {(
              [
                ['overview', 'Overview'],
                ['documents', `Business & Bank KYC${biz ? '' : ' (Missing)'}`],
                ['products', `Products (${detail.products.total})`],
                ['orders', `Orders (${detail.orders.totalOrders})`],
                ['earnings', 'Earnings'],
                ['payments', 'Payments'],
                ['activity', 'Activity History'],
              ] as Array<[DetailTab, string]>
            ).map(([k, label]) => (
              <button key={k} className={tab === k ? 'active' : ''} onClick={() => setTab(k)}>
                {label}
              </button>
            ))}
          </div>

          {tab === 'overview' && (
            <>
              <div className="grid">
                <KpiCard
                  label="Total / Active SKUs"
                  value={`${detail.products.active} / ${detail.products.total}`}
                  sub={`${detail.products.outOfStock} OOS · ${detail.products.lowStock} low stock`}
                />
                <KpiCard
                  label="Total Orders"
                  value={String(detail.orders.totalOrders)}
                  sub={`${detail.orders.paidOrders} PAID · ${detail.orders.pendingOrders} Pending · ${detail.orders.legacyActiveOrders} Legacy ACTIVE`}
                />
                <KpiCard
                  label="Paid Gross Sales"
                  value={inr(detail.orders.paidGrossSales)}
                  sub={`${detail.orders.paidUnits} units sold`}
                  tone="good"
                />
                <KpiCard
                  label="Business Approval"
                  value={appStatus === 'NOT_SUBMITTED' ? 'Not Submitted' : appStatus}
                  sub={
                    detail.reviewedDate
                      ? `Reviewed ${fmtDate(detail.reviewedDate)}`
                      : biz?.createdDate
                        ? `Submitted ${fmtDate(biz.createdDate)}`
                        : 'Awaiting seller submission'
                  }
                  tone={
                    appStatus === 'Approved'
                      ? 'good'
                      : appStatus === 'Rejected' || appStatus === 'Suspended'
                        ? 'bad'
                        : 'warn'
                  }
                />
                <KpiCard
                  label="Commission / Net Earnings"
                  value={detail.earnings.netEarnings !== null ? inr(detail.earnings.netEarnings) : '0% Rule'}
                  sub={
                    detail.earnings.commissionPolicyConfigured
                      ? `${detail.earnings.commissionPercent}% rate applied`
                      : 'Configure rate in Marketplace Rules'
                  }
                  pendingTag={!detail.earnings.commissionPolicyConfigured ? 'Settings' : undefined}
                />
                <KpiCard label="Pending Settlements" value="Not Enabled" pendingTag="Pending" />
              </div>

              <div className="grid-2">
                <div className="card">
                  <h3>Seller Account Information</h3>
                  <div className="kv-grid">
                    <div className="kv-item"><span>Seller ID</span><b>#{detail.seller.id}</b></div>
                    <div className="kv-item"><span>Username</span><b>{detail.seller.userName || '—'}</b></div>
                    <div className="kv-item"><span>Email</span><b>{detail.seller.email}</b></div>
                    <div className="kv-item"><span>Mobile</span><b>{detail.seller.mobile}</b></div>
                    <div className="kv-item"><span>Registered</span><b>{detail.seller.registrationDate || '—'}</b></div>
                    <div className="kv-item"><span>Login ActiveStatus</span><b>{detail.seller.activeStatus}</b></div>
                    <div className="kv-item" style={{ gridColumn: '1 / -1' }}>
                      <span>Profile Photo</span>
                      {detail.seller.hasProfilePhoto && detail.seller.profilePhotoUrl ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 4 }}>
                          <SellerAvatar
                            src={detail.seller.profilePhotoUrl}
                            name={detail.seller.userName || detail.seller.email}
                            size={44}
                            onClick={() => setPhotoLightboxOpen(true)}
                          />
                          <div>
                            <b>Uploaded</b>
                            <div className="muted small">
                              {detail.seller.profilePhotoFileName || 'Profile Photo'}
                              {detail.seller.profilePhotoUpdatedAt
                                ? ` · Updated ${fmtDate(detail.seller.profilePhotoUpdatedAt)}`
                                : ''}
                            </div>
                          </div>
                        </div>
                      ) : (
                        <span className="muted small">No profile photo uploaded yet</span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="card">
                  <h3>Connected Business & Bank Summary</h3>
                  {biz ? (
                    <div className="kv-grid">
                      <div className="kv-item"><span>Business Name</span><b>{biz.businessName}</b></div>
                      <div className="kv-item"><span>Business Type</span><b>{biz.businessType} · {biz.businessCategory}</b></div>
                      <div className="kv-item"><span>Business PAN</span><b className="mono">{biz.businessPAN}</b></div>
                      <div className="kv-item"><span>GSTIN</span><b className="mono">{biz.gstin || 'None / Exempt'}</b></div>
                      <div className="kv-item"><span>Bank & IFSC</span><b>{biz.bankName} · {biz.ifscCode}</b></div>
                      <div className="kv-item"><span>Account No.</span><b className="mono">{maskAccountNumber(biz.accountNumber)}</b></div>
                    </div>
                  ) : (
                    <RequirementNotice
                      tone="info"
                      title="Business Details Not Submitted"
                      body={detail.missingFieldsNote || 'This seller has not submitted Business Registration details yet.'}
                    />
                  )}
                </div>
              </div>

              <div className="card" style={{ marginTop: 14 }}>
                <h3>Catalog Split by Segment</h3>
                <table>
                  <tbody>
                    {(['womens', 'mens', 'girls', 'boys', 'electronics'] as const).map((seg) => (
                      <tr key={seg}>
                        <td style={{ textTransform: 'capitalize' }}>{seg}</td>
                        <td className="num"><b>{detail.products.bySegment[seg]}</b> active SKUs</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {tab === 'documents' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="card">
                <h3>Uploaded Seller Profile Photo</h3>
                <div className="seller-photo-card">
                  <SellerAvatar
                    src={detail.seller.profilePhotoUrl}
                    name={detail.seller.userName || detail.seller.email}
                    size={76}
                    onClick={
                      detail.seller.profilePhotoUrl ? () => setPhotoLightboxOpen(true) : undefined
                    }
                  />
                  <div style={{ flex: 1 }}>
                    {detail.seller.hasProfilePhoto && detail.seller.profilePhotoUrl ? (
                      <>
                        <div>
                          <b>Profile Photo On File</b>
                        </div>
                        <div className="muted small" style={{ marginTop: 3 }}>
                          {detail.seller.profilePhotoFileName || 'Uploaded photo'}
                          {detail.seller.profilePhotoContentType
                            ? ` · ${detail.seller.profilePhotoContentType}`
                            : ''}
                          {detail.seller.profilePhotoUpdatedAt
                            ? ` · Updated ${fmtDate(detail.seller.profilePhotoUpdatedAt)}`
                            : ''}
                        </div>
                        <button
                          type="button"
                          style={{ marginTop: 8 }}
                          onClick={() => setPhotoLightboxOpen(true)}
                        >
                          View Full Photo
                        </button>
                      </>
                    ) : (
                      <div className="muted small">
                        This seller has not uploaded a profile photo yet.
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {!biz ? (
                <div className="card">
                  <h3>Business Information, Tax & Bank Registration</h3>
                  <RequirementNotice
                    tone="info"
                    title={detail.extendedProfileSupported ? 'Awaiting Seller Submission' : 'Table Not Available'}
                    body={
                      detail.missingFieldsNote ||
                      'This seller has not submitted Business & Bank Registration details yet.'
                    }
                  />
                </div>
              ) : (
                <>
                  {appStatus === 'Rejected' && detail.rejectionReason && (
                    <div className="error">
                      <strong>Rejected:</strong> {detail.rejectionReason}
                    </div>
                  )}

                  <div className="grid-2">
                    <div className="card">
                      <h3>1. Business Identity</h3>
                      <div className="kv-grid">
                        <div className="kv-item"><span>Registration ID</span><b className="mono">#{biz.businessRegistrationId}</b></div>
                        <div className="kv-item"><span>Seller Email</span><b>{biz.sellerEmail}</b></div>
                        <div className="kv-item"><span>Business Name</span><b>{biz.businessName}</b></div>
                        <div className="kv-item"><span>Business Type</span><b>{biz.businessType}</b></div>
                        <div className="kv-item"><span>Business Category</span><b>{biz.businessCategory}</b></div>
                        <div className="kv-item"><span>Registration Number</span><b className="mono">{biz.businessRegistrationNumber}</b></div>
                        <div className="kv-item"><span>Date of Establishment</span><b>{biz.yearOfEstablishment}</b></div>
                        <div className="kv-item"><span>Submitted On</span><b>{fmtDate(biz.createdDate)}</b></div>
                      </div>
                    </div>

                    <div className="card">
                      <h3>2. Registered & Office Addresses</h3>
                      <div className="kv-grid">
                        <div className="kv-item" style={{ gridColumn: '1 / -1' }}>
                          <span>Business Registration Address</span>
                          <b>{biz.businessRegistrationAddress}</b>
                        </div>
                        <div className="kv-item" style={{ gridColumn: '1 / -1' }}>
                          <span>Office Address</span>
                          <b>{biz.officeAddress}</b>
                        </div>
                      </div>
                    </div>

                    <div className="card">
                      <h3>3. Tax Compliance</h3>
                      <div className="kv-grid">
                        <div className="kv-item"><span>Business PAN</span><b className="mono">{biz.businessPAN}</b></div>
                        <div className="kv-item"><span>GSTIN</span><b className="mono">{biz.gstin || 'Not provided / GST Exempt'}</b></div>
                        <div className="kv-item"><span>Approval Status</span><StatusBadge value={appStatus} /></div>
                        <div className="kv-item"><span>Reviewed Date</span><b>{fmtDate(detail.reviewedDate)}</b></div>
                      </div>
                    </div>

                    <div className="card">
                      <h3>4. Bank Account Details</h3>
                      <div className="kv-grid">
                        <div className="kv-item"><span>Account Holder Name</span><b>{biz.accountHolderName}</b></div>
                        <div className="kv-item"><span>Bank Name</span><b>{biz.bankName}</b></div>
                        <div className="kv-item">
                          <span>Account Number</span>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <b className="mono">
                              {showFullAccount ? biz.accountNumber : maskAccountNumber(biz.accountNumber)}
                            </b>
                            <button
                              type="button"
                              onClick={() => setShowFullAccount((v) => !v)}
                              style={{ padding: '2px 8px', fontSize: 11 }}
                            >
                              {showFullAccount ? 'Hide' : 'Show'}
                            </button>
                          </div>
                        </div>
                        <div className="kv-item"><span>IFSC Code</span><b className="mono">{biz.ifscCode}</b></div>
                        <div className="kv-item"><span>Branch Name</span><b>{biz.branchName}</b></div>
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {tab === 'products' && <SellerProductsTab email={detail.seller.email} />}
          {tab === 'orders' && <SellerOrdersTab email={detail.seller.email} />}

          {tab === 'earnings' && (
            <div className="card">
              <h3>Monthly Gross Sales Breakdown</h3>
              {detail.missingFieldsNote && (
                <RequirementNotice title="Business Info Notice" body={detail.missingFieldsNote} />
              )}
              <table>
                <thead>
                  <tr>
                    <th>Month</th>
                    <th className="num">Orders</th>
                    <th className="num">Units</th>
                    <th className="num">Paid Gross Sales</th>
                    <th className="num">Legacy Active Sales</th>
                    <th className="num">Pending Payment</th>
                  </tr>
                </thead>
                <tbody>
                  {detail.earnings.monthly.map((m) => (
                    <tr key={m.month}>
                      <td className="mono">{m.month}</td>
                      <td className="num">{m.ordersCount}</td>
                      <td className="num">{m.units}</td>
                      <td className="num"><b>{inr(m.paidGrossSales)}</b></td>
                      <td className="num">{inr(m.legacyActiveSales)}</td>
                      <td className="num">{inr(m.pendingSales)}</td>
                    </tr>
                  ))}
                  {detail.earnings.monthly.length === 0 && (
                    <tr><td colSpan={6} className="muted">No seller sales recorded yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'payments' && (
            <div className="card">
              <h3>Payment Modes Breakdown & Settlements</h3>
              <RequirementNotice
                tone="info"
                title="Bank Settlement Ledger"
                body={
                  biz
                    ? `Verified bank account on file (${biz.bankName} · ${maskAccountNumber(biz.accountNumber)}). Automated payouts await payment gateway settlement integration.`
                    : 'Seller bank onboarding details and automated payouts are pending.'
                }
              />
              <table>
                <thead>
                  <tr>
                    <th>Payment Mode</th>
                    <th>Status</th>
                    <th className="num">Orders</th>
                    <th className="num">Line Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {detail.earnings.byPaymentMode.map((r, i) => (
                    <tr key={`${r.paymentMode}-${r.paymentStatus}-${i}`}>
                      <td>{r.paymentMode}</td>
                      <td><StatusBadge value={r.paymentStatus} /></td>
                      <td>{formatPaymentMode(r.paymentMode)}</td>
                      <td><StatusBadge value={r.paymentStatus} paymentMode={r.paymentMode} /></td>
                      <td className="num">{r.ordersCount}</td>
                      <td className="num"><b>{inr(r.amount)}</b></td>
                    </tr>
                  ))}
                  {detail.earnings.byPaymentMode.length === 0 && (
                    <tr><td colSpan={4} className="muted">No payment records for this seller.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'activity' && (
            <div className="card">
              <h3>Recent Fulfillment Activity</h3>
              <div className="muted small" style={{ marginBottom: 10 }}>
                Last order date: {fmtDate(detail.orders.lastOrderDate)} · Packed lines: {detail.orders.packedLines} · Unpacked lines: {detail.orders.notPackedLines}
              </div>
              <SellerOrdersTab email={detail.seller.email} />
            </div>
          )}
        </>
      )}

      {photoLightboxOpen && detail?.seller.profilePhotoUrl && (
        <div
          className="photo-lightbox-backdrop"
          onClick={() => setPhotoLightboxOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Seller profile photo preview"
        >
          <div className="photo-lightbox-card" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h3 style={{ margin: 0 }}>{detail.seller.userName || detail.seller.email}</h3>
                <div className="muted small">
                  {detail.seller.profilePhotoFileName || 'Seller Profile Photo'}
                  {detail.seller.profilePhotoUpdatedAt
                    ? ` · ${fmtDate(detail.seller.profilePhotoUpdatedAt)}`
                    : ''}
                </div>
              </div>
              <button type="button" onClick={() => setPhotoLightboxOpen(false)}>
                Close
              </button>
            </div>
            <img
              className="photo-lightbox-img"
              src={detail.seller.profilePhotoUrl}
              alt={`${detail.seller.userName || detail.seller.email} profile photo`}
            />
          </div>
        </div>
      )}
    </>
  );
}

function SellerProductsTab({ email }: { email: string }) {
  const [segment, setSegment] = useState<ProductSegment>('all');
  const [approvalFilter, setApprovalFilter] = useState<
    'all' | 'pending' | 'approved' | 'rejected' | 'suspended'
  >('all');
  const [pageIndex, setPageIndex] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [data, setData] = useState<{
    totalRecords: number;
    approvalTableSupported?: boolean;
    approvalSummary?: { pending: number; approved: number; rejected: number; suspended: number };
    items: AdminProduct[];
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadProducts = useCallback(() => {
    setLoading(true);
    setError(null);
    api.sellerProducts(email, segment, pageIndex, pageSize, 'all', approvalFilter).then(
      (res) => {
        setData(res);
        setLoading(false);
      },
      (err: Error) => {
        setError(err.message);
        setLoading(false);
      }
    );
  }, [email, segment, approvalFilter, pageIndex, pageSize]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const handleApprove = async (p: AdminProduct) => {
    setBusyId(p.categoryId);
    setNotice(null);
    setError(null);
    try {
      const res = await api.productApprove(p.categoryId);
      setNotice(res.effect);
      window.dispatchEvent(new Event('philowins:refresh-badges'));
      loadProducts();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (p: AdminProduct) => {
    const reason = window.prompt(`Enter rejection reason for ${p.categoryId} (${p.productName}):`, '');
    if (!reason || reason.trim().length < 3) {
      if (reason !== null) {
        setError('Please enter a rejection reason of at least 3 characters.');
      }
      return;
    }
    setBusyId(p.categoryId);
    setNotice(null);
    setError(null);
    try {
      const res = await api.productReject(p.categoryId, reason.trim());
      setNotice(res.effect);
      window.dispatchEvent(new Event('philowins:refresh-badges'));
      loadProducts();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  const handleToggle = async (p: AdminProduct) => {
    const nextState: 'Yes' | 'No' = p.isActive === 'Yes' ? 'No' : 'Yes';
    setBusyId(p.categoryId);
    setNotice(null);
    setError(null);
    try {
      await api.productUpdateStatus(p.categoryId, nextState);
      setNotice(`Product ${p.categoryId} marked ${nextState === 'Yes' ? 'Active' : 'Inactive'}.`);
      loadProducts();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <>
      <div className="filter-bar">
        <label className="filter-field">
          <span>Segment</span>
          <select value={segment} onChange={(e) => { setSegment(e.target.value as ProductSegment); setPageIndex(1); }}>
            <option value="all">All Segments</option>
            <option value="womens">Womens</option>
            <option value="mens">Mens</option>
            <option value="girls">Girls</option>
            <option value="boys">Boys</option>
            <option value="electronics">Electronics</option>
          </select>
        </label>
        <label className="filter-field">
          <span>Approval Status</span>
          <select
            value={approvalFilter}
            onChange={(e) => {
              setApprovalFilter(
                e.target.value as 'all' | 'pending' | 'approved' | 'rejected' | 'suspended'
              );
              setPageIndex(1);
            }}
          >
            <option value="all">All Approval States</option>
            <option value="pending">
              Pending Approval{data?.approvalSummary?.pending ? ` (${data.approvalSummary.pending})` : ''}
            </option>
            <option value="approved">Approved</option>
            <option value="rejected">
              Rejected{data?.approvalSummary?.rejected ? ` (${data.approvalSummary.rejected})` : ''}
            </option>
            <option value="suspended">Suspended</option>
          </select>
        </label>
        <div className="filter-field" style={{ justifyContent: 'flex-end' }}>
          <button type="button" onClick={loadProducts} disabled={loading}>
            {loading ? 'Refreshing…' : 'Refresh'}
          </button>
        </div>
      </div>
      {notice && <div className="okbox">{notice}</div>}
      <LoadingOrError loading={loading && !data} error={error} />
      {data && (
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
                <th></th>
                <th>Category ID</th>
                <th>Product</th>
                <th>Category</th>
                <th className="num">MRP</th>
                <th className="num">Final</th>
                <th className="num">Stock</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((p) => (
                <tr key={p.categoryId}>
                  <td>{p.imageUrl && <img className="thumb" src={p.imageUrl} alt="" loading="lazy" />}</td>
                  <td className="mono">{p.categoryId}</td>
                  <td>
                    <b>{p.productName}</b>
                    <div className="muted small">{p.brandName || 'No brand'}</div>
                  </td>
                  <td>{p.categoryName}</td>
                  <td className="num">{inr(p.price)}</td>
                  <td className="num"><b>{inr(p.finalPrice)}</b></td>
                  <td className="num">{p.totalStock}</td>
                  <td>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <StatusBadge value={p.isActive || 'Unknown'} />
                      {p.approvalTableSupported && p.approvalStatus && p.approvalStatus !== 'Approved' && (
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
                      {p.approvalTableSupported && p.approvalStatus !== 'Approved' ? (
                        <>
                          <button
                            className="success"
                            disabled={busyId === p.categoryId}
                            onClick={() => void handleApprove(p)}
                          >
                            {busyId === p.categoryId ? '…' : 'Approve'}
                          </button>
                          {p.approvalStatus !== 'Rejected' && (
                            <button
                              className="danger"
                              disabled={busyId === p.categoryId}
                              onClick={() => void handleReject(p)}
                            >
                              Reject
                            </button>
                          )}
                        </>
                      ) : (
                        <button
                          className={p.isActive === 'Yes' ? 'danger' : 'success'}
                          disabled={busyId === p.categoryId}
                          onClick={() => void handleToggle(p)}
                        >
                          {busyId === p.categoryId ? '…' : p.isActive === 'Yes' ? 'Deactivate' : 'Activate'}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {data.items.length === 0 && <tr><td colSpan={9} className="muted">No products found.</td></tr>}
            </tbody>
          </table>
        </TableFrame>
      )}
    </>
  );
}

function SellerOrdersTab({ email }: { email: string }) {
  const [filter, setFilter] = useState<OrderFilter>('all_paid');
  const [pageIndex, setPageIndex] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [data, setData] = useState<{ totalRecords: number; items: OrderLine[] } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    api.sellerOrders(email, filter, pageIndex, pageSize).then(
      (res) => { setData(res); setError(null); setLoading(false); },
      (err: Error) => { setError(err.message); setLoading(false); }
    );
  }, [email, filter, pageIndex, pageSize]);

  return (
    <>
      <div className="filter-bar">
        <label className="filter-field">
          <span>Order Filter</span>
          <select value={filter} onChange={(e) => { setFilter(e.target.value as OrderFilter); setPageIndex(1); }}>
            <option value="all_paid">All Paid</option>
            <option value="all_paid">All Confirmed</option>
            <option value="confirmed">Confirmed</option>
            <option value="not_packed">Not Packed</option>
            <option value="packed">Packed</option>
            <option value="pending">Pending Payment</option>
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
          onPageSizeChange={(sz) => { setPageSize(sz); setPageIndex(1); }}
          loading={loading}
        >
          <table>
            <thead>
              <tr>
                <th>Created On</th>
                <th>Order ID</th>
                <th>Product</th>
                <th>Size</th>
                <th className="num">Qty</th>
                <th className="num">Amount</th>
                <th>Payment</th>
                <th>Packing</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((o) => (
                <tr key={o.id}>
                  <td className="small">{fmtDate(o.createdOn)}</td>
                  <td className="mono">{o.orderId}</td>
                  <td>{o.productTitle}</td>
                  <td>{o.size || '—'}</td>
                  <td className="num">{o.quantity}</td>
                  <td className="num"><b>{inr(o.amount)}</b></td>
                  <td><StatusBadge value={o.paymentStatus} /> <span className="muted small">{o.paymentMode}</span></td>
                  <td><StatusBadge value={o.paymentStatus} paymentMode={o.paymentMode} /> <span className="muted small">{formatPaymentMode(o.paymentMode)}</span></td>
                  <td><StatusBadge value={o.packingStatus || 'Not Packed'} /></td>
                </tr>
              ))}
              {data.items.length === 0 && <tr><td colSpan={8} className="muted">No orders for this filter.</td></tr>}
            </tbody>
          </table>
        </TableFrame>
      )}
    </>
  );
}
