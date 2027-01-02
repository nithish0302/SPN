import { useNavigate } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { useLang } from '../context/LangContext'

export default function TopBar({ title, showBack = false, rightContent, onBack }) {
  const navigate = useNavigate()
  const { lang, toggleLang } = useLang()

  const handleBack = () => {
    if (onBack) onBack()
    else navigate(-1)
  }

  return (
    <div className="topbar">
      {/* Left: back button (detail pages) or SPN TEX logo (mobile home pages) */}
      {showBack ? (
        <button
          aria-label="Go back" onClick={handleBack}
          style={{
            background: 'rgba(255,255,255,0.15)',
            border: 'none',
            borderRadius: '8px',
            padding: '6px',
            cursor: 'pointer',
            color: '#FFFFFF',
            display: 'flex',
            alignItems: 'center',
            flexShrink: 0,
          }}
        >
          <ArrowLeft size={20} />
        </button>
      ) : (
        /* Show SPN TEX on mobile (no sidebar); hidden on desktop via display-none in CSS */
        <div
          className="topbar-mobile-logo"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            flexShrink: 0,
          }}
        >
          {/* <img
            src="/SPN_LOGO.jpeg"
            alt="SPN TEX"
            style={{ height: '32px', width: '32px', objectFit: 'contain', borderRadius: '4px' }}
          /> */}
          <span style={{
            fontFamily: "'Poppins', sans-serif",
            fontWeight: 700,
            fontSize: '18px',
            color: 'var(--color-champagne-gold)',
            letterSpacing: '-0.3px',
          }}>SPN TEX</span>
        </div>
      )}

      {/* Center: page title */}
      <div style={{
        flex: 1,
        fontFamily: lang === 'ta' ? "'Noto Sans Tamil', sans-serif" : "'Poppins', sans-serif",
        fontWeight: 600,
        fontSize: '16px',
        color: '#FFFFFF',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap',
        paddingLeft: showBack ? '4px' : '0',
      }}>
        {title || ''}
      </div>

      {/* Right: custom content + lang toggle */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
        {rightContent}
        <button
          aria-label="Change language" onClick={toggleLang}
          style={{
            background: 'rgba(255,255,255,0.15)',
            border: '1px solid rgba(255,255,255,0.3)',
            borderRadius: '8px',
            padding: '5px 10px',
            cursor: 'pointer',
            color: '#FFFFFF',
            fontFamily: lang === 'ta' ? "'Noto Sans Tamil', sans-serif" : "'Inter', sans-serif",
            fontSize: '12px',
            fontWeight: 600,
            letterSpacing: '0.3px',
            transition: 'background 0.15s',
          }}
        >
          {lang === 'en' ? 'தமி' : 'EN'}
        </button>
      </div>
    </div>
  )
}
