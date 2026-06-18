import React from 'react';

const DataGrid = ({ 
  columns, 
  data, 
  keyField = '_id', 
  isLoading = false,
  emptyMessage = 'No records found.'
}) => {
  return (
    <div className="w-full overflow-x-auto bg-white rounded-lg shadow-sm border border-slate-200">
      <table className="w-full border-collapse text-left text-sm whitespace-nowrap">
        <thead className="bg-slate-50 border-b-2 border-slate-200">
          <tr>
            {columns.map((col, idx) => (
              <th key={idx} className="px-6 py-3 font-semibold text-slate-600">
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {isLoading ? (
            <tr>
              <td colSpan={columns.length} className="px-6 py-8 text-center text-slate-500 animate-pulse">
                Loading data...
              </td>
            </tr>
          ) : data.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="px-6 py-8 text-center text-slate-500 italic">
                {emptyMessage}
              </td>
            </tr>
          ) : (
            data.map((row) => (
              <tr key={row[keyField]} className="hover:bg-slate-50 transition-colors">
                {columns.map((col, idx) => (
                  <td key={idx} className="px-6 py-3 text-slate-700">
                    {col.render ? col.render(row) : row[col.accessor]}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
};

export default DataGrid;
