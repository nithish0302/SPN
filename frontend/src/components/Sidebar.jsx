import React from 'react';
import { NavLink } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';

const Sidebar = () => {
  const { user } = useAuthStore();

  const navClass = ({ isActive }) =>
    `block px-4 py-2 rounded-md transition-colors font-medium ${
      isActive 
        ? 'bg-slate-800 text-primary' 
        : 'text-slate-300 hover:bg-slate-800 hover:text-white'
    }`;

  const headingClass = "text-xs font-bold uppercase text-slate-500 mt-6 mb-2 px-4";

  return (
    <aside className="w-64 bg-sidebar text-slate-100 flex flex-col transition-all duration-300">
      <div className="p-6 text-2xl font-bold text-primary tracking-tight">
        SPN TEX
      </div>
      
      <div className="flex-1 overflow-y-auto px-4 flex flex-col gap-1 pb-6">
        <div className={headingClass}>Overview</div>
        <NavLink to="/dashboard" className={navClass}>Dashboard</NavLink>

        <div className={headingClass}>Operations</div>
        <NavLink to="/production" className={navClass}>Production</NavLink>

        <div className={headingClass}>Sales</div>
        <NavLink to="/sales/invoices" className={navClass}>Invoices</NavLink>

        <div className={headingClass}>Inventory</div>
        <NavLink to="/inventory/towel-stock" className={navClass}>Towel Stock</NavLink>
        <NavLink to="/inventory/cone-stock" className={navClass}>Cone Stock</NavLink>

        <div className={headingClass}>Finance</div>
        <NavLink to="/payments/customer" className={navClass}>Customer Payments</NavLink>
        <NavLink to="/payments/worker" className={navClass}>Worker Payments</NavLink>

        {user?.role === 'admin' && (
          <>
            <div className={headingClass}>Master Data</div>
            <NavLink to="/masters/customers" className={navClass}>Customers</NavLink>
            <NavLink to="/masters/workers" className={navClass}>Workers</NavLink>
            <NavLink to="/masters/towel-types" className={navClass}>Towel Types</NavLink>
            <NavLink to="/masters/colors" className={navClass}>Colors</NavLink>
            <NavLink to="/masters/machines" className={navClass}>Machines</NavLink>
            <NavLink to="/masters/warps" className={navClass}>Warps</NavLink>
          </>
        )}
      </div>

      <div className="p-4 border-t border-slate-700/50">
        <div className="text-sm text-slate-400">Logged in as:</div>
        <div className="font-bold text-white truncate">{user?.name}</div>
      </div>
    </aside>
  );
};

export default Sidebar;
