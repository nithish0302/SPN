import { useScreenLoad } from '../../hooks/useScreenLoad'
import { useState } from 'react';
import api from '../../services/api';
import DataGrid from '../../components/ui/DataGrid';
import { Calendar, Clock } from 'lucide-react';
import toast from 'react-hot-toast';

const CompletedWarpsPage = () => {
  const [warps, setWarps] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  const fetchCompletedWarps = async () => {
    try {
      setIsLoading(true);
      const res = await api.get('/warps?status=completed');
      setWarps(res.data.data);
    } catch {
      toast.error('Failed to load completed warps');
    } finally {
      setIsLoading(false);
    }
  };

  useScreenLoad(() => {
    fetchCompletedWarps();
  });

  const columns = [
    { 
      header: 'Warp ID', 
      render: (row) => <span className="text-slate-800 font-medium">{row._id ? row._id.toString().slice(-6).toUpperCase() : '-'}</span> 
    },
    { 
      header: 'Machine', 
      render: (row) => (
        <span className="font-bold text-slate-600">
          M{row.assignedMachineId?.machineNumber || row.assignedMachineNumber || '-'}
        </span>
      ) 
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
      header: 'Started', 
      render: (row) => (
        <div className="flex items-center gap-1 text-slate-500">
          <Clock size={14} />
          {row.assignedDate ? new Date(row.assignedDate).toLocaleDateString() : '-'}
        </div>
      )
    },
    { 
      header: 'Completed', 
      render: (row) => (
        <div className="flex items-center gap-1 text-slate-500">
          <Calendar size={14} />
          {row.completedDate ? new Date(row.completedDate).toLocaleDateString() : '-'}
        </div>
      )
    },
    { 
      header: 'Total Produced', 
      render: (row) => (
        <span className="font-semibold text-emerald-700">
          {row.producedQuantity || 0}
        </span>
      )
    }
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Completed Warps</h1>
        <p className="text-slate-600">Historical view of all finished production warps.</p>
      </div>

      <DataGrid 
        columns={columns}
        data={warps}
        isLoading={isLoading}
        emptyMessage="No completed warps found."
      />
    </div>
  );
};

export default CompletedWarpsPage;
