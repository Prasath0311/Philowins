import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { api, type AdminUsersData } from '../api';
import { fmtDate, LoadingOrError, StatusBadge } from '../components/ui';

export function AdminUsersPage({
  onProfileUpdated,
}: {
  onProfileUpdated?: (displayName: string) => void;
}) {
  const [data, setData] = useState<AdminUsersData | null>(null);
  const [displayName, setDisplayName] = useState('');
  const [title, setTitle] = useState('');
  const [department, setDepartment] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.adminUsers();
      setData(res);
      setDisplayName(res.currentOperator.displayName || '');
      setTitle(res.currentOperator.title || '');
      setDepartment(res.currentOperator.department || '');
      setPhone(res.currentOperator.phone || '');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const res = await api.updateProfile({
        displayName: displayName.trim(),
        title: title.trim(),
        department: department.trim(),
        phone: phone.trim(),
      });
      onProfileUpdated?.(res.profile.displayName);
      setNotice('Admin profile saved.');
      await load();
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
          <h2>Admin Profile & Team Roles</h2>
          <div className="muted small">
            Manage your Super Admin profile details and review role-based access scopes across the marketplace.
          </div>
        </div>
        <button onClick={() => void load()} disabled={loading}>
          {loading ? 'Refreshing…' : 'Refresh'}
        </button>
      </div>

      {notice && <div className="okbox">{notice}</div>}
      <LoadingOrError loading={loading && !data} error={error} />

      {data && (
        <>
          <form onSubmit={(e) => void handleSaveProfile(e)} className="card" style={{ marginBottom: 16 }}>
            <div className="page-head" style={{ marginBottom: 12 }}>
              <div>
                <h3 style={{ marginBottom: 2 }}>My Admin Profile</h3>
                <div className="muted small">
                  Signed in as <b>{data.currentOperator.email}</b> · <StatusBadge value={data.currentOperator.status} />
                  {data.currentOperator.updatedAt ? ` · Last updated ${fmtDate(data.currentOperator.updatedAt)}` : ''}
                </div>
              </div>
              <button className="primary" type="submit" disabled={saving}>
                {saving ? 'Saving…' : 'Save Admin Profile'}
              </button>
            </div>

            <div className="kv-grid" style={{ marginBottom: 0 }}>
              <label className="filter-field">
                <span>Display Name</span>
                <input
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  required
                />
              </label>
              <label className="filter-field">
                <span>Role / Title</span>
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />
              </label>
              <label className="filter-field">
                <span>Department</span>
                <input
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  placeholder="Marketplace Operations"
                />
              </label>
              <label className="filter-field">
                <span>Contact Phone</span>
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                />
              </label>
            </div>
          </form>

          <div className="card">
            <h3>Marketplace Role Matrix</h3>
            <p className="muted small" style={{ marginTop: -4, marginBottom: 12 }}>
              {data.note}
            </p>
            <table>
              <thead>
                <tr>
                  <th>Role</th>
                  <th>Assigned Modules & Operations</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {data.roles.map((r) => (
                  <tr key={r.key}>
                    <td><b>{r.name}</b></td>
                    <td className="small">{r.permissions}</td>
                    <td>
                      <StatusBadge value={r.activeToday ? 'ACTIVE' : 'Planned'} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}
