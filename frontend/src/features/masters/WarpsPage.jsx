import React, { useState, useEffect, useMemo } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import toast from 'react-hot-toast';
import { Settings, CheckCircle } from 'lucide-react';
import DataGrid from '../../components/ui/DataGrid';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import Modal from '../../components/ui/Modal';
import api from '../../services/api';

const WarpsPage = () => {
  const [warps, setWarps] = useState([]);
  const [colors, setColors] = useState([]);
  const [towelTypes, setTowelTypes] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
  const [selectedWarp, setSelectedWarp] = useState(null);
  
  // For assign modal
  const [workers, setWorkers] = useState([]);
  const [machines, setMachines] = useState([]);
  const [selectedWorkerId, setSelectedWorkerId] = useState('');

  const { register, handleSubmit, reset, control, formState: { errors, isSubmitting } } = useForm();
  const { register: regAssign, handleSubmit: handleAssignSubmit, reset: resetAssign, formState: { errors: errAssign, isSubmitting: isSubAssign } } = useForm();

  const selectedTowelTypeId = useWatch({ control, name: 'towelTypeId' });
  const requiresWarpNumber = useMemo(() => {
    if (!selectedTowelTypeId) return false;
    const tt = towelTypes.find(t => t._id === selectedTowelTypeId);
    return tt?.requiresWarpNumber || false;
  }, [selectedTowelTypeId, towelTypes]);

  const fetchData = async () => {
    try {
      setIsLoading(true);
      const [warpsRes, colorsRes, towelsRes, workersRes] = await Promise.all([
        api.get('/warps'),
        api.get('/colors'),
        api.get('/towel-types'),
        api.get('/workers')
      ]);
      setWarps(warpsRes.data.data);
      setColors(colorsRes.data.data);
      setTowelTypes(towelsRes.data.data);
      setWorkers(workersRes.data.data);
    } catch (err) {
      toast.error('Failed to load warp data');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const openCreateModal = () => {
    reset();
    setIsModalOpen(true);
  };

  const closeCreateModal = () => {
    setIsModalOpen(false);
    reset();
  };

  const onCreateSubmit = async (data) => {
    try {
      await api.post('/warps', {
        towelTypeId: data.towelTypeId,
        colorId: data.colorId,
        weight: Number(data.weight),
        length: Number(data.length),
        targetTowels: Number(data.targetTowels),
        ...(requiresWarpNumber && {
          warpNumber: data.warpNumber,
          beamNumber: data.beamNumber
        })
      });
      toast.success('Warp created successfully');
      closeCreateModal();
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Operation failed');
    }
  };

  const openAssignModal = (warp) => {
    setSelectedWarp(warp);
    setSelectedWorkerId('');
    setMachines([]);
    resetAssign();
    setIsAssignModalOpen(true);
  };

  const closeAssignModal = () => {
    setIsAssignModalOpen(false);
    setSelectedWarp(null);
    resetAssign();
  };

  const handleWorkerChange = async (e) => {
    const wId = e.target.value;
    setSelectedWorkerId(wId);
    if (!wId) {
      setMachines([]);
      return;
    }
    try {
      const res = await api.get(`/workers/${wId}/machines`);
      setMachines(res.data.data);
    } catch (err) {
      toast.error('Failed to load machines');
    }
  };

  const onAssignSubmit = async (data) => {
    try {
      await api.post(`/warps/${selectedWarp._id}/assign`, data);
      toast.success('Warp assigned successfully');
      closeAssignModal();
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Operation failed');
    }
  };

  const handleCompleteWarp = async (warpId) => {
    if (!window.confirm("Are you sure you want to mark this warp as completed?")) return;
    try {
      await api.post(`/warps/${warpId}/complete`);
      toast.success('Warp completed');
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Operation failed');
    }
  };

  const columns = [
    { header: 'Invoice No.', accessor: 'invoiceNumber' },
    { header: 'Color', render: (row) => row.colorId?.name || '-' },
    { header: 'Towel Type', render: (row) => row.towelTypeId?.name || '-' },
    { header: 'Weight (kg)', render: (row) => row.totalWeight },
    { 
      header: 'Status', 
      render: (row) => {
        const statusColors = {
          unassigned: 'bg-slate-100 text-slate-600',
          assigned: 'bg-primary/10 text-primary',
          completed: 'bg-success/10 text-success'
        };
        return (
          <span className={`px-2 py-1 rounded-full text-xs font-semibold capitalize ${statusColors[row.status]}`}>
            {row.status}
          </span>
        );
      }
    },
    { header: 'Current Assignment', render: (row) => row.status === 'assigned' ? `${row.currentWorkerId?.name || 'Worker'} - ${row.currentMachineId?.machineNumber || 'Machine'}` : '-' },
    { 
      header: 'Actions', 
      render: (row) => (
        <div className="flex items-center gap-2">
          {row.status === 'unassigned' && (
            <Button variant="secondary" onClick={() => openAssignModal(row)} className="py-1 px-3 text-sm flex gap-1">
              <Settings size={16} /> Assign
            </Button>
          )}
          {row.status === 'assigned' && (
            <>
              <Button variant="secondary" onClick={() => handleCompleteWarp(row._id)} className="py-1 px-3 text-sm flex gap-1 text-success border-success/30 hover:bg-success/5">
                <CheckCircle size={16} /> Complete
              </Button>
              {/* Transfer option can be added similarly */}
            </>
          )}
        </div>
      ) 
    }
  ];

  return (
    <div className="w-full">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-2xl font-bold text-slate-800 tracking-tight">Warps Master</h2>
          <p className="text-slate-500 text-sm mt-1">Manage warp stock, assignments, and production lifecycle</p>
        </div>
        <Button onClick={() => openCreateModal()}>Create New Warp</Button>
      </div>

      <DataGrid columns={columns} data={warps} isLoading={isLoading} emptyMessage="No warps found." />

      {/* Create Warp Modal */}
      <Modal isOpen={isModalOpen} onClose={closeCreateModal} title="Create New Warp">
        <form onSubmit={handleSubmit(onCreateSubmit)} className="space-y-4">
          <div className="flex flex-col">
            <label className="mb-1 text-sm font-medium text-slate-700">Towel Type</label>
            <select 
              {...register('towelTypeId', { required: 'Towel Type is required.' })} 
              className="px-3 py-2 rounded-md border border-slate-300 focus:border-primary outline-none"
            >
              <option value="">Select a towel type</option>
              {(towelTypes || []).map(t => <option key={t._id} value={t._id}>{t.name}</option>)}
            </select>
            {errors.towelTypeId && <span className="text-danger text-xs mt-1">{errors.towelTypeId.message}</span>}
          </div>

          <div className="flex flex-col">
            <label className="mb-1 text-sm font-medium text-slate-700">Color</label>
            <select 
              {...register('colorId', { required: 'Color is required.' })} 
              className="px-3 py-2 rounded-md border border-slate-300 focus:border-primary outline-none"
            >
              <option value="">Select a color</option>
              {(colors || []).map(c => <option key={c._id} value={c._id}>{c.name}</option>)}
            </select>
            {errors.colorId && <span className="text-danger text-xs mt-1">{errors.colorId.message}</span>}
          </div>

          {requiresWarpNumber && (
            <>
              <Input 
                label="Warp Number" 
                {...register('warpNumber', { required: 'Warp Number is required.' })} 
                error={errors.warpNumber?.message} 
              />
              <Input 
                label="Beam Number" 
                {...register('beamNumber', { required: 'Beam Number is required.' })} 
                error={errors.beamNumber?.message} 
              />
            </>
          )}

          <Input 
            type="number" 
            label="Target Towels" 
            {...register('targetTowels', { 
              required: 'Target Towels is required.',
              min: { value: 1, message: 'Target Towels must be greater than 0.' }
            })} 
            error={errors.targetTowels?.message} 
          />

          <div className="grid grid-cols-2 gap-4">
            <Input 
              type="number" 
              step="0.01" 
              label="Weight (kg)" 
              {...register('weight', { 
                required: 'Weight is required.',
                min: { value: 0.01, message: 'Weight must be greater than 0.' }
              })} 
              error={errors.weight?.message} 
            />
            <Input 
              type="number" 
              step="0.01" 
              label="Length (meters)" 
              {...register('length', { 
                required: 'Length is required.',
                min: { value: 0.01, message: 'Length must be greater than 0.' }
              })} 
              error={errors.length?.message} 
            />
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <Button variant="secondary" onClick={closeCreateModal}>Cancel</Button>
            <Button type="submit" disabled={isSubmitting}>{isSubmitting ? 'Saving...' : 'Create Warp'}</Button>
          </div>
        </form>
      </Modal>

      {/* Assign Warp Modal */}
      <Modal isOpen={isAssignModalOpen} onClose={closeAssignModal} title="Assign Warp to Machine">
        <form onSubmit={handleAssignSubmit(onAssignSubmit)} className="space-y-4">
          <div className="flex flex-col">
            <label className="mb-1 text-sm font-medium text-slate-700">Select Worker</label>
            <select 
              {...regAssign('workerId', { required: 'Required' })} 
              onChange={handleWorkerChange}
              className="px-3 py-2 rounded-md border border-slate-300 focus:border-primary outline-none"
            >
              <option value="">Choose worker...</option>
              {workers.filter(w => w.isActive).map(w => <option key={w._id} value={w._id}>{w.name}</option>)}
            </select>
            {errAssign.workerId && <span className="text-danger text-xs mt-1">{errAssign.workerId.message}</span>}
          </div>

          <div className="flex flex-col">
            <label className="mb-1 text-sm font-medium text-slate-700">Select Machine</label>
            <select 
              {...regAssign('machineId', { required: 'Required' })} 
              disabled={!selectedWorkerId || machines.length === 0}
              className="px-3 py-2 rounded-md border border-slate-300 focus:border-primary outline-none disabled:bg-slate-100"
            >
              <option value="">Choose machine...</option>
              {(machines || []).map(m => <option key={m._id} value={m._id}>{m.machineNumber} {m.label ? `(${m.label})` : ''}</option>)}
            </select>
            {errAssign.machineId && <span className="text-danger text-xs mt-1">{errAssign.machineId.message}</span>}
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <Button variant="secondary" onClick={closeAssignModal}>Cancel</Button>
            <Button type="submit" disabled={isSubAssign}>{isSubAssign ? 'Assigning...' : 'Assign Warp'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default WarpsPage;
