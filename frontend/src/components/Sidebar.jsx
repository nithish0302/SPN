import React from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { Home, Users, ClipboardList, Package, MoreHorizontal, LogOut, FileText } from 'lucide-react'
import { useLang } from '../context/LangContext'
import { useAuthStore } from '../store/authStore'

const navItems = [
  { path: '/dashboard', icon: Home, key: 'dashboard' },
  { path: '/workers', icon: Users, key: 'workers' },
  { path: '/assignments', icon: ClipboardList, key: 'assignments' },
  { path: '/inventory', icon: Package, key: 'inventory' },
  { path: '/master-data', icon: FileText, key: 'Master Data' },
  { path: '/billing', icon: ClipboardList, key: 'billing' },
  { path: '/more', icon: MoreHorizontal, key: 'more' },
]

export default function Sidebar() {
  const { t, lang, toggleLang } = useLang()
  const logout = useAuthStore(s => s.logout)
  const navigate = useNavigate()
  const location = useLocation()

  const isActive = (path) => {
    if (path === '/inventory') return location.pathname.startsWith('/inventory')
    if (path === '/billing') return location.pathname.startsWith('/billing')
    if (path === '/master-data') return location.pathname.startsWith('/master-data')
    if (path === '/more') return location.pathname.startsWith('/more')
    return location.pathname === path || location.pathname.startsWith(path + '/')
  }

  const handleLogout = () => {
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <aside className="sidebar">
      {/* Logo */}
      <div className="sidebar-logo-area">
        <div style={{
          width: '36px', height: '36px', borderRadius: '10px',
          background: 'rgba(224, 180, 88, 0.16)',
          border: '1px solid rgba(224, 180, 88, 0.45)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: '20px', flexShrink: 0,
        }}>
          <img
            src="/SPN_LOGO.jpeg"
            alt="SPN TEX"
            style={{ height: '32px', width: '32px', objectFit: 'contain', borderRadius: '4px' }}
          />
        </div>
        <div>
          <div style={{ fontFamily: "'Poppins', sans-serif", fontWeight: 700, fontSize: '16px', color: 'var(--color-champagne-gold)', lineHeight: 1.1 }}>
            SPN TEX
          </div>
          <div style={{ fontSize: '11px', color: 'rgba(245, 244, 241, 0.6)', marginTop: '2px' }}>
            Production ERP
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="sidebar-nav">
        {navItems.map(({ path, icon: Icon, key }) => (
          <NavLink
            key={path}
            to={path}
            className={`sidebar-nav-item ${isActive(path) ? 'active' : ''}`}
          >
            <Icon size={20} strokeWidth={isActive(path) ? 2.5 : 1.8} style={{ flexShrink: 0 }} />
            <span>{key === 'Master Data' ? 'Master Data' : t(key)}</span>
          </NavLink>
        ))}
      </nav>

      {/* Footer: Lang toggle + Logout */}
      <div className="sidebar-footer">
        <button
          onClick={toggleLang}
          style={{
            display: 'flex', alignItems: 'center', gap: '8px',
            width: '100%', padding: '9px 14px', borderRadius: '10px',
            background: 'rgba(255,255,255,0.08)', border: 'none', cursor: 'pointer',
            color: 'rgba(255,255,255,0.7)', fontSize: '13px', fontWeight: 500,
            marginBottom: '6px', transition: 'background 0.15s',
          }}
        >
          <span style={{ fontSize: '16px' }}>{lang === 'en' ? '🇮🇳' : '🌐'}</span>
          {lang === 'en' ? 'தமிழ்' : 'English'}
        </button>

        <button
          onClick={handleLogout}
          style={{
            display: 'flex', alignItems: 'center', gap: '8px',
            width: '100%', padding: '9px 14px', borderRadius: '10px',
            background: 'transparent', border: 'none', cursor: 'pointer',
            color: 'rgba(255,255,255,0.5)', fontSize: '13px', fontWeight: 500,
            transition: 'background 0.15s, color 0.15s',
          }}
          onMouseEnter={e => { e.currentTarget.style.background = 'rgba(220,38,38,0.15)'; e.currentTarget.style.color = '#FCA5A5' }}
          onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'rgba(255,255,255,0.5)' }}
        >
          <LogOut size={16} />
          {lang === 'en' ? 'Logout' : 'வெளியேறு'}
        </button>
      </div>
    </aside>
  )
}
