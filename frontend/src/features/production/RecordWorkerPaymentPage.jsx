import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm, useWatch } from 'react-hook-form';
import toast from 'react-hot-toast';
import { ArrowLeft, Wallet } from 'lucide-react';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import api from '../../services/api';

const RecordWorkerPaymentPage = () => {
  const navigate = useNavigate();
  const [workers, setWorkers] = useState([]);
  const [selectedWorkerDetails, setSelectedWorkerDetails] = useState(null);
  const [isLoadingWorkers, setIsLoadingWorkers] = useState(true);
  
  const { register, control, handleSubmit, watch, formState: { errors, isSubmitting } } = useForm({
    defaultValues: {
      workerId: '',
      paymentDate: new Date().toISOString().split('T')[0],
      paymentMethod: 'cash',
      amount: '',
      notes: ''
    }
  });

  const watchWorkerId = watch("workerId");
  const watchAmount = useWatch({ control, name: "amount" });

  useEffect(() => {
    const fetchWorkers = async () => {
      try {
        setIsLoadingWorkers(true);
        const res = await api.get('/workers?isActive=true');
        setWorkers(res.data.data);
      } catch (err) {
        toast.error('Failed to load workers');
      } finally {
        setIsLoadingWorkers(false);
      }
    };
    fetchWorkers();
  }, []);

  useEffect(() => {
    const fetchWorkerDetails = async () => {
      if (!watchWorkerId) {
        setSelectedWorkerDetails(null);
        return;
      }
      try {
        const res = await api.get(`/workers/${watchWorkerId}`);
        setSelectedWorkerDetails(res.data.data);
      } catch (err) {
        toast.error('Failed to load worker details');
      }
    };
    fetchWorkerDetails();
  }, [watchWorkerId]);

  const onSubmit = async (data) => {
    try {
      const payload = {
        workerId: data.workerId,
        paymentDate: data.paymentDate,
        paymentMethod: data.paymentMethod,
        amount: parseFloat(data.amount),
        notes: data.notes
      };
      
      await api.post('/worker-payments', payload);
      toast.success('Worker payment recorded successfully');
      navigate('/production/payments');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to record worker payment');
    }
  };

  const parsedAmount = parseFloat(watchAmount) || 0;
  const newBalance = selectedWorkerDetails ? selectedWorkerDetails.pendingBalance - parsedAmount : 0;

  return (
    <div className="max-w-3xl mx-auto w-full pb-10">
      <div className="flex items-center gap-4 mb-6">
        <button onClick={() => navigate(-1)} className="p-2 hover:bg-slate-100 rounded-full transition-colors">
          <ArrowLeft size={24} className="text-slate-600" />
        </button>
        <div>
          <h2 className="text-2xl font-bold text-slate-800 tracking-tight">Record Worker Payment</h2>
          <p className="text-slate-500 text-sm mt-1">Settle pending earnings for a worker</p>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-8 bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Worker</label>
            <select 
              className={`w-full px-3 py-2 bg-white border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary ${errors.workerId ? 'border-red-500' : 'border-slate-300'}`}
              {...register('workerId', { required: 'Worker is required' })}
              disabled={isLoadingWorkers}
            >
              <option value="">Select Worker</option>
              {(workers || []).map(w => (
                <option key={w._id} value={w._id}>{w.name}</option>
              ))}
            </select>
            {errors.workerId && <p className="mt-1 text-sm text-red-500">{errors.workerId.message}</p>}
          </div>

          <Input 
            label="Payment Date" 
            type="date"
            {...register('paymentDate', { required: 'Date is required' })}
            error={errors.paymentDate?.message}
          />

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Payment Method</label>
            <select 
              className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
              {...register('paymentMethod')}
            >
              <option value="cash">Cash</option>
              <option value="bank_transfer">Bank Transfer</option>
              <option value="upi">UPI</option>
              <option value="cheque">Cheque</option>
            </select>
          </div>

          <Input 
            label="Payment Amount (₹)" 
            type="number"
            step="0.01"
            min="0.01"
            {...register('amount', { 
              required: 'Amount is required',
              min: { value: 0.01, message: 'Amount must be > 0' }
            })}
            error={errors.amount?.message}
          />
        </div>

        {selectedWorkerDetails && (
          <div className="bg-slate-50 p-4 rounded-lg border border-slate-200">
            <h3 className="text-sm font-medium text-slate-700 mb-3">Balance Summary</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-slate-500">Current Pending Balance</p>
                <p className="text-lg font-bold text-slate-800">₹{selectedWorkerDetails.pendingBalance.toLocaleString()}</p>
              </div>
              <div>
                <p className="text-slate-500">New Balance After Payment</p>
                <p className={`text-lg font-bold ${newBalance < 0 ? 'text-red-600' : 'text-slate-800'}`}>
                  ₹{newBalance.toLocaleString()}
                </p>
              </div>
            </div>
          </div>
        )}

        <Input 
          label="Notes / Reference (Optional)" 
          placeholder="Transaction details..."
          {...register('notes')}
        />

        <div className="pt-4 flex justify-end">
          <Button 
            type="submit" 
            disabled={isSubmitting || !watchWorkerId} 
            className="w-full md:w-auto bg-primary hover:bg-primary/90 text-white px-8 py-3 text-lg"
          >
            <Wallet size={20} className="mr-2" /> {isSubmitting ? 'Recording...' : 'Record Payment'}
          </Button>
        </div>
      </form>
    </div>
  );
};

export default RecordWorkerPaymentPage;
