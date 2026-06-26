import React, { useEffect } from 'react'

export default function BottomSheet({ isOpen, onClose, title, children }) {
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = ''
    }
    return () => { document.body.style.overflow = '' }
  }, [isOpen])

  if (!isOpen) return null

  return (
    <>
      <div className="bottom-sheet-backdrop" onClick={onClose} />
      <div className="bottom-sheet">
        <div className="bottom-sheet-handle" />
        <div style={{ padding: '16px 20px 20px' }}>
          {title && (
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: '20px',
            }}>
              <h2 style={{
                fontFamily: "'Poppins', sans-serif",
                fontSize: '17px',
                fontWeight: 600,
                color: '#1A1A1A',
                margin: 0,
              }}>
                {title}
              </h2>
              <button
                onClick={onClose}
                style={{
                  background: '#F1F3F0',
                  border: 'none',
                  borderRadius: '50%',
                  width: '32px',
                  height: '32px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '18px',
                  color: '#6B7280',
                  flexShrink: 0,
                }}
              >
                ×
              </button>
            </div>
          )}
          {children}
        </div>
      </div>
    </>
  )
}
