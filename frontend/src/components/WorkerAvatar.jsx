import React from 'react'

function getInitials(name = '') {
  return name.split(' ').slice(0, 2).map(w => w[0]?.toUpperCase() || '').join('')
}

export default function WorkerAvatar({ name = '', size = 40 }) {
  return (
    <div
      className="worker-avatar"
      style={{ width: size, height: size, fontSize: size * 0.35 }}
    >
      {getInitials(name) || '?'}
    </div>
  )
}
