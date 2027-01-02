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

const ColorsPage = () => {
  const [colors, setColors] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingColor, setEditingColor] = useState(null);

  const { register, handleSubmit, reset, setValue, formState: { errors, isSubmitting } } = useForm();

  const fetchColors = async () => {
    try {
      setIsLoading(true);
      const res = await api.get('/colors');
      setColors(res.data.data);
    } catch {
      toast.error('Failed to load colors');
    } finally {
      setIsLoading(false);
    }
  };

  useScreenLoad(() => {
    fetchColors();
  });

  const handleOpenModal = (color = null) => {
    setEditingColor(color);
    if (color) {
      setValue('name', color.name);
    } else {
      reset();
    }
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingColor(null);
    reset();
  };

  const onSubmit = async (data) => {
    try {
      if (editingColor) {
        await api.patch(`/colors/${editingColor._id}`, data);
        toast.success('Color updated successfully');
      } else {
        await api.post('/colors', data);
        toast.success('Color added successfully');
      }
      handleCloseModal();
      fetchColors();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Operation failed');
    }
  };

  const columns = [
    { header: 'Color Name', accessor: 'name' },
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
          <h2 className="text-2xl font-bold text-slate-800 tracking-tight">Colors Master</h2>
          <p className="text-slate-500 text-sm mt-1">Manage color catalog for warps and towel stock</p>
        </div>
        <Button onClick={() => handleOpenModal()}>Add New Color</Button>
      </div>

      <DataGrid columns={columns} data={colors} isLoading={isLoading} emptyMessage="No colors found." />

      <Modal 
        isOpen={isModalOpen} 
        onClose={handleCloseModal} 
        title={editingColor ? 'Edit Color' : 'Add New Color'}
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <Input 
            label="Color Name" 
            {...register('name', { required: 'Color name is required' })}
            error={errors.name?.message}
            placeholder="e.g. Red, Blue, Magenta"
            autoFocus
          />
          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <Button variant="secondary" onClick={handleCloseModal}>Cancel</Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Saving...' : 'Save Color'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default ColorsPage;
