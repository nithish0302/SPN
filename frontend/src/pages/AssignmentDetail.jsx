import React, { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { ArrowRightLeft, CheckCircle, Plus, AlertCircle, Pencil, Package } from 'lucide-react'
import api from '../services/api'
import toast from 'react-hot-toast'
import { useLang } from '../context/LangContext'
import MainLayout from '../layouts/MainLayout'
import ProgressBar from '../components/ProgressBar'
import StatusBadge from '../components/StatusBadge'
import BottomSheet from '../components/BottomSheet'
import { SkeletonList } from '../components/SkeletonLoader'
import { formatWeight } from '../utils/format'

export default function AssignmentDetail() {
  const { id } = useParams()
  const { t } = useLang()
  const navigate = useNavigate()
  const [warp, setWarp] = useState(null)
  const [loading, setLoading] = useState(true)
  const [production, setProduction] = useState([])

  // Sheet states
  const [showRecord, setShowRecord] = useState(false)
  const [workerRate, setWorkerRate] = useState(0)
  const [showTransfer, setShowTransfer] = useState(false)
  const [showComplete, setShowComplete] = useState(false)
  const [workers, setWorkers] = useState([])
  const [workerMachines, setWorkerMachines] = useState([])
  const [recordForm, setRecordForm] = useState({
    quantity: '',
    notes: '',
    productionDate: new Date().toISOString().split('T')[0],
  })
  const [transferForm, setTransferForm] = useState({ toWorkerId: '', toMachineNumber: '', reason: '' })
  const [completeForm, setCompleteForm] = useState({
    completionReason: 'beamFinished',
    notes: '',
    shortageQuantity: '',
  })
  const [saving, setSaving] = useState(false)

  // BUG 2: Edit assignment state
  const [showEdit, setShowEdit] = useState(false)
  const [editForm, setEditForm] = useState({ targetTowels: '', colorId: '', beamNumber: '', length: '', notes: '' })
  const [editColors, setEditColors] = useState([])

  // Inline rate
  const [showInlineRateForm, setShowInlineRateForm] = useState(false)
  const [inlineRateInput, setInlineRateInput] = useState('')

  // Issue Cone state
  const [showIssueCone, setShowIssueCone] = useState(false)
  const [issueConeForm, setIssueConeForm] = useState({
    whiteTotalWeight: '', whiteNumCones: '', whiteCardboardType: 'small', whiteNetWeight: 0,
    colorTotalWeight: '', colorNumCones: '', colorCardboardType: 'small', colorNetWeight: 0,
  })
  const [usesTwoColors, setUsesTwoColors] = useState(false)
  const [secondaryColorName, setSecondaryColorName] = useState('White')
  const [primaryGrams, setPrimaryGrams] = useState(65)
  const [secondaryGrams, setSecondaryGrams] = useState(35)
  const [secondaryConeColorId, setSecondaryConeColorId] = useState(null)
  const [wrapConeColorId, setWrapConeColorId] = useState(null)
  const [issuingCones, setIssuingCones] = useState(false)
  const [primaryIssuedSoFar, setPrimaryIssuedSoFar] = useState(0)
  const [secondaryIssuedSoFar, setSecondaryIssuedSoFar] = useState(0)
  const [coneMovements, setConeMovements] = useState([])
  const [historyTab, setHistoryTab] = useState('production') // 'production' | 'cone'

  // Return / Reassign Cone state
  const [showReturnCone, setShowReturnCone] = useState(false)
  const [returnColor, setReturnColor] = useState('')
  const [returnMode, setReturnMode] = useState('stock') // 'stock' | 'reassign'
  const [returnForm, setReturnForm] = useState({
    totalWeight: '', numCones: '', cardboardType: 'small',
    reassignQty: '', targetWarpId: ''
  })
  const [availableWarps, setAvailableWarps] = useState([])

  // ─── Fetch warp detail ───────────────────────────────────────
  const fetchWarp = async () => {
    try {
      setLoading(true)
      const res = await api.get(`/warps/${id}`)
      setWarp(res.data.data)
    } catch {
      toast.error(t('error'))
    } finally {
      setLoading(false)
    }
  }

  // ─── Fetch production history by warpId ─────────────────────
  const fetchProduction = async (warpId) => {
    if (!warpId) return
    try {
      const res = await api.get(`/production?warpId=${warpId}`)
      setProduction(Array.isArray(res.data.data) ? res.data.data : [])
    } catch { /* silent */ }
  }

  useEffect(() => { fetchWarp() }, [id])

  // When warp loads, fetch production and issued cones
  useEffect(() => {
    if (warp?._id) {
      fetchProduction(warp._id)
      
      const fetchTowelDetailsAndIssued = async () => {
        let towelTypeObj = typeof warp?.towelTypeId === 'object' ? warp.towelTypeId : null
        if (!towelTypeObj || towelTypeObj.usesTwoConColors === undefined) {
          try {
            const ttRes = await api.get(`/towel-types/${warp.towelTypeId?._id || warp.towelTypeId}`)
            towelTypeObj = ttRes.data.data
          } catch { return }
        }
        
        const usesTwo = towelTypeObj?.usesTwoConColors ?? false
        const secName = towelTypeObj?.secondaryConeColorName || 'White'
        setUsesTwoColors(usesTwo)
        setSecondaryColorName(secName)
        setPrimaryGrams(towelTypeObj?.coneColorGramsPerTowel ?? (usesTwo ? 30 : 65))
        setSecondaryGrams(towelTypeObj?.secondaryConeGramsPerTowel ?? 35)

        try {
          const res = await api.get(`/cone-stocks/issued-for-warp/${warp._id}`)
          const issuedSummary = res.data.data?.summary || []
          setConeMovements(res.data.data?.movements || [])
          
          const primaryIssued = issuedSummary.find(i =>
            i.colorName?.toLowerCase() === warp.colorName?.toLowerCase()
          )?.totalIssuedKg || 0
          
          const secondaryIssued = usesTwo ? (
            issuedSummary.find(i =>
              i.colorName?.toLowerCase() === secName.toLowerCase()
            )?.totalIssuedKg || 0
          ) : 0
          
          setPrimaryIssuedSoFar(primaryIssued)
          setSecondaryIssuedSoFar(secondaryIssued)
        } catch (err) {
           console.error(err)
        }
      }
      fetchTowelDetailsAndIssued()
    }
  }, [warp?._id])

  // ─── Open Edit: pre-fill form + load warp colors ────────────
  const openEdit = async () => {
    try {
      const cRes = await api.get('/colors?colorType=warp')
      setEditColors(cRes.data.data || [])
    } catch { setEditColors([]) }
    if (warp) {
      const colorId = typeof warp.colorId === 'object' ? warp.colorId?._id : warp.colorId
      setEditForm({
        targetTowels: warp.targetTowels || '',
        colorId: colorId || '',
        beamNumber: warp.beamNumber || '',
        length: warp.length || '',
        notes: warp.notes || '',
      })
    }
    setShowEdit(true)
  }

  // ─── Save Edit ───────────────────────────────────────────────
  const handleEdit = async () => {
    const payload = {}
    if (editForm.targetTowels) payload.targetTowels = Number(editForm.targetTowels)
    if (editForm.colorId) payload.colorId = editForm.colorId
    if (editForm.beamNumber) payload.beamNumber = editForm.beamNumber
    if (editForm.length) payload.length = Number(editForm.length)
    payload.notes = editForm.notes
    if (!Object.keys(payload).length) return toast.error('No changes to save')
    setSaving(true)
    try {
      await api.patch(`/warps/${id}`, payload)
      toast.success('Assignment updated!')
      setShowEdit(false)
      fetchWarp()
    } catch (err) {
      toast.error(err.response?.data?.message || err.response?.data?.errors?.join(', ') || t('error'))
    } finally {
      setSaving(false)
    }
  }

  // ─── Open transfer: load active workers ─────────────────────
  const openTransfer = async () => {
    try {
      const res = await api.get('/workers?isActive=true')
      setWorkers(res.data.data || [])
      setTransferForm({ toWorkerId: '', toMachineNumber: '', reason: '' })
      setWorkerMachines([])
      setShowTransfer(true)
    } catch { toast.error(t('error')) }
  }

  const handleWorkerChange = async (workerId) => {
    setTransferForm(f => ({ ...f, toWorkerId: workerId, toMachineNumber: '' }))
    if (!workerId) { setWorkerMachines([]); return }
    try {
      const res = await api.get(`/workers/${workerId}/machines`)
      setWorkerMachines(res.data.data || [])
    } catch { setWorkerMachines([]) }
  }

  // ─── Record Production ───────────────────────────────────────
  const openRecord = async () => {
    setShowInlineRateForm(false)
    setInlineRateInput('')
    if (warp?.assignedWorkerId) {
      try {
        const workerId = typeof warp.assignedWorkerId === 'object' ? warp.assignedWorkerId._id : warp.assignedWorkerId
        const towelTypeId = typeof warp.towelTypeId === 'object' ? warp.towelTypeId._id : warp.towelTypeId
        const res = await api.get(`/workers/${workerId}`)
        const rates = res.data.data.currentRates || res.data.data.rates || []
        const currentRateObj = rates.find(r => 
          r.towelTypeId?._id?.toString() === towelTypeId?.toString() ||
          r.towelTypeId?.toString() === towelTypeId?.toString() ||
          r.towelTypeName === warp.towelTypeName
        )
        setWorkerRate(currentRateObj?.perTowelRate || 0)
      } catch { setWorkerRate(0) }
    }
    setShowRecord(true)
  }

  const handleSetRate = async () => {
    if (!inlineRateInput || Number(inlineRateInput) <= 0) return toast.error('Enter a valid rate')
    setSaving(true)
    try {
      const workerId = typeof warp.assignedWorkerId === 'object' ? warp.assignedWorkerId._id : warp.assignedWorkerId
      const towelTypeId = typeof warp.towelTypeId === 'object' ? warp.towelTypeId._id : warp.towelTypeId
      const towelTypeName = warp.towelTypeName || (typeof warp.towelTypeId === 'object' ? warp.towelTypeId.name : 'Unknown')

      await api.post(`/workers/${workerId}/rates`, {
        perTowelRate: Number(inlineRateInput),
        towelTypeId,
        towelTypeName,
        effectiveFrom: new Date().toISOString().split('T')[0]
      })
      toast.success(`Rate updated to ₹${inlineRateInput}/towel`)
      setWorkerRate(Number(inlineRateInput))
      setShowInlineRateForm(false)
    } catch (err) {
      toast.error(err.response?.data?.message || t('error'))
    } finally {
      setSaving(false)
    }
  }

  // Backend expects: machineId, productionDate, rows[{towelTypeId, goodQuantity, defectiveQuantity}]
  const handleRecord = async () => {
    const qty = Number(recordForm.quantity)
    if (!recordForm.quantity || qty <= 0 || !Number.isInteger(qty)) {
      return toast.error('Enter a valid whole number of towels')
    }
    if (!warp?.assignedMachineId) {
      return toast.error('No machine assigned to this warp — cannot record production')
    }

    setSaving(true)
    try {
      const machineId = typeof warp.assignedMachineId === 'object'
        ? warp.assignedMachineId._id
        : warp.assignedMachineId
      const towelTypeId = typeof warp.towelTypeId === 'object'
        ? warp.towelTypeId._id
        : warp.towelTypeId

      await api.post('/production', {
        machineId,
        productionDate: recordForm.productionDate,
        notes: recordForm.notes || undefined,
        rows: [{
          towelTypeId,
          goodQuantity: qty,
          defectiveQuantity: 0,
        }],
      })
      toast.success('Production recorded! 🧵')
      setShowRecord(false)
      setRecordForm({ quantity: '', notes: '', productionDate: new Date().toISOString().split('T')[0] })
      // Refresh both warp (for progress) and production history
      await fetchWarp()
      await fetchProduction(id)
    } catch (err) {
      const msg = err.response?.data?.message || err.response?.data?.errors?.join(', ') || t('error')
      toast.error(msg)
    } finally {
      setSaving(false)
    }
  }

  // ─── Issue Cone ──────────────────────────────────────────────
  const openIssueCone = async () => {
    try {
      if (!warp || !warp._id) {
        toast.error("Warp data is not fully loaded");
        return;
      }
      
      const res = await api.get('/cone-stocks')
      const stocksData = res?.data?.data || res?.data || []
      const stocks = Array.isArray(stocksData) ? stocksData : []

      if (usesTwoColors) {
        const secondaryStock = stocks.find(s => s?.colorName?.toLowerCase() === secondaryColorName?.toLowerCase())
        setSecondaryConeColorId(secondaryStock?.colorId?._id || secondaryStock?.colorId || null)
      } else {
        setSecondaryConeColorId(null)
      }

      const wrapCone = stocks.find(s => s?.colorName?.toLowerCase() === warp?.colorName?.toLowerCase())
      setWrapConeColorId(wrapCone?.colorId?._id || wrapCone?.colorId || null)

      // Re-fetch issued limit just to be absolutely up to date when the sheet opens
      const issuedRes = await api.get(`/cone-stocks/issued-for-warp/${warp._id}`)
      const summaryData = issuedRes?.data?.data?.summary;
      const issuedSummary = Array.isArray(summaryData) ? summaryData : []
      
      const primaryIssued = issuedSummary.find(i =>
        i?.colorName?.toLowerCase() === warp?.colorName?.toLowerCase()
      )?.totalIssuedKg || 0
      
      const secondaryIssued = usesTwoColors ? (
        issuedSummary.find(i =>
          i?.colorName?.toLowerCase() === secondaryColorName?.toLowerCase()
        )?.totalIssuedKg || 0
      ) : 0
      
      setPrimaryIssuedSoFar(primaryIssued)
      setSecondaryIssuedSoFar(secondaryIssued)

      setIssueConeForm({
        whiteTotalWeight: '', whiteNumCones: '', whiteCardboardType: 'small', whiteNetWeight: 0,
        colorTotalWeight: '', colorNumCones: '', colorCardboardType: 'small', colorNetWeight: 0,
      })
      setShowIssueCone(true)
    } catch (err) {
      console.error("openIssueCone error:", err)
      toast.error(err?.response?.data?.message || err?.message || 'Failed to fetch cone stocks')
    }
  }

  // ─── Return / Reassign Cone ──────────────────────────────────
  const openReturnCone = async () => {
    const defaultColor = warp?.colorName || ''
    setReturnColor(defaultColor)
    setReturnMode('stock')
    setReturnForm({
      totalWeight: '', numCones: '', cardboardType: 'small',
      reassignQty: '', targetWarpId: ''
    })
    setShowReturnCone(true)
    
    try {
      const workerId = typeof warp?.assignedWorkerId === 'object' ? warp?.assignedWorkerId._id : warp?.assignedWorkerId
      if (workerId) {
        const res = await api.get(`/warps?workerId=${workerId}&status=active`)
        const warps = res.data?.data || []
        // we'll dynamically filter in the UI based on returnColor, so save all for worker here
        setAvailableWarps(warps.filter(w => w._id !== warp._id))
      }
    } catch {
      setAvailableWarps([])
    }
  }

  const handleReturnConeStock = async () => {
    const total = Number(returnForm.totalWeight)
    const num = Number(returnForm.numCones)
    if (isNaN(total) || total <= 0) return toast.error("Enter a valid total weight")
    if (isNaN(num) || num <= 0 || !Number.isInteger(num)) return toast.error("Enter a valid number of cones")

    const cardboardKg = returnForm.cardboardType === 'small' ? 0.030 : 0.050
    const netWeightToReturn = total - (cardboardKg * num)
    if (netWeightToReturn <= 0) return toast.error("Net weight must be > 0")
    
    const maxReturnable = returnColor === warp?.colorName ? primaryIssuedSoFar : secondaryIssuedSoFar
    if (netWeightToReturn > maxReturnable) return toast.error(`Cannot return more than originally issued (${formatWeight(maxReturnable)})`)

    setSaving(true)
    try {
      const cRes = await api.get('/colors?colorType=cone')
      const colors = cRes.data?.data || []
      const c = colors.find(c => c.name?.toLowerCase() === returnColor?.toLowerCase())
      if (!c) throw new Error(`Cone color ${returnColor} not found in colors master`)
      
      await api.post(`/cone-stocks/${c._id}/receipt`, {
        netWeight: netWeightToReturn,
        notes: `Returned from warp assignment`
      })

      await api.post(`/cone-stocks/return-for-warp`, {
        warpId: warp._id,
        colorName: returnColor,
        quantityKg: netWeightToReturn,
        movementDate: new Date().toISOString()
      })

      toast.success(`Returned ${formatWeight(netWeightToReturn)} to cone stock`)
      setShowReturnCone(false)
      fetchWarp()
      
      const issuedRes = await api.get(`/cone-stocks/issued-for-warp/${warp._id}`)
      const issuedSummary = issuedRes.data?.data?.summary || []
      setConeMovements(issuedRes.data?.data?.movements || [])
      setPrimaryIssuedSoFar(issuedSummary.find(i => i.colorName?.toLowerCase() === warp?.colorName?.toLowerCase())?.totalIssuedKg || 0)
      if (usesTwoColors) {
        setSecondaryIssuedSoFar(issuedSummary.find(i => i.colorName?.toLowerCase() === secondaryColorName.toLowerCase())?.totalIssuedKg || 0)
      }
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Error returning cone')
    } finally {
      setSaving(false)
    }
  }

  const handleReturnConeReassign = async () => {
    const qty = Number(returnForm.reassignQty)
    if (isNaN(qty) || qty <= 0) return toast.error("Enter a valid quantity")
    
    const maxReturnable = returnColor === warp?.colorName ? primaryIssuedSoFar : secondaryIssuedSoFar
    if (qty > maxReturnable) return toast.error(`Cannot reassign more than originally issued (${formatWeight(maxReturnable)})`)
    if (!returnForm.targetWarpId) return toast.error("Select a target assignment")

    setSaving(true)
    try {
      await api.post(`/cone-stocks/return-for-warp`, {
        warpId: warp._id,
        colorName: returnColor,
        quantityKg: qty,
        movementDate: new Date().toISOString()
      })

      await api.post(`/cone-stocks/add-for-warp`, {
        warpId: returnForm.targetWarpId,
        colorName: returnColor,
        quantityKg: qty,
        movementDate: new Date().toISOString()
      })

      const targetWarp = availableWarps.find(w => w._id === returnForm.targetWarpId)
      const targetName = targetWarp ? `${targetWarp.towelTypeName || targetWarp.towelTypeId?.name || ''} M-${targetWarp.assignedMachineNumber}` : 'target assignment'
      toast.success(`Moved ${formatWeight(qty)} to ${targetName}`)
      
      setShowReturnCone(false)
      fetchWarp()
      
      const issuedRes = await api.get(`/cone-stocks/issued-for-warp/${warp._id}`)
      const issuedSummary = issuedRes.data?.data?.summary || []
      setConeMovements(issuedRes.data?.data?.movements || [])
      setPrimaryIssuedSoFar(issuedSummary.find(i => i.colorName?.toLowerCase() === warp?.colorName?.toLowerCase())?.totalIssuedKg || 0)
      if (usesTwoColors) {
        setSecondaryIssuedSoFar(issuedSummary.find(i => i.colorName?.toLowerCase() === secondaryColorName.toLowerCase())?.totalIssuedKg || 0)
      }
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Error reassigning cone')
    } finally {
      setSaving(false)
    }
  }

  // Recalculate net weights live
  useEffect(() => {
    const calcNet = (totalStr, numStr, type) => {
      const total = Number(totalStr)
      const num = Number(numStr)
      if (isNaN(total) || isNaN(num)) return 0
      const cardboardKg = type === 'small' ? 0.030 : 0.050
      return Math.max(0, total - (cardboardKg * num))
    }
    
    setIssueConeForm(f => ({
      ...f,
      whiteNetWeight: calcNet(f.whiteTotalWeight, f.whiteNumCones, f.whiteCardboardType),
      colorNetWeight: calcNet(f.colorTotalWeight, f.colorNumCones, f.colorCardboardType)
    }))
  }, [
    issueConeForm.whiteTotalWeight, issueConeForm.whiteNumCones, issueConeForm.whiteCardboardType,
    issueConeForm.colorTotalWeight, issueConeForm.colorNumCones, issueConeForm.colorCardboardType
  ])

  const handleIssueCone = async () => {
    const workerId = typeof warp?.assignedWorkerId === 'object' ? warp.assignedWorkerId._id : warp.assignedWorkerId

    if (usesTwoColors) {
      if (!issueConeForm.whiteNetWeight || issueConeForm.whiteNetWeight <= 0) {
        return toast.error(`${secondaryColorName} cone net weight must be > 0`)
      }
      if (!secondaryConeColorId) {
        return toast.error(`${secondaryColorName} cone stock not found in inventory`)
      }
    }
    
    if (!issueConeForm.colorNetWeight || issueConeForm.colorNetWeight <= 0) {
      return toast.error('Color cone net weight must be > 0')
    }
    if (!wrapConeColorId) {
      return toast.error(`${warp?.colorName} cone stock not found in inventory`)
    }
    if (isBlocked) {
      return toast.error('Cannot issue cones: cumulative maximum buffer exceeded')
    }

    setIssuingCones(true)
    try {
      if (usesTwoColors) {
        await api.post(`/cone-stocks/${secondaryConeColorId}/issue`, {
          workerId,
          netWeight: issueConeForm.whiteNetWeight,
          warpId: warp._id,
          notes: `${secondaryColorName} cone for ${warp?.colorName} ${warp?.towelTypeName}`
        })
      }
      
      await api.post(`/cone-stocks/${wrapConeColorId}/issue`, {
        workerId,
        netWeight: issueConeForm.colorNetWeight,
        warpId: warp._id,
        notes: `${warp?.colorName} cone for ${warp?.towelTypeName} assignment`
      })

      toast.success(usesTwoColors ? `Issued ${secondaryColorName} + Color cones successfully` : 'Issued Color cone successfully')
      setShowIssueCone(false)
      
      // Refresh warp and re-fetch issued limits
      fetchWarp()
      const issuedRes = await api.get(`/cone-stocks/issued-for-warp/${warp._id}`)
      const issuedSummary = issuedRes.data?.data?.summary || []
      setConeMovements(issuedRes.data?.data?.movements || [])

      setPrimaryIssuedSoFar(issuedSummary.find(i => i.colorName?.toLowerCase() === warp?.colorName?.toLowerCase())?.totalIssuedKg || 0)
      if (usesTwoColors) {
        setSecondaryIssuedSoFar(issuedSummary.find(i => i.colorName?.toLowerCase() === secondaryColorName.toLowerCase())?.totalIssuedKg || 0)
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Error issuing cones')
    } finally {
      setIssuingCones(false)
    }
  }

  // ─── Transfer ────────────────────────────────────────────────
  const handleTransfer = async () => {
    if (!transferForm.toWorkerId || !transferForm.toMachineNumber || !transferForm.reason) {
      return toast.error(t('required'))
    }
    setSaving(true)
    try {
      await api.post(`/warps/${id}/transfer`, {
        toWorkerId: transferForm.toWorkerId,
        toMachineNumber: transferForm.toMachineNumber,
        reason: transferForm.reason,
      })
      toast.success('Transferred!')
      setShowTransfer(false)
      fetchWarp()
    } catch (err) {
      toast.error(err.response?.data?.message || t('error'))
    } finally {
      setSaving(false)
    }
  }

  // ─── Complete ────────────────────────────────────────────────
  const handleComplete = async () => {
    setSaving(true)
    try {
      await api.post(`/warps/${id}/complete`, {
        completionReason: completeForm.completionReason || undefined,
        notes: completeForm.notes || undefined,
        shortageQuantity: completeForm.shortageQuantity
          ? Number(completeForm.shortageQuantity)
          : undefined,
      })
      toast.success('Assignment completed!')
      setShowComplete(false)
      navigate('/assignments')
    } catch (err) {
      toast.error(err.response?.data?.message || t('error'))
    } finally {
      setSaving(false)
    }
  }

  if (!warp && !loading) {
    return (
      <MainLayout showBack title="Assignment">
        <div className="page-content">
          <div className="card" style={{ textAlign: 'center', padding: '40px', color: '#9CA3AF' }}>
            Assignment not found
          </div>
        </div>
      </MainLayout>
    )
  }

  const submitted = warp ? (warp.goodProduced || 0) + (warp.defectiveProduced || 0) : 0
  const remaining = warp ? Math.max(0, (warp.targetTowels || 0) - submitted) : 0
  const towelTypeName = typeof warp?.towelTypeId === 'object'
    ? warp.towelTypeId?.name
    : warp?.towelTypeName
  const isActive = warp?.status === 'active'
  const isAssigned = isActive && warp?.assignedWorkerId && warp?.assignedMachineId

  const primaryLimitKg = ((warp?.targetTowels || 0) * primaryGrams) / 1000
  const secondaryLimitKg = usesTwoColors ? (((warp?.targetTowels || 0) * secondaryGrams) / 1000) : 0
  const primaryRemaining = Math.max(0, primaryLimitKg - primaryIssuedSoFar)
  const secondaryRemaining = Math.max(0, secondaryLimitKg - secondaryIssuedSoFar)
  
  const bufferKg = usesTwoColors ? 3 : 5
  const primaryHardCapKg = primaryLimitKg + bufferKg
  const secondaryHardCapKg = secondaryLimitKg + bufferKg

  const newPrimaryTotalKg = primaryIssuedSoFar + issueConeForm.colorNetWeight
  const newSecondaryTotalKg = secondaryIssuedSoFar + issueConeForm.whiteNetWeight

  const primaryBlocked = newPrimaryTotalKg > primaryHardCapKg
  const secondaryBlocked = usesTwoColors && newSecondaryTotalKg > secondaryHardCapKg
  const isBlocked = primaryBlocked || secondaryBlocked

  let coneIssuedText = "—"
  if (primaryLimitKg > 0) {
    if (usesTwoColors) {
      const secAbbr = secondaryColorName?.[0] || 'W'
      const priAbbr = warp?.colorName?.[0] || 'R'
      coneIssuedText = `${secAbbr}: ${formatWeight(secondaryIssuedSoFar)}/${formatWeight(secondaryLimitKg)} · ${priAbbr}: ${formatWeight(primaryIssuedSoFar)}/${formatWeight(primaryLimitKg)}`
    } else {
      coneIssuedText = `${formatWeight(primaryIssuedSoFar)} / ${formatWeight(primaryLimitKg)}`
    }
  }

  const isLimitReached = primaryLimitKg > 0 && (
    primaryIssuedSoFar >= primaryLimitKg || 
    (usesTwoColors && secondaryIssuedSoFar >= secondaryLimitKg)
  );

  return (
    <MainLayout
      showBack
      title={warp ? `${towelTypeName || '—'} · ${warp.colorName}` : t('loading')}
    >
      <div className="page-content">
        {loading ? <SkeletonList count={3} /> : warp ? (
          <>
            {/* Status & Info Card */}
            <div className="card" style={{ marginBottom: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
                <StatusBadge
                  status={warp.status}
                  label={warp.status === 'active' ? t('active') : t('completed')}
                />
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  {isAssigned && (
                    <span style={{ fontSize: '12px', color: '#6B7280' }}>
                      {warp.assignedWorkerId?.name} · Machine {warp.assignedMachineNumber}
                    </span>
                  )}
                  {isActive && (
                    <button
                      onClick={openEdit}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '4px', color: '#6B7280' }}
                      title="Edit assignment"
                    >
                      <Pencil size={16} />
                    </button>
                  )}
                </div>
              </div>

              {/* Info Grid */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '14px' }}>
                {[
                  { label: t('towelType'), value: towelTypeName },
                  { label: t('color'), value: warp.colorName },
                  ...(warp.beamNumber ? [{ label: t('beamNumber'), value: warp.beamNumber }] : []),
                  ...(warp.length && warp.length > 1 ? [{ label: t('meter'), value: `${warp.length}m` }] : []),
                  { label: t('targetTowels'), value: warp.targetTowels?.toLocaleString() },
                  { label: t('submittedTowels'), value: submitted.toLocaleString() },
                  { 
                    label: 'Cone Issued', 
                    value: isLimitReached ? (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <span>{coneIssuedText}</span>
                        <span style={{ 
                          background: '#ECFDF5', 
                          color: '#059669', 
                          border: '1px solid #34D399', 
                          padding: '2px 8px', 
                          borderRadius: '12px', 
                          fontSize: '11px', 
                          fontWeight: 600 
                        }}>
                          Completed
                        </span>
                      </div>
                    ) : coneIssuedText 
                  },
                ].map(({ label, value }) => (
                  <div key={label}>
                    <p style={{ fontSize: '11px', color: '#9CA3AF', margin: '0 0 2px', fontWeight: 500 }}>{label}</p>
                    <p style={{ fontSize: '14px', color: '#1A1A1A', fontWeight: 600, margin: 0 }}>{value}</p>
                  </div>
                ))}
              </div>

              {/* Progress bar */}
              <ProgressBar value={submitted} max={warp.targetTowels || 1} />
              <p style={{ fontSize: '12px', color: '#6B7280', marginTop: '6px', marginBottom: 0, textAlign: 'right' }}>
                {remaining.toLocaleString()} {t('remainingTowels').toLowerCase()}
              </p>
            </div>

            {/* Action Buttons — only when active AND assigned to a machine */}
            {isActive && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '16px' }}>
                {isAssigned ? (
                  <>
                    <button className="btn-primary" onClick={openRecord}>
                      <Plus size={16} /> {t('recordProduction')}
                    </button>
                    <div style={{ display: 'flex', gap: '10px' }}>
                      <button 
                        className="btn-secondary" 
                        style={{ 
                          flex: 1, 
                          border: '1px solid #40916C', 
                          color: '#40916C',
                          opacity: isLimitReached ? 0.5 : 1,
                          cursor: isLimitReached ? 'not-allowed' : 'pointer'
                        }} 
                        onClick={openIssueCone}
                        disabled={isLimitReached}
                      >
                        <Package size={16} /> Issue Cone
                      </button>
                      <button 
                        className="btn-secondary" 
                        style={{ 
                          flex: 1, 
                          border: '1px solid #D97706', 
                          color: '#D97706',
                          opacity: !isLimitReached ? 0.5 : 1,
                          cursor: !isLimitReached ? 'not-allowed' : 'pointer'
                        }} 
                        onClick={openReturnCone}
                        disabled={!isLimitReached}
                      >
                        <ArrowRightLeft size={16} /> Return / Reassign
                      </button>
                    </div>
                    <div style={{ display: 'flex', gap: '10px' }}>
                      <button className="btn-secondary" style={{ flex: 1 }} onClick={openTransfer}>
                        <ArrowRightLeft size={16} /> {t('transferWork')}
                      </button>
                      <button className="btn-danger" style={{ flex: 1 }} onClick={() => setShowComplete(true)}>
                        <CheckCircle size={16} /> {t('completeWork')}
                      </button>
                    </div>
                  </>
                ) : (
                  <div style={{ background: '#FDE8D8', border: '1px solid #F4A261', borderRadius: '10px', padding: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <AlertCircle size={16} color="#C05621" />
                    <span style={{ fontSize: '13px', color: '#7C2D12' }}>
                      Not yet assigned to a machine. Go to Assignments to assign.
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Tabbed History Section */}
            <div style={{ marginTop: '20px', marginBottom: '16px' }}>
              <div style={{ display: 'flex', borderBottom: '1px solid #E5E7EB', marginBottom: '16px' }}>
                <button
                  style={{
                    flex: 1,
                    background: 'none',
                    border: 'none',
                    borderBottom: historyTab === 'production' ? '2px solid #16A34A' : '2px solid transparent',
                    color: historyTab === 'production' ? '#16A34A' : '#6B7280',
                    fontWeight: historyTab === 'production' ? 600 : 500,
                    padding: '10px',
                    fontSize: '14px',
                    cursor: 'pointer'
                  }}
                  onClick={() => setHistoryTab('production')}
                >
                  Production ({production.length})
                </button>
                <button
                  style={{
                    flex: 1,
                    background: 'none',
                    border: 'none',
                    borderBottom: historyTab === 'cone' ? '2px solid #16A34A' : '2px solid transparent',
                    color: historyTab === 'cone' ? '#16A34A' : '#6B7280',
                    fontWeight: historyTab === 'cone' ? 600 : 500,
                    padding: '10px',
                    fontSize: '14px',
                    cursor: 'pointer'
                  }}
                  onClick={() => setHistoryTab('cone')}
                >
                  Cone Issue ({coneMovements.length})
                </button>
              </div>

              {historyTab === 'production' && (
                <div>
                  {production.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '20px', color: '#9CA3AF', fontSize: '13px' }}>
                      No production records yet
                    </div>
                  ) : (
                    production.slice(0, 10).map(entry => (
                      <div key={entry._id} className="card" style={{ marginBottom: '8px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <div>
                            <p style={{ fontWeight: 600, fontSize: '14px', color: '#1B4332', margin: '0 0 2px' }}>
                              +{entry.totalQuantity?.toLocaleString()} towels
                            </p>
                            <p style={{ fontSize: '12px', color: '#9CA3AF', margin: 0 }}>
                              {new Date(entry.productionDate).toLocaleDateString()}
                            </p>
                          </div>
                          <div style={{ textAlign: 'right' }}>
                            <p style={{ fontSize: '13px', fontWeight: 600, color: '#1B4332', margin: '0 0 2px' }}>
                              ₹{entry.totalEarningsAmount?.toLocaleString(undefined, { minimumFractionDigits: 0 })}
                            </p>
                            {entry.notes && (
                              <p style={{ fontSize: '11px', color: '#9CA3AF', margin: 0 }}>"{entry.notes}"</p>
                            )}
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {historyTab === 'cone' && (
                <div>
                  {/* Summary Cards */}
                  {usesTwoColors && renderConeSummaryCard(secondaryColorName, secondaryLimitKg, secondaryIssuedSoFar)}
                  {renderConeSummaryCard(warp.colorName, primaryLimitKg, primaryIssuedSoFar)}

                  {/* Issue Movements */}
                  {coneMovements.length > 0 && (
                    <div style={{ marginTop: '16px' }}>
                      <p style={{ fontSize: '13px', fontWeight: 600, color: '#374151', margin: '0 0 8px' }}>Recent Issues</p>
                      {coneMovements.slice(0, 10).map((entry, i) => (
                        <div key={i} className="card" style={{ marginBottom: '8px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                              <div style={{
                                width: '12px', height: '12px', borderRadius: '50%',
                                background: entry.colorName?.toLowerCase() === 'white' ? '#FFF' : '#10B981',
                                border: '1px solid #D1D5DB'
                              }} />
                              <div>
                                <p style={{ fontWeight: 600, fontSize: '14px', color: '#1B4332', margin: '0 0 2px' }}>
                                  {formatWeight(entry.quantity)}
                                </p>
                                <p style={{ fontSize: '12px', color: '#9CA3AF', margin: 0 }}>
                                  {new Date(entry.date).toLocaleDateString()}
                                </p>
                              </div>
                            </div>
                            <div style={{ textAlign: 'right' }}>
                              <span style={{ fontSize: '12px', background: '#F3F4F6', color: '#4B5563', padding: '2px 8px', borderRadius: '10px', fontWeight: 500, display: 'inline-block', marginBottom: entry.type === 'issue' ? '4px' : '0' }}>
                                {entry.colorName}
                                {entry.type === 'return' ? ' (Returned)' : ''}
                                {entry.type === 'reassign_in' ? ' (Reassigned in)' : ''}
                              </span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Transfer History */}
            {warp.transferHistory?.length > 0 && (
              <div style={{ marginBottom: '16px' }}>
                <p className="section-title">{t('transferHistory')}</p>
                {warp.transferHistory.map((tr, i) => (
                  <div key={i} className="card" style={{ marginBottom: '8px' }}>
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
                      <ArrowRightLeft size={16} color="#6B7280" style={{ flexShrink: 0, marginTop: '2px' }} />
                      <div>
                        <p style={{ fontSize: '13px', fontWeight: 500, color: '#1A1A1A', margin: '0 0 2px' }}>
                          {tr.fromWorkerId?.name || '—'} → {tr.toWorkerId?.name || '—'}
                        </p>
                        <p style={{ fontSize: '12px', color: '#6B7280', margin: '0 0 2px' }}>
                          Machine {tr.fromMachineNumber} → Machine {tr.toMachineNumber}
                        </p>
                        {tr.reason && (
                          <p style={{ fontSize: '12px', color: '#9CA3AF', margin: 0 }}>"{tr.reason}"</p>
                        )}
                        <p style={{ fontSize: '11px', color: '#D1D5DB', margin: '2px 0 0' }}>
                          {new Date(tr.transferredAt).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Completion info */}
            {warp.status === 'completed' && (
              <div className="card" style={{ background: '#F1F3F0' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                  <CheckCircle size={16} color="#16A34A" />
                  <span style={{ fontSize: '14px', fontWeight: 600, color: '#15803D' }}>{t('completed')}</span>
                </div>
                {warp.completedAt && (
                  <p style={{ fontSize: '12px', color: '#6B7280', margin: '0 0 4px' }}>
                    {new Date(warp.completedAt).toLocaleDateString()}
                  </p>
                )}
                {warp.completionReason && (
                  <p style={{ fontSize: '12px', color: '#374151', margin: '0 0 2px', fontWeight: 500 }}>
                    {warp.completionReason}
                  </p>
                )}
                {(warp.completionStatus?.notes || warp.completionNotes) && (
                  <p style={{ fontSize: '12px', color: '#9CA3AF', margin: 0 }}>
                    "{warp.completionStatus?.notes || warp.completionNotes}"
                  </p>
                )}
                {warp.shortageQuantity > 0 && (
                  <p style={{ fontSize: '12px', color: '#C05621', margin: '4px 0 0' }}>
                    Shortage: {warp.shortageQuantity} towels
                  </p>
                )}
              </div>
            )}
          </>
        ) : null}
      </div>

      {/* ─── Edit Assignment Sheet ─────────────────────────────── */}
      <BottomSheet isOpen={showEdit} onClose={() => setShowEdit(false)} title="Edit Assignment">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div>
            <label className="form-label">{t('targetTowels')}</label>
            <input
              className="form-input"
              type="number"
              min="1"
              step="1"
              value={editForm.targetTowels}
              onChange={e => setEditForm(f => ({ ...f, targetTowels: e.target.value }))}
              placeholder="1000"
            />
          </div>
          <div>
            <label className="form-label">{t('color')}</label>
            <select
              className="form-select"
              value={editForm.colorId}
              onChange={e => setEditForm(f => ({ ...f, colorId: e.target.value }))}
            >
              <option value="">Keep current color</option>
              {editColors.map(c => <option key={c._id} value={c._id}>{c.name}</option>)}
            </select>
          </div>
          {warp?.towelTypeId?.requiresWarpNumber && (
            <div>
              <label className="form-label">{t('beamNumber')}</label>
              <input
                className="form-input"
                value={editForm.beamNumber}
                onChange={e => setEditForm(f => ({ ...f, beamNumber: e.target.value }))}
                placeholder="B-001"
              />
            </div>
          )}
          {(!warp?.towelTypeId?.requiresWarpNumber) && (
            <div>
              <label className="form-label">{t('meter')} (length)</label>
              <input
                className="form-input"
                type="number"
                min="0"
                step="1"
                value={editForm.length}
                onChange={e => setEditForm(f => ({ ...f, length: e.target.value }))}
                placeholder="200"
              />
            </div>
          )}
          <div>
            <label className="form-label">{t('notes')}</label>
            <input
              className="form-input"
              value={editForm.notes}
              onChange={e => setEditForm(f => ({ ...f, notes: e.target.value }))}
              placeholder="Optional..."
            />
          </div>
          <div style={{ display: 'flex', gap: '10px' }}>
            <button className="btn-secondary" onClick={() => setShowEdit(false)}>{t('cancel')}</button>
            <button className="btn-primary" onClick={handleEdit} disabled={saving}>{saving ? t('loading') : t('save')}</button>
          </div>
        </div>
      </BottomSheet>

      {/* ─── Record Production Sheet ─────────────────────────────── */}
      <BottomSheet isOpen={showRecord} onClose={() => setShowRecord(false)} title={t('recordProduction')}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {/* Read-only Context Card */}
          <div style={{ background: '#F0FDF4', border: '1px solid #BBF7D0', borderRadius: '8px', padding: '12px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <p style={{ fontSize: '12px', color: '#166534', margin: '0 0 2px', fontWeight: 600 }}>Current Rate</p>
                {workerRate > 0 ? (
                  <p style={{ fontSize: '15px', fontWeight: 700, color: '#14532D', margin: 0 }}>
                    ₹{workerRate} <span style={{ fontSize: '12px', fontWeight: 500 }}>/ {t('towels').slice(0,-1).toLowerCase()}</span>
                  </p>
                ) : (
                  <p style={{ fontSize: '14px', fontWeight: 600, color: '#991B1B', margin: 0, display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <AlertCircle size={14} /> ⚠️ Not set
                  </p>
                )}
              </div>
              <div style={{ textAlign: 'right' }}>
                <p style={{ fontSize: '12px', color: '#166534', margin: '0 0 2px', fontWeight: 600 }}>Est. Earnings</p>
                <p style={{ fontSize: '15px', fontWeight: 700, color: '#14532D', margin: 0 }}>
                  ₹{((Number(recordForm.quantity) || 0) * workerRate).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </p>
              </div>
            </div>
            
            {!showInlineRateForm ? (
              <div style={{ display: 'flex', justifyContent: workerRate > 0 ? 'flex-end' : 'flex-start' }}>
                <button 
                  onClick={() => {
                    setInlineRateInput(workerRate > 0 ? String(workerRate) : '')
                    setShowInlineRateForm(true)
                  }}
                  style={{ background: 'none', border: '1px solid #22C55E', color: '#166534', padding: '4px 10px', borderRadius: '6px', fontSize: '12px', fontWeight: 600, cursor: 'pointer' }}
                >
                  {workerRate > 0 ? 'Change Rate' : `Set ${warp?.towelTypeName || ''} Rate`}
                </button>
              </div>
            ) : (
              <div style={{ background: '#FFF', padding: '10px', borderRadius: '6px', border: '1px solid #E5E7EB', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <label style={{ fontSize: '12px', fontWeight: 600, color: '#374151' }}>Rate Per Towel (₹) *</label>
                <input
                  type="number"
                  step="0.01"
                  style={{ padding: '6px 8px', border: '1px solid #D1D5DB', borderRadius: '4px', fontSize: '13px' }}
                  value={inlineRateInput}
                  onChange={e => setInlineRateInput(e.target.value)}
                  placeholder="e.g. 2.50"
                  autoFocus
                />
                <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end', marginTop: '4px' }}>
                  <button onClick={() => setShowInlineRateForm(false)} style={{ background: 'none', border: 'none', color: '#6B7280', fontSize: '12px', cursor: 'pointer', fontWeight: 500 }}>Cancel</button>
                  <button onClick={handleSetRate} disabled={saving} style={{ background: '#16A34A', color: 'white', border: 'none', padding: '4px 10px', borderRadius: '4px', fontSize: '12px', cursor: 'pointer', fontWeight: 600 }}>
                    {saving ? 'Saving...' : 'Save Rate'}
                  </button>
                </div>
              </div>
            )}
          </div>
          <div>
            <label className="form-label">{t('quantity')} (good towels) *</label>
            <input
              className="form-input"
              type="number"
              min="1"
              step="1"
              value={recordForm.quantity}
              onChange={e => setRecordForm(f => ({ ...f, quantity: e.target.value }))}
              placeholder="300"
            />
            <p className="form-error" style={{ marginTop: '4px', color: '#6B7280', fontSize: '11px' }}>
              Enter whole towels only (no decimals). Defective count: 0
            </p>
          </div>
          <div>
            <label className="form-label">{t('date')}</label>
            <input
              className="form-input"
              type="date"
              value={recordForm.productionDate}
              onChange={e => setRecordForm(f => ({ ...f, productionDate: e.target.value }))}
            />
          </div>
          <div>
            <label className="form-label">{t('notes')}</label>
            <input
              className="form-input"
              value={recordForm.notes}
              onChange={e => setRecordForm(f => ({ ...f, notes: e.target.value }))}
              placeholder="Optional note..."
            />
          </div>
          <div style={{ display: 'flex', gap: '10px' }}>
            <button className="btn-secondary" onClick={() => setShowRecord(false)}>{t('cancel')}</button>
            <button className="btn-primary" onClick={handleRecord} disabled={saving}>
              {saving ? t('loading') : t('save')}
            </button>
          </div>
        </div>
      </BottomSheet>

      {/* ─── Transfer Sheet ──────────────────────────────────────── */}
      <BottomSheet isOpen={showTransfer} onClose={() => setShowTransfer(false)} title={t('transferWork')}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div>
            <label className="form-label">{t('transferTo')} *</label>
            <select
              className="form-select"
              value={transferForm.toWorkerId}
              onChange={e => handleWorkerChange(e.target.value)}
            >
              <option value="">{t('selectWorker')}</option>
              {workers.map(w => <option key={w._id} value={w._id}>{w.name}</option>)}
            </select>
          </div>
          {transferForm.toWorkerId && (
            <div>
              <label className="form-label">{t('assignMachine')} *</label>
              <select
                className="form-select"
                value={transferForm.toMachineNumber}
                onChange={e => setTransferForm(f => ({ ...f, toMachineNumber: e.target.value }))}
              >
                <option value="">{t('selectMachine')}</option>
                {workerMachines.map(m => (
                  <option key={m._id} value={m.machineNumber}>{m.machineNumber}</option>
                ))}
              </select>
            </div>
          )}
          <div>
            <label className="form-label">{t('transferReason')} *</label>
            <input
              className="form-input"
              value={transferForm.reason}
              onChange={e => setTransferForm(f => ({ ...f, reason: e.target.value }))}
              placeholder="Machine breakdown..."
            />
          </div>
          <div style={{ display: 'flex', gap: '10px' }}>
            <button className="btn-secondary" onClick={() => setShowTransfer(false)}>{t('cancel')}</button>
            <button className="btn-primary" onClick={handleTransfer} disabled={saving}>
              {saving ? t('loading') : t('save')}
            </button>
          </div>
        </div>
      </BottomSheet>

      {/* ─── Complete Sheet ──────────────────────────────────────── */}
      <BottomSheet isOpen={showComplete} onClose={() => setShowComplete(false)} title={t('completeWork')}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ background: '#FDE8D8', border: '1px solid #F4A261', borderRadius: '10px', padding: '12px' }}>
            <p style={{ fontSize: '13px', color: '#7C2D12', margin: 0, fontWeight: 500 }}>
              ⚠️ This cannot be undone. The assignment will be permanently completed.
            </p>
          </div>
          <div>
            <label className="form-label">{t('completionReason')} *</label>
            <select
              className="form-select"
              value={completeForm.completionReason}
              onChange={e => setCompleteForm(f => ({ ...f, completionReason: e.target.value }))}
            >
              <option value="beamFinished">{t('beamFinished')}</option>
              <option value="materialLoss">{t('materialLoss')}</option>
              <option value="productionLoss">{t('productionLoss')}</option>
              <option value="other">{t('other')}</option>
            </select>
          </div>
          <div>
            <label className="form-label">Shortage (towels)</label>
            <input
              className="form-input"
              type="number"
              min="0"
              step="1"
              value={completeForm.shortageQuantity}
              onChange={e => setCompleteForm(f => ({ ...f, shortageQuantity: e.target.value }))}
              placeholder="0"
            />
          </div>
          <div>
            <label className="form-label">{t('completionNote')}</label>
            <input
              className="form-input"
              value={completeForm.notes}
              onChange={e => setCompleteForm(f => ({ ...f, notes: e.target.value }))}
              placeholder="Optional..."
            />
          </div>
          <div style={{ display: 'flex', gap: '10px' }}>
            <button className="btn-secondary" onClick={() => setShowComplete(false)}>{t('cancel')}</button>
            <button className="btn-danger" onClick={handleComplete} disabled={saving}>
              {saving ? t('loading') : t('confirm')}
            </button>
          </div>
        </div>
      </BottomSheet>
      {/* ─── Issue Cone Sheet ──────────────────────────────────────── */}
      <BottomSheet 
        isOpen={showIssueCone} 
        onClose={() => setShowIssueCone(false)} 
        title="Issue Cones" 
        subtitle={warp ? `${warp.assignedWorkerId?.name || ''} · Machine ${warp.assignedMachineNumber || ''} · ${warp.colorName || ''} ${warp.towelTypeName || ''}` : ''}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ background: '#F3F4F6', borderRadius: '10px', padding: '12px', border: '1px solid #E5E7EB' }}>
            <p style={{ fontWeight: 600, fontSize: '13px', margin: '0 0 6px' }}>Recommended Cone Limit</p>
            {usesTwoColors && (
              <div style={{ marginBottom: '6px' }}>
                <p style={{ fontSize: '13px', color: '#1A1A1A', margin: '0 0 2px', fontWeight: 500 }}>{secondaryColorName}: {secondaryLimitKg.toFixed(3)} KG limit</p>
                <p style={{ fontSize: '12px', color: '#4B5563', margin: '0 0 2px', paddingLeft: '8px' }}>Issued so far: {secondaryIssuedSoFar.toFixed(3)} KG</p>
                <p style={{ fontSize: '12px', color: '#4B5563', margin: 0, paddingLeft: '8px' }}>Remaining: {secondaryRemaining.toFixed(3)} KG</p>
              </div>
            )}
            <div>
              <p style={{ fontSize: '13px', color: '#1A1A1A', margin: '0 0 2px', fontWeight: 500 }}>{warp?.colorName}: {primaryLimitKg.toFixed(3)} KG limit</p>
              <p style={{ fontSize: '12px', color: '#4B5563', margin: '0 0 2px', paddingLeft: '8px' }}>Issued so far: {primaryIssuedSoFar.toFixed(3)} KG</p>
              <p style={{ fontSize: '12px', color: '#4B5563', margin: 0, paddingLeft: '8px' }}>Remaining: {primaryRemaining.toFixed(3)} KG</p>
            </div>
          </div>

          {usesTwoColors && (
            <div style={{ borderTop: '1px solid #E5E7EB', paddingTop: '14px' }}>
              <p style={{ fontWeight: 600, fontSize: '14px', margin: '0 0 10px' }}>{secondaryColorName} Cone</p>
              <div style={{ display: 'flex', gap: '10px', marginBottom: '10px' }}>
                <div style={{ flex: 1 }}>
                  <label className="form-label">Total Weight (KG) *</label>
                  <input className="form-input" type="number" value={issueConeForm.whiteTotalWeight} onChange={e => setIssueConeForm(f => ({ ...f, whiteTotalWeight: e.target.value }))} />
                </div>
                <div style={{ flex: 1 }}>
                  <label className="form-label">Number of Cones *</label>
                  <input className="form-input" type="number" value={issueConeForm.whiteNumCones} onChange={e => setIssueConeForm(f => ({ ...f, whiteNumCones: e.target.value }))} />
                </div>
              </div>
              <div style={{ marginBottom: '10px' }}>
                <label className="form-label">Cardboard Type *</label>
                <div className="toggle-group">
                  <button className={`toggle-btn ${issueConeForm.whiteCardboardType === 'small' ? 'active' : ''}`} onClick={() => setIssueConeForm(f => ({ ...f, whiteCardboardType: 'small' }))}>Small 30g</button>
                  <button className={`toggle-btn ${issueConeForm.whiteCardboardType === 'large' ? 'active' : ''}`} onClick={() => setIssueConeForm(f => ({ ...f, whiteCardboardType: 'large' }))}>Large 50g</button>
                </div>
              </div>
              <p style={{ fontSize: '14px', margin: 0, color: newSecondaryTotalKg > secondaryHardCapKg ? '#DC2626' : (newSecondaryTotalKg > secondaryLimitKg ? '#D97706' : '#16A34A'), fontWeight: 600 }}>
                Net Weight: {formatWeight(issueConeForm.whiteNetWeight)}
              </p>
              {newSecondaryTotalKg > secondaryLimitKg && newSecondaryTotalKg <= secondaryHardCapKg && (
                <p style={{ fontSize: '12px', color: '#D97706', margin: '4px 0 0' }}>
                  ⚠️ This will bring total issued to {formatWeight(newSecondaryTotalKg)}, exceeding the {formatWeight(secondaryLimitKg)} limit by {formatWeight(newSecondaryTotalKg - secondaryLimitKg)} (within allowed buffer of {formatWeight(bufferKg)})
                </p>
              )}
              {newSecondaryTotalKg > secondaryHardCapKg && (
                <p style={{ fontSize: '12px', color: '#DC2626', margin: '4px 0 0', fontWeight: 500 }}>
                  ❌ This would bring total issued to {formatWeight(newSecondaryTotalKg)}, exceeding the maximum allowed ({formatWeight(secondaryHardCapKg)}). You can issue at most {formatWeight(Math.max(secondaryHardCapKg - secondaryIssuedSoFar, 0))} more right now.
                </p>
              )}
            </div>
          )}

          <div style={{ borderTop: usesTwoColors ? '1px solid #E5E7EB' : 'none', paddingTop: usesTwoColors ? '14px' : '0' }}>
            <p style={{ fontWeight: 600, fontSize: '14px', margin: '0 0 10px' }}>{warp?.colorName} Cone</p>
            <div style={{ display: 'flex', gap: '10px', marginBottom: '10px' }}>
              <div style={{ flex: 1 }}>
                <label className="form-label">Total Weight (KG) *</label>
                <input className="form-input" type="number" value={issueConeForm.colorTotalWeight} onChange={e => setIssueConeForm(f => ({ ...f, colorTotalWeight: e.target.value }))} />
              </div>
              <div style={{ flex: 1 }}>
                <label className="form-label">Number of Cones *</label>
                <input className="form-input" type="number" value={issueConeForm.colorNumCones} onChange={e => setIssueConeForm(f => ({ ...f, colorNumCones: e.target.value }))} />
              </div>
            </div>
            <div style={{ marginBottom: '10px' }}>
              <label className="form-label">Cardboard Type *</label>
              <div className="toggle-group">
                <button className={`toggle-btn ${issueConeForm.colorCardboardType === 'small' ? 'active' : ''}`} onClick={() => setIssueConeForm(f => ({ ...f, colorCardboardType: 'small' }))}>Small 30g</button>
                <button className={`toggle-btn ${issueConeForm.colorCardboardType === 'large' ? 'active' : ''}`} onClick={() => setIssueConeForm(f => ({ ...f, colorCardboardType: 'large' }))}>Large 50g</button>
              </div>
            </div>
            <p style={{ fontSize: '14px', margin: 0, color: newPrimaryTotalKg > primaryHardCapKg ? '#DC2626' : (newPrimaryTotalKg > primaryLimitKg ? '#D97706' : '#16A34A'), fontWeight: 600 }}>
              Net Weight: {formatWeight(issueConeForm.colorNetWeight)}
            </p>
            {newPrimaryTotalKg > primaryLimitKg && newPrimaryTotalKg <= primaryHardCapKg && (
              <p style={{ fontSize: '12px', color: '#D97706', margin: '4px 0 0' }}>
                ⚠️ This will bring total issued to {formatWeight(newPrimaryTotalKg)}, exceeding the {formatWeight(primaryLimitKg)} limit by {formatWeight(newPrimaryTotalKg - primaryLimitKg)} (within allowed buffer of {formatWeight(bufferKg)})
              </p>
            )}
            {newPrimaryTotalKg > primaryHardCapKg && (
              <p style={{ fontSize: '12px', color: '#DC2626', margin: '4px 0 0', fontWeight: 500 }}>
                ❌ This would bring total issued to {formatWeight(newPrimaryTotalKg)}, exceeding the maximum allowed ({formatWeight(primaryHardCapKg)}). You can issue at most {formatWeight(Math.max(primaryHardCapKg - primaryIssuedSoFar, 0))} more right now.
              </p>
            )}
          </div>
          
          <div style={{ display: 'flex', gap: '10px', marginTop: '10px' }}>
            <button className="btn-secondary" onClick={() => setShowIssueCone(false)}>{t('cancel')}</button>
            <button className="btn-primary" onClick={handleIssueCone} disabled={issuingCones || isBlocked}>
              {issuingCones ? t('loading') : (usesTwoColors ? 'Issue Both Cones' : 'Issue Cone')}
            </button>
          </div>
        </div>
      </BottomSheet>

      {/* ─── Return / Reassign Cone Sheet ──────────────────────────────────────── */}
      <BottomSheet 
        isOpen={showReturnCone} 
        onClose={() => setShowReturnCone(false)} 
        title="Return / Reassign Cone" 
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          
          {/* Mode Toggle */}
          <div style={{ display: 'flex', gap: '10px' }}>
            <button 
              style={{
                flex: 1, padding: '10px', borderRadius: '8px', border: '1px solid',
                background: returnMode === 'stock' ? '#ECFDF5' : '#FFF',
                borderColor: returnMode === 'stock' ? '#10B981' : '#E5E7EB',
                color: returnMode === 'stock' ? '#047857' : '#6B7280',
                fontWeight: returnMode === 'stock' ? 600 : 500,
                cursor: 'pointer'
              }}
              onClick={() => setReturnMode('stock')}
            >
              Return to Stock
            </button>
            <button 
              style={{
                flex: 1, padding: '10px', borderRadius: '8px', border: '1px solid',
                background: returnMode === 'reassign' ? '#EFF6FF' : '#FFF',
                borderColor: returnMode === 'reassign' ? '#3B82F6' : '#E5E7EB',
                color: returnMode === 'reassign' ? '#1D4ED8' : '#6B7280',
                fontWeight: returnMode === 'reassign' ? 600 : 500,
                cursor: 'pointer'
              }}
              onClick={() => setReturnMode('reassign')}
            >
              Reassign to Warp
            </button>
          </div>

          {/* Color Selector */}
          {usesTwoColors && (
            <div style={{ marginBottom: '10px' }}>
              <label className="form-label">Color to Return/Reassign *</label>
              <div className="toggle-group">
                <button 
                  className={`toggle-btn ${returnColor === warp?.colorName ? 'active' : ''}`} 
                  onClick={() => setReturnColor(warp?.colorName)}
                >
                  {warp?.colorName}
                </button>
                <button 
                  className={`toggle-btn ${returnColor === secondaryColorName ? 'active' : ''}`} 
                  onClick={() => setReturnColor(secondaryColorName)}
                >
                  {secondaryColorName}
                </button>
              </div>
            </div>
          )}

          {returnMode === 'stock' && (
            <div>
              <div style={{ display: 'flex', gap: '10px', marginBottom: '10px' }}>
                <div style={{ flex: 1 }}>
                  <label className="form-label">Total Weight (KG) *</label>
                  <input className="form-input" type="number" value={returnForm.totalWeight} onChange={e => setReturnForm(f => ({ ...f, totalWeight: e.target.value }))} placeholder="e.g. 5.120" />
                </div>
                <div style={{ flex: 1 }}>
                  <label className="form-label">Number of Cones *</label>
                  <input className="form-input" type="number" value={returnForm.numCones} onChange={e => setReturnForm(f => ({ ...f, numCones: e.target.value }))} placeholder="e.g. 2" />
                </div>
              </div>
              <div style={{ marginBottom: '10px' }}>
                <label className="form-label">Cardboard Type *</label>
                <div className="toggle-group">
                  <button className={`toggle-btn ${returnForm.cardboardType === 'small' ? 'active' : ''}`} onClick={() => setReturnForm(f => ({ ...f, cardboardType: 'small' }))}>Small 30g</button>
                  <button className={`toggle-btn ${returnForm.cardboardType === 'large' ? 'active' : ''}`} onClick={() => setReturnForm(f => ({ ...f, cardboardType: 'large' }))}>Large 50g</button>
                </div>
              </div>
              
              {(() => {
                const total = Number(returnForm.totalWeight) || 0;
                const num = Number(returnForm.numCones) || 0;
                const cardKg = returnForm.cardboardType === 'small' ? 0.030 : 0.050;
                const netToReturn = Math.max(0, total - (cardKg * num));
                
                const maxReturnable = returnColor === warp?.colorName ? primaryIssuedSoFar : secondaryIssuedSoFar;
                
                let textColor = '#16A34A';
                if (netToReturn > maxReturnable) textColor = '#DC2626';

                return (
                  <p style={{ fontSize: '14px', margin: '0 0 10px', color: textColor, fontWeight: 600 }}>
                    Net Weight to Return: {formatWeight(netToReturn)}
                    {netToReturn > maxReturnable && (
                      <span style={{ display: 'block', fontSize: '12px', color: '#DC2626', marginTop: '4px' }}>
                        ❌ Cannot return more than originally issued ({formatWeight(maxReturnable)})
                      </span>
                    )}
                  </p>
                )
              })()}

              <div style={{ display: 'flex', gap: '10px', marginTop: '10px' }}>
                <button className="btn-secondary" onClick={() => setShowReturnCone(false)}>{t('cancel')}</button>
                <button className="btn-primary" onClick={handleReturnConeStock} disabled={saving}>
                  {saving ? t('loading') : 'Return to Stock'}
                </button>
              </div>
            </div>
          )}

          {returnMode === 'reassign' && (
            <div>
              <div style={{ marginBottom: '10px' }}>
                <label className="form-label">Quantity to Reassign (KG) *</label>
                <input className="form-input" type="number" value={returnForm.reassignQty} onChange={e => setReturnForm(f => ({ ...f, reassignQty: e.target.value }))} placeholder="e.g. 1.250" />
                {(() => {
                  const maxReturnable = returnColor === warp?.colorName ? primaryIssuedSoFar : secondaryIssuedSoFar;
                  if (Number(returnForm.reassignQty) > maxReturnable) {
                    return (
                      <p style={{ fontSize: '12px', color: '#DC2626', margin: '4px 0 0' }}>
                        ❌ Cannot reassign more than originally issued ({formatWeight(maxReturnable)})
                      </p>
                    )
                  }
                  return null;
                })()}
              </div>
              <div style={{ marginBottom: '14px' }}>
                <label className="form-label">Target Assignment *</label>
                <select 
                  className="form-select" 
                  value={returnForm.targetWarpId} 
                  onChange={e => setReturnForm(f => ({ ...f, targetWarpId: e.target.value }))}
                >
                  <option value="">Select target assignment...</option>
                  {availableWarps.filter(w => w.colorName?.toLowerCase() === returnColor?.toLowerCase()).map(w => (
                    <option key={w._id} value={w._id}>
                      M-{w.assignedMachineNumber} · {w.towelTypeName || w.towelTypeId?.name}
                    </option>
                  ))}
                </select>
                {availableWarps.filter(w => w.colorName?.toLowerCase() === returnColor?.toLowerCase()).length === 0 && (
                  <p style={{ fontSize: '12px', color: '#6B7280', margin: '4px 0 0' }}>
                    No other active assignments found for this worker with {returnColor} color.
                  </p>
                )}
              </div>
              
              <div style={{ display: 'flex', gap: '10px', marginTop: '10px' }}>
                <button className="btn-secondary" onClick={() => setShowReturnCone(false)}>{t('cancel')}</button>
                <button className="btn-primary" onClick={handleReturnConeReassign} disabled={saving || availableWarps.length === 0}>
                  {saving ? t('loading') : 'Reassign to Warp'}
                </button>
              </div>
            </div>
          )}
        </div>
      </BottomSheet>

    </MainLayout>
  )

  function renderConeSummaryCard(colorName, limitKg, issuedKg) {
    const diff = issuedKg - limitKg;
    let badgeText = '';
    let badgeColor = '';
    let badgeBg = '';

    const buffer = usesTwoColors ? 3 : 5;

    if (Math.abs(diff) <= 0.001) {
      badgeText = "✓ Fully Issued";
      badgeColor = "#15803D";
      badgeBg = "#DCFCE7";
    } else if (diff < -0.001) {
      badgeText = `Remaining: ${formatWeight(Math.abs(diff))}`;
      badgeColor = "#1D4ED8";
      badgeBg = "#DBEAFE";
    } else {
      badgeText = `Extra: +${formatWeight(diff)}`;
      if (diff <= buffer) {
        badgeColor = "#B45309";
        badgeBg = "#FEF3C7";
      } else {
        badgeColor = "#B91C1C";
        badgeBg = "#FEE2E2";
      }
    }

    const percent = limitKg > 0 ? Math.min((issuedKg / limitKg) * 100, 999) : 0;
    const barFill = Math.min(percent, 100);
    
    let barColor = "#22C55E";
    if (diff > 0.001) {
      if (diff <= buffer) {
        barColor = "#F59E0B";
      } else {
        barColor = "#EF4444";
      }
    }

    return (
      <div className="card" style={{ marginBottom: '12px' }}>
        <p style={{ fontWeight: 600, fontSize: '15px', color: '#1A1A1A', margin: '0 0 10px' }}>{colorName}</p>
        
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
          <div>
            <p style={{ fontSize: '12px', color: '#6B7280', margin: '0 0 2px' }}>Limit</p>
            <p style={{ fontWeight: 600, fontSize: '14px', color: '#374151', margin: 0 }}>{formatWeight(limitKg)}</p>
          </div>
          <div style={{ textAlign: 'right' }}>
            <p style={{ fontSize: '12px', color: '#6B7280', margin: '0 0 2px' }}>Issued</p>
            <p style={{ fontWeight: 600, fontSize: '14px', color: '#374151', margin: 0 }}>{formatWeight(issuedKg)}</p>
          </div>
        </div>
        
        <div style={{ marginBottom: '12px' }}>
          <span style={{ 
            display: 'inline-block', 
            padding: '4px 8px', 
            borderRadius: '12px', 
            fontSize: '11px', 
            fontWeight: 600, 
            color: badgeColor, 
            background: badgeBg 
          }}>
            {badgeText}
          </span>
        </div>
        
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div style={{ flex: 1, height: '8px', background: '#F3F4F6', borderRadius: '4px', overflow: 'hidden' }}>
            <div style={{ 
              width: `${barFill}%`, 
              height: '100%', 
              background: barColor, 
              borderRadius: '4px',
              transition: 'width 0.3s ease'
            }} />
          </div>
          <span style={{ fontSize: '12px', fontWeight: 600, color: '#4B5563', width: '36px', textAlign: 'right' }}>
            {Math.round(percent)}%
          </span>
        </div>
      </div>
    )
  }
}
