import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { RoleDefinition } from '@shared/rbac';
import type { Organization, User } from '@shared/types';
import { apiRequest, getStoredToken, setStoredToken } from '../services/apiClient';

interface AuthState {
  user: User | null;
  organization: Organization | null;
  roleDefinition: RoleDefinition | null;
  loading: boolean;
  error: string | null;
  refreshSession: () => Promise<void>;
  setSession: (token: string, user: User, org: Organization, roleDef?: RoleDefinition) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [organization, setOrganization] = useState<Organization | null>(null);
  const [roleDefinition, setRoleDefinition] = useState<RoleDefinition | null>(null);
  const [loading, setLoading] = useState(Boolean(getStoredToken()));
  const [error, setError] = useState<string | null>(null);

  const refreshSession = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setOrganization(null);
      setRoleDefinition(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const data = await apiRequest<{
        user: User;
        organization: Organization;
        roleDefinition: RoleDefinition;
      }>('/auth/me');
      setUser(data.user);
      setOrganization(data.organization);
      setRoleDefinition(data.roleDefinition);
      setError(null);
    } catch (err) {
      setStoredToken(null);
      setUser(null);
      setOrganization(null);
      setRoleDefinition(null);
      setError(err instanceof Error ? err.message : 'Session expired');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshSession();
  }, [refreshSession]);

  const setSession = useCallback(
    (token: string, nextUser: User, nextOrg: Organization, nextRoleDef?: RoleDefinition) => {
      setStoredToken(token);
      setUser(nextUser);
      setOrganization(nextOrg);
      if (nextRoleDef) setRoleDefinition(nextRoleDef);
      setError(null);
      if (!nextRoleDef) {
        void refreshSession();
      }
    },
    [refreshSession]
  );

  const logout = useCallback(async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } catch {
      // ignore logout error if token already expired
    }
    setStoredToken(null);
    setUser(null);
    setOrganization(null);
    setRoleDefinition(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, organization, roleDefinition, loading, error, refreshSession, setSession, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
