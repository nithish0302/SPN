import { useScreenLoad } from '../../hooks/useScreenLoad'
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { Edit2, Eye } from 'lucide-react';
import DataGrid from '../../components/ui/DataGrid';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import Modal from '../../components/ui/Modal';
import api from '../../services/api';
import { Link } from 'react-router-dom';

const WorkersPage = () => {
  const [workers, setWorkers] = useState([]);
  const [towelTypes, setTowelTypes] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingWorker, setEditingWorker] = useState(null);

  const { register, handleSubmit, reset, setValue, formState: { errors, isSubmitting } } = useForm();

  const fetchWorkers = async () => {
    try {
      setIsLoading(true);
      const res = await api.get('/workers');
      setWorkers(res.data.data);
    } catch {
      toast.error('Failed to load workers');
    } finally {
      setIsLoading(false);
    }
  };

  const fetchTowelTypes = async () => {
    try {
      const res = await api.get('/towel-types');
      setTowelTypes(res.data.data);
    } catch {
      toast.error('Failed to load towel types');
    }
  };

  useScreenLoad(() => {
    fetchWorkers();
    fetchTowelTypes();
  });

  const handleOpenModal = (worker = null) => {
    setEditingWorker(worker);
    if (worker) {
      setValue('name', worker.name);
      setValue('capableTowelTypeIds', (worker.capableTowelTypeIds || []).map(t => typeof t === 'object' ? t._id : t));
      setValue('notes', worker.notes || '');
    } else {
      reset({ capableTowelTypeIds: [] });
    }
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingWorker(null);
    reset();
  };

  const onSubmit = async (data) => {
    try {
      if (editingWorker) {
        await api.patch(`/workers/${editingWorker._id}`, data);
        toast.success('Worker updated successfully');
      } else {
        await api.post('/workers', data);
        toast.success('Worker added successfully');
      }
      handleCloseModal();
      fetchWorkers();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Operation failed');
    }
  };

  const columns = [
    { header: 'Worker Name', accessor: 'name' },
    { 
      header: 'Pending Balance', 
      render: (row) => <span className="font-medium text-slate-700">₹{(row.pendingBalance || 0).toLocaleString()}</span>
    },
    { 
      header: 'Status', 
      render: (row) => (
        <span className={`px-2 py-1 rounded-full text-xs font-semibold ${row.isActive ? 'bg-success/10 text-success' : 'bg-slate-100 text-slate-500'}`}>
          {row.isActive ? 'Active' : 'Inactive'}
        </span>
      )
    },
    { 
      header: 'Actions', 
      render: (row) => (
        <div className="flex items-center gap-2">
          <Link to={`/masters/workers/${row._id}`}>
            <Button variant="secondary" className="py-1 px-3 text-sm flex gap-1">
              <Eye size={16} /> Details
            </Button>
          </Link>
          <Button variant="secondary" onClick={() => handleOpenModal(row)} className="py-1 px-3 text-sm flex gap-1">
            <Edit2 size={16} /> Edit
          </Button>
        </div>
      ) 
    }
  ];

  return (
    <div className="w-full">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-2xl font-bold text-slate-800 tracking-tight">Workers Master</h2>
          <p className="text-slate-500 text-sm mt-1">Manage personnel, capable towel types, and view balances</p>
        </div>
        <Button onClick={() => handleOpenModal()}>Add New Worker</Button>
      </div>

      <DataGrid columns={columns} data={workers} isLoading={isLoading} emptyMessage="No workers found." />

      <Modal 
        isOpen={isModalOpen} 
        onClose={handleCloseModal} 
        title={editingWorker ? 'Edit Worker' : 'Add New Worker'}
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
          <Input 
            label="Worker Name" 
            {...register('name', { required: 'Name is required' })}
            error={errors.name?.message}
            placeholder="Enter full name"
          />

          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700">Capable Towel Types</label>
            <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 max-h-48 overflow-y-auto space-y-2">
              {(towelTypes || []).map((type) => (
                <label key={type._id} className="flex items-center gap-2 cursor-pointer">
                  <input 
                    type="checkbox" 
                    value={type._id}
                    {...register('capableTowelTypeIds', { required: 'Select at least one towel type' })}
                    className="w-4 h-4 text-primary rounded border-slate-300 focus:ring-primary"
                  />
                  <span className="text-sm text-slate-700">{type.name}</span>
                </label>
              ))}
            </div>
            {errors.capableTowelTypeIds && (
              <span className="text-danger text-xs mt-1 font-medium">{errors.capableTowelTypeIds.message}</span>
            )}
          </div>

          <Input 
            label="Notes (Optional)" 
            {...register('notes')}
            placeholder="Additional information"
          />

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <Button variant="secondary" onClick={handleCloseModal}>Cancel</Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Saving...' : 'Save Worker'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default WorkersPage;
