import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { Edit2, ArrowLeft } from 'lucide-react';
import DataGrid from '../../components/ui/DataGrid';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import Modal from '../../components/ui/Modal';
import api from '../../services/api';

const WorkerDetailsPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  
  const [worker, setWorker] = useState(null);
  const [machines, setMachines] = useState([]);
  const [rates, setRates] = useState([]);
  
  const [isLoading, setIsLoading] = useState(true);
  
  // Modals state
  const [isMachineModalOpen, setIsMachineModalOpen] = useState(false);
  const [editingMachine, setEditingMachine] = useState(null);
  
  const [isRateModalOpen, setIsRateModalOpen] = useState(false);
  
  const { register: regMachine, handleSubmit: handleMachineSubmit, reset: resetMachine, setValue: setMachineValue, formState: { errors: errMachine, isSubmitting: isSubMachine } } = useForm();
  const { register: regRate, handleSubmit: handleRateSubmit, reset: resetRate, formState: { errors: errRate, isSubmitting: isSubRate } } = useForm();

  const fetchData = async () => {
    try {
      setIsLoading(true);
      const [workerRes, machinesRes, ratesRes] = await Promise.all([
        api.get(`/workers/${id}`),
        api.get(`/workers/${id}/machines`),
        api.get(`/workers/${id}/rates`)
      ]);
      setWorker(workerRes.data.data);
      setMachines(machinesRes.data.data);
      setRates(ratesRes.data.data);
    } catch (err) {
      toast.error('Failed to load worker details');
      navigate('/masters/workers');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [id]);

  // --- Machine Actions ---
  const openMachineModal = (machine = null) => {
    setEditingMachine(machine);
    if (machine) {
      setMachineValue('machineNumber', machine.machineNumber);
      setMachineValue('label', machine.label || '');
    } else {
      resetMachine();
    }
    setIsMachineModalOpen(true);
  };

  const closeMachineModal = () => {
    setIsMachineModalOpen(false);
    setEditingMachine(null);
    resetMachine();
  };

  const onMachineSubmit = async (data) => {
    try {
      if (editingMachine) {
        await api.patch(`/workers/${id}/machines/${editingMachine._id}`, data);
        toast.success('Machine updated');
      } else {
        await api.post(`/workers/${id}/machines`, data);
        toast.success('Machine added');
      }
      closeMachineModal();
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Operation failed');
    }
  };

  // --- Rate Actions ---
  const openRateModal = () => {
    resetRate();
    setIsRateModalOpen(true);
  };

  const closeRateModal = () => {
    setIsRateModalOpen(false);
    resetRate();
  };

  const onRateSubmit = async (data) => {
    try {
      await api.post(`/workers/${id}/rates`, {
        towelTypeId: data.towelTypeId,
        ratePerPiece: Number(data.ratePerPiece)
      });
      toast.success('Rate added');
      closeRateModal();
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Operation failed');
    }
  };

  if (isLoading) return <div className="animate-pulse">Loading worker...</div>;
  if (!worker) return null;

  const machineColumns = [
    { header: 'Machine No.', accessor: 'machineNumber' },
    { header: 'Label', accessor: 'label' },
    { 
      header: 'Actions', 
      render: (row) => (
        <Button variant="secondary" onClick={() => openMachineModal(row)} className="py-1 px-3 text-sm">
          <Edit2 size={16} /> Edit
        </Button>
      ) 
    }
  ];

  const rateColumns = [
    { header: 'Towel Type', render: (row) => row.towelTypeId?.name || 'Unknown' },
    { header: 'Rate/Piece', render: (row) => `₹${row.ratePerPiece}` },
    { header: 'Effective From', render: (row) => new Date(row.effectiveDate).toLocaleDateString() }
  ];

  return (
    <div className="w-full space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="secondary" onClick={() => navigate('/masters/workers')} className="px-3">
          <ArrowLeft size={18} />
        </Button>
        <div>
          <h2 className="text-2xl font-bold text-slate-800 tracking-tight">{worker.name}</h2>
          <p className="text-slate-500 text-sm">Pending Balance: ₹{worker.pendingBalance.toLocaleString()}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Machines Panel */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-bold text-slate-800">Machines</h3>
            <Button variant="secondary" onClick={() => openMachineModal()} className="text-sm py-1.5">Add Machine</Button>
          </div>
          <DataGrid columns={machineColumns} data={machines} emptyMessage="No machines assigned." />
        </div>

        {/* Rates Panel */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-bold text-slate-800">Piece Rates</h3>
            <Button variant="secondary" onClick={() => openRateModal()} className="text-sm py-1.5">Add Rate</Button>
          </div>
          <DataGrid columns={rateColumns} data={rates} emptyMessage="No rates configured." />
        </div>
      </div>

      {/* Machine Modal */}
      <Modal isOpen={isMachineModalOpen} onClose={closeMachineModal} title={editingMachine ? 'Edit Machine' : 'Add Machine'}>
        <form onSubmit={handleMachineSubmit(onMachineSubmit)} className="space-y-4">
          <Input label="Machine Number" {...regMachine('machineNumber', { required: 'Required' })} error={errMachine.machineNumber?.message} autoFocus />
          <Input label="Label (Optional)" {...regMachine('label')} />
          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <Button variant="secondary" onClick={closeMachineModal}>Cancel</Button>
            <Button type="submit" disabled={isSubMachine}>{isSubMachine ? 'Saving...' : 'Save'}</Button>
          </div>
        </form>
      </Modal>

      {/* Rate Modal */}
      <Modal isOpen={isRateModalOpen} onClose={closeRateModal} title="Add Worker Rate">
        <form onSubmit={handleRateSubmit(onRateSubmit)} className="space-y-4">
          <div className="flex flex-col">
            <label className="mb-1 text-sm font-medium text-slate-700">Towel Type</label>
            <select 
              {...regRate('towelTypeId', { required: 'Required' })}
              className="px-3 py-2 rounded-md border border-slate-300 focus:border-primary outline-none"
            >
              <option value="">Select a towel type</option>
              {worker.capableTowelTypeIds.map(type => (
                <option key={type._id} value={type._id}>{type.name}</option>
              ))}
            </select>
            {errRate.towelTypeId && <span className="text-danger text-xs mt-1">{errRate.towelTypeId.message}</span>}
          </div>
          <Input type="number" step="0.01" label="Rate Per Piece (₹)" {...regRate('ratePerPiece', { required: 'Required' })} error={errRate.ratePerPiece?.message} />
          
          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <Button variant="secondary" onClick={closeRateModal}>Cancel</Button>
            <Button type="submit" disabled={isSubRate}>{isSubRate ? 'Saving...' : 'Save Rate'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default WorkerDetailsPage;
