import React, { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { PlusCircle, MinusCircle } from 'lucide-react';
import DataGrid from '../../components/ui/DataGrid';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import Modal from '../../components/ui/Modal';
import api from '../../services/api';

const ConeStockPage = () => {
  const [coneStocks, setConeStocks] = useState([]);
  const [colors, setColors] = useState([]);
  const [workers, setWorkers] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  
  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(false);
  const [isIssueModalOpen, setIsIssueModalOpen] = useState(false);
  
  const [selectedColorId, setSelectedColorId] = useState(null);

  const { register: registerReceipt, handleSubmit: handleSubmitReceipt, reset: resetReceipt, formState: { errors: errorsReceipt, isSubmitting: isSubmittingReceipt } } = useForm();
  const { register: registerIssue, handleSubmit: handleSubmitIssue, reset: resetIssue, formState: { errors: errorsIssue, isSubmitting: isSubmittingIssue } } = useForm();

  const fetchData = async () => {
    try {
      setIsLoading(true);
      const [stocksRes, colorsRes, workersRes] = await Promise.all([
        api.get('/cone-stocks'),
        api.get('/colors?colorType=cone&isActive=true'),
        api.get('/workers?isActive=true')
      ]);
      setConeStocks(stocksRes.data.data);
      setColors(colorsRes.data.data);
      setWorkers(workersRes.data.data);
    } catch (err) {
      toast.error('Failed to load cone stock data');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleOpenReceiptModal = (colorId = null) => {
    setSelectedColorId(colorId);
    resetReceipt({ colorId: colorId || '' });
    setIsReceiptModalOpen(true);
  };

  const handleCloseReceiptModal = () => {
    setIsReceiptModalOpen(false);
    setSelectedColorId(null);
    resetReceipt();
  };

  const handleOpenIssueModal = (colorId = null) => {
    setSelectedColorId(colorId);
    resetIssue({ colorId: colorId || '' });
    setIsIssueModalOpen(true);
  };

  const handleCloseIssueModal = () => {
    setIsIssueModalOpen(false);
    setSelectedColorId(null);
    resetIssue();
  };

  const onReceiptSubmit = async (data) => {
    try {
      const payload = {
        grossWeight: Number(data.grossWeight),
        cardboardWeight: Number(data.cardboardWeight)
      };
      await api.post(`/cone-stocks/${data.colorId}/receipt`, payload);
      toast.success('Cone stock received successfully');
      handleCloseReceiptModal();
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to receive cone stock');
    }
  };

  const onIssueSubmit = async (data) => {
    try {
      const payload = {
        workerId: data.workerId,
        netWeight: Number(data.netWeight),
      };
      
      if (data.overrideReason) {
        payload.override = { reason: data.overrideReason };
      }

      await api.post(`/cone-stocks/${data.colorId}/issue`, payload);
      toast.success('Cone stock issued successfully');
      handleCloseIssueModal();
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to issue cone stock');
    }
  };

  const columns = [
    { header: 'Color Name', accessor: 'colorName' },
    { 
      header: 'Net Weight (Kg)', 
      accessor: 'netWeightOnHand',
      render: (row) => <span className="font-semibold">{row.netWeightOnHand.toFixed(3)}</span> 
    },
    { 
      header: 'Total Received (Kg)', 
      accessor: 'totalNetReceived',
      render: (row) => row.totalNetReceived.toFixed(3)
    },
    { 
      header: 'Total Issued (Kg)', 
      accessor: 'totalNetIssued',
      render: (row) => row.totalNetIssued.toFixed(3)
    },
    { 
      header: 'Actions', 
      render: (row) => (
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => handleOpenReceiptModal(row.colorId?._id || row.colorId)} className="py-1 px-3 text-sm text-green-700 hover:bg-green-50 border-green-200">
            <PlusCircle size={16} /> Receive
          </Button>
          <Button variant="secondary" onClick={() => handleOpenIssueModal(row.colorId?._id || row.colorId)} className="py-1 px-3 text-sm text-red-700 hover:bg-red-50 border-red-200">
            <MinusCircle size={16} /> Issue
          </Button>
        </div>
      ) 
    }
  ];

  return (
    <div className="w-full">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-2xl font-bold text-slate-800 tracking-tight">Cone Stock</h2>
          <p className="text-slate-500 text-sm mt-1">Manage cone receipts and issues to workers</p>
        </div>
        <div className="flex gap-3">
          <Button variant="secondary" onClick={() => handleOpenIssueModal()} className="border-red-200 text-red-700 hover:bg-red-50">
            <MinusCircle size={18} className="mr-2" /> Issue Cone
          </Button>
          <Button onClick={() => handleOpenReceiptModal()} className="bg-green-600 hover:bg-green-700 text-white">
            <PlusCircle size={18} className="mr-2" /> Receive Cone
          </Button>
        </div>
      </div>

      <DataGrid columns={columns} data={coneStocks} isLoading={isLoading} emptyMessage="No cone stock records found." />

      {/* Receipt Modal */}
      <Modal 
        isOpen={isReceiptModalOpen} 
        onClose={handleCloseReceiptModal} 
        title="Receive Cone Stock"
      >
        <form onSubmit={handleSubmitReceipt(onReceiptSubmit)} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Color</label>
            <select 
              className={`w-full px-3 py-2 bg-white border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-colors ${errorsReceipt.colorId ? 'border-red-500' : 'border-slate-300'}`}
              {...registerReceipt('colorId', { required: 'Color is required' })}
            >
              <option value="">Select Color</option>
              {(colors || []).map(c => (
                <option key={c._id} value={c._id}>{c.name}</option>
              ))}
            </select>
            {errorsReceipt.colorId && <p className="mt-1 text-sm text-red-500">{errorsReceipt.colorId.message}</p>}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input 
              label="Gross Weight (Kg)" 
              type="number"
              step="0.001"
              {...registerReceipt('grossWeight', { required: 'Required', min: { value: 0.001, message: 'Must be > 0' } })}
              error={errorsReceipt.grossWeight?.message}
            />
            <Input 
              label="Cardboard Weight (Kg)" 
              type="number"
              step="0.001"
              {...registerReceipt('cardboardWeight', { required: 'Required', min: { value: 0, message: 'Must be >= 0' } })}
              error={errorsReceipt.cardboardWeight?.message}
            />
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <Button variant="secondary" onClick={handleCloseReceiptModal} type="button">Cancel</Button>
            <Button type="submit" disabled={isSubmittingReceipt} className="bg-green-600 hover:bg-green-700 text-white">
              {isSubmittingReceipt ? 'Saving...' : 'Save Receipt'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Issue Modal */}
      <Modal 
        isOpen={isIssueModalOpen} 
        onClose={handleCloseIssueModal} 
        title="Issue Cone Stock"
      >
        <form onSubmit={handleSubmitIssue(onIssueSubmit)} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Color</label>
            <select 
              className={`w-full px-3 py-2 bg-white border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-colors ${errorsIssue.colorId ? 'border-red-500' : 'border-slate-300'}`}
              {...registerIssue('colorId', { required: 'Color is required' })}
            >
              <option value="">Select Color</option>
              {(colors || []).map(c => (
                <option key={c._id} value={c._id}>{c.name}</option>
              ))}
            </select>
            {errorsIssue.colorId && <p className="mt-1 text-sm text-red-500">{errorsIssue.colorId.message}</p>}
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Worker</label>
            <select 
              className={`w-full px-3 py-2 bg-white border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-colors ${errorsIssue.workerId ? 'border-red-500' : 'border-slate-300'}`}
              {...registerIssue('workerId', { required: 'Worker is required' })}
            >
              <option value="">Select Worker</option>
              {(workers || []).map(w => (
                <option key={w._id} value={w._id}>{w.name}</option>
              ))}
            </select>
            {errorsIssue.workerId && <p className="mt-1 text-sm text-red-500">{errorsIssue.workerId.message}</p>}
          </div>

          <Input 
            label="Net Weight (Kg)" 
            type="number"
            step="0.001"
            {...registerIssue('netWeight', { required: 'Required', min: { value: 0.001, message: 'Must be > 0' } })}
            error={errorsIssue.netWeight?.message}
          />
          
          <Input 
            label="Override Reason (Optional)" 
            placeholder="Only needed if stock is insufficient"
            {...registerIssue('overrideReason')}
          />

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <Button variant="secondary" onClick={handleCloseIssueModal} type="button">Cancel</Button>
            <Button type="submit" disabled={isSubmittingIssue} className="bg-red-600 hover:bg-red-700 text-white">
              {isSubmittingIssue ? 'Saving...' : 'Issue Cone'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default ConeStockPage;
