function normalizeApprovalStatus(rawStatus, hasRecord, tableSupported = true, hasApprovalColumns = true) {
  if (!tableSupported) return 'Approved';
  if (!hasRecord) return 'NOT_SUBMITTED';
  if (!hasApprovalColumns) return 'Approved';

  const val = String(rawStatus || '').trim().toLowerCase();
  if (val === 'approved') return 'Approved';
  if (val === 'rejected') return 'Rejected';
  if (val === 'suspended') return 'Suspended';
  return 'Pending';
}

function normalizeBusinessRegistration(row, hasApprovalColumns = true) {
  if (!row) return null;
  const approvalStatus = normalizeApprovalStatus(row.ApprovalStatus, true, true, hasApprovalColumns);
  return {
    businessRegistrationId: Number(row.BusinessRegistrationID || 0),
    businessName: String(row.BusinessName || ''),
    businessRegistrationAddress: String(row.BusinessRegistrationAddress || ''),
    officeAddress: String(row.OfficeAddress || ''),
    businessType: String(row.BusinessType || ''),
    businessRegistrationNumber: String(row.BusinessRegistrationNumber || ''),
    gstin: row.GSTIN ? String(row.GSTIN) : null,
    businessPAN: String(row.BusinessPAN || ''),
    yearOfEstablishment: String(row.YearOfEstablishment || ''),
    businessCategory: String(row.BusinessCategory || ''),
    accountHolderName: String(row.AccountHolderName || ''),
    bankName: String(row.BankName || ''),
    accountNumber: String(row.AccountNumber || ''),
    ifscCode: String(row.IFSCCode || ''),
    branchName: String(row.BranchName || ''),
    createdDate: row.CreatedDate || null,
    sellerEmail: String(row.SellerEmail || '').trim(),
    approvalStatus,
    rejectionReason: row.RejectionReason ? String(row.RejectionReason) : null,
    reviewedDate: row.ReviewedDate || null,
  };
}

function resolveSellerApprovalState(regResult) {
  if (!regResult) {
    return {
      tableSupported: false,
      hasApprovalColumns: false,
      approvalStatus: 'Approved',
      rejectionReason: null,
      reviewedDate: null,
      businessRegistration: null,
    };
  }

  const tableSupported = Boolean(regResult.tableSupported);
  const hasApprovalColumns = Boolean(regResult.hasApprovalColumns);
  const record = regResult.record || null;
  const businessRegistration = normalizeBusinessRegistration(record, hasApprovalColumns);
  const approvalStatus = normalizeApprovalStatus(
    record?.ApprovalStatus,
    Boolean(record),
    tableSupported,
    hasApprovalColumns
  );

  return {
    tableSupported,
    hasApprovalColumns,
    approvalStatus,
    rejectionReason: businessRegistration?.rejectionReason || null,
    reviewedDate: businessRegistration?.reviewedDate || null,
    businessRegistration,
  };
}

module.exports = {
  normalizeApprovalStatus,
  normalizeBusinessRegistration,
  resolveSellerApprovalState,
};
