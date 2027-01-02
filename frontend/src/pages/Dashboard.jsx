import { useState, useEffect } from 'react'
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
  }, [t])

  const hour = new Date().getHours()
  const greeting = hour < 12 ? '🌅 Good morning' : hour < 17 ? '☀️ Good afternoon' : '🌙 Good evening'

  return (
    <MainLayout>
      <div className="page-content compact-screen">
        {/* Greeting */}
        <div style={{ marginBottom: '20px' }}>
          <p style={{ fontSize: '13px', color: 'var(--color-muted-text)', margin: '0 0 2px' }}>{greeting}</p>
          <h1 style={{
            fontFamily: "'Poppins', sans-serif",
            fontSize: '22px',
            fontWeight: 700,
            color: 'var(--color-main-text)',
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
              <button type="button" className="stat-card" style={{ cursor: 'pointer' }} onClick={() => navigate('/assignments')}>
                <div className="stat-number">{data?.activeAssignmentCount ?? 0}</div>
                <div className="stat-label">{t('activeAssignments')}</div>
              </button>
              <button type="button" className="stat-card" style={{ cursor: 'pointer' }} onClick={() => navigate('/workers')}>
                <div className="stat-number">{data?.activeWorkerCount ?? 0}</div>
                <div className="stat-label">{t('workersActive')}</div>
              </button>
              <button type="button"
                className="stat-card"
                style={{ cursor: 'pointer', background: data?.totalPendingBalance > 0 ? '#fbf5e6' : undefined, borderColor: data?.totalPendingBalance > 0 ? 'var(--color-champagne-gold)' : undefined }}
                onClick={() => navigate('/payments')}
              >
                <div className="stat-number" style={{ color: data?.totalPendingBalance > 0 ? 'var(--color-antique-gold)' : undefined }}>
                  ₹{(data?.totalPendingBalance ?? 0).toLocaleString()}
                </div>
                <div className="stat-label" style={{ color: data?.totalPendingBalance > 0 ? 'var(--color-antique-gold)' : undefined }}>Pending Payments</div>
              </button>
              <button type="button" className="stat-card" style={{ cursor: 'pointer' }} onClick={() => navigate('/inventory/cone-stock')}>
                <div className="stat-number" style={{ color: data?.lowStockCones?.length > 0 ? 'var(--color-antique-gold)' : undefined }}>{data?.lowStockCones?.length ?? 0}</div>
                <div className="stat-label" style={{ color: data?.lowStockCones?.length > 0 ? 'var(--color-antique-gold)' : undefined }}>{t('lowConeStock')}</div>
              </button>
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
              <button type="button" className="stat-card" style={{ cursor: 'pointer' }} onClick={() => navigate('/billing')}>
                <div className="stat-number">₹{(data?.totalInvoicedThisMonth ?? 0).toLocaleString('en-IN')}</div>
                <div className="stat-label">This Month Invoiced</div>
              </button>
              <button type="button"
                className="stat-card"
                style={{ cursor: 'pointer', background: data?.totalCustomerPending > 0 ? '#fbf5e6' : undefined, borderColor: data?.totalCustomerPending > 0 ? 'var(--color-champagne-gold)' : undefined }}
                onClick={() => navigate('/billing')}
              >
                <div className="stat-number" style={{ color: data?.totalCustomerPending > 0 ? 'var(--color-antique-gold)' : undefined }}>
                  ₹{(data?.totalCustomerPending ?? 0).toLocaleString('en-IN')}
                </div>
                <div className="stat-label" style={{ color: data?.totalCustomerPending > 0 ? 'var(--color-antique-gold)' : undefined }}>Pending Payments</div>
              </button>
              <button type="button" className="stat-card" style={{ cursor: 'pointer' }} onClick={() => navigate('/billing')}>
                <div className="stat-number">{data?.invoicesThisMonthCount ?? 0}</div>
                <div className="stat-label">Invoices This Month</div>
              </button>
            </>
          )}
        </div>

        {/* Quick Actions */}
        <div style={{ marginBottom: '20px' }}>
          <p className="section-title">Quick Actions</p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,minmax(0,1fr))', gap: '8px' }}>
            <button
              onClick={() => navigate('/billing')}
              style={{ background: '#ffffff', border: '1px solid rgba(138, 100, 20, 0.3)', padding: '12px 8px', borderRadius: '12px', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}
            >
              <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: '#fbf5e6', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <FileText size={16} color="var(--color-antique-gold)" />
              </div>
              <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--color-graphite)', textAlign: 'center' }}>New<br/>Invoice</span>
            </button>
            <button
              onClick={() => navigate('/inventory/cone-stock')}
              style={{ background: '#ffffff', border: '1px solid rgba(138, 100, 20, 0.3)', padding: '12px 8px', borderRadius: '12px', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}
            >
              <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: '#fbf5e6', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Package size={16} color="var(--color-antique-gold)" />
              </div>
              <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--color-graphite)', textAlign: 'center' }}>Cone<br/>Stock</span>
            </button>
            <button
              onClick={() => navigate('/inventory/wrap-stock')}
              style={{ background: '#ffffff', border: '1px solid rgba(138, 100, 20, 0.3)', padding: '12px 8px', borderRadius: '12px', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}
            >
              <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: '#fbf5e6', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Layers size={16} color="var(--color-antique-gold)" />
              </div>
              <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--color-graphite)', textAlign: 'center' }}>Wrap<br/>Stock</span>
            </button>
          </div>
        </div>

        {/* Low Stock Warnings */}
        {!loading && data?.lowStockCones?.length > 0 && (
          <div style={{ marginBottom: '20px' }}>
            <p className="section-title" style={{ color: 'var(--color-antique-gold)' }}>
              ⚠️ {t('lowConeStock')}
            </p>
            {data.lowStockCones.map(cone => (
              <div key={cone._id} className="low-stock-card" style={{ marginBottom: '8px' }}>
                <AlertTriangle size={18} color="var(--color-antique-gold)" style={{ flexShrink: 0, marginTop: '1px' }} />
                <div>
                  <p style={{ fontWeight: 600, fontSize: '14px', color: 'var(--color-graphite)', margin: '0 0 2px' }}>
                    {cone.colorName}
                  </p>
                  <p style={{ fontSize: '12px', color: 'var(--color-antique-gold)', margin: 0 }}>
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
              style={{ background: 'none', border: 'none', fontSize: '13px', color: 'var(--color-antique-gold)', cursor: 'pointer', fontWeight: 600 }}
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
