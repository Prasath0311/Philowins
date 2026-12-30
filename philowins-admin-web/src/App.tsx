import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  NavLink,
  Navigate,
  Outlet,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useOutletContext,
  useSearchParams,
} from 'react-router-dom';
import { api, type AdminModuleKey } from './api';
import { ProtectedRoute, PublicOnlyRoute, useAuth } from './auth';
import { BrandLogo, NavIcon } from './components/ui';
import {
  ALL_TITLES,
  MODULE_PATHS,
  NAV_GROUPS,
  ROUTE_ALIASES,
  getModuleFromPath,
  getSellerProfilePath,
} from './routes';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { SellersPage } from './pages/SellersPage';
import { ProductsPage } from './pages/ProductsPage';
import { CategoriesPage } from './pages/CategoriesPage';
import { OrdersPage } from './pages/OrdersPage';
import { CustomersPage } from './pages/CustomersPage';
import { PaymentsPage } from './pages/PaymentsPage';
import { EarningsPage } from './pages/EarningsPage';
import { SettlementsPage } from './pages/SettlementsPage';
import { RefundsPage } from './pages/RefundsPage';
import { PromotionsPage } from './pages/PromotionsPage';
import { ReportsPage } from './pages/ReportsPage';
import { AdminUsersPage } from './pages/AdminUsersPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { SettingsPage } from './pages/SettingsPage';
import { ActivityLogsPage } from './pages/ActivityLogsPage';

