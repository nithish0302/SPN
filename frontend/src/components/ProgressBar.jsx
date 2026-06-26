import React from 'react'

export default function ProgressBar({ value = 0, max = 100, showLabel = true }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0
  return (
    <div>
      {showLabel && (
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
          <span style={{ fontSize: '12px', color: '#6B7280', fontWeight: 500 }}>
            {value.toLocaleString()} / {max.toLocaleString()}
          </span>
          <span style={{ fontSize: '12px', color: '#1B4332', fontWeight: 600 }}>
            {pct}%
          </span>
        </div>
      )}
      <div className="progress-track">
        <div className="progress-fill" style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}
