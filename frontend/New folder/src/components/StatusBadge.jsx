import React from 'react'

const statusConfig = {
  active:     { label: 'Active',     cls: 'badge-active'    },
  completed:  { label: 'Completed',  cls: 'badge-completed' },
  'in-use':   { label: 'In Use',     cls: 'badge-in-use'    },
  available:  { label: 'Available',  cls: 'badge-active'    },
  inactive:   { label: 'Inactive',   cls: 'badge-inactive'  },
}

export default function StatusBadge({ status, label }) {
  const cfg = statusConfig[status] || { label: status, cls: 'badge-completed' }
  return (
    <span style={{
      display: 'inline-flex',
      alignItems: 'center',
      padding: '3px 10px',
      borderRadius: '20px',
      fontSize: '12px',
      fontWeight: 600,
    }} className={cfg.cls}>
      {label || cfg.label}
    </span>
  )
}
