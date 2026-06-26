import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useForm, useFieldArray, useWatch } from 'react-hook-form';
import toast from 'react-hot-toast';
import { ArrowLeft, PlusCircle, Trash2, Calculator } from 'lucide-react';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import api from '../../services/api';

const ProductionRecordPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const contextWarpId = searchParams.get('warpId');

  const [activeWarps, setActiveWarps] = useState([]);
  const [selectedWorkerDetails, setSelectedWorkerDetails] = useState(null);
  const [towelTypes, setTowelTypes] = useState([]);
  const [isLoadingData, setIsLoadingData] = useState(true);
  const [activeWarp, setActiveWarp] = useState(null);
  const [isLoadingWarp, setIsLoadingWarp] = useState(false);
  
  const { register, control, handleSubmit, watch, setValue, formState: { errors, isSubmitting } } = useForm({
    defaultValues: {
      workerId: '',
      machineId: '',
      productionDate: new Date().toISOString().split('T')[0],
      notes: '',
      rows: [{ towelTypeId: '', quantity: '' }]
    }
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: "rows"
  });

  const watchMachineId = watch("machineId");
  const formRows = useWatch({
    control,
    name: "rows",
  });

  // Fetch initial master data
  useEffect(() => {
    const fetchInitialData = async () => {
      try {
        setIsLoadingData(true);
        const [warpsRes, towelTypesRes] = await Promise.all([
          api.get('/warps?status=active'),
          api.get('/towel-types?isActive=true')
        ]);
        
        const fetchedWarps = warpsRes.data.data.filter(w => w.assignedMachineId);
        setActiveWarps(fetchedWarps);
        setTowelTypes(towelTypesRes.data.data);

        // Contextual Mode Pre-fill
        if (contextWarpId) {
          const targetWarp = fetchedWarps.find(w => w._id === contextWarpId);
          if (targetWarp) {
            const mId = typeof targetWarp.assignedMachineId === 'object' ? targetWarp.assignedMachineId._id : targetWarp.assignedMachineId;
            setValue('machineId', mId);
          } else {
            toast.error("Warp not found or not assigned to a machine.");
          }
        }

      } catch (err) {
        toast.error('Failed to load initial data');
      } finally {
        setIsLoadingData(false);
      }
    };
    fetchInitialData();
  }, [contextWarpId, setValue]);

  // When machine is selected, auto-resolve context
  useEffect(() => {
    const fetchWorkerContext = async () => {
      if (!watchMachineId) {
        setActiveWarp(null);
        setSelectedWorkerDetails(null);
        setValue('workerId', '');
        return;
      }
      
      const warp = activeWarps.find(w => w.assignedMachineId?._id === watchMachineId || w.assignedMachineId === watchMachineId);
      if (warp) {
        setActiveWarp(warp);
        const wId = typeof warp.assignedWorkerId === 'object' ? warp.assignedWorkerId._id : warp.assignedWorkerId;
        setValue('workerId', wId);
        
        try {
          setIsLoadingWarp(true);
          const workerRes = await api.get(`/workers/${wId}`);
          setSelectedWorkerDetails(workerRes.data.data);
        } catch (err) {
          toast.error('Failed to load worker rate');
        } finally {
          setIsLoadingWarp(false);
        }
      }
    };
    fetchWorkerContext();
  }, [watchMachineId, activeWarps, setValue]);

  // Live Summary Calculation
  const { totalQuantity, estimatedEarnings } = useMemo(() => {
    let qty = 0;
    (formRows || []).forEach(row => {
      const q = parseInt(row.quantity, 10);
      if (!isNaN(q) && q > 0) qty += q;
    });

    const rate = selectedWorkerDetails?.currentRate?.perTowelRate || 0;
    return {
      totalQuantity: qty,
      estimatedEarnings: qty * rate
    };
  }, [formRows, selectedWorkerDetails]);

  const onSubmit = async (data) => {
    try {
      const payload = {
        machineId: data.machineId,
        productionDate: data.productionDate,
        notes: data.notes,
        rows: (data.rows || []).map(r => ({
          towelTypeId: r.towelTypeId,
          quantity: parseInt(r.quantity, 10)
        }))
      };
      
      await api.post('/production', payload);
      toast.success('Production recorded successfully');
      navigate('/production');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to record production');
    }
  };

  return (
    <div className="max-w-4xl mx-auto w-full pb-10">
      <div className="flex items-center gap-4 mb-6">
        {contextWarpId ? (
          <button type="button" onClick={() => navigate('/production/active-warps')} className="p-2 hover:bg-slate-100 rounded-full transition-colors">
            <ArrowLeft size={24} className="text-slate-600" />
          </button>
        ) : (
          <button onClick={() => navigate(-1)} className="p-2 hover:bg-slate-100 rounded-full transition-colors">
            <ArrowLeft size={24} className="text-slate-600" />
          </button>
        )}
        <div>
          <h2 className="text-2xl font-bold text-slate-800 tracking-tight">{contextWarpId ? 'Record Production (Active Warp)' : 'Record Production'}</h2>
          <p className="text-slate-500 text-sm mt-1">Enter daily towel production for a machine</p>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-8 bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
        {/* Header Information Section */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {!contextWarpId ? (
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Machine</label>
              <select 
                className={`w-full px-3 py-2 bg-white border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary ${errors.machineId ? 'border-red-500' : 'border-slate-300'}`}
                {...register('machineId', { required: 'Machine is required' })}
                disabled={isLoadingData || activeWarps.length === 0}
              >
                <option value="">Select Machine</option>
                {(activeWarps || []).map(w => {
                  const machineId = typeof w.assignedMachineId === 'object' ? w.assignedMachineId._id : w.assignedMachineId;
                  const mNumber = typeof w.assignedMachineId === 'object' ? w.assignedMachineId.machineNumber : w.assignedMachineNumber;
                  return (
                    <option key={machineId} value={machineId}>Machine {mNumber} (Warp {w.warpNumber || 'Active'})</option>
                  );
                })}
              </select>
              {errors.machineId && <p className="mt-1 text-sm text-red-500">{errors.machineId.message}</p>}
              {activeWarps.length === 0 && !isLoadingData && (
                <p className="text-xs text-amber-600 mt-1">No active warps assigned to any machines.</p>
              )}
            </div>
          ) : (
             <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Machine (Locked to Warp)</label>
              <input 
                className="w-full px-3 py-2 bg-indigo-50 border border-indigo-200 rounded-lg text-indigo-700 font-medium cursor-not-allowed"
                type="text"
                readOnly
                value={`Machine M${activeWarp?.assignedMachineId?.machineNumber || activeWarp?.assignedMachineNumber || '...'}`}
              />
              <input type="hidden" {...register('machineId')} />
             </div>
          )}

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Worker (Auto-resolved)</label>
            <input 
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-500 cursor-not-allowed"
              type="text"
              readOnly
              value={selectedWorkerDetails?.name || 'Waiting for machine selection...'}
            />
            {/* Hidden field to actually submit workerId */}
            <input type="hidden" {...register('workerId')} />
          </div>

          <div>
            <Input 
              label="Production Date" 
              type="date"
              {...register('productionDate', { required: 'Date is required' })}
              error={errors.productionDate?.message}
            />
          </div>
        </div>

        {/* Machine Warp Info Card */}
        {watchMachineId && (
          <div className={`p-5 rounded-xl border ${activeWarp ? 'bg-blue-50 border-blue-200 shadow-inner' : 'bg-red-50 border-red-200'}`}>
            {isLoadingWarp ? (
              <p className="text-slate-500 text-sm">Loading active warp details...</p>
            ) : activeWarp ? (
              <div>
                <h3 className="text-sm font-semibold text-blue-800 mb-3 uppercase tracking-wider">Active Warp Information</h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-y-4 gap-x-6 text-sm">
                  <div>
                    <p className="text-blue-600/70 mb-1">Worker Name</p>
                    <p className="font-semibold text-blue-900">{selectedWorkerDetails?.name || '-'}</p>
                  </div>
                  <div>
                    <p className="text-blue-600/70 mb-1">Machine</p>
                    <p className="font-semibold text-blue-900">{activeWarp.assignedMachineNumber}</p>
                  </div>
                  <div>
                    <p className="text-blue-600/70 mb-1">Active Warp No.</p>
                    <p className="font-semibold text-blue-900">{activeWarp.warpNumber || 'N/A'} {activeWarp.beamNumber ? `(Beam: ${activeWarp.beamNumber})` : ''}</p>
                  </div>
                  <div>
                    <p className="text-blue-600/70 mb-1">Warp Color</p>
                    <p className="font-semibold text-blue-900">{activeWarp.colorName}</p>
                  </div>
                  <div>
                    <p className="text-blue-600/70 mb-1">Towel Type</p>
                    <p className="font-semibold text-blue-900">{activeWarp.towelTypeName}</p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-red-700 text-sm font-medium">
                No active warp is currently assigned to this machine. Production cannot be recorded. Please assign a warp to this machine first.
              </div>
            )}
          </div>
        )}

        {/* Dynamic Rows Section */}
        <div className={`border border-slate-200 rounded-xl overflow-hidden ${!activeWarp ? 'opacity-50 pointer-events-none' : ''}`}>
          <div className="bg-slate-50 px-4 py-3 border-b border-slate-200 flex justify-between items-center">
            <h3 className="font-semibold text-slate-800">Production Items</h3>
          </div>
          
          <div className="p-4 space-y-4 bg-white">
            {fields.map((item, index) => (
              <div key={item.id} className="flex flex-wrap md:flex-nowrap items-start gap-4 p-4 border border-slate-100 bg-slate-50/50 rounded-lg relative group">
                <div className="flex-1 min-w-[200px]">
                  <label className="block text-sm font-medium text-slate-700 mb-1">Towel Type</label>
                  <select 
                    className={`w-full px-3 py-2 bg-white border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary ${errors.rows?.[index]?.towelTypeId ? 'border-red-500' : 'border-slate-300'}`}
                    {...register(`rows.${index}.towelTypeId`, { required: 'Required' })}
                  >
                    <option value="">Select Towel Type</option>
                    {(towelTypes || []).map(tt => (
                      <option key={tt._id} value={tt._id}>{tt.name}</option>
                    ))}
                  </select>
                  {errors.rows?.[index]?.towelTypeId && <p className="mt-1 text-xs text-red-500">{errors.rows[index].towelTypeId.message}</p>}
                </div>
                
                <div className="w-full md:w-48">
                  <Input 
                    label="Quantity" 
                    type="number"
                    min="1"
                    {...register(`rows.${index}.quantity`, { 
                      required: 'Required',
                      min: { value: 1, message: 'Min 1' }
                    })}
                    error={errors.rows?.[index]?.quantity?.message}
                  />
                </div>

                {fields.length > 1 && (
                  <button 
                    type="button" 
                    onClick={() => remove(index)}
                    className="mt-7 p-2 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                    title="Remove item"
                  >
                    <Trash2 size={20} />
                  </button>
                )}
              </div>
            ))}

            <Button 
              type="button" 
              variant="secondary" 
              onClick={() => append({ towelTypeId: '', quantity: '' })}
              className="mt-2 text-primary hover:bg-primary/5 border-primary/20"
            >
              <PlusCircle size={18} className="mr-2" /> Add Item
            </Button>
          </div>
        </div>

        <Input 
          label="Notes (Optional)" 
          placeholder="Any special remarks..."
          {...register('notes')}
        />

        {/* Live Summary Footer */}
        <div className="bg-slate-800 text-white rounded-xl p-6 flex flex-col md:flex-row items-center justify-between shadow-lg">
          <div className="flex items-center gap-6 mb-4 md:mb-0">
            <div className="flex items-center gap-3">
              <div className="bg-white/10 p-3 rounded-lg">
                <Calculator size={24} className="text-primary-foreground" />
              </div>
              <div>
                <p className="text-slate-400 text-sm">Total Quantity</p>
                <p className="text-2xl font-bold">{totalQuantity.toLocaleString()} <span className="text-sm font-normal text-slate-300">pcs</span></p>
              </div>
            </div>
            <div className="h-10 w-px bg-white/20"></div>
            <div>
              <p className="text-slate-400 text-sm">Est. Earnings</p>
              <p className="text-2xl font-bold text-green-400">₹{estimatedEarnings.toLocaleString()}</p>
            </div>
          </div>
          
          <Button 
            type="submit" 
            disabled={isSubmitting || fields.length === 0 || !activeWarp} 
            className="w-full md:w-auto bg-primary hover:bg-primary/90 text-white px-8 py-3 text-lg h-auto disabled:opacity-50"
          >
            {isSubmitting ? 'Saving Entry...' : 'Save Production'}
          </Button>
        </div>
      </form>
    </div>
  );
};

export default ProductionRecordPage;
