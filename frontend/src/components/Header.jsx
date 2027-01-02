import { useAuthStore } from '../store/authStore';
import { useNavigate } from 'react-router-dom';
import { LogOut, Menu } from 'lucide-react';

const Header = ({ toggleSidebar }) => {
  const { logout } = useAuthStore();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <header className="min-h-[64px] bg-white border-b border-slate-200 flex items-center px-4 md:px-6 justify-between shrink-0 shadow-sm z-10">
      <div className="flex items-center gap-4">
        <button 
          aria-label="Toggle navigation" onClick={toggleSidebar}
          className="md:hidden p-2 -ml-2 text-slate-600 hover:bg-slate-100 rounded-md transition-colors"
        >
          <Menu size={24} />
        </button>
        <div className="font-semibold text-slate-800 text-lg hidden sm:block">ERP Portal</div>
      </div>
      
      <button 
        aria-label="Log out" onClick={handleLogout}
        className="flex items-center gap-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 px-4 py-2 min-h-[44px] rounded-md transition-colors font-medium"
      >
        <LogOut size={18} />
        <span className="hidden sm:inline">Logout</span>
      </button>
    </header>
  );
};

export default Header;