function AdminShell() {
  const { user, signOut } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarScrolling, setSidebarScrolling] = useState(false);
  const [quickJump, setQuickJump] = useState('');
  const [alertCount, setAlertCount] = useState<number | null>(null);
  const [pendingSellerCount, setPendingSellerCount] = useState<number>(0);
  const [pendingProductCount, setPendingProductCount] = useState<number>(0);
  const [adminDisplayName, setAdminDisplayName] = useState<string>(user?.userName || 'Super Admin');
  const scrollTimerRef = useRef<number | null>(null);

  const activeModule = getModuleFromPath(location.pathname);

  useEffect(() => {
    document.title = `${ALL_TITLES[activeModule]} | Philowins Admin`;
  }, [activeModule]);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    const syncCounts = () => {
      api.notifications().then(
        (res) => {
          if (!active) return;
          setAlertCount(res.summary.totalAlerts);
          setPendingSellerCount(Number(res.summary.pendingSellerApprovals || 0));
          setPendingProductCount(Number(res.summary.pendingProductApprovals || 0));
        },
        () => {
          if (!active) return;
          setAlertCount(null);
          setPendingSellerCount(0);
          setPendingProductCount(0);
        }
      );
    };
    syncCounts();
    api.adminUsers().then(
      (res) => {
        if (active) {
          setAdminDisplayName(res.currentOperator.displayName || user.userName || 'Super Admin');
        }
      },
      () => {}
    );
    const intervalId = window.setInterval(syncCounts, 90000);
    window.addEventListener('philowins:refresh-badges', syncCounts);
    return () => {
      active = false;
      window.clearInterval(intervalId);
      window.removeEventListener('philowins:refresh-badges', syncCounts);
    };
  }, [user]);

  useEffect(() => {
    return () => {
      if (scrollTimerRef.current !== null) window.clearTimeout(scrollTimerRef.current);
    };
  }, []);

  const handleSidebarScroll = () => {
    if (!sidebarScrolling) setSidebarScrolling(true);
    if (scrollTimerRef.current !== null) window.clearTimeout(scrollTimerRef.current);
    scrollTimerRef.current = window.setTimeout(() => {
      setSidebarScrolling(false);
      scrollTimerRef.current = null;
    }, 900);
  };

  const navigateModule = (key: AdminModuleKey) => {
    navigate(MODULE_PATHS[key]);
  };

  const handleQuickJump = (e: FormEvent) => {
    e.preventDefault();
    const val = quickJump.trim();
    if (!val) return;
    const upper = val.toUpperCase();
    if (val.includes('@')) {
      navigate(getSellerProfilePath(val.toLowerCase()));
    } else if (upper.startsWith('ORD')) {
      navigate(`${MODULE_PATHS.orders}?search=${encodeURIComponent(val)}`);
    } else if (/^(WPID|MPID|FKPID|MKPID|EPID)/.test(upper)) {
      navigate(`${MODULE_PATHS.products}?search=${encodeURIComponent(val)}`);
    } else {
      navigate(`${MODULE_PATHS.customers}?search=${encodeURIComponent(val)}`);
    }
    setQuickJump('');
  };

  return (
    <div className="shell">
      <aside className={`sidebar${mobileMenuOpen ? ' open' : ''}`}>
        <div className="sidebar-top">
          <NavLink to={MODULE_PATHS.dashboard} style={{ textDecoration: 'none' }}>
            <BrandLogo />
          </NavLink>
          <button
            className="mobile-menu-btn"
            onClick={() => setMobileMenuOpen(false)}
            style={{ background: '#1f2937', color: '#fff', borderColor: '#374151', padding: '4px 8px' }}
          >
            ✕
          </button>
        </div>

        <div
          className={`sidebar-scroll${sidebarScrolling ? ' is-scrolling' : ''}`}
          onScroll={handleSidebarScroll}
        >
          {NAV_GROUPS.map((grp) => (
            <div className="nav-group" key={grp.group}>
              <div className="nav-group-label">{grp.group}</div>
              {grp.items.map((item) => (
                <NavLink
                  key={item.key}
                  to={item.path}
                  end={item.key !== 'sellers'}
                  className={({ isActive }) => `nav-btn${isActive ? ' active' : ''}`}
                >
                  <NavIcon name={item.key} />
                  <span>{item.label}</span>
                  {item.key === 'sellers' && pendingSellerCount > 0 ? (
                    <span className="nav-pill alert">{pendingSellerCount}</span>
                  ) : item.key === 'products' && pendingProductCount > 0 ? (
                    <span className="nav-pill alert">{pendingProductCount}</span>
                  ) : item.key === 'notifications' && alertCount !== null && alertCount > 0 ? (
                    <span className="nav-pill alert">{alertCount}</span>
                  ) : item.tag ? (
                    <span className="nav-pill">{item.tag}</span>
                  ) : null}
                </NavLink>
              ))}
            </div>
          ))}
        </div>

        <div className="sidebar-foot">
          <button
            type="button"
            onClick={() => navigateModule('users')}
            style={{ padding: 0, border: 0, background: 'none', textAlign: 'left', color: '#fff' }}
            title="Open Admin Profile"
          >
            <span className="chip good" style={{ marginBottom: 4 }}>{adminDisplayName}</span>
            <div className="sidebar-user-email" title={user?.email || ''}>{user?.email || ''}</div>
          </button>
          <button
            type="button"
            onClick={signOut}
            style={{ background: '#1f2937', color: '#fcee09', borderColor: '#374151', marginTop: 4 }}
          >
            Sign Out
          </button>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button className="mobile-menu-btn" onClick={() => setMobileMenuOpen(true)}>
              ☰ Menu
            </button>
            <div className="topbar-title">{ALL_TITLES[activeModule]}</div>
          </div>

          <div className="topbar-right">
            <form className="topbar-search" onSubmit={handleQuickJump}>
              <input
                value={quickJump}
                onChange={(e) => setQuickJump(e.target.value)}
                placeholder="Jump: ORD..., WPID..., seller@email"
                aria-label="Quick module jump"
              />
              <button type="submit">Go</button>
            </form>
            <button className="bell-btn" onClick={() => navigateModule('notifications')}>
              <NavIcon name="notifications" />
              <span>Alerts</span>
              {alertCount !== null && alertCount > 0 && <span className="bell-badge">{alertCount}</span>}
            </button>
          </div>
        </header>

        <main className="content">
          <Outlet context={{ setAdminDisplayName }} />
        </main>
      </div>
    </div>
  );
}

