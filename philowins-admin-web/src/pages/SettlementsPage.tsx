import { KpiCard, RequirementNotice, StatusBadge } from '../components/ui';

export function SettlementsPage() {
  return (
    <>
      <div className="page-head">
        <div>
          <h2>Seller Settlements & Payouts</h2>
          <div className="muted small">
            Marketplace payout workflow tracking eligibility from delivery through verified bank transfer.
          </div>
        </div>
      </div>

      <RequirementNotice
        tone="info"
        title="Payout Gateway Setup Pending"
        body="Seller bank accounts (Holder Name, Account Number, IFSC) and automated payout transfers are not connected yet. Settlements are only marked Paid once verified payment gateway transfer references exist."
      />

      <div className="grid">
        <KpiCard label="Pending Clearance" value="Not Enabled" pendingTag="Setup" />
        <KpiCard label="Eligible for Settlement" value="Not Enabled" pendingTag="Setup" />
        <KpiCard label="Processing Payouts" value="Not Enabled" pendingTag="Setup" />
        <KpiCard label="Total Paid Out" value="Not Enabled" pendingTag="Setup" />
      </div>

      <div className="card">
        <h3>Marketplace Settlement Workflow</h3>
        <table>
          <thead>
            <tr>
              <th>Stage</th>
              <th>Lifecycle Step</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            <tr><td>1</td><td>Customer completes payment</td><td><StatusBadge value="LIVE" /></td></tr>
            <tr><td>2</td><td>Seller packs and dispatches order</td><td><StatusBadge value="PARTIAL" /></td></tr>
            <tr><td>3</td><td>Delivery verification & return window expiry</td><td><StatusBadge value="Planned" /></td></tr>
            <tr><td>4</td><td>Marketplace commission rules applied</td><td><StatusBadge value="LIVE" /></td></tr>
            <tr><td>5</td><td>Seller bank onboarding & payout execution</td><td><StatusBadge value="Planned" /></td></tr>
          </tbody>
        </table>
      </div>
    </>
  );
}
