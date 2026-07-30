import React from 'react'

function SkeletonBlock({ height = 20, width = '100%', radius = 8, style = {} }) {
  return (
    <div
      className="skeleton"
      style={{ height, width, borderRadius: radius, ...style }}
    />
  )
}

export function SkeletonCard() {
  return (
    <div className="card" style={{ marginBottom: '12px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '12px' }}>
        <SkeletonBlock height={40} width={40} radius={50} />
        <div style={{ flex: 1 }}>
          <SkeletonBlock height={16} width="60%" style={{ marginBottom: '6px' }} />
          <SkeletonBlock height={12} width="40%" />
        </div>
      </div>
      <SkeletonBlock height={12} style={{ marginBottom: '6px' }} />
      <SkeletonBlock height={8} width="80%" />
    </div>
  )
}

export function SkeletonList({ count = 3 }) {
  return (
    <div>
      {Array.from({ length: count }).map((_, i) => (
        <SkeletonCard key={i} />
      ))}
    </div>
  )
}

export function SkeletonStat() {
  return (
    <div className="stat-card">
      <SkeletonBlock height={32} width="50%" style={{ marginBottom: '6px' }} />
      <SkeletonBlock height={12} width="70%" />
    </div>
  )
}
