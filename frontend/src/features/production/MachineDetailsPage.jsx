import React, { useState, useEffect } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import api from '../../services/api';
import toast from 'react-hot-toast';
import { ArrowLeft, CheckCircle, ArrowRightLeft, Target, TrendingUp, AlertTriangle } from 'lucide-react';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import Modal from '../../components/ui/Modal';
import DataGrid from '../../components/ui/DataGrid';

const MachineDetailsPage = () => {
  const { machineId } = useParams();
  const [searchParams] = useSearchParams();
  const warpId = searchParams.get('warpId');
  const navigate = useNavigate();

  const [warp, setWarp] = useState(null);
  const [productionHistory, setProductionHistory] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  // Modals state
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [isCompleteModalOpen, setIsCompleteModalOpen] = useState(false);
  
  // Masters for Transfer
  const [workers, setWorkers] = useState([]);
  const [machines, setMachines] = useState([]);
  
  // Add Production Form
  const { register: regProd, handleSubmit: handleProdSubmit, reset: resetProd, formState: { errors: errProd, isSubmitting: isSubmittingProd } } = useForm({
    defaultValues: { goodTowels: '', defectiveTowels: '', notes: '' }
  });

  // Transfer Form
  const { register: regTrans, handleSubmit: handleTransSubmit, watch: watchTrans, reset: resetTrans, formState: { errors: errTrans, isSubmitting: isSubmittingTrans } } = useForm();
  
  // Complete Form
  const { register: regComp, handleSubmit: handleCompSubmit, formState: { errors: errComp, isSubmitting: isSubmittingComp } } = useForm();

  const fetchMachineData = async () => {
    try {
      setIsLoading(true);
      const [warpRes, prodRes] = await Promise.all([
        api.get(`/warps/${warpId}`),
        api.get(`/production?machineId=${machineId}`)
      ]);
      setWarp(warpRes.data.data);
      setProductionHistory(prodRes.data.data.filter(p => p.status === 'active'));
    } catch (err) {
      toast.error('Failed to load machine details');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (machineId && warpId) {
      fetchMachineData();
    }
  }, [machineId, warpId]);

  const loadTransferMasters = async () => {
    try {
      const [wRes, mRes] = await Promise.all([
        api.get('/workers?isActive=true'),
        api.get('/machines?isActive=true')
      ]);
      setWorkers(wRes.data.data);
      setMachines(mRes.data.data);
    } catch (error) {
      toast.error('Failed to load masters for transfer');
    }
  };

  const onTransferOpen = () => {
    loadTransferMasters();
    resetTrans();
    setIsTransferModalOpen(true);
  };

  const submitProduction = async (data) => {
    try {
      const payload = {
        machineId,
        productionDate: new Date().toISOString().split('T')[0],
        notes: data.notes,
        rows: [{
          towelTypeId: warp.towelTypeId._id || warp.towelTypeId,
          goodQuantity: Number(data.goodTowels) || 0,
          defectiveQuantity: Number(data.defectiveTowels) || 0
        }]
      };
      
      if (payload.rows[0].goodQuantity + payload.rows[0].defectiveQuantity <= 0) {
        toast.error("You must enter at least one good or defective towel.");
        return;
      }

      await api.post('/production', payload);
      toast.success('Production saved successfully');
      resetProd();
      fetchMachineData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save production');
    }
  };

  const submitTransfer = async (data) => {
    try {
      const selectedMachine = machines.find(m => m._id === data.toMachineId);
      if (!selectedMachine) return toast.error("Invalid machine selected");
      
      await api.post(`/warps/${warp._id}/transfer`, {
        toWorkerId: data.toWorkerId,
        toMachineNumber: selectedMachine.machineNumber,
        reason: data.reason
      });
      toast.success('Warp transferred successfully');
      setIsTransferModalOpen(false);
      navigate('/production/workers');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to transfer warp');
    }
  };

  const submitComplete = async (data) => {
    try {
      await api.post(`/warps/${warp._id}/complete`, {
        completionReason: data.completionReason,
        shortageQuantity: Number(data.shortageQuantity) || 0,
        notes: data.notes
      });
      toast.success('Warp completed successfully');
      setIsCompleteModalOpen(false);
      navigate('/production/workers');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to complete warp');
    }
  };

  if (isLoading || !warp) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  const target = warp.targetTowels || 0;
  const good = warp.goodProduced || 0;
  const defective = warp.defectiveProduced || 0;
  const submitted = good + defective;
  const remaining = Math.max(0, target - submitted);
  const progressPct = target > 0 ? Math.min(100, Math.round((submitted / target) * 100)) : 0;

  const historyColumns = [
    { header: 'Date', render: row => new Date(row.productionDate).toLocaleDateString() },
    { header: 'Good', render: row => <span className="text-emerald-600 font-semibold">{row.rows[0]?.goodQuantity || 0}</span> },
    { header: 'Defective', render: row => <span className="text-red-600 font-semibold">{row.rows[0]?.defectiveQuantity || 0}</span> },
    { header: 'Notes', accessor: 'notes' }
  ];

  return (
    <div className="max-w-5xl mx-auto pb-16">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-4">
          <button 
            onClick={() => navigate(-1)} 
            className="p-2 hover:bg-slate-200 rounded-full transition-colors"
          >
            <ArrowLeft size={24} className="text-slate-600" />
          </button>
          <div>
            <h1 className="text-2xl font-bold text-slate-800 tracking-tight">
              Machine M-{warp.currentAssignment?.machineNumber || 'Unknown'}
            </h1>
            <p className="text-slate-500 mt-1">Worker: <span className="font-medium text-slate-700">{warp.currentAssignment?.workerId?.name || 'Unknown'}</span></p>
          </div>
        </div>
        <div className="flex gap-3">
          <Button variant="secondary" onClick={onTransferOpen} className="bg-white border-slate-300 text-slate-700 hover:bg-slate-50">
            <ArrowRightLeft size={16} className="mr-2" /> Transfer Warp
          </Button>
          <Button onClick={() => setIsCompleteModalOpen(true)} className="bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600">
            <CheckCircle size={16} className="mr-2" /> Complete Warp
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left Column: Progress & Add Production */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* Progress Card */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
            <h2 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
              <Target size={20} className="text-indigo-600" />
              Warp Progress
            </h2>
            
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
              <div className="bg-slate-50 rounded-lg p-3 border border-slate-100">
                <p className="text-xs font-medium text-slate-500 uppercase tracking-wider mb-1">Target</p>
                <p className="font-bold text-slate-800 text-xl">{target.toLocaleString()}</p>
              </div>
              <div className="bg-emerald-50 rounded-lg p-3 border border-emerald-100">
                <p className="text-xs font-medium text-emerald-700 uppercase tracking-wider mb-1">Good</p>
                <p className="font-bold text-emerald-800 text-xl">{good.toLocaleString()}</p>
              </div>
              <div className="bg-red-50 rounded-lg p-3 border border-red-100">
                <p className="text-xs font-medium text-red-700 uppercase tracking-wider mb-1">Defective</p>
                <p className="font-bold text-red-800 text-xl">{defective.toLocaleString()}</p>
              </div>
              <div className="bg-indigo-50 rounded-lg p-3 border border-indigo-100">
                <p className="text-xs font-medium text-indigo-700 uppercase tracking-wider mb-1">Remaining</p>
                <p className="font-bold text-indigo-800 text-xl">{remaining.toLocaleString()}</p>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex justify-between text-sm font-medium">
                <span className="text-slate-600">Completion</span>
                <span className="text-indigo-600">{progressPct}%</span>
              </div>
              <div className="w-full bg-slate-100 rounded-full h-3 border border-slate-200 overflow-hidden">
                <div 
                  className="bg-indigo-600 h-3 rounded-full transition-all duration-500" 
                  style={{ width: `${progressPct}%` }}
                ></div>
              </div>
            </div>
          </div>

          {/* History */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
            <h2 className="text-lg font-bold text-slate-800 mb-4">Production History</h2>
            <DataGrid 
              columns={historyColumns} 
              data={productionHistory} 
              isLoading={false}
              emptyMessage="No production entries for this warp yet."
            />
          </div>
        </div>

        {/* Right Column: Add Production Form */}
        <div className="lg:col-span-1">
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 sticky top-6">
            <h2 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
              <TrendingUp size={20} className="text-indigo-600" />
              Add Production
            </h2>
            
            <form onSubmit={handleProdSubmit(submitProduction)} className="space-y-5">
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-sm mb-4">
                <div className="flex justify-between mb-1">
                  <span className="text-slate-500">Warp Number:</span>
                  <span className="font-semibold text-slate-800">{warp.warpNumber || '-'}</span>
                </div>
                <div className="flex justify-between mb-1">
                  <span className="text-slate-500">Color:</span>
                  <span className="font-semibold text-slate-800">{warp.colorName || '-'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Towel Type:</span>
                  <span className="font-semibold text-slate-800">{warp.towelTypeId?.name || warp.towelTypeName || '-'}</span>
                </div>
              </div>

              <Input 
                label="Good Towels" 
                type="number"
                min="0"
                {...regProd('goodTowels')}
                placeholder="0"
              />
              <Input 
                label="Defective Towels" 
                type="number"
                min="0"
                {...regProd('defectiveTowels')}
                placeholder="0"
              />
              <Input 
                label="Notes (Optional)" 
                {...regProd('notes')}
                placeholder="Returned by worker..."
              />

              <Button type="submit" disabled={isSubmittingProd} className="w-full mt-2">
                {isSubmittingProd ? 'Saving...' : 'Save Production'}
              </Button>
            </form>
          </div>
        </div>
      </div>

      {/* Transfer Modal */}
      <Modal isOpen={isTransferModalOpen} onClose={() => setIsTransferModalOpen(false)} title="Transfer Warp">
        <form onSubmit={handleTransSubmit(submitTransfer)} className="space-y-4">
          <div className="bg-amber-50 border border-amber-200 text-amber-800 p-3 rounded-lg text-sm mb-2">
            Transferring will reassign this active warp to a new machine. Production history and progress will be preserved.
          </div>
          
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Current Worker</label>
              <input type="text" readOnly className="w-full px-3 py-2 bg-slate-100 border border-slate-300 rounded-lg text-slate-500" value={warp.currentAssignment?.workerId?.name || ''} />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Current Machine</label>
              <input type="text" readOnly className="w-full px-3 py-2 bg-slate-100 border border-slate-300 rounded-lg text-slate-500" value={`M-${warp.currentAssignment?.machineNumber || ''}`} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 mt-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Transfer To Worker</label>
              <select className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg" {...regTrans('toWorkerId', { required: true })}>
                <option value="">Select Worker</option>
                {workers.map(w => <option key={w._id} value={w._id}>{w.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Transfer To Machine</label>
              <select className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg" {...regTrans('toMachineId', { required: true })}>
                <option value="">Select Machine</option>
                {machines.filter(m => m.workerId === watchTrans('toWorkerId')).map(m => (
                  <option key={m._id} value={m._id}>M-{m.machineNumber}</option>
                ))}
              </select>
            </div>
          </div>

          <Input label="Reason for Transfer" {...regTrans('reason', { required: true })} required placeholder="e.g. Machine broken" />

          <div className="flex justify-end gap-3 mt-6">
            <Button variant="secondary" onClick={() => setIsTransferModalOpen(false)} type="button">Cancel</Button>
            <Button type="submit" disabled={isSubmittingTrans}>Transfer Warp</Button>
          </div>
        </form>
      </Modal>

      {/* Complete Modal */}
      <Modal isOpen={isCompleteModalOpen} onClose={() => setIsCompleteModalOpen(false)} title="Complete Warp">
        <form onSubmit={handleCompSubmit(submitComplete)} className="space-y-5">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-2">
            <div className="bg-slate-50 rounded-lg p-2 text-center border border-slate-200">
              <div className="text-[10px] uppercase text-slate-500 font-bold mb-1">Target</div>
              <div className="text-lg font-bold text-slate-800">{target}</div>
            </div>
            <div className="bg-emerald-50 rounded-lg p-2 text-center border border-emerald-200">
              <div className="text-[10px] uppercase text-emerald-700 font-bold mb-1">Submitted</div>
              <div className="text-lg font-bold text-emerald-800">{submitted}</div>
            </div>
            <div className="bg-indigo-50 rounded-lg p-2 text-center border border-indigo-200">
              <div className="text-[10px] uppercase text-indigo-700 font-bold mb-1">Remaining</div>
              <div className="text-lg font-bold text-indigo-800">{remaining}</div>
            </div>
          </div>

          {remaining > 0 && (
            <div className="bg-amber-50 border border-amber-200 text-amber-800 p-4 rounded-lg text-sm flex gap-3 items-start">
              <AlertTriangle className="shrink-0 mt-0.5" size={18} />
              <div>
                <strong>Warning: Shortage Detected</strong>
                <p>There are {remaining} towels remaining in the target. Are you sure this warp is fully completed?</p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input label="Shortage Quantity (Optional)" type="number" min="0" {...regComp('shortageQuantity')} defaultValue={remaining > 0 ? remaining : 0} />
            <Input label="Completion Reason" {...regComp('completionReason', { required: true })} required placeholder="e.g. Empty Beam" />
          </div>

          <Input label="Additional Notes (Optional)" {...regComp('notes')} />

          <div className="flex justify-end gap-3 mt-6">
            <Button variant="secondary" onClick={() => setIsCompleteModalOpen(false)} type="button">Cancel</Button>
            <Button type="submit" disabled={isSubmittingComp} className="bg-emerald-600 hover:bg-emerald-700 border-emerald-600 text-white">
              Confirm Completion
            </Button>
          </div>
        </form>
      </Modal>

    </div>
  );
};

export default MachineDetailsPage;
