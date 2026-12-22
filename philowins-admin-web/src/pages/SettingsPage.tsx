import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { api, type AdminCapabilities, type AdminSettingsResponse, type PlatformRules } from '../api';
import { LoadingOrError, StatusBadge } from '../components/ui';

export function SettingsPage() {
  const [data, setData] = useState<AdminSettingsResponse | null>(null);
  const [caps, setCaps] = useState<AdminCapabilities | null>(null);
  const [form, setForm] = useState<Omit<PlatformRules, 'adminProfile' | 'currency'> | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [settingsRes, capsRes] = await Promise.all([api.settings(), api.capabilities()]);
      setData(settingsRes);
      setCaps(capsRes);
      const r = settingsRes.rules;
      setForm({
        storeName: r.storeName,
        supportEmail: r.supportEmail,
        supportPhone: r.supportPhone,
        deliveryFeeFlat: r.deliveryFeeFlat,
        freeDeliveryThreshold: r.freeDeliveryThreshold,
        commissionPercent: r.commissionPercent,
        minPayoutThreshold: r.minPayoutThreshold,
        settlementCycleDays: r.settlementCycleDays,
        returnWindowDays: r.returnWindowDays,
        sellerOnboardingMode: r.sellerOnboardingMode,
        productPublishingMode: r.productPublishingMode,
        maintenanceNotice: r.maintenanceNotice,
      });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!form) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const res = await api.updateSettings(form);
      setData((prev) => (prev ? { ...prev, rules: res.rules } : prev));
      setNotice('Marketplace rules applied successfully. Delivery & commission rules are now active across checkout and earnings views.');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h2>Marketplace Rules & Settings</h2>
          <div className="muted small">
            Configure storefront identity, shipping fees, platform commission rules, and operational policies.
          </div>
        </div>
        <button onClick={() => void load()} disabled={loading}>
          {loading ? 'Refreshing…' : 'Refresh'}
        </button>
      </div>

      {notice && <div className="okbox">{notice}</div>}
      <LoadingOrError loading={loading && !data} error={error} />

      {data && form && (
        <>
          <div className="grid">
            <div className={`card kpi ${data.serviceHealth.allOperational ? 'tone-good' : 'tone-warn'}`}>
              <div className="kpi-top">
                <span className="kpi-label">Marketplace Status</span>
                <StatusBadge value={data.serviceHealth.allOperational ? 'UP' : 'WARN'} />
              </div>
              <div className="kpi-value" style={{ fontSize: 18 }}>
                {data.serviceHealth.allOperational ? 'All Services Operational' : 'Degraded Service'}
              </div>
              <div className="muted small">
                {data.serviceHealth.services.map((s) => `${s.name}: ${s.status.toUpperCase()}`).join(' · ')}
              </div>
            </div>
            <div className="card kpi tone-info">
              <div className="kpi-label">Active Commission Rule</div>
              <div className="kpi-value">{form.commissionPercent}%</div>
              <div className="muted small">Applied in Dashboard & Seller Earnings</div>
            </div>
            <div className="card kpi tone-good">
              <div className="kpi-label">Checkout Shipping Rule</div>
              <div className="kpi-value">
                ₹{form.deliveryFeeFlat} <span className="small muted">(Free ≥ ₹{form.freeDeliveryThreshold})</span>
              </div>
              <div className="muted small">Live checkout delivery charge calculation</div>
            </div>
            <div className="card kpi">
              <div className="kpi-label">Return & Settlement Cycle</div>
              <div className="kpi-value">
                {form.returnWindowDays}d / {form.settlementCycleDays}d
              </div>
              <div className="muted small">Min settlement threshold ₹{form.minPayoutThreshold}</div>
            </div>
          </div>

          <form onSubmit={(e) => void handleSave(e)} className="card" style={{ marginBottom: 16 }}>
            <div className="page-head" style={{ marginBottom: 14 }}>
              <div>
                <h3 style={{ marginBottom: 2 }}>Configure & Apply Business Rules</h3>
                <div className="muted small">Changes apply immediately across the marketplace portals.</div>
              </div>
              <button className="primary" type="submit" disabled={saving}>
                {saving ? 'Applying Rules…' : 'Apply & Save Rules'}
              </button>
            </div>

            <div className="grid-2">
              <div className="card" style={{ background: '#f8fafc' }}>
                <h3>Storefront & Support Info</h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <label className="filter-field">
                    <span>Marketplace Name</span>
                    <input
                      value={form.storeName}
                      onChange={(e) => setForm({ ...form, storeName: e.target.value })}
                      required
                    />
                  </label>
                  <label className="filter-field">
                    <span>Support Email</span>
                    <input
                      type="email"
                      value={form.supportEmail}
                      onChange={(e) => setForm({ ...form, supportEmail: e.target.value })}
                      required
                    />
                  </label>
                  <label className="filter-field">
                    <span>Support Contact Number</span>
                    <input
                      value={form.supportPhone}
                      onChange={(e) => setForm({ ...form, supportPhone: e.target.value })}
                      placeholder="+91 98765 43210"
                    />
                  </label>
                  <label className="filter-field">
                    <span>Marketplace Notice / Announcement</span>
                    <input
                      value={form.maintenanceNotice}
                      onChange={(e) => setForm({ ...form, maintenanceNotice: e.target.value })}
                      placeholder="Optional notice banner message"
                    />
                  </label>
                </div>
              </div>

              <div className="card" style={{ background: '#f8fafc' }}>
                <h3>Checkout Shipping & Commission Rules</h3>
                <div className="kv-grid">
                  <label className="filter-field">
                    <span>Standard Delivery Charge (₹)</span>
                    <input
                      type="number"
                      min={0}
                      max={5000}
                      value={form.deliveryFeeFlat}
                      onChange={(e) => setForm({ ...form, deliveryFeeFlat: Number(e.target.value || 0) })}
                    />
                  </label>
                  <label className="filter-field">
                    <span>Free Shipping Above (₹)</span>
                    <input
                      type="number"
                      min={0}
                      max={100000}
                      value={form.freeDeliveryThreshold}
                      onChange={(e) => setForm({ ...form, freeDeliveryThreshold: Number(e.target.value || 0) })}
                    />
                  </label>
                  <label className="filter-field">
                    <span>Platform Commission Rate (%)</span>
                    <input
                      type="number"
                      min={0}
                      max={60}
                      step="0.5"
                      value={form.commissionPercent}
                      onChange={(e) => setForm({ ...form, commissionPercent: Number(e.target.value || 0) })}
                    />
                  </label>
                  <label className="filter-field">
                    <span>Minimum Payout Threshold (₹)</span>
                    <input
                      type="number"
                      min={0}
                      max={100000}
                      value={form.minPayoutThreshold}
                      onChange={(e) => setForm({ ...form, minPayoutThreshold: Number(e.target.value || 0) })}
                    />
                  </label>
                  <label className="filter-field">
                    <span>Settlement Cycle (Days)</span>
                    <input
                      type="number"
                      min={1}
                      max={90}
                      value={form.settlementCycleDays}
                      onChange={(e) => setForm({ ...form, settlementCycleDays: Number(e.target.value || 7) })}
                    />
                  </label>
                  <label className="filter-field">
                    <span>Return Window (Days)</span>
                    <input
                      type="number"
                      min={0}
                      max={60}
                      value={form.returnWindowDays}
                      onChange={(e) => setForm({ ...form, returnWindowDays: Number(e.target.value || 0) })}
                    />
                  </label>
                </div>

                <div className="kv-grid" style={{ marginTop: 10, marginBottom: 0 }}>
                  <label className="filter-field">
                    <span>Seller Onboarding Policy</span>
                    <select
                      value={form.sellerOnboardingMode}
                      onChange={(e) =>
                        setForm({ ...form, sellerOnboardingMode: e.target.value as 'otp_auto_activate' | 'review_required' })
                      }
                    >
                      <option value="otp_auto_activate">OTP Verified Auto-Activate</option>
                      <option value="review_required">Admin Approval Queue (Target Policy)</option>
                    </select>
                  </label>
                  <label className="filter-field">
                    <span>Product Publishing Policy</span>
                    <select
                      value={form.productPublishingMode}
                      onChange={(e) =>
                        setForm({ ...form, productPublishingMode: e.target.value as 'auto_publish' | 'review_required' })
                      }
                    >
                      <option value="auto_publish">Auto-Publish + Post Moderation</option>
                      <option value="review_required">Admin Pre-Approval (Target Policy)</option>
                    </select>
                  </label>
                </div>
              </div>
            </div>
          </form>
        </>
      )}

      {caps && (
        <div className="card">
          <h3>Marketplace Capabilities & Feature Availability</h3>
          <table>
            <thead>
              <tr>
                <th>Module</th>
                <th>Availability</th>
                <th>Summary</th>
              </tr>
            </thead>
            <tbody>
              {caps.modules.map((m) => (
                <tr key={m.key}>
                  <td><b>{m.label}</b></td>
                  <td><StatusBadge value={m.status} /></td>
                  <td className="small muted">{m.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
