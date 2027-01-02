import { create } from 'zustand';

// Attempt to parse existing data from localStorage on load
const storedToken = localStorage.getItem('token');
let storedUser = null;
try {
  storedUser = JSON.parse(localStorage.getItem('user'));
} catch {
  localStorage.removeItem('user');
}

export const useAuthStore = create((set) => ({
  token: storedToken || null,
  user: storedUser,
  isAuthenticated: !!storedToken,

  login: (token, user) => {
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(user));
    set({ token, user, isAuthenticated: true });
  },

  logout: () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    set({ token: null, user: null, isAuthenticated: false });
  },
}));
