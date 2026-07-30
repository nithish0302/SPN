import React from 'react'
import TopBar from '../components/TopBar'
import BottomNav from '../components/BottomNav'
import Sidebar from '../components/Sidebar'

export default function MainLayout({ children, title, showBack = false, rightContent, onBack }) {
  return (
    <div className="app-wrapper">
      {/* Desktop sidebar — hidden on mobile via CSS */}
      <Sidebar />

      {/* Main content area — full width on mobile, offset by sidebar on desktop */}
      <div className="main-area" style={{ flex: 1, minWidth: 0, maxWidth: '100%' }}>
        <TopBar
          title={title}
          showBack={showBack}
          rightContent={rightContent}
          onBack={onBack}
        />
        <div>
          {children}
        </div>
      </div>

      {/* Mobile bottom nav — hidden on desktop via CSS */}
      <BottomNav />
    </div>
  )
}
