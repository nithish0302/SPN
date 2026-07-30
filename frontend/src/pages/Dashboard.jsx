import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertTriangle, Plus, ChevronRight, FileText, Package, Layers } from 'lucide-react'
import api from '../services/api'
import toast from 'react-hot-toast'
import { useLang } from '../context/LangContext'
import MainLayout from '../layouts/MainLayout'
import WorkerAvatar from '../components/WorkerAvatar'
import { SkeletonList, SkeletonStat } from '../components/SkeletonLoader'

export default function Dashboard() {
  const { t } = useLang()
  const navigate = useNavigate()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.get('/dashboard')
      .then(res => setData(res.data.data))
      .catch(() => toast.error(t('error')))
      .finally(() => setLoading(false))
  }, [])

  const hour = new Date().getHours()
  const greeting = hour < 12 ? '🌅 Good morning' : hour < 17 ? '☀️ Good afternoon' : '🌙 Good evening'

  return (
    <MainLayout>
      <div className="page-content">
        {/* Greeting */}
        <div style={{ marginBottom: '20px' }}>
          <p style={{ fontSize: '13px', color: '#6B7280', margin: '0 0 2px' }}>{greeting}</p>
          <h1 style={{
            fontFamily: "'Poppins', sans-serif",
            fontSize: '22px',
            fontWeight: 700,
            color: '#1A1A1A',
            margin: 0,
          }}>
            SPN TEX 👋
          </h1>
        </div>

        {/* Stat Cards — .stat-grid: 2 cols mobile, 4 cols desktop */}
        <div className="stat-grid">
          {loading ? (
            <>
              <div><SkeletonStat /></div>
              <div><SkeletonStat /></div>
              <div><SkeletonStat /></div>
            </>
          ) : (
            <>
              <div className="stat-card" style={{ cursor: 'pointer' }} onClick={() => navigate('/assignments')}>
                <div className="stat-number">{data?.activeAssignmentCount ?? 0}</div>
                <div className="stat-label">{t('activeAssignments')}</div>
              </div>
              <div className="stat-card" style={{ cursor: 'pointer' }} onClick={() => navigate('/workers')}>
                <div className="stat-number">{data?.activeWorkerCount ?? 0}</div>
                <div className="stat-label">{t('workersActive')}</div>
              </div>
              <div
                className="stat-card"
                style={{ cursor: 'pointer', background: data?.totalPendingBalance > 0 ? '#FFF7ED' : undefined }}
                onClick={() => navigate('/payments')}
              >
                <div className="stat-number" style={{ color: data?.totalPendingBalance > 0 ? '#C05621' : undefined }}>
                  ₹{(data?.totalPendingBalance ?? 0).toLocaleString()}
                </div>
                <div className="stat-label" style={{ color: data?.totalPendingBalance > 0 ? '#C05621' : undefined }}>Pending Payments</div>
              </div>
              <div className="stat-card" style={{ cursor: 'pointer' }} onClick={() => navigate('/inventory/cone-stock')}>
                <div className="stat-number">{data?.lowStockCones?.length ?? 0}</div>
                <div className="stat-label" style={{ color: data?.lowStockCones?.length > 0 ? '#C05621' : undefined }}>{t('lowConeStock')}</div>
              </div>
            </>
          )}
        </div>

        {/* Business Stats Row */}
        <div className="stat-grid" style={{ marginTop: '12px', marginBottom: '20px' }}>
          {loading ? (
            <>
              <div><SkeletonStat /></div>
              <div><SkeletonStat /></div>
              <div><SkeletonStat /></div>
            </>
          ) : (
            <>
              <div className="stat-card" style={{ cursor: 'pointer' }} onClick={() => navigate('/billing')}>
                <div className="stat-number">₹{(data?.totalInvoicedThisMonth ?? 0).toLocaleString('en-IN')}</div>
                <div className="stat-label">This Month Invoiced</div>
              </div>
              <div
                className="stat-card"
                style={{ cursor: 'pointer', background: data?.totalCustomerPending > 0 ? '#FFF7ED' : undefined }}
                onClick={() => navigate('/billing')}
              >
                <div className="stat-number" style={{ color: data?.totalCustomerPending > 0 ? '#C05621' : undefined }}>
                  ₹{(data?.totalCustomerPending ?? 0).toLocaleString('en-IN')}
                </div>
                <div className="stat-label" style={{ color: data?.totalCustomerPending > 0 ? '#C05621' : undefined }}>Pending Payments</div>
              </div>
              <div className="stat-card" style={{ cursor: 'pointer' }} onClick={() => navigate('/billing')}>
                <div className="stat-number">{data?.invoicesThisMonthCount ?? 0}</div>
                <div className="stat-label">Invoices This Month</div>
              </div>
            </>
          )}
        </div>

        {/* Quick Actions */}
        <div style={{ marginBottom: '20px' }}>
          <p className="section-title">Quick Actions</p>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px' }}>
            <button
              onClick={() => navigate('/billing')}
              style={{ background: '#F0FDF4', border: '1px solid #BBF7D0', padding: '12px 8px', borderRadius: '12px', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}
            >
              <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: '#DCFCE7', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <FileText size={16} color="#16A34A" />
              </div>
              <span style={{ fontSize: '11px', fontWeight: 600, color: '#166534', textAlign: 'center' }}>New<br/>Invoice</span>
            </button>
            <button
              onClick={() => navigate('/inventory/cone-stock')}
              style={{ background: '#F0FDF4', border: '1px solid #BBF7D0', padding: '12px 8px', borderRadius: '12px', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}
            >
              <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: '#DCFCE7', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Package size={16} color="#16A34A" />
              </div>
              <span style={{ fontSize: '11px', fontWeight: 600, color: '#166534', textAlign: 'center' }}>Cone<br/>Stock</span>
            </button>
            <button
              onClick={() => navigate('/inventory/wrap-stock')}
              style={{ background: '#F0FDF4', border: '1px solid #BBF7D0', padding: '12px 8px', borderRadius: '12px', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}
            >
              <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: '#DCFCE7', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Layers size={16} color="#16A34A" />
              </div>
              <span style={{ fontSize: '11px', fontWeight: 600, color: '#166534', textAlign: 'center' }}>Wrap<br/>Stock</span>
            </button>
          </div>
        </div>

        {/* Low Stock Warnings */}
        {!loading && data?.lowStockCones?.length > 0 && (
          <div style={{ marginBottom: '20px' }}>
            <p className="section-title" style={{ color: '#C05621' }}>
              ⚠️ {t('lowConeStock')}
            </p>
            {data.lowStockCones.map(cone => (
              <div key={cone._id} className="low-stock-card" style={{ marginBottom: '8px' }}>
                <AlertTriangle size={18} color="#C05621" style={{ flexShrink: 0, marginTop: '1px' }} />
                <div>
                  <p style={{ fontWeight: 600, fontSize: '14px', color: '#7C2D12', margin: '0 0 2px' }}>
                    {cone.colorName}
                  </p>
                  <p style={{ fontSize: '12px', color: '#C05621', margin: 0 }}>
                    {cone.netWeightOnHand.toFixed(1)} {t('kg')} {t('currentStock').toLowerCase()}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Active Workers */}
        <div style={{ marginBottom: '80px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
            <p className="section-title">{t('workersActive')}</p>
            <button
              onClick={() => navigate('/workers')}
              style={{ background: 'none', border: 'none', fontSize: '13px', color: '#40916C', cursor: 'pointer', fontWeight: 500 }}
            >
              {t('viewAll')}
            </button>
          </div>

          {loading ? (
            <SkeletonList count={2} />
          ) : data?.activeWorkers?.length === 0 ? (
            <div className="card" style={{ textAlign: 'center', color: '#9CA3AF', fontSize: '14px', padding: '32px' }}>
              {t('noActiveWork')}
            </div>
          ) : (
            /* .cards-grid: 1 col mobile, 2 col desktop */
            <div className="cards-grid">
              {data?.activeWorkers?.map(worker => (
                <div
                  key={worker._id}
                  className="card"
                  style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '12px' }}
                  onClick={() => navigate(`/workers/${worker._id}`)}
                >
                  <WorkerAvatar name={worker.name} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{ fontWeight: 600, fontSize: '15px', color: '#1A1A1A', margin: '0 0 3px', fontFamily: "'Poppins', sans-serif" }}>
                      {worker.name}
                    </p>
                    <p style={{ fontSize: '12px', color: '#6B7280', margin: 0 }}>
                      {worker.machineCount} {t('machinesRunning')}
                      {worker.pendingBalance > 0 && (
                        <span style={{ color: '#C05621', marginLeft: '8px', fontWeight: 500 }}>
                          ₹{worker.pendingBalance.toLocaleString()} {t('unpaidBalance').toLowerCase()}
                        </span>
                      )}
                    </p>
                  </div>
                  <ChevronRight size={18} color="#9CA3AF" />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* FAB */}
      <button className="fab" onClick={() => navigate('/assignments?new=true')}>
        <Plus size={18} />
        {t('newAssignment')}
      </button>
    </MainLayout>
  )
}
