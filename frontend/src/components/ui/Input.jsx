import React, { forwardRef } from 'react';

const Input = forwardRef(({ 
  label, 
  error, 
  type = 'text', 
  id,
  className = '',
  ...props 
}, ref) => {
  return (
    <div className={`flex flex-col ${className}`}>
      {label && (
        <label htmlFor={id} className="mb-1 text-sm font-medium text-slate-700">
          {label}
        </label>
      )}
      <input
        ref={ref}
        id={id}
        type={type}
        className={`px-3 py-2 rounded-md border bg-white transition-all duration-150 outline-none
          ${error 
            ? 'border-danger focus:ring-2 focus:ring-danger/20' 
            : 'border-slate-300 focus:border-primary focus:ring-2 focus:ring-primary/20 hover:border-slate-400'
          }
        `}
        {...props}
      />
      {error && (
        <span className="text-danger text-xs mt-1 font-medium">
          {error}
        </span>
      )}
    </div>
  );
});

Input.displayName = 'Input';

export default Input;
