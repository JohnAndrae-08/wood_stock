import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { api, clearToken, getToken, setToken as storeToken } from '../lib/api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);

  const bootstrap = useCallback(async () => {
    setLoading(true);
    try {
      const status = await api('/setup/status');
      if (status.needsSetup) {
        setNeedsSetup(true);
        setUser(null);
        return;
      }
      setNeedsSetup(false);
      if (getToken()) {
        try {
          const result = await api('/auth/me');
          setUser(result.user);
        } catch {
          clearToken();
          setUser(null);
        }
      }
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    bootstrap();
  }, [bootstrap]);

  useEffect(() => {
    const handleLogout = () => setUser(null);
    window.addEventListener('woodstock:unauthorized', handleLogout);
    return () => window.removeEventListener('woodstock:unauthorized', handleLogout);
  }, []);

  const login = useCallback((token, nextUser) => {
    storeToken(token);
    setUser(nextUser);
    setNeedsSetup(false);
  }, []);

  const logout = useCallback(() => {
    clearToken();
    setUser(null);
  }, []);

  const hasPermission = useCallback(
    (permission) => {
      if (!user) return false;
      if (user.role === 'owner') return true;
      return user.permissions.includes(permission);
    },
    [user]
  );

  const refresh = useCallback(async () => {
    const result = await api('/auth/me');
    setUser(result.user);
    return result.user;
  }, []);

  const value = useMemo(
    () => ({
      user,
      loading,
      needsSetup,
      login,
      logout,
      hasPermission,
      refresh,
      setUser,
      isOwner: user?.role === 'owner',
    }),
    [user, loading, needsSetup, login, logout, hasPermission, refresh]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
