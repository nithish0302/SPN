import React, { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { Edit2, Eye } from 'lucide-react';
import DataGrid from '../../components/ui/DataGrid';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import Modal from '../../components/ui/Modal';
import api from '../../services/api';
import { Link } from 'react-router-dom';

const CustomersPage = () => {
  const [customers, setCustomers] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState(null);

  const { register, handleSubmit, reset, setValue, formState: { errors, isSubmitting } } = useForm();

  const fetchCustomers = async () => {
    try {
      setIsLoading(true);
      const res = await api.get('/customers');
      setCustomers(res.data.data);
    } catch (err) {
      toast.error('Failed to load customers');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchCustomers();
  }, []);

  const handleOpenModal = (customer = null) => {
    setEditingCustomer(customer);
    if (customer) {
      setValue('name', customer.name);
      setValue('companyName', customer.companyName || '');
      setValue('gstNumber', customer.gstNumber || '');
      setValue('contactNumber', customer.contactNumber || '');
      setValue('address', customer.address || '');
    } else {
      reset();
    }
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingCustomer(null);
    reset();
  };

  const onSubmit = async (data) => {
    try {
      if (editingCustomer) {
        await api.patch(`/customers/${editingCustomer._id}`, data);
        toast.success('Customer updated successfully');
      } else {
        await api.post('/customers', data);
        toast.success('Customer added successfully');
      }
      handleCloseModal();
      fetchCustomers();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Operation failed');
    }
  };

  const columns = [
    { header: 'Name', accessor: 'name' },
    { header: 'Company', render: (row) => row.companyName || '-' },
    { 
      header: 'Outstanding Balance', 
      render: (row) => <span className="font-medium text-slate-700">₹{row.outstandingBalance?.toLocaleString() || 0}</span>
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
          <Link to={`/masters/customers/${row._id}`}>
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
          <h2 className="text-2xl font-bold text-slate-800 tracking-tight">Customers Master</h2>
          <p className="text-slate-500 text-sm mt-1">Manage buyers and track overall balances</p>
        </div>
        <Button onClick={() => handleOpenModal()}>Add New Customer</Button>
      </div>

      <DataGrid columns={columns} data={customers} isLoading={isLoading} emptyMessage="No customers found." />

      <Modal 
        isOpen={isModalOpen} 
        onClose={handleCloseModal} 
        title={editingCustomer ? 'Edit Customer' : 'Add New Customer'}
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <Input label="Name" {...register('name', { required: 'Name is required' })} error={errors.name?.message} autoFocus />
          <Input label="Company Name (Optional)" {...register('companyName')} />
          <Input label="GST Number (Optional)" {...register('gstNumber')} />
          <Input label="Contact Number (Optional)" {...register('contactNumber')} />
          <Input label="Address (Optional)" {...register('address')} />

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <Button variant="secondary" onClick={handleCloseModal}>Cancel</Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Saving...' : 'Save Customer'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default CustomersPage;
