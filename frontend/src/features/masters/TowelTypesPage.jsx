import { useScreenLoad } from '../../hooks/useScreenLoad'
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { Edit2 } from 'lucide-react';
import DataGrid from '../../components/ui/DataGrid';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import Modal from '../../components/ui/Modal';
import api from '../../services/api';

const TowelTypesPage = () => {
  const [towelTypes, setTowelTypes] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingType, setEditingType] = useState(null);

  const { register, handleSubmit, reset, setValue, formState: { errors, isSubmitting } } = useForm();

  const fetchTowelTypes = async () => {
    try {
      setIsLoading(true);
      const res = await api.get('/towel-types');
      setTowelTypes(res.data.data);
    } catch {
      toast.error('Failed to load towel types');
    } finally {
      setIsLoading(false);
    }
  };

  useScreenLoad(() => {
    fetchTowelTypes();
  });

  const handleOpenModal = (type = null) => {
    setEditingType(type);
    if (type) {
      setValue('name', type.name);
    } else {
      reset();
    }
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingType(null);
    reset();
  };

  const onSubmit = async (data) => {
    try {
      if (editingType) {
        await api.patch(`/towel-types/${editingType._id}`, data);
        toast.success('Towel Type updated successfully');
      } else {
        await api.post('/towel-types', data);
        toast.success('Towel Type added successfully');
      }
      handleCloseModal();
      fetchTowelTypes();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Operation failed');
    }
  };

  const columns = [
    { header: 'Towel Type Name', accessor: 'name' },
    { 
      header: 'Actions', 
      render: (row) => (
        <Button variant="secondary" onClick={() => handleOpenModal(row)} className="py-1 px-3 text-sm">
          <Edit2 size={16} /> Edit
        </Button>
      ) 
    }
  ];

  return (
    <div className="w-full">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-2xl font-bold text-slate-800 tracking-tight">Towel Types Master</h2>
          <p className="text-slate-500 text-sm mt-1">Manage standard towel designs and configurations</p>
        </div>
        <Button onClick={() => handleOpenModal()}>Add New Towel Type</Button>
      </div>

      <DataGrid columns={columns} data={towelTypes} isLoading={isLoading} emptyMessage="No towel types found." />

      <Modal 
        isOpen={isModalOpen} 
        onClose={handleCloseModal} 
        title={editingType ? 'Edit Towel Type' : 'Add New Towel Type'}
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <Input 
            label="Towel Type Name" 
            {...register('name', { required: 'Name is required' })}
            error={errors.name?.message}
            placeholder="e.g. Bath Towel 50x100"
            autoFocus
          />
          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <Button variant="secondary" onClick={handleCloseModal}>Cancel</Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Saving...' : 'Save Towel Type'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default TowelTypesPage;
