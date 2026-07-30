import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useForm, useFieldArray, useWatch } from 'react-hook-form';
import toast from 'react-hot-toast';
import { ArrowLeft, PlusCircle, Trash2, Calculator } from 'lucide-react';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import api from '../../services/api';

const InvoiceEditPage = () => {
  const navigate = useNavigate();
  const { id } = useParams();
  
  const [invoice, setInvoice] = useState(null);
  const [towelStocks, setTowelStocks] = useState([]);
  const [isLoadingData, setIsLoadingData] = useState(true);
  
  const { register, control, handleSubmit, watch, reset, formState: { errors, isSubmitting } } = useForm({
    defaultValues: {
      consigneeName: '',
      consigneeAddress: '',
      vehicleNumber: '',
      taxAmount: 0,
      notes: '',
      rows: []
    }
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: "rows"
  });

  const watchTaxAmount = watch("taxAmount");
  const formRows = useWatch({
    control,
    name: "rows",
  });

  useEffect(() => {
    const fetchInitialData = async () => {
      try {
        setIsLoadingData(true);
        const [invoiceRes, stocksRes] = await Promise.all([
          api.get(`/invoices/${id}`),
          api.get('/towel-stocks?inStockOnly=true')
        ]);
        
        const inv = invoiceRes.data.data;
        setInvoice(inv);
        setTowelStocks(stocksRes.data.data);
        
        reset({
          consigneeName: inv.consigneeName || '',
          consigneeAddress: inv.consigneeAddress || '',
          vehicleNumber: inv.vehicleNumber || '',
          taxAmount: inv.taxAmount || 0,
          notes: inv.notes || '',
          rows: (inv.rows || []).map(r => ({
            stockKey: `${r.towelTypeId}:${r.colorId}`,
            quantity: r.quantity,
            overrideRate: r.perTowelRate
          }))
        });
      } catch (err) {
        toast.error('Failed to load invoice');
        navigate('/sales/invoices');
      } finally {
        setIsLoadingData(false);
      }
    };
    fetchInitialData();
  }, [id, navigate, reset]);

  const { totalQuantity, totalAmount } = useMemo(() => {
    let qty = 0;
    let amt = 0;
    
    (formRows || []).forEach(row => {
      const q = parseInt(row.quantity, 10);
      if (!isNaN(q) && q > 0) {
        qty += q;
        let rateToUse = 0;
        if (row.overrideRate && !isNaN(parseFloat(row.overrideRate))) {
          rateToUse = parseFloat(row.overrideRate);
        } else if (invoice) {
          // If no override rate is entered in edit, we don't have the customer's full rate card here easily.
          // But editing the override rate should be explicit anyway.
          const existingRow = invoice.rows.find(r => `${r.towelTypeId}:${r.colorId}` === row.stockKey);
          if (existingRow) rateToUse = existingRow.perTowelRate;
        }
        amt += (q * rateToUse);
      }
    });

    const tax = parseFloat(watchTaxAmount) || 0;
    return {
      totalQuantity: qty,
      totalAmount: amt + tax
    };
  }, [formRows, invoice, watchTaxAmount]);

  const onSubmit = async (data) => {
    try {
      const payload = {
        consigneeName: data.consigneeName,
        consigneeAddress: data.consigneeAddress,
        vehicleNumber: data.vehicleNumber,
        taxAmount: parseFloat(data.taxAmount) || 0,
        notes: data.notes,
        rows: (data.rows || []).map(r => {
          const [towelTypeId, colorId] = r.stockKey.split(':');
          return {
            towelTypeId,
            colorId,
            quantity: parseInt(r.quantity, 10),
            ...(r.overrideRate && { overrideRate: parseFloat(r.overrideRate) })
          };
        })
      };
      
      await api.patch(`/invoices/${id}`, payload);
      toast.success('Invoice updated successfully');
      navigate('/sales/invoices');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update invoice');
    }
  };

  if (isLoadingData) {
    return <div className="p-10 text-center text-slate-500">Loading invoice...</div>;
  }

  return (
    <div className="max-w-4xl mx-auto w-full pb-10">
      <div className="flex items-center gap-4 mb-6">
        <button onClick={() => navigate(-1)} className="p-2 hover:bg-slate-100 rounded-full transition-colors">
          <ArrowLeft size={24} className="text-slate-600" />
        </button>
        <div>
          <h2 className="text-2xl font-bold text-slate-800 tracking-tight">Edit Invoice {invoice?.invoiceNumber}</h2>
          <p className="text-slate-500 text-sm mt-1">Modify invoice details and items</p>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-8 bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
        
        {/* Read-Only Header Section */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-slate-50 p-4 rounded-lg border border-slate-100">
          <div>
            <label className="block text-sm font-medium text-slate-500 mb-1">Customer</label>
            <p className="font-semibold text-slate-800">{invoice.customerName}</p>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-500 mb-1">Invoice Date</label>
            <p className="font-semibold text-slate-800">{invoice.invoiceDate ? new Date(invoice.invoiceDate).toLocaleDateString() : '-'}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Input 
            label="Consignee Name" 
            placeholder="If different from customer"
            {...register('consigneeName')}
          />
          <Input 
            label="Vehicle Number" 
            placeholder="e.g. TN 12 AB 1234"
            {...register('vehicleNumber')}
          />
          <Input 
            label="Tax Amount (₹)" 
            type="number"
            step="0.01"
            min="0"
            {...register('taxAmount')}
          />
        </div>

        <Input 
          label="Consignee Address" 
          placeholder="Delivery address"
          {...register('consigneeAddress')}
        />

        {/* Dynamic Rows Section */}
        <div className="border border-slate-200 rounded-xl overflow-hidden">
          <div className="bg-slate-50 px-4 py-3 border-b border-slate-200 flex justify-between items-center">
            <h3 className="font-semibold text-slate-800">Invoice Items</h3>
          </div>
          
          <div className="p-4 space-y-4 bg-white">
            {fields.map((item, index) => (
              <div key={item.id} className="flex flex-wrap md:flex-nowrap items-start gap-4 p-4 border border-slate-100 bg-slate-50/50 rounded-lg relative group">
                <div className="flex-1 min-w-[200px]">
                  <label className="block text-sm font-medium text-slate-700 mb-1">Item (Towel + Color)</label>
                  <select 
                    className={`w-full px-3 py-2 bg-white border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary ${errors.rows?.[index]?.stockKey ? 'border-red-500' : 'border-slate-300'}`}
                    {...register(`rows.${index}.stockKey`, { required: 'Required' })}
                  >
                    <option value="">Select Item from Stock</option>
                    {/* Add existing item if not in stock list */}
                    {(invoice.rows || []).map(r => {
                      const sk = `${r.towelTypeId}:${r.colorId}`;
                      if (!towelStocks.find(ts => ts.stockKey === sk)) {
                        return <option key={`old-${sk}`} value={sk}>{r.towelTypeName} - {r.colorName} (Current)</option>
                      }
                      return null;
                    })}
                    {(towelStocks || []).map(stock => (
                      <option key={stock.stockKey} value={stock.stockKey}>
                        {stock.towelTypeName} - {stock.colorName} (In Stock: {stock.quantity})
                      </option>
                    ))}
                  </select>
                  {errors.rows?.[index]?.stockKey && <p className="mt-1 text-xs text-red-500">{errors.rows[index].stockKey.message}</p>}
                </div>
                
                <div className="w-full md:w-32">
                  <Input 
                    label="Quantity" 
                    type="number"
                    min="1"
                    {...register(`rows.${index}.quantity`, { 
                      required: 'Required',
                      min: { value: 1, message: 'Min 1' }
                    })}
                    error={errors.rows?.[index]?.quantity?.message}
                  />
                </div>

                <div className="w-full md:w-32">
                  <Input 
                    label="Rate (₹)" 
                    type="number"
                    step="0.01"
                    placeholder="Rate"
                    {...register(`rows.${index}.overrideRate`)}
                  />
                </div>

                {fields.length > 1 && (
                  <button 
                    type="button" 
                    onClick={() => remove(index)}
                    className="mt-7 p-2 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                    title="Remove item"
                  >
                    <Trash2 size={20} />
                  </button>
                )}
              </div>
            ))}

            <Button 
              type="button" 
              variant="secondary" 
              onClick={() => append({ stockKey: '', quantity: '', overrideRate: '' })}
              className="mt-2 text-primary hover:bg-primary/5 border-primary/20"
            >
              <PlusCircle size={18} className="mr-2" /> Add Item
            </Button>
          </div>
        </div>

        <Input 
          label="Notes (Optional)" 
          placeholder="Any special remarks..."
          {...register('notes')}
        />

        {/* Live Summary Footer */}
        <div className="bg-slate-800 text-white rounded-xl p-6 flex flex-col md:flex-row items-center justify-between shadow-lg">
          <div className="flex items-center gap-6 mb-4 md:mb-0">
            <div className="flex items-center gap-3">
              <div className="bg-white/10 p-3 rounded-lg">
                <Calculator size={24} className="text-primary-foreground" />
              </div>
              <div>
                <p className="text-slate-400 text-sm">New Total Quantity</p>
                <p className="text-2xl font-bold">{totalQuantity.toLocaleString()} <span className="text-sm font-normal text-slate-300">pcs</span></p>
              </div>
            </div>
            <div className="h-10 w-px bg-white/20"></div>
            <div>
              <p className="text-slate-400 text-sm">New Total Amount</p>
              <p className="text-2xl font-bold text-green-400">₹{totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</p>
            </div>
          </div>
          
          <Button 
            type="submit" 
            disabled={isSubmitting || fields.length === 0} 
            className="w-full md:w-auto bg-primary hover:bg-primary/90 text-white px-8 py-3 text-lg h-auto"
          >
            {isSubmitting ? 'Updating...' : 'Update Invoice'}
          </Button>
        </div>
      </form>
    </div>
  );
};

export default InvoiceEditPage;
