import { useScreenLoad } from '../../hooks/useScreenLoad'
import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { ArrowLeft } from 'lucide-react';
import DataGrid from '../../components/ui/DataGrid';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import Modal from '../../components/ui/Modal';
import api from '../../services/api';

const CustomerDetailsPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  
  const [customer, setCustomer] = useState(null);
  const [rates, setRates] = useState([]);
  const [towelTypes, setTowelTypes] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  
  const [isRateModalOpen, setIsRateModalOpen] = useState(false);
  const { register: regRate, handleSubmit: handleRateSubmit, reset: resetRate, formState: { errors: errRate, isSubmitting: isSubRate } } = useForm();

  const fetchData = async () => {
    try {
      setIsLoading(true);
      const [customerRes, ratesRes, towelRes] = await Promise.all([
        api.get(`/customers/${id}`),
        api.get(`/customers/${id}/rates`),
        api.get(`/towel-types`)
      ]);
      setCustomer(customerRes.data.data);
      setRates(ratesRes.data.data);
      setTowelTypes(towelRes.data.data);
    } catch {
      toast.error('Failed to load customer details');
      navigate('/masters/customers');
    } finally {
      setIsLoading(false);
    }
  };

  useScreenLoad(() => {
    fetchData();
  }, id);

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
      await api.post(`/customers/${id}/rates`, {
        towelTypeId: data.towelTypeId,
        sellingPricePerTowel: Number(data.sellingPricePerTowel)
      });
      toast.success('Rate added');
      closeRateModal();
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Operation failed');
    }
  };

  if (isLoading) return <div className="animate-pulse">Loading customer...</div>;
  if (!customer) return null;

  const rateColumns = [
    { header: 'Towel Type', render: (row) => row.towelTypeId?.name || '-' },
    { header: 'Selling Price/Towel', render: (row) => `₹${row.sellingPricePerTowel}` },
    { header: 'Effective From', render: (row) => row.effectiveDate ? new Date(row.effectiveDate).toLocaleDateString() : '-' }
  ];

  return (
    <div className="w-full space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="secondary" onClick={() => navigate('/masters/customers')} className="px-3">
          <ArrowLeft size={18} />
        </Button>
        <div>
          <h2 className="text-2xl font-bold text-slate-800 tracking-tight">{customer.name}</h2>
          <p className="text-slate-500 text-sm">
            {customer.companyName ? `${customer.companyName} | ` : ''} Outstanding Balance: ₹{(customer.outstandingBalance || 0).toLocaleString()}
          </p>
        </div>
      </div>

      {/* Rates Panel */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-5 w-full lg:w-2/3">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold text-slate-800">Selling Rates</h3>
          <Button variant="secondary" onClick={() => openRateModal()} className="text-sm py-1.5">Add Rate</Button>
        </div>
        <DataGrid columns={rateColumns} data={rates} emptyMessage="No rates configured." />
      </div>

      {/* Rate Modal */}
      <Modal isOpen={isRateModalOpen} onClose={closeRateModal} title="Add Customer Rate">
        <form onSubmit={handleRateSubmit(onRateSubmit)} className="space-y-4">
          <div className="flex flex-col">
            <label className="mb-1 text-sm font-medium text-slate-700">Towel Type</label>
            <select 
              {...regRate('towelTypeId', { required: 'Required' })}
              className="px-3 py-2 rounded-md border border-slate-300 focus:border-primary outline-none"
            >
              <option value="">Select a towel type</option>
              {(towelTypes || []).map(type => (
                <option key={type._id} value={type._id}>{type.name}</option>
              ))}
            </select>
            {errRate.towelTypeId && <span className="text-danger text-xs mt-1">{errRate.towelTypeId.message}</span>}
          </div>
          <Input type="number" step="0.01" label="Selling Price Per Towel (₹)" {...regRate('sellingPricePerTowel', { required: 'Required' })} error={errRate.sellingPricePerTowel?.message} />
          
          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <Button variant="secondary" onClick={closeRateModal}>Cancel</Button>
            <Button type="submit" disabled={isSubRate}>{isSubRate ? 'Saving...' : 'Save Rate'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default CustomerDetailsPage;
