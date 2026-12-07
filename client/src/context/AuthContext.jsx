import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { api, getStoredToken, setStoredToken } from '../api/client.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [learner, setLearner] = useState(null);
  const [loading, setLoading] = useState(true);

  const refreshProfile = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setLearner(null);
      setLoading(false);
      return null;
    }
    try {
      const data = await api.getMe();
      setLearner(data.learner);
      return data;
    } catch {
      setStoredToken(null);
      setLearner(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshProfile();
  }, [refreshProfile]);

  const login = async (identifier, password) => {
    const res = await api.login({ identifier, password });
    setStoredToken(res.token);
    setLearner(res.learner);
    return res.learner;
  };

  const register = async (payload) => {
    const res = await api.register(payload);
    setStoredToken(res.token);
    setLearner(res.learner);
    return res.learner;
  };

  const demoLogin = async (role = 'student') => {
    const res = await api.demoLogin(role);
    setStoredToken(res.token);
    setLearner(res.learner);
    return res.learner;
  };

  const logout = () => {
    setStoredToken(null);
    setLearner(null);
  };

  const updateLearnerState = (updated) => {
    if (updated) setLearner(updated);
  };

  return (
    <AuthContext.Provider
      value={{
        learner,
        loading,
        isAuthenticated: Boolean(learner),
        login,
        register,
        demoLogin,
        logout,
        refreshProfile,
        updateLearnerState,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
