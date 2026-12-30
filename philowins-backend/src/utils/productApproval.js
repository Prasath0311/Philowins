const ALLOWED_PRODUCT_APPROVAL_STATUSES = ['Pending', 'Approved', 'Rejected', 'Suspended'];

function normalizeProductApprovalStatus(rawStatus, hasRow, tableSupported = true) {
  if (!tableSupported) return 'Approved';
  if (!hasRow) return 'Approved';
  const val = String(rawStatus || '').trim().toLowerCase();
  if (val === 'approved') return 'Approved';
  if (val === 'rejected') return 'Rejected';
  if (val === 'suspended') return 'Suspended';
  return 'Pending';
}

function normalizeProductApprovalRecord(row) {
  if (!row) return null;
  const approvalStatus = normalizeProductApprovalStatus(row.ApprovalStatus, true, true);
  return {
    productApprovalId: Number(row.ProductApprovalID || 0),
    categoryId: String(row.CategoryID || '').trim(),
    productSegment: String(row.ProductSegment || '').trim().toLowerCase(),
    sellerEmail: String(row.SellerEmail || '').trim(),
    approvalStatus,
    submissionType: String(row.SubmissionType || 'New').trim() || 'New',
    rejectionReason: row.RejectionReason ? String(row.RejectionReason) : null,
    submittedDate: row.SubmittedDate ? new Date(row.SubmittedDate).toISOString() : null,
    reviewedBy: row.ReviewedBy ? String(row.ReviewedBy).trim() : null,
    reviewedDate: row.ReviewedDate ? new Date(row.ReviewedDate).toISOString() : null,
  };
}

function resolveProductApprovalState(approvalRecord, tableSupported = true) {
  const normalized = approvalRecord ? normalizeProductApprovalRecord(approvalRecord) : null;
  const hasRecord = Boolean(normalized);
  const approvalStatus = normalizeProductApprovalStatus(
    normalized?.approvalStatus,
    hasRecord,
    tableSupported
  );
  return {
    approvalTableSupported: Boolean(tableSupported),
    hasApprovalRecord: hasRecord,
    approvalStatus,
    submissionType: normalized?.submissionType || (hasRecord ? 'New' : 'Legacy'),
    rejectionReason: normalized?.rejectionReason || null,
    submittedDate: normalized?.submittedDate || null,
    reviewedBy: normalized?.reviewedBy || null,
    reviewedDate: normalized?.reviewedDate || null,
  };
}

function canActivateProductForApprovalState(state) {
  if (!state || !state.approvalTableSupported) return true;
  return state.approvalStatus === 'Approved';
}

module.exports = {
  ALLOWED_PRODUCT_APPROVAL_STATUSES,
  normalizeProductApprovalStatus,
  normalizeProductApprovalRecord,
  resolveProductApprovalState,
  canActivateProductForApprovalState,
};
