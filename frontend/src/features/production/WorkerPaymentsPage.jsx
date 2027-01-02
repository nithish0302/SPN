import { useScreenLoad } from '../../hooks/useScreenLoad'
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { PlusCircle, Ban } from 'lucide-react';
import DataGrid from '../../components/ui/DataGrid';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import Input from '../../components/ui/Input';
import api from '../../services/api';

const WorkerPaymentsPage = () => {
  const navigate = useNavigate();
  const [payments, setPayments] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  
  const [isVoidModalOpen, setIsVoidModalOpen] = useState(false);
  const [selectedPaymentId, setSelectedPaymentId] = useState(null);
  const [voidReason, setVoidReason] = useState('');
  const [isVoiding, setIsVoiding] = useState(false);

  const fetchPayments = async () => {
    try {
      setIsLoading(true);
      const res = await api.get('/worker-payments');
      setPayments(res.data.data);
    } catch {
      toast.error('Failed to load worker payments');
    } finally {
      setIsLoading(false);
    }
  };

  useScreenLoad(() => {
    fetchPayments();
  });

  const handleOpenVoidModal = (id) => {
    setSelectedPaymentId(id);
    setVoidReason('');
    setIsVoidModalOpen(true);
  };

  const handleCloseVoidModal = () => {
    setIsVoidModalOpen(false);
    setSelectedPaymentId(null);
    setVoidReason('');
  };

  const handleVoidPayment = async (e) => {
    e.preventDefault();
    if (!voidReason.trim()) {
      toast.error('Void reason is required');
      return;
    }
    try {
      setIsVoiding(true);
      await api.post(`/worker-payments/${selectedPaymentId}/void`, { reason: voidReason });
      toast.success('Worker payment voided successfully');
      handleCloseVoidModal();
      fetchPayments();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to void worker payment');
    } finally {
      setIsVoiding(false);
    }
  };

  const columns = [
    { header: 'Payment ID', accessor: 'paymentNumber', render: (row) => <span className="font-semibold text-slate-800">{row.paymentNumber || row._id.substring(row._id.length - 6)}</span> },
    { 
      header: 'Date', 
      accessor: 'paymentDate',
      render: (row) => row.paymentDate ? new Date(row.paymentDate).toLocaleDateString() : '-'
    },
    { header: 'Worker', accessor: 'workerName' },
    { 
      header: 'Amount (₹)', 
      accessor: 'amount',
      render: (row) => <span className="font-semibold text-red-600">₹{row.amount.toLocaleString()}</span>
    },
    { header: 'Method', accessor: 'paymentMethod', render: (row) => <span className="capitalize">{row.paymentMethod.replace('_', ' ')}</span> },
    { 
      header: 'Status', 
      accessor: 'status',
      render: (row) => (
        <span className={`px-2 py-1 rounded-full text-xs font-medium ${
          row.status === 'active' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
        }`}>
          {row.status.toUpperCase()}
        </span>
      )
    },
    { 
      header: 'Actions', 
      render: (row) => (
        <div className="flex gap-2">
          {row.status === 'active' && (
            <Button variant="secondary" onClick={() => handleOpenVoidModal(row._id)} className="py-1 px-2 text-sm text-red-700 hover:bg-red-50 border-red-200" title="Void Payment">
              <Ban size={16} />
            </Button>
          )}
        </div>
      ) 
    }
  ];

  return (
    <div className="w-full">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-2xl font-bold text-slate-800 tracking-tight">Worker Payments</h2>
          <p className="text-slate-500 text-sm mt-1">Manage payments made to workers</p>
        </div>
        <Button onClick={() => navigate('/production/payments/record')} className="bg-primary hover:bg-primary/90 text-white">
          <PlusCircle size={18} className="mr-2" /> Record Worker Payment
        </Button>
      </div>

      <DataGrid columns={columns} data={payments} isLoading={isLoading} emptyMessage="No worker payments found." />

      <Modal 
        isOpen={isVoidModalOpen} 
        onClose={handleCloseVoidModal} 
        title="Void Worker Payment"
      >
        <form onSubmit={handleVoidPayment} className="space-y-4">
          <div className="bg-red-50 text-red-800 p-3 rounded-md text-sm border border-red-100 mb-4">
            <strong>Warning:</strong> Voiding a payment will increase the worker's pending balance. This cannot be undone.
          </div>
          <Input 
            label="Reason for Voiding" 
            value={voidReason}
            onChange={(e) => setVoidReason(e.target.value)}
            placeholder="e.g. Check bounced, entered incorrect amount"
            required
            autoFocus
          />
          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <Button variant="secondary" onClick={handleCloseVoidModal} type="button">Cancel</Button>
            <Button type="submit" disabled={isVoiding} className="bg-red-600 hover:bg-red-700 text-white border-red-600">
              {isVoiding ? 'Voiding...' : 'Confirm Void'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default WorkerPaymentsPage;
