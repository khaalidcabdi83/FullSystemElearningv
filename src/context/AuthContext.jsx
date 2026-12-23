import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import authService from '../services/authService';
import { ROLES, TOKEN_STORAGE_KEY, USER_STORAGE_KEY } from '../utils/constants';
import { normalizeObjectResponse } from '../utils/formatters';

const AuthContext = createContext(null);

function readStoredUser() {
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => readStoredUser());
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_STORAGE_KEY));
  const [loading, setLoading] = useState(Boolean(localStorage.getItem(TOKEN_STORAGE_KEY)));
  const [authNotice, setAuthNotice] = useState(null);

  const persistSession = useCallback((nextToken, nextUser) => {
    if (nextToken) {
      localStorage.setItem(TOKEN_STORAGE_KEY, nextToken);
      setToken(nextToken);
    }
    if (nextUser) {
      localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(nextUser));
      setUser(nextUser);
    }
    setAuthNotice(null);
  }, []);

  const clearSession = useCallback((notice = null) => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    localStorage.removeItem(USER_STORAGE_KEY);
    setToken(null);
    setUser(null);
    if (notice) setAuthNotice(notice);
  }, []);

  const refreshUser = useCallback(async () => {
    const activeToken = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (!activeToken) {
      setLoading(false);
      return null;
    }
    try {
      const stored = readStoredUser();
      const isAdminAccount =
        stored?.role === ROLES.ADMIN || stored?.role === ROLES.SUPER_ADMIN;
      const res = isAdminAccount ? await authService.adminMe() : await authService.me();
      const data = normalizeObjectResponse(res);
      const fetchedUser = data.user || data;
      if (!fetchedUser || !fetchedUser.id) {
        clearSession();
        return null;
      }
      if (String(fetchedUser.status).toLowerCase() === 'suspended') {
        clearSession('Your account has been suspended by an administrator.');
        return null;
      }
      localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(fetchedUser));
      setUser(fetchedUser);
      return fetchedUser;
    } catch {
      clearSession();
      return null;
    } finally {
      setLoading(false);
    }
  }, [clearSession]);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  useEffect(() => {
    const handleExpired = (e) => {
      clearSession(e.detail?.message || 'Your session has expired. Please sign in again.');
    };
    const handleSuspended = (e) => {
      clearSession(e.detail?.message || 'Your account has been suspended.');
    };

    window.addEventListener('aqoonlearn:session-expired', handleExpired);
    window.addEventListener('aqoonlearn:account-suspended', handleSuspended);
    return () => {
      window.removeEventListener('aqoonlearn:session-expired', handleExpired);
      window.removeEventListener('aqoonlearn:account-suspended', handleSuspended);
    };
  }, [clearSession]);

  const login = async (credentials) => {
    const res = await authService.login(credentials);
    const data = normalizeObjectResponse(res);
    const nextToken = data.token || data.access_token;
    const nextUser = data.user || data;
    if (String(nextUser?.status).toLowerCase() === 'suspended') {
      throw new Error('This account has been suspended. Please contact support.');
    }
    persistSession(nextToken, nextUser);
    return nextUser;
  };

  const adminLogin = async (credentials) => {
    const res = await authService.adminLogin(credentials);
    const data = normalizeObjectResponse(res);
    const nextToken = data.token || data.access_token;
    const nextUser = data.user || data;
    if (String(nextUser?.status).toLowerCase() === 'suspended') {
      throw new Error('This administrator account is suspended.');
    }
    persistSession(nextToken, nextUser);
    return nextUser;
  };

  const register = async (payload) => {
    const res = await authService.register(payload);
    const data = normalizeObjectResponse(res);
    const nextToken = data.token || data.access_token;
    const nextUser = data.user || data;
    if (nextToken && nextUser) {
      persistSession(nextToken, nextUser);
    }
    return data;
  };

  const logout = async () => {
    const isAdminUser =
      user?.role === ROLES.ADMIN || user?.role === ROLES.SUPER_ADMIN;
    try {
      if (token) {
        if (isAdminUser) await authService.adminLogout();
        else await authService.logout();
      }
    } catch {
      // Proceed to clear local session even if backend token already expired
    } finally {
      clearSession();
    }
  };

  const updateUserState = (partial) => {
    setUser((prev) => {
      const updated = { ...(prev || {}), ...partial };
      localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(updated));
      return updated;
    });
  };

  const role = String(user?.role || '').toLowerCase();
  const isSuspended = String(user?.status || '').toLowerCase() === 'suspended';
  const isAuthenticated = Boolean(token && user && !isSuspended);
  const isStudent = isAuthenticated && role === ROLES.STUDENT;
  const isSuperAdmin = isAuthenticated && role === ROLES.SUPER_ADMIN;
  const isAdmin = isAuthenticated && (role === ROLES.ADMIN || role === ROLES.SUPER_ADMIN);

  const hasPermission = useCallback(
    (permission) => {
      if (!isAdmin) return false;
      if (isSuperAdmin) return true;
      if (!permission) return true;
      const perms = Array.isArray(user?.permissions) ? user.permissions : [];
      return perms.includes('*') || perms.includes(permission);
    },
    [isAdmin, isSuperAdmin, user]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        authNotice,
        clearAuthNotice: () => setAuthNotice(null),
        isAuthenticated,
        isStudent,
        isAdmin,
        isSuperAdmin,
        isSuspended,
        hasPermission,
        login,
        adminLogin,
        register,
        logout,
        refreshUser,
        updateUserState,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
