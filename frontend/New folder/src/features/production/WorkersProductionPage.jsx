import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../services/api';
import toast from 'react-hot-toast';
import { Users, LayoutGrid, ChevronRight } from 'lucide-react';

const WorkersProductionPage = () => {
  const navigate = useNavigate();
  const [workers, setWorkers] = useState([]);
  const [activeWarps, setActiveWarps] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setIsLoading(true);
        const [workersRes, warpsRes] = await Promise.all([
          api.get('/workers?isActive=true'),
          api.get('/warps?status=active')
        ]);
        setWorkers(workersRes.data.data);
        setActiveWarps(warpsRes.data.data.filter(w => w.assignedWorkerId));
      } catch (err) {
        toast.error('Failed to load production data');
      } finally {
        setIsLoading(false);
      }
    };
    fetchData();
  }, []);

  const workerStats = useMemo(() => {
    const stats = {};
    workers.forEach(w => {
      stats[w._id] = {
        worker: w,
        machineCount: 0,
        activeWarpsCount: 0,
        remainingTowels: 0
      };
    });

    activeWarps.forEach(warp => {
      const wId = typeof warp.assignedWorkerId === 'object' ? warp.assignedWorkerId._id : warp.assignedWorkerId;
      if (stats[wId]) {
        stats[wId].machineCount += 1;
        stats[wId].activeWarpsCount += 1;
        const target = warp.targetTowels || 0;
        const good = warp.goodProduced || 0;
        const defective = warp.defectiveProduced || 0;
        const remaining = Math.max(0, target - (good + defective));
        stats[wId].remainingTowels += remaining;
      }
    });

    // Only return workers that have active warps, or maybe all active workers?
    // Let's return all active workers but sort them by activeWarpsCount descending
    return Object.values(stats).sort((a, b) => b.activeWarpsCount - a.activeWarpsCount);
  }, [workers, activeWarps]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto pb-10">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-slate-800 tracking-tight">Workers Production</h1>
        <p className="text-slate-500 mt-1">Select a worker to view their machines and record production.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {workerStats.map(({ worker, machineCount, remainingTowels, activeWarpsCount }) => (
          <div 
            key={worker._id} 
            onClick={() => navigate(`/production/workers/${worker._id}/machines`)}
            className="group bg-white rounded-xl border border-slate-200 p-6 cursor-pointer hover:shadow-md hover:border-indigo-300 transition-all flex flex-col"
          >
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-indigo-50 flex items-center justify-center text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                  <Users size={20} />
                </div>
                <div>
                  <h3 className="font-semibold text-slate-800 text-lg group-hover:text-indigo-600 transition-colors">{worker.name}</h3>
                  <span className="text-xs font-medium text-slate-500">{worker.phoneNumber || 'No phone'}</span>
                </div>
              </div>
              <ChevronRight size={20} className="text-slate-400 group-hover:text-indigo-600 transition-transform group-hover:translate-x-1" />
            </div>

            <div className="grid grid-cols-2 gap-4 mt-auto">
              <div className="bg-slate-50 rounded-lg p-3 border border-slate-100">
                <div className="flex items-center gap-1.5 text-slate-500 mb-1">
                  <LayoutGrid size={14} />
                  <span className="text-xs font-medium uppercase tracking-wider">Machines</span>
                </div>
                <div className="font-bold text-slate-800 text-xl">{machineCount}</div>
              </div>
              
              <div className="bg-emerald-50 rounded-lg p-3 border border-emerald-100">
                <div className="text-emerald-700 text-xs font-medium uppercase tracking-wider mb-1">Remaining</div>
                <div className="font-bold text-emerald-800 text-xl">{remainingTowels.toLocaleString()}</div>
              </div>
            </div>
          </div>
        ))}

        {workerStats.length === 0 && (
          <div className="col-span-full py-12 text-center bg-white rounded-xl border border-slate-200 border-dashed">
            <Users size={32} className="mx-auto text-slate-400 mb-3" />
            <h3 className="text-lg font-medium text-slate-800">No active workers found</h3>
            <p className="text-slate-500 mt-1">Add workers in the master data section to begin production tracking.</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default WorkersProductionPage;
