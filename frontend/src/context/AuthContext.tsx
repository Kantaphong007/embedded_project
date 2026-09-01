import React, { createContext, useContext, useState, useEffect } from 'react';
import { clientApi } from '../api/client';

interface UserProfile {
  id: string;
  email: string;
  name: string;
  role: string;
}

interface AuthContextType {
  user: UserProfile | null;
  token: string | null;
  loading: boolean;
  login: (email: string, pass: string) => Promise<void>;
  register: (email: string, pass: string, name: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(() => {
    const saved = localStorage.getItem('user_profile');
    return saved ? JSON.parse(saved) : null;
  });
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('access_token'));
  const [loading, setLoading] = useState(false);

  const login = async (email: string, pass: string) => {
    const data = await clientApi.login(email, pass);
    setUser(data.user);
    setToken(data.access_token);
    localStorage.setItem('access_token', data.access_token);
    localStorage.setItem('user_profile', JSON.stringify(data.user));
  };

  const register = async (email: string, pass: string, name: string) => {
    const data = await clientApi.register(email, pass, name);
    setUser(data.user);
    setToken(data.access_token);
    localStorage.setItem('access_token', data.access_token);
    localStorage.setItem('user_profile', JSON.stringify(data.user));
  };

  const logout = () => {
    setUser(null);
    setToken(null);
    localStorage.removeItem('access_token');
    localStorage.removeItem('user_profile');
  };

  return (
    <AuthContext.Provider value={{ user, token, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
