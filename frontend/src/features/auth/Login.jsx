import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import api from '../../services/api';
import { useAuthStore } from '../../store/authStore';

const Login = () => {
  const { register, handleSubmit, formState: { errors } } = useForm();
  const [serverError, setServerError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  
  const navigate = useNavigate();
  const login = useAuthStore((state) => state.login);

  const onSubmit = async (data) => {
    try {
      setIsLoading(true);
      setServerError('');
      const response = await api.post('/auth/login', data);
      
      const { token, user } = response.data.data;
      login(token, user);
      
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setServerError(err.response?.data?.message || 'Failed to connect to the server');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4">
      <div className="bg-white p-8 rounded-xl shadow-xl w-full max-w-md border border-slate-100">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-extrabold text-primary tracking-tight mb-2">SPN TEX ERP</h1>
          <p className="text-slate-500 font-medium">Sign in to your account</p>
        </div>

        {serverError && (
          <div className="bg-danger/10 border border-danger/20 text-danger px-4 py-3 rounded-lg mb-6 text-sm font-medium">
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
          <div className="flex flex-col">
            <label className="mb-1 text-sm font-semibold text-slate-700">Username</label>
            <input 
              type="text"
              {...register('username', { required: 'Username is required' })}
              className={`px-4 py-3 rounded-lg border bg-slate-50 outline-none transition-all duration-200
                ${errors.username ? 'border-danger focus:ring-2 focus:ring-danger/20' : 'border-slate-200 focus:border-primary focus:ring-2 focus:ring-primary/20 focus:bg-white'}
              `}
            />
            {errors.username && <span className="text-danger text-xs mt-1.5 font-medium">{errors.username.message}</span>}
          </div>

          <div className="flex flex-col">
            <label className="mb-1 text-sm font-semibold text-slate-700">Password</label>
            <input 
              type="password"
              {...register('password', { required: 'Password is required' })}
              className={`px-4 py-3 rounded-lg border bg-slate-50 outline-none transition-all duration-200
                ${errors.password ? 'border-danger focus:ring-2 focus:ring-danger/20' : 'border-slate-200 focus:border-primary focus:ring-2 focus:ring-primary/20 focus:bg-white'}
              `}
            />
            {errors.password && <span className="text-danger text-xs mt-1.5 font-medium">{errors.password.message}</span>}
          </div>

          <button 
            type="submit" 
            disabled={isLoading}
            className={`w-full mt-4 bg-primary text-white py-3 rounded-lg font-bold text-lg shadow-md transition-all duration-200
              ${isLoading ? 'opacity-70 cursor-wait' : 'hover:bg-primary-hover hover:shadow-lg active:scale-[0.98]'}
            `}
          >
            {isLoading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>
      </div>
    </div>
  );
};

export default Login;
