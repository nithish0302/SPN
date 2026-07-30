import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api from '../../services/api';
import toast from 'react-hot-toast';
import { ArrowLeft, Monitor } from 'lucide-react';
import Button from '../../components/ui/Button';

const WorkerMachinesPage = () => {
  const { workerId } = useParams();
  const navigate = useNavigate();
  const [worker, setWorker] = useState(null);
  const [machines, setMachines] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchWorkerData = async () => {
      try {
        setIsLoading(true);
        const [workerRes, warpsRes] = await Promise.all([
          api.get(`/workers/${workerId}`),
          api.get(`/warps?status=active&workerId=${workerId}`)
        ]);
        setWorker(workerRes.data.data);
        setMachines(warpsRes.data.data);
      } catch (err) {
        toast.error('Failed to load worker machines');
      } finally {
        setIsLoading(false);
      }
    };
    if (workerId) fetchWorkerData();
  }, [workerId]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto pb-10">
      <div className="flex items-center gap-4 mb-8">
        <button 
          onClick={() => navigate('/production/workers')} 
          className="p-2 hover:bg-slate-200 rounded-full transition-colors"
        >
          <ArrowLeft size={24} className="text-slate-600" />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-slate-800 tracking-tight">
            {worker?.name ? `${worker.name}'s Machines` : 'Worker Machines'}
          </h1>
          <p className="text-slate-500 mt-1">Select a machine to manage its production and warp progress.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {machines.map((warp) => {
          const target = warp.targetTowels || 0;
          const good = warp.goodProduced || 0;
          const defective = warp.defectiveProduced || 0;
          const remaining = Math.max(0, target - (good + defective));
          const machineNumber = typeof warp.assignedMachineId === 'object' ? warp.assignedMachineId.machineNumber : warp.assignedMachineNumber;

          return (
            <div 
              key={warp._id} 
              className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col"
            >
              <div className="bg-slate-50 border-b border-slate-200 px-5 py-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Monitor size={18} className="text-indigo-600" />
                  <span className="font-bold text-slate-800 text-lg">M-{machineNumber}</span>
                </div>
                <span className="px-2.5 py-1 bg-indigo-100 text-indigo-700 rounded-md text-xs font-semibold tracking-wide">
                  {warp.towelTypeName || 'Warp'} - {warp.colorName || 'No Color'}
                </span>
              </div>
              
              <div className="p-5 flex-1 flex flex-col gap-4">
                <div className="grid grid-cols-2 gap-y-4 text-sm">
                  <div>
                    <p className="text-slate-500 mb-0.5">Color</p>
                    <p className="font-semibold text-slate-800">{warp.colorName || '-'}</p>
                  </div>
                  <div>
                    <p className="text-slate-500 mb-0.5">Towel Type</p>
                    <p className="font-semibold text-slate-800">{warp.towelTypeName || '-'}</p>
                  </div>
                </div>

                <div className="bg-slate-50 rounded-lg p-4 grid grid-cols-3 gap-4 text-center mt-auto">
                  <div>
                    <p className="text-xs font-medium text-slate-500 uppercase tracking-wider mb-1">Target</p>
                    <p className="font-bold text-slate-800">{target.toLocaleString()}</p>
                  </div>
                  <div className="border-x border-slate-200">
                    <p className="text-xs font-medium text-slate-500 uppercase tracking-wider mb-1">Submitted</p>
                    <p className="font-bold text-slate-800">{(good + defective).toLocaleString()}</p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-slate-500 uppercase tracking-wider mb-1">Remaining</p>
                    <p className="font-bold text-emerald-600">{remaining.toLocaleString()}</p>
                  </div>
                </div>

                <Button 
                  onClick={() => navigate(`/production/machines/${warp.assignedMachineId._id || warp.assignedMachineId}?warpId=${warp._id}`)}
                  className="w-full mt-2"
                >
                  Open Machine
                </Button>
              </div>
            </div>
          );
        })}

        {machines.length === 0 && (
          <div className="col-span-full py-12 text-center bg-white rounded-xl border border-slate-200 border-dashed">
            <Monitor size={32} className="mx-auto text-slate-400 mb-3" />
            <h3 className="text-lg font-medium text-slate-800">No active machines found</h3>
            <p className="text-slate-500 mt-1">This worker currently has no active warps assigned.</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default WorkerMachinesPage;
