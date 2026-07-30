import React from 'react'

export default function EmptyState({ icon: Icon, message, subtext, action, actionLabel }) {
  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '48px 24px',
      textAlign: 'center',
      gap: '12px',
    }}>
      {Icon && (
        <div style={{
          width: '64px',
          height: '64px',
          borderRadius: '50%',
          background: '#F1F3F0',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: '4px',
        }}>
          <Icon size={28} color="#9CA3AF" />
        </div>
      )}
      <p style={{
        fontFamily: "'Poppins', sans-serif",
        fontWeight: 600,
        fontSize: '15px',
        color: '#374151',
        margin: 0,
      }}>
        {message}
      </p>
      {subtext && (
        <p style={{ fontSize: '13px', color: '#9CA3AF', margin: 0 }}>
          {subtext}
        </p>
      )}
      {action && actionLabel && (
        <button className="btn-primary" onClick={action} style={{ marginTop: '8px', width: 'auto', padding: '10px 24px' }}>
          {actionLabel}
        </button>
      )}
    </div>
  )
}
