import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  api,
  isAdminTokenValid,
  session,
  SESSION_STORAGE_KEYS,
  setUnauthorizedHandler,
  type AdminUser,
} from './api';
import { BrandLogo, clearSellerOptionsCache } from './components/ui';
import { MODULE_PATHS } from './routes';

export type AuthStatus = 'checking' | 'authenticated' | 'unauthenticated';

interface AuthContextValue {
  status: AuthStatus;
  user: AdminUser | null;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const [status, setStatus] = useState<AuthStatus>(() =>
    isAdminTokenValid(session.token()) && session.user()?.role === 'admin'
      ? 'checking'
      : 'unauthenticated'
  );
  const [user, setUser] = useState<AdminUser | null>(() => {
    const token = session.token();
    const savedUser = session.user();
    return isAdminTokenValid(token) && savedUser?.role === 'admin' ? savedUser : null;
  });

  const signOut = useCallback(() => {
    session.clear();
    clearSellerOptionsCache();
    setUser(null);
    setStatus('unauthenticated');
    navigate('/login', { replace: true });
  }, [navigate]);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      session.clear();
      clearSellerOptionsCache();
      setUser(null);
      setStatus('unauthenticated');
      navigate('/login', { replace: true });
    });
    return () => setUnauthorizedHandler(null);
  }, [navigate]);

  useEffect(() => {
    let active = true;
    const verifyBootSession = async () => {
      const token = session.token();
      const savedUser = session.user();
      if (!isAdminTokenValid(token) || savedUser?.role !== 'admin') {
        session.clear();
        if (active) {
          setUser(null);
          setStatus('unauthenticated');
        }
        return;
      }
      try {
        const res = await api.me();
        if (!active) return;
        if (res.user?.role !== 'admin') {
          session.clear();
          setUser(null);
          setStatus('unauthenticated');
          return;
        }
        session.save(token!, res.user);
        setUser(res.user);
        setStatus('authenticated');
      } catch {
        if (!active) return;
        if (!isAdminTokenValid(session.token())) {
          session.clear();
          setUser(null);
          setStatus('unauthenticated');
        } else {
          // Keep verified unexpired session only if API check wasn't 401 (401 clears via handler)
          const current = session.user();
          if (current?.role === 'admin') {
            setUser(current);
            setStatus('authenticated');
          } else {
            session.clear();
            setUser(null);
            setStatus('unauthenticated');
          }
        }
      }
    };
    void verifyBootSession();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const syncAuthFromStorage = () => {
      const token = session.token();
      const savedUser = session.user();
      const valid = isAdminTokenValid(token) && savedUser?.role === 'admin';
      if (!valid) {
        session.clear();
        setUser(null);
        setStatus('unauthenticated');
      } else {
        setUser(savedUser);
        setStatus('authenticated');
      }
    };

    const handlePageShow = () => {
      syncAuthFromStorage();
    };

    const handlePopState = () => {
      syncAuthFromStorage();
    };

    const handleStorage = (e: StorageEvent) => {
      if (!e.key || e.key === SESSION_STORAGE_KEYS.token || e.key === SESSION_STORAGE_KEYS.user) {
        syncAuthFromStorage();
      }
    };

    window.addEventListener('pageshow', handlePageShow);
    window.addEventListener('popstate', handlePopState);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener('pageshow', handlePageShow);
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const res = await api.login(email, password);
    if (res.user?.role !== 'admin') {
      throw new Error('Unauthorized account role for Admin Central.');
    }
    session.save(res.token, res.user);
    setUser(res.user);
    setStatus('authenticated');
  }, []);

  return (
    <AuthContext.Provider value={{ status, user, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

function SessionCheckingScreen() {
  return (
    <div className="login-wrap">
      <div className="login-card" style={{ alignItems: 'center', textAlign: 'center', gap: 12 }}>
        <div className="login-brand-head" style={{ width: '100%' }}>
          <BrandLogo showSub={false} />
          <span className="portal-pill">ADMIN CENTRAL</span>
        </div>
        <div className="muted">Verifying your admin session…</div>
      </div>
    </div>
  );
}

export function ProtectedRoute() {
  const { status, user } = useAuth();
  const location = useLocation();

  if (status === 'checking') {
    return <SessionCheckingScreen />;
  }

  if (status !== 'authenticated' || !user || !isAdminTokenValid(session.token())) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: `${location.pathname}${location.search}` }}
      />
    );
  }

  return <Outlet />;
}

export function PublicOnlyRoute() {
  const { status, user } = useAuth();
  const location = useLocation();

  if (status === 'checking') {
    return <SessionCheckingScreen />;
  }

  if (status === 'authenticated' && user && isAdminTokenValid(session.token())) {
    const from = (location.state as { from?: string } | null)?.from;
    const target =
      from && from !== '/login' && !from.startsWith('/login?')
        ? from
        : MODULE_PATHS.dashboard;
    return <Navigate to={target} replace />;
  }

  return <Outlet />;
}
