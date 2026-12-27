import { createContext, useContext, useState, useEffect } from 'react';
import api, { logoutApi, refreshTokenApi } from '../services/api';

const AuthContext = createContext(null);
let restoreSessionRequest = null;

const restoreSession = () => {
  if (!restoreSessionRequest) {
    restoreSessionRequest = refreshTokenApi().finally(() => {
      restoreSessionRequest = null;
    });
  }
  return restoreSessionRequest;
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // On mount: silently restore session via refresh cookie.
  // If the refresh cookie is still valid (within 7 days), the user stays logged in
  // without ever touching localStorage.
  useEffect(() => {
    const loadSession = async () => {
      try {
        const { data } = await restoreSession();
        if (data?._id) {
          setUser(data);
          // Keep Authorization header in sync for any non-cookie callers
          if (data.token) {
            api.defaults.headers.common['Authorization'] = `Bearer ${data.token}`;
          }
        }
      } catch {
        // Refresh token missing or expired — user needs to log in
        setUser(null);
      } finally {
        setLoading(false);
      }
    };

    loadSession();
  }, []);

  /**
   * Called after a successful login / register / Google auth.
   * The HttpOnly cookies are already set by the server response —
   * we just store the non-sensitive user profile in React state.
   */
  const login = (userData) => {
    setUser(userData);
    if (userData?.token) {
      api.defaults.headers.common['Authorization'] = `Bearer ${userData.token}`;
    }
  };

  /**
   * Clears both HttpOnly cookies server-side and resets React state.
   */
  const logout = async () => {
    try {
      await logoutApi();
    } catch {
      // Ignore network errors — still clear local state
    }
    setUser(null);
    delete api.defaults.headers.common['Authorization'];
  };

  const updateUser = (updates) => {
    setUser((prev) => ({ ...prev, ...updates }));
    if (updates?.token) {
      api.defaults.headers.common['Authorization'] = `Bearer ${updates.token}`;
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
};
