import React, { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { List } from 'lucide-react';
import DataGrid from '../../components/ui/DataGrid';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import api from '../../services/api';

const TowelStockPage = () => {
  const [stocks, setStocks] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isMovementsModalOpen, setIsMovementsModalOpen] = useState(false);
  const [selectedStockId, setSelectedStockId] = useState(null);
  const [movements, setMovements] = useState([]);
  const [isLoadingMovements, setIsLoadingMovements] = useState(false);

  const fetchStocks = async () => {
    try {
      setIsLoading(true);
      const res = await api.get('/towel-stocks');
      setStocks(res.data.data);
    } catch (err) {
      toast.error('Failed to load towel stock');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchStocks();
  }, []);

  const handleOpenMovements = async (stockId) => {
    setSelectedStockId(stockId);
    setIsMovementsModalOpen(true);
    try {
      setIsLoadingMovements(true);
      const res = await api.get(`/towel-stocks/${stockId}/movements`);
      setMovements(res.data.data);
    } catch (err) {
      toast.error('Failed to load movements');
      setMovements([]);
    } finally {
      setIsLoadingMovements(false);
    }
  };

  const handleCloseMovements = () => {
    setIsMovementsModalOpen(false);
    setSelectedStockId(null);
    setMovements([]);
  };

  const columns = [
    { header: 'Towel Type', accessor: 'towelTypeName' },
    { header: 'Color', accessor: 'colorName' },
    { 
      header: 'Total Produced', 
      accessor: 'totalProduced',
      render: (row) => row.totalProduced.toLocaleString()
    },
    { 
      header: 'Total Invoiced', 
      accessor: 'totalInvoiced',
      render: (row) => row.totalInvoiced.toLocaleString()
    },
    { 
      header: 'On Hand Quantity', 
      accessor: 'quantity',
      render: (row) => <span className="font-bold text-slate-800">{row.quantity.toLocaleString()}</span> 
    },
    { 
      header: 'Actions', 
      render: (row) => (
        <Button variant="secondary" onClick={() => handleOpenMovements(row._id)} className="py-1 px-3 text-sm">
          <List size={16} className="mr-1" /> View Movements
        </Button>
      ) 
    }
  ];

  const movementColumns = [
    { 
      header: 'Date', 
      accessor: 'movementAt', 
      render: (row) => new Date(row.movementAt).toLocaleString() 
    },
    { 
      header: 'Type', 
      accessor: 'type',
      render: (row) => (
        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
          row.type === 'production' ? 'bg-green-100 text-green-700' :
          row.type === 'invoice' ? 'bg-blue-100 text-blue-700' :
          row.type === 'production_void' ? 'bg-red-100 text-red-700' :
          row.type === 'invoice_void' ? 'bg-orange-100 text-orange-700' :
          'bg-slate-100 text-slate-700'
        }`}>
          {row.type.replace('_', ' ').toUpperCase()}
        </span>
      )
    },
    { 
      header: 'Quantity', 
      accessor: 'quantity',
      render: (row) => (
        <span className={`font-semibold ${row.quantity > 0 ? 'text-green-600' : row.quantity < 0 ? 'text-red-600' : 'text-slate-600'}`}>
          {row.quantity > 0 ? '+' : ''}{row.quantity.toLocaleString()}
        </span>
      )
    },
    { header: 'Reference', accessor: 'referenceModel' }
  ];

  return (
    <div className="w-full">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-2xl font-bold text-slate-800 tracking-tight">Towel Stock</h2>
          <p className="text-slate-500 text-sm mt-1">View current finished goods inventory (System Managed)</p>
        </div>
      </div>

      <div className="bg-blue-50 border border-blue-100 text-blue-800 p-4 rounded-lg mb-6 text-sm">
        <p className="font-medium">Note: Towel stock cannot be manually edited.</p>
        <p className="mt-1">Stock is automatically increased via <strong>Production Entries</strong> and decreased via <strong>Invoices</strong>.</p>
      </div>

      <DataGrid columns={columns} data={stocks} isLoading={isLoading} emptyMessage="No towel stock records found." />

      <Modal 
        isOpen={isMovementsModalOpen} 
        onClose={handleCloseMovements} 
        title="Stock Movements History"
      >
        <div className="mt-4">
          <DataGrid 
            columns={movementColumns} 
            data={movements} 
            isLoading={isLoadingMovements} 
            emptyMessage="No movements found." 
          />
        </div>
        <div className="flex justify-end pt-4 mt-4 border-t border-slate-100">
          <Button variant="secondary" onClick={handleCloseMovements}>Close</Button>
        </div>
      </Modal>
    </div>
  );
};

export default TowelStockPage;
