import React from 'react'
import { useNavigate } from 'react-router-dom'
import { Package, Layers, Wind } from 'lucide-react'
import { useLang } from '../context/LangContext'
import MainLayout from '../layouts/MainLayout'

export default function Inventory() {
  const { t } = useLang()
  const navigate = useNavigate()

  const sections = [
    {
      icon: Layers,
      title: t('towelStock'),
      description: 'View produced towel quantities by type and color',
      color: '#8a6414',
      bg: '#fbf5e6',
      path: '/inventory/towel-stock',
    },
    {
      icon: Wind,
      title: 'Wrap Stock',
      description: 'Manage raw wrap material inventory by type and color',
      color: '#26221c',
      bg: '#ebe9e2',
      path: '/inventory/wrap-stock',
    },
    {
      icon: Package,
      title: t('coneStock'),
      description: 'Manage cone weights, issue and receive stock',
      color: '#8a6414',
      bg: '#fbf5e6',
      path: '/inventory/cone-stock',
    },
  ]


  return (
    <MainLayout>
      <div className="page-content">
        <h1 style={{ fontFamily: "'Poppins', sans-serif", fontWeight: 700, fontSize: '20px', color: '#1A1A1A', marginBottom: '20px', marginTop: '4px' }}>
          {t('inventory')}
        </h1>
        {sections.map(section => (
          <div
            key={section.path}
            className="card"
            style={{ marginBottom: '12px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '14px' }}
            onClick={() => navigate(section.path)}
          >
            <div style={{
              width: '48px', height: '48px', borderRadius: '14px',
              background: section.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
            }}>
              <section.icon size={24} color={section.color} />
            </div>
            <div>
              <p style={{ fontFamily: "'Poppins', sans-serif", fontWeight: 600, fontSize: '16px', color: '#1A1A1A', margin: '0 0 3px' }}>
                {section.title}
              </p>
              <p style={{ fontSize: '12px', color: '#6B7280', margin: 0 }}>{section.description}</p>
            </div>
          </div>
        ))}
      </div>
    </MainLayout>
  )
}
