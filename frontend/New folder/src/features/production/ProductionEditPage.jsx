import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useForm, useFieldArray, useWatch } from 'react-hook-form';
import toast from 'react-hot-toast';
import { ArrowLeft, PlusCircle, Trash2, Calculator } from 'lucide-react';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import api from '../../services/api';

const ProductionEditPage = () => {
  const navigate = useNavigate();
  const { id } = useParams();
  
  const [entry, setEntry] = useState(null);
  const [towelTypes, setTowelTypes] = useState([]);
  const [isLoadingData, setIsLoadingData] = useState(true);
  
  const { register, control, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm({
    defaultValues: {
      notes: '',
      rows: []
    }
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: "rows"
  });

  const formRows = useWatch({
    control,
    name: "rows",
  });

  useEffect(() => {
    const fetchInitialData = async () => {
      try {
        setIsLoadingData(true);
        const [entryRes, towelTypesRes] = await Promise.all([
          api.get(`/production/${id}`),
          api.get('/towel-types?isActive=true')
        ]);
        
        const entryData = entryRes.data.data;
        setEntry(entryData);
        setTowelTypes(towelTypesRes.data.data);
        
        reset({
          notes: entryData.notes || '',
          rows: (entryData.rows || []).map(r => ({
            towelTypeId: r.towelTypeId,
            quantity: r.quantity
          }))
        });
      } catch (err) {
        toast.error('Failed to load production entry');
        navigate('/production');
      } finally {
        setIsLoadingData(false);
      }
    };
    fetchInitialData();
  }, [id, navigate, reset]);

  // Live Summary Calculation
  const { totalQuantity, estimatedEarnings } = useMemo(() => {
    let qty = 0;
    (formRows || []).forEach(row => {
      const q = parseInt(row.quantity, 10);
      if (!isNaN(q) && q > 0) qty += q;
    });

    const rate = entry?.rows?.[0]?.rateSnapshot?.perTowelRate || 0;
    return {
      totalQuantity: qty,
      estimatedEarnings: qty * rate
    };
  }, [formRows, entry]);

  const onSubmit = async (data) => {
    try {
      const payload = {
        notes: data.notes,
        rows: (data.rows || []).map(r => ({
          towelTypeId: r.towelTypeId,
          quantity: parseInt(r.quantity, 10)
        }))
      };
      
      await api.patch(`/production/${id}`, payload);
      toast.success('Production updated successfully');
      navigate('/production');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update production');
    }
  };

  if (isLoadingData) {
    return <div className="p-10 text-center text-slate-500">Loading entry...</div>;
  }

  return (
    <div className="max-w-4xl mx-auto w-full pb-10">
      <div className="flex items-center gap-4 mb-6">
        <button onClick={() => navigate(-1)} className="p-2 hover:bg-slate-100 rounded-full transition-colors">
          <ArrowLeft size={24} className="text-slate-600" />
        </button>
        <div>
          <h2 className="text-2xl font-bold text-slate-800 tracking-tight">Edit Production</h2>
          <p className="text-slate-500 text-sm mt-1">Modify towel production entry (changes will auto-update stock and earnings)</p>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-8 bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
        
        {/* Read-Only Header Information Section */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 bg-slate-50 p-4 rounded-lg border border-slate-100">
          <div>
            <label className="block text-sm font-medium text-slate-500 mb-1">Worker</label>
            <p className="font-semibold text-slate-800">{entry.workerName}</p>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-500 mb-1">Machine</label>
            <p className="font-semibold text-slate-800">{entry.machineNumber}</p>
          </div>
          <div>
             <label className="block text-sm font-medium text-slate-500 mb-1">Production Date</label>
            <p className="font-semibold text-slate-800">{entry.productionDate ? new Date(entry.productionDate).toLocaleDateString() : '-'}</p>
          </div>
        </div>

        {/* Dynamic Rows Section */}
        <div className="border border-slate-200 rounded-xl overflow-hidden">
          <div className="bg-slate-50 px-4 py-3 border-b border-slate-200 flex justify-between items-center">
            <h3 className="font-semibold text-slate-800">Production Items</h3>
          </div>
          
          <div className="p-4 space-y-4 bg-white">
            {fields.map((item, index) => (
              <div key={item.id} className="flex flex-wrap md:flex-nowrap items-start gap-4 p-4 border border-slate-100 bg-slate-50/50 rounded-lg relative group">
                <div className="flex-1 min-w-[200px]">
                  <label className="block text-sm font-medium text-slate-700 mb-1">Towel Type</label>
                  <select 
                    className={`w-full px-3 py-2 bg-white border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary ${errors.rows?.[index]?.towelTypeId ? 'border-red-500' : 'border-slate-300'}`}
                    {...register(`rows.${index}.towelTypeId`, { required: 'Required' })}
                  >
                    <option value="">Select Towel Type</option>
                    {(towelTypes || []).map(tt => (
                      <option key={tt._id} value={tt._id}>{tt.name}</option>
                    ))}
                  </select>
                  {errors.rows?.[index]?.towelTypeId && <p className="mt-1 text-xs text-red-500">{errors.rows[index].towelTypeId.message}</p>}
                </div>
                
                <div className="w-full md:w-48">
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
              onClick={() => append({ towelTypeId: '', quantity: '' })}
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
              <p className="text-slate-400 text-sm">New Est. Earnings</p>
              <p className="text-2xl font-bold text-green-400">₹{estimatedEarnings.toLocaleString()}</p>
            </div>
          </div>
          
          <Button 
            type="submit" 
            disabled={isSubmitting || fields.length === 0} 
            className="w-full md:w-auto bg-primary hover:bg-primary/90 text-white px-8 py-3 text-lg h-auto"
          >
            {isSubmitting ? 'Updating...' : 'Update Production'}
          </Button>
        </div>
      </form>
    </div>
  );
};

export default ProductionEditPage;
