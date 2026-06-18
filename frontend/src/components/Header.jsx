import React from 'react';
import { useAuthStore } from '../store/authStore';
import { useNavigate } from 'react-router-dom';
import { LogOut } from 'lucide-react';

const Header = () => {
  const { logout } = useAuthStore();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <header className="h-16 bg-surface border-b border-slate-200 flex items-center px-6 justify-between shrink-0">
      <div className="font-medium text-slate-800">ERP Portal</div>
      
      <button 
        onClick={handleLogout}
        className="flex items-center gap-2 text-slate-500 hover:text-slate-800 hover:bg-slate-100 px-4 py-2 rounded-md transition-colors"
      >
        <LogOut size={18} />
        <span className="font-medium">Logout</span>
      </button>
    </header>
  );
};

export default Header;
