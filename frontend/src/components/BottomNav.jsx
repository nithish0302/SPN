import React from 'react'
import { useNavigate, useLocation, NavLink } from 'react-router-dom'
import { Home, Users, ClipboardList, Package, MoreHorizontal } from 'lucide-react'
import { useLang } from '../context/LangContext'

const tabs = [
  { path: '/dashboard',    icon: Home,          key: 'dashboard'    },
  { path: '/workers',      icon: Users,         key: 'workers'      },
  { path: '/assignments',  icon: ClipboardList, key: 'assignments'  },
  { path: '/inventory',    icon: Package,       key: 'inventory'    },
  { path: '/more',         icon: MoreHorizontal,key: 'more'         },
]

export default function BottomNav() {
  const { t } = useLang()
  const location = useLocation()

  const isActive = (path) => {
    if (path === '/inventory') {
      return location.pathname.startsWith('/inventory')
    }
    if (path === '/more') {
      return location.pathname.startsWith('/more') || location.pathname.startsWith('/master')
    }
    return location.pathname === path || location.pathname.startsWith(path + '/')
  }

  return (
    <nav className="bottom-nav">
      {tabs.map(({ path, icon: Icon, key }) => (
        <NavLink
          key={path}
          to={path}
          className={`nav-item ${isActive(path) ? 'active' : ''}`}
        >
          <Icon size={22} strokeWidth={isActive(path) ? 2.5 : 1.8} />
          <span className="nav-item-label">{t(key)}</span>
        </NavLink>
      ))}
    </nav>
  )
}
