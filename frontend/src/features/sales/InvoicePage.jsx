import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { PlusCircle, Edit2, Ban, Download } from 'lucide-react';
import DataGrid from '../../components/ui/DataGrid';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import Input from '../../components/ui/Input';
import api from '../../services/api';

const InvoicePage = () => {
  const navigate = useNavigate();
  const [invoices, setInvoices] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  
  const [isVoidModalOpen, setIsVoidModalOpen] = useState(false);
  const [selectedInvoiceId, setSelectedInvoiceId] = useState(null);
  const [voidReason, setVoidReason] = useState('');
  const [isVoiding, setIsVoiding] = useState(false);

  const fetchInvoices = async () => {
    try {
      setIsLoading(true);
      const res = await api.get('/invoices');
      setInvoices(res.data.data);
    } catch (err) {
      toast.error('Failed to load invoices');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchInvoices();
  }, []);

  const handleOpenVoidModal = (id) => {
    setSelectedInvoiceId(id);
    setVoidReason('');
    setIsVoidModalOpen(true);
  };

  const handleCloseVoidModal = () => {
    setIsVoidModalOpen(false);
    setSelectedInvoiceId(null);
    setVoidReason('');
  };

  const handleVoidInvoice = async (e) => {
    e.preventDefault();
    if (!voidReason.trim()) {
      toast.error('Void reason is required');
      return;
    }
    try {
      setIsVoiding(true);
      await api.post(`/invoices/${selectedInvoiceId}/void`, { reason: voidReason });
      toast.success('Invoice voided successfully');
      handleCloseVoidModal();
      fetchInvoices();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to void invoice');
    } finally {
      setIsVoiding(false);
    }
  };

  const handleDownloadPdf = async (id) => {
    try {
      toast.loading('Generating PDF...', { id: 'pdf' });
      const res = await api.get(`/invoices/${id}/pdf`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `Invoice_${id}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      toast.success('PDF generated', { id: 'pdf' });
    } catch (err) {
      toast.error('Failed to generate PDF', { id: 'pdf' });
    }
  };

  const columns = [
    { header: 'Invoice No', accessor: 'invoiceNumber', render: (row) => <span className="font-semibold text-slate-800">{row.invoiceNumber}</span> },
    { 
      header: 'Date', 
      accessor: 'invoiceDate',
      render: (row) => row.invoiceDate ? new Date(row.invoiceDate).toLocaleDateString() : '-'
    },
    { header: 'Customer', accessor: 'customerName' },
    { 
      header: 'Amount (₹)', 
      accessor: 'totalAmount',
      render: (row) => <span className="font-semibold text-slate-800">₹{row.totalAmount.toLocaleString()}</span>
    },
    { 
      header: 'Outstanding (₹)', 
      accessor: 'outstanding',
      render: (row) => <span className={`font-semibold ${row.outstanding > 0 ? 'text-red-600' : 'text-green-600'}`}>₹{row.outstanding.toLocaleString()}</span>
    },
    { 
      header: 'Status', 
      accessor: 'status',
      render: (row) => (
        <span className={`px-2 py-1 rounded-full text-xs font-medium ${
          row.status === 'finalized' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
        }`}>
          {row.status.toUpperCase()}
        </span>
      )
    },
    { 
      header: 'Payment', 
      accessor: 'paymentStatus',
      render: (row) => (
        <span className={`px-2 py-1 rounded-full text-xs font-medium ${
          row.paymentStatus === 'paid' ? 'bg-green-100 text-green-700' : 
          row.paymentStatus === 'partial' ? 'bg-orange-100 text-orange-700' : 
          'bg-slate-100 text-slate-700'
        }`}>
          {row.paymentStatus.toUpperCase()}
        </span>
      )
    },
    { 
      header: 'Actions', 
      render: (row) => (
        <div className="flex gap-2">
          {row.status === 'finalized' && (
            <>
              <Button variant="secondary" onClick={() => handleDownloadPdf(row._id)} className="py-1 px-2 text-sm text-blue-700 hover:bg-blue-50 border-blue-200" title="Download PDF">
                <Download size={16} />
              </Button>
              <Button variant="secondary" onClick={() => navigate(`/sales/invoices/${row._id}/edit`)} className="py-1 px-2 text-sm text-slate-700 hover:bg-slate-50" title="Edit">
                <Edit2 size={16} />
              </Button>
              <Button variant="secondary" onClick={() => handleOpenVoidModal(row._id)} className="py-1 px-2 text-sm text-red-700 hover:bg-red-50 border-red-200" title="Void">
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
          <h2 className="text-2xl font-bold text-slate-800 tracking-tight">Invoices</h2>
          <p className="text-slate-500 text-sm mt-1">Manage customer billing and payments</p>
        </div>
        <Button onClick={() => navigate('/sales/invoices/create')} className="bg-primary hover:bg-primary/90 text-white">
          <PlusCircle size={18} className="mr-2" /> Create Invoice
        </Button>
      </div>

      <DataGrid columns={columns} data={invoices} isLoading={isLoading} emptyMessage="No invoices found." />

      <Modal 
        isOpen={isVoidModalOpen} 
        onClose={handleCloseVoidModal} 
        title="Void Invoice"
      >
        <form onSubmit={handleVoidInvoice} className="space-y-4">
          <div className="bg-red-50 text-red-800 p-3 rounded-md text-sm border border-red-100 mb-4">
            <strong>Warning:</strong> Voiding an invoice will restore the towel stock and set outstanding balance to 0. This cannot be undone.
          </div>
          <Input 
            label="Reason for Voiding" 
            value={voidReason}
            onChange={(e) => setVoidReason(e.target.value)}
            placeholder="e.g. Order cancelled, incorrect items"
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

export default InvoicePage;