function ProductsRoute() {
  const [searchParams] = useSearchParams();
  const q = searchParams.get('search') || '';
  const tab = searchParams.get('tab') || '';
  const allowedTabs = ['all', 'pending_approval', 'rejected', 'out_of_stock', 'inactive', 'ratings'] as const;
  const initialTab = allowedTabs.includes(tab as (typeof allowedTabs)[number])
    ? (tab as (typeof allowedTabs)[number])
    : 'all';
  return <ProductsPage key={`products:${q}:${initialTab}`} initialSearch={q} initialTab={initialTab} />;
}

function OrdersRoute() {
  const [searchParams] = useSearchParams();
  const q = searchParams.get('search') || '';
  return <OrdersPage key={`orders:${q}`} initialSearch={q} />;
}

function CustomersRoute() {
  const [searchParams] = useSearchParams();
  const q = searchParams.get('search') || '';
  return <CustomersPage key={`customers:${q}`} initialSearch={q} />;
}

function AdminProfileRoute() {
  const { setAdminDisplayName } = useOutletContext<{ setAdminDisplayName: (name: string) => void }>();
  return <AdminUsersPage onProfileUpdated={(name) => setAdminDisplayName(name)} />;
}

export function App() {
  const navigate = useNavigate();
  const location = useLocation();
  const { status } = useAuth();

  useEffect(() => {
    if (status === 'unauthenticated' && location.pathname === '/login') {
      document.title = 'Sign In | Philowins Admin';
    }
  }, [status, location.pathname]);

  const navigateModule = (key: AdminModuleKey) => navigate(MODULE_PATHS[key]);
  const selectSeller = (email: string) => navigate(getSellerProfilePath(email));

  return (
    <Routes>
      <Route element={<PublicOnlyRoute />}>
        <Route path="/login" element={<LoginPage />} />
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route element={<AdminShell />}>
          {ROUTE_ALIASES.map((a) => (
            <Route key={a.from} path={a.from} element={<Navigate to={a.to} replace />} />
          ))}

          <Route
            path={MODULE_PATHS.dashboard}
            element={<DashboardPage onNavigate={navigateModule} onSelectSeller={selectSeller} />}
          />
          <Route path={MODULE_PATHS.sellers} element={<SellersPage />} />
          <Route path={`${MODULE_PATHS.sellers}/:email`} element={<SellersPage />} />
          <Route path={MODULE_PATHS.products} element={<ProductsRoute />} />
          <Route path={MODULE_PATHS.categories} element={<CategoriesPage />} />
          <Route path={MODULE_PATHS.orders} element={<OrdersRoute />} />
          <Route path={MODULE_PATHS.customers} element={<CustomersRoute />} />
          <Route path={MODULE_PATHS.payments} element={<PaymentsPage />} />
          <Route
            path={MODULE_PATHS.earnings}
            element={
              <EarningsPage
                onSelectSeller={selectSeller}
                onOpenSettings={() => navigateModule('settings')}
              />
            }
          />
          <Route path={MODULE_PATHS.settlements} element={<SettlementsPage />} />
          <Route path={MODULE_PATHS.returns} element={<RefundsPage />} />
          <Route path={MODULE_PATHS.promotions} element={<PromotionsPage />} />
          <Route path={MODULE_PATHS.reports} element={<ReportsPage />} />
          <Route path={MODULE_PATHS.users} element={<AdminProfileRoute />} />
          <Route path={MODULE_PATHS.notifications} element={<NotificationsPage onNavigate={navigateModule} />} />
          <Route path={MODULE_PATHS.settings} element={<SettingsPage />} />
          <Route path={MODULE_PATHS.activity_logs} element={<ActivityLogsPage />} />

          <Route path="*" element={<Navigate to={MODULE_PATHS.dashboard} replace />} />
        </Route>
      </Route>
    </Routes>
  );
}
