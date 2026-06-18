import React from 'react';

const Button = ({ 
  children, 
  variant = 'primary', 
  type = 'button', 
  disabled = false, 
  onClick,
  className = ''
}) => {
  const baseClass = "px-4 py-2 rounded-md font-medium transition-all duration-150 flex justify-center items-center gap-2";
  const disabledClass = disabled ? "opacity-60 cursor-not-allowed" : "cursor-pointer active:scale-[0.98]";
  
  const variants = {
    primary: "bg-primary text-white hover:bg-primary-hover shadow-sm",
    secondary: "bg-white text-slate-700 border border-slate-300 hover:bg-slate-50 shadow-sm",
    danger: "bg-danger text-white hover:bg-danger-hover shadow-sm"
  };

  const variantClass = !disabled ? variants[variant] : (variant === 'secondary' ? 'bg-slate-100 text-slate-400 border border-slate-200' : 'bg-slate-300 text-white');

  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={`${baseClass} ${variantClass} ${disabledClass} ${className}`}
    >
      {children}
    </button>
  );
};

export default Button;
