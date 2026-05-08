import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { auth, User } from '../api/client';

type AuthState = { user: User | null; loading: boolean };

const AuthContext = createContext<AuthState & { login: (e: string, p: string) => Promise<void>; register: (b: { name: string; email: string; password: string; tenantName?: string }) => Promise<void>; logout: () => void }>(null!);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const loadUser = useCallback(async () => {
    const token = localStorage.getItem('token');
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const { user: u } = await auth.me();
      setUser(u);
    } catch {
      localStorage.removeItem('token');
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUser();
  }, [loadUser]);

  const login = useCallback(async (email: string, password: string) => {
    const { token, user: u } = await auth.login(email, password);
    localStorage.setItem('token', token);
    setUser(u);
  }, []);

  const register = useCallback(
    async (body: { name: string; email: string; password: string; tenantName?: string }) => {
      const { token, user: u } = await auth.register(body);
      localStorage.setItem('token', token);
      setUser(u);
    },
    []
  );

  const logout = useCallback(() => {
    localStorage.removeItem('token');
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
