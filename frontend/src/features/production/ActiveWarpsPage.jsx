import { useScreenLoad } from '../../hooks/useScreenLoad'
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../services/api';
import DataGrid from '../../components/ui/DataGrid';
import { PlusCircle, CheckCircle, Clock } from 'lucide-react';
import toast from 'react-hot-toast';
import Modal from '../../components/ui/Modal';
import Input from '../../components/ui/Input';

const ActiveWarpsPage = () => {
  const navigate = useNavigate();
  const [warps, setWarps] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isCompleting, setIsCompleting] = useState(false);
  
  // Completion Modal State
  const [completionWarp, setCompletionWarp] = useState(null);
  const [completionNotes, setCompletionNotes] = useState('');

  const fetchActiveWarps = async () => {
    try {
      setIsLoading(true);
      const res = await api.get('/warps?status=active');
      setWarps(res.data.data);
    } catch {
      toast.error('Failed to load active warps');
    } finally {
      setIsLoading(false);
    }
  };

  useScreenLoad(() => {
    fetchActiveWarps();
  });

  const handleCompleteClick = (warp) => {
    setCompletionWarp(warp);
    setCompletionNotes('');
  };

  const submitCompletion = async () => {
    if (!completionWarp) return;
    try {
      setIsCompleting(true);
      await api.post(`/warps/${completionWarp._id}/complete`, {
        notes: completionNotes
      });
      toast.success('Warp completed successfully');
      setCompletionWarp(null);
      fetchActiveWarps();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to complete warp');
    } finally {
      setIsCompleting(false);
    }
  };

  const columns = [
    { 
      header: 'Machine', 
      render: (row) => (
        <span className="font-bold text-slate-800">
          M{row.assignedMachineId?.machineNumber || row.assignedMachineNumber || 'None'}
        </span>
      ) 
    },
    { 
      header: 'Warp ID', 
      render: (row) => <span className="text-indigo-600 font-medium">{row._id ? row._id.toString().slice(-6).toUpperCase() : '-'}</span> 
    },
    { 
      header: 'Worker', 
      render: (row) => row.assignedWorkerId?.name || '-'
    },
    { 
      header: 'Color / Type', 
      render: (row) => (
        <div className="flex flex-col">
          <span>{row.colorId?.name || '-'}</span>
          <span className="text-xs text-slate-500">{row.towelTypeId?.name || '-'}</span>
        </div>
      )
    },
    { 
      header: 'Start Date', 
      render: (row) => (
        <div className="flex items-center gap-1 text-slate-500">
          <Clock size={14} />
          {row.assignedDate ? new Date(row.assignedDate).toLocaleDateString() : '-'}
        </div>
      )
    },
    { 
      header: 'Produced', 
      render: (row) => (
        <span className="font-semibold text-emerald-600">
          {row.producedQuantity || 0}
        </span>
      )
    },
    {
      header: 'Actions',
      render: (row) => (
        <div className="flex gap-2">
          <button 
            onClick={() => navigate(`/production/record?warpId=${row._id}`)}
            className="flex items-center gap-1 px-3 py-1.5 min-h-[44px] bg-indigo-50 text-indigo-700 hover:bg-indigo-100 rounded-md transition-colors text-sm font-medium"
          >
            <PlusCircle size={16} />
            Record Production
          </button>
          <button 
            onClick={() => handleCompleteClick(row)}
            className="flex items-center gap-1 px-3 py-1.5 min-h-[44px] bg-emerald-50 text-emerald-700 hover:bg-emerald-100 rounded-md transition-colors text-sm font-medium"
          >
            <CheckCircle size={16} />
            Complete
          </button>
        </div>
      )
    }
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Active Warps</h1>
        <p className="text-slate-600">Current running factory-floor production assignments.</p>
      </div>

      <DataGrid 
        columns={columns}
        data={warps}
        isLoading={isLoading}
        emptyMessage="No active warps found. Assign a warp to a machine to begin."
      />

      <Modal 
        isOpen={!!completionWarp} 
        onClose={() => !isCompleting && setCompletionWarp(null)}
        title="Complete Active Warp"
      >
        {completionWarp && (
          <div className="space-y-4">
            <div className="bg-amber-50 border border-amber-200 text-amber-800 p-4 rounded-lg text-sm">
              <p className="font-semibold mb-1">Warning: Irreversible Action</p>
              <p>Completing this warp will prevent any future production entries against it. Ensure all produced towels have been recorded.</p>
            </div>

            <div className="grid grid-cols-2 gap-4 bg-slate-50 p-4 rounded-lg border border-slate-100 text-sm">
              <div>
                <p className="text-slate-500 mb-1">Warp ID</p>
                <p className="font-semibold text-slate-800">{completionWarp._id ? completionWarp._id.toString().slice(-6).toUpperCase() : '-'}</p>
              </div>
              <div>
                <p className="text-slate-500 mb-1">Machine</p>
                <p className="font-semibold text-slate-800">M{completionWarp.assignedMachineId?.machineNumber || completionWarp.assignedMachineNumber || 'None'}</p>
              </div>
              <div>
                <p className="text-slate-500 mb-1">Worker</p>
                <p className="font-semibold text-slate-800">{completionWarp.assignedWorkerId?.name || '-'}</p>
              </div>
              <div>
                <p className="text-slate-500 mb-1">Total Produced</p>
                <p className="font-semibold text-emerald-600 text-lg">{completionWarp.producedQuantity || 0}</p>
              </div>
            </div>

            <Input 
              label="Completion Notes (Optional)" 
              value={completionNotes}
              onChange={(e) => setCompletionNotes(e.target.value)}
              placeholder="E.g., End of warp, removed early..."
              disabled={isCompleting}
            />

            <div className="flex justify-end gap-3 mt-6">
              <button 
                onClick={() => setCompletionWarp(null)}
                className="px-4 py-2 min-h-[44px] border border-slate-300 text-slate-600 rounded-lg hover:bg-slate-50 font-medium"
                disabled={isCompleting}
              >
                Cancel
              </button>
              <button 
                onClick={submitCompletion}
                className="px-4 py-2 min-h-[44px] bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 font-medium disabled:opacity-50"
                disabled={isCompleting}
              >
                {isCompleting ? 'Completing...' : 'Confirm Completion'}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default ActiveWarpsPage;
