import { useScreenLoad } from '../../hooks/useScreenLoad'
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { PlusCircle, Edit2, Ban } from 'lucide-react';
import DataGrid from '../../components/ui/DataGrid';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import Input from '../../components/ui/Input';
import api from '../../services/api';

const ProductionPage = () => {
  const navigate = useNavigate();
  const [entries, setEntries] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  
  const [isVoidModalOpen, setIsVoidModalOpen] = useState(false);
  const [selectedEntryId, setSelectedEntryId] = useState(null);
  const [voidReason, setVoidReason] = useState('');
  const [isVoiding, setIsVoiding] = useState(false);

  const fetchEntries = async () => {
    try {
      setIsLoading(true);
      const res = await api.get('/production');
      setEntries(res.data.data);
    } catch {
      toast.error('Failed to load production entries');
    } finally {
      setIsLoading(false);
    }
  };

  useScreenLoad(() => {
    fetchEntries();
  });

  const handleOpenVoidModal = (id) => {
    setSelectedEntryId(id);
    setVoidReason('');
    setIsVoidModalOpen(true);
  };

  const handleCloseVoidModal = () => {
    setIsVoidModalOpen(false);
    setSelectedEntryId(null);
    setVoidReason('');
  };

  const handleVoidEntry = async (e) => {
    e.preventDefault();
    if (!voidReason.trim()) {
      toast.error('Void reason is required');
      return;
    }
    try {
      setIsVoiding(true);
      await api.post(`/production/${selectedEntryId}/void`, { reason: voidReason });
      toast.success('Production entry voided successfully');
      handleCloseVoidModal();
      fetchEntries();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to void entry');
    } finally {
      setIsVoiding(false);
    }
  };

  const columns = [
    { 
      header: 'Date', 
      accessor: 'productionDate',
      render: (row) => row.productionDate ? new Date(row.productionDate).toLocaleDateString() : '-'
    },
    { header: 'Machine', accessor: 'machineNumber' },
    { header: 'Worker', accessor: 'workerName' },
    { 
      header: 'Color / Type', 
      render: (row) => {
        const firstRow = row.rows && row.rows[0];
        if (!firstRow) return '-';
        return (
          <div className="flex flex-col">
            <span className="font-medium text-slate-700">{firstRow.colorName || firstRow.colorId?.name || '-'}</span>
            <span className="text-xs text-slate-500">{firstRow.towelTypeName || firstRow.towelTypeId?.name || '-'}</span>
          </div>
        );
      }
    },
    { 
      header: 'Quantity', 
      accessor: 'totalQuantity',
      render: (row) => <span className="font-semibold text-emerald-600">{row.totalQuantity.toLocaleString()}</span>
    },
    { 
      header: 'Rate (₹)', 
      render: (row) => {
        const firstRow = row.rows && row.rows[0];
        if (!firstRow || !firstRow.rateSnapshot) return '-';
        return <span className="text-slate-600">₹{firstRow.rateSnapshot.perTowelRate}</span>;
      }
    },
    { 
      header: 'Earnings (₹)', 
      accessor: 'totalEarningsAmount',
      render: (row) => <span className="font-bold text-slate-800">₹{row.totalEarningsAmount.toLocaleString()}</span>
    },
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
          {/* <Button variant="secondary" onClick={() => navigate(`/production/${row._id}`)} className="py-1 px-2 text-sm text-blue-700 hover:bg-blue-50 border-blue-200">
            <Eye size={16} />
          </Button> */}
          {row.status === 'active' && (
            <>
              <Button variant="secondary" onClick={() => navigate(`/production/${row._id}/edit`)} className="py-1 px-2 text-sm text-slate-700 hover:bg-slate-50">
                <Edit2 size={16} />
              </Button>
              <Button variant="secondary" onClick={() => handleOpenVoidModal(row._id)} className="py-1 px-2 text-sm text-red-700 hover:bg-red-50 border-red-200">
                <Ban size={16} />
              </Button>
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
          <h2 className="text-2xl font-bold text-slate-800 tracking-tight">Production Entries</h2>
          <p className="text-slate-500 text-sm mt-1">Manage daily towel production</p>
        </div>
        <Button onClick={() => navigate('/production/record')} className="bg-primary hover:bg-primary/90 text-white">
          <PlusCircle size={18} className="mr-2" /> Record Production
        </Button>
      </div>

      <DataGrid columns={columns} data={entries} isLoading={isLoading} emptyMessage="No production entries found." />

      <Modal 
        isOpen={isVoidModalOpen} 
        onClose={handleCloseVoidModal} 
        title="Void Production Entry"
      >
        <form onSubmit={handleVoidEntry} className="space-y-4">
          <div className="bg-red-50 text-red-800 p-3 rounded-md text-sm border border-red-100 mb-4">
            <strong>Warning:</strong> Voiding a production entry will permanently reverse its towel stock and deduct the worker's earnings. This cannot be undone.
          </div>
          <Input 
            label="Reason for Voiding" 
            value={voidReason}
            onChange={(e) => setVoidReason(e.target.value)}
            placeholder="e.g. Entered incorrect machine number"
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

export default ProductionPage;
