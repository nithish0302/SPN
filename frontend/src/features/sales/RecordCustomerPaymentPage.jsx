import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm, useWatch } from 'react-hook-form';
import toast from 'react-hot-toast';
import { ArrowLeft, CreditCard } from 'lucide-react';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import api from '../../services/api';

const RecordCustomerPaymentPage = () => {
  const navigate = useNavigate();
  const [customers, setCustomers] = useState([]);
  const [unpaidInvoices, setUnpaidInvoices] = useState([]);
  const [isLoadingCustomers, setIsLoadingCustomers] = useState(true);
  const [isLoadingInvoices, setIsLoadingInvoices] = useState(false);
  
  const { register, control, handleSubmit, watch, setValue, formState: { errors, isSubmitting } } = useForm({
    defaultValues: {
      customerId: '',
      paymentDate: new Date().toISOString().split('T')[0],
      paymentMethod: 'cash',
      totalAmount: '',
      notes: '',
      allocations: {} // { [invoiceId]: amount }
    }
  });

  const watchCustomerId = watch("customerId");
  const watchAllocations = useWatch({ control, name: "allocations" });

  useEffect(() => {
    const fetchCustomers = async () => {
      try {
        setIsLoadingCustomers(true);
        const res = await api.get('/customers?isActive=true');
        setCustomers(res.data.data);
      } catch (err) {
        toast.error('Failed to load customers');
      } finally {
        setIsLoadingCustomers(false);
      }
    };
    fetchCustomers();
  }, []);

  useEffect(() => {
    const fetchInvoices = async () => {
      if (!watchCustomerId) {
        setUnpaidInvoices([]);
        setValue('allocations', {});
        return;
      }
      try {
        setIsLoadingInvoices(true);
        const res = await api.get(`/invoices?customerId=${watchCustomerId}`);
        const invoices = res.data.data.filter(inv => inv.status === 'finalized' && inv.outstanding > 0);
        setUnpaidInvoices(invoices);
        
        // Auto-fill empty allocations object
        const newAllocations = {};
        invoices.forEach(inv => {
          newAllocations[inv._id] = '';
        });
        setValue('allocations', newAllocations);
        setValue('totalAmount', ''); // reset total amount on customer change
      } catch (err) {
        toast.error('Failed to load customer invoices');
        setUnpaidInvoices([]);
      } finally {
        setIsLoadingInvoices(false);
      }
    };
    fetchInvoices();
  }, [watchCustomerId, setValue]);

  const allocatedSum = useMemo(() => {
    if (!watchAllocations) return 0;
    return Object.values(watchAllocations).reduce((sum, val) => {
      const num = parseFloat(val);
      return sum + (isNaN(num) ? 0 : num);
    }, 0);
  }, [watchAllocations]);

  const autoAllocate = () => {
    const totalToAllocate = parseFloat(watch("totalAmount"));
    if (isNaN(totalToAllocate) || totalToAllocate <= 0) {
      toast.error('Please enter a valid total amount first to auto-allocate');
      return;
    }

    let remaining = totalToAllocate;
    const newAllocations = {};

    // Allocate oldest invoices first
    const sortedInvoices = [...unpaidInvoices].sort((a, b) => new Date(a.invoiceDate) - new Date(b.invoiceDate));

    sortedInvoices.forEach(inv => {
      if (remaining > 0) {
        const allocate = Math.min(remaining, inv.outstanding);
        newAllocations[inv._id] = allocate.toString();
        remaining -= allocate;
      } else {
        newAllocations[inv._id] = '';
      }
    });

    if (remaining > 0.01) {
      toast.error('Total amount exceeds the total outstanding balance for this customer.');
    }

    setValue('allocations', newAllocations, { shouldValidate: true });
  };

  const onSubmit = async (data) => {
    const allocationsArray = [];
    let sum = 0;

    Object.keys(data.allocations).forEach(invId => {
      const amt = parseFloat(data.allocations[invId]);
      if (!isNaN(amt) && amt > 0) {
        allocationsArray.push({
          invoiceId: invId,
          allocatedAmount: amt
        });
        sum += amt;
      }
    });

    const totalEntered = parseFloat(data.totalAmount);

    if (allocationsArray.length === 0) {
      toast.error('Please allocate amount to at least one invoice');
      return;
    }

    if (Math.abs(sum - totalEntered) > 0.01) {
      toast.error(`Allocated sum (₹${sum}) does not match Total Amount (₹${totalEntered})`);
      return;
    }

    try {
      const payload = {
        customerId: data.customerId,
        paymentDate: data.paymentDate,
        paymentMethod: data.paymentMethod,
        totalAmount: totalEntered,
        notes: data.notes,
        allocations: allocationsArray
      };
      
      await api.post('/customer-payments', payload);
      toast.success('Payment recorded successfully');
      navigate('/sales/payments');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to record payment');
    }
  };

  return (
    <div className="max-w-4xl mx-auto w-full pb-10">
      <div className="flex items-center gap-4 mb-6">
        <button onClick={() => navigate(-1)} className="p-2 hover:bg-slate-100 rounded-full transition-colors">
          <ArrowLeft size={24} className="text-slate-600" />
        </button>
        <div>
          <h2 className="text-2xl font-bold text-slate-800 tracking-tight">Record Payment</h2>
          <p className="text-slate-500 text-sm mt-1">Receive payment and allocate to customer invoices</p>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-8 bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Customer</label>
            <select 
              className={`w-full px-3 py-2 bg-white border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary ${errors.customerId ? 'border-red-500' : 'border-slate-300'}`}
              {...register('customerId', { required: 'Customer is required' })}
              disabled={isLoadingCustomers}
            >
              <option value="">Select Customer</option>
              {(customers || []).map(c => (
                <option key={c._id} value={c._id}>{c.name}</option>
              ))}
            </select>
            {errors.customerId && <p className="mt-1 text-sm text-red-500">{errors.customerId.message}</p>}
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

          <div className="flex flex-col">
            <Input 
              label="Total Payment Amount (₹)" 
              type="number"
              step="0.01"
              min="0.01"
              {...register('totalAmount', { 
                required: 'Total Amount is required',
                min: { value: 0.01, message: 'Amount must be > 0' }
              })}
              error={errors.totalAmount?.message}
            />
          </div>
        </div>

        {watchCustomerId && (
          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <div className="bg-slate-50 px-4 py-3 border-b border-slate-200 flex justify-between items-center">
              <h3 className="font-semibold text-slate-800">Unpaid Invoices</h3>
              <Button type="button" variant="secondary" onClick={autoAllocate} className="py-1 text-sm border-blue-200 text-blue-700 hover:bg-blue-50">
                Auto-Allocate Oldest First
              </Button>
            </div>
            
            <div className="p-4 bg-white">
              {isLoadingInvoices ? (
                <p className="text-slate-500 text-center py-4">Loading invoices...</p>
              ) : unpaidInvoices.length === 0 ? (
                <p className="text-slate-500 text-center py-4">No unpaid invoices found for this customer.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 text-sm text-slate-500">
                        <th className="pb-2 font-medium">Invoice No</th>
                        <th className="pb-2 font-medium">Date</th>
                        <th className="pb-2 font-medium">Total Amount</th>
                        <th className="pb-2 font-medium">Outstanding</th>
                        <th className="pb-2 font-medium w-48">Allocate (₹)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {unpaidInvoices.map(inv => (
                        <tr key={inv._id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50/50">
                          <td className="py-3 font-medium text-slate-800">{inv.invoiceNumber}</td>
                          <td className="py-3 text-sm text-slate-600">{inv.invoiceDate ? new Date(inv.invoiceDate).toLocaleDateString() : '-'}</td>
                          <td className="py-3 text-sm">₹{inv.totalAmount.toLocaleString()}</td>
                          <td className="py-3 font-medium text-red-600">₹{inv.outstanding.toLocaleString()}</td>
                          <td className="py-2 pr-2">
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              max={inv.outstanding}
                              placeholder="0.00"
                              className="w-full px-3 py-1.5 border border-slate-300 rounded text-right focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                              {...register(`allocations.${inv._id}`)}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
            
            {/* Allocation Summary Bar */}
            <div className={`p-3 text-sm font-medium flex justify-between ${Math.abs(allocatedSum - parseFloat(watch("totalAmount") || 0)) < 0.01 ? 'bg-green-50 text-green-800 border-t border-green-200' : 'bg-orange-50 text-orange-800 border-t border-orange-200'}`}>
              <span>Total Allocated: ₹{allocatedSum.toFixed(2)}</span>
              <span>Remaining to Allocate: ₹{Math.max(0, parseFloat(watch("totalAmount") || 0) - allocatedSum).toFixed(2)}</span>
            </div>
          </div>
        )}

        <Input 
          label="Notes / Reference (Optional)" 
          placeholder="Transaction ID, Cheque number, etc."
          {...register('notes')}
        />

        <div className="pt-4 flex justify-end">
          <Button 
            type="submit" 
            disabled={isSubmitting || unpaidInvoices.length === 0} 
            className="w-full md:w-auto bg-primary hover:bg-primary/90 text-white px-8 py-3 text-lg"
          >
            <CreditCard size={20} className="mr-2" /> {isSubmitting ? 'Recording...' : 'Record Payment'}
          </Button>
        </div>
      </form>
    </div>
  );
};

export default RecordCustomerPaymentPage;
