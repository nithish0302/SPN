import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import api from '../../services/api'
import { useAuthStore } from '../../store/authStore'
import { useLang } from '../../context/LangContext'

const Login = () => {
  const { register, handleSubmit, formState: { errors } } = useForm()
  const [serverError, setServerError] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const navigate = useNavigate()
  const login = useAuthStore((state) => state.login)
  const { lang, toggleLang } = useLang()

  const onSubmit = async (data) => {
    try {
      setIsLoading(true)
      setServerError('')
      const response = await api.post('/auth/login', data)
      const { token, user } = response.data.data
      login(token, user)
      navigate('/dashboard', { replace: true })
    } catch (err) {
      setServerError(err.response?.data?.message || 'Failed to connect to the server')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div style={{
      minHeight: '100svh',
      background: 'var(--gradient-login)',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '24px 20px',
      position: 'relative',
    }}>

      {/* Lang Toggle */}
      <button
        onClick={toggleLang}
        style={{
          position: 'absolute',
          top: '20px',
          right: '20px',
          background: 'rgba(38, 34, 28, 0.45)',
          border: '1px solid rgba(224, 180, 88, 0.5)',
          borderRadius: '8px',
          padding: '6px 12px',
          cursor: 'pointer',
          color: 'var(--color-champagne-gold)',
          fontFamily: lang === 'ta' ? "'Noto Sans Tamil', sans-serif" : "'Inter', sans-serif",
          fontSize: '12px',
          fontWeight: 600,
        }}
      >
        {lang === 'en' ? 'தமி' : 'EN'}
      </button>

      {/* Logo */}
      <div style={{ marginBottom: '40px' }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'center',
            marginBottom: '8px',
          }}
        >
          <img
            src="/Small_Logo_round.png"
            alt="SPN TEX"
            style={{
              height: '90px',
              width: '90px',
              objectFit: 'contain',
              borderRadius: '50%',
              border: '2px solid var(--color-champagne-gold)',
              boxShadow: '0 8px 24px rgba(0,0,0,0.28)',
            }}
          />
        </div>

        <h1
          style={{
            fontFamily: "'Poppins', sans-serif",
            fontWeight: 700,
            fontSize: '28px',
            color: 'var(--color-champagne-gold)',
            margin: '0 0 6px',
            letterSpacing: '-0.5px',
            textAlign: 'center',
          }}
        >
          SPN TEX
        </h1>

        <p
          style={{
            color: 'rgba(245, 244, 241, 0.85)',
            fontFamily:
              lang === 'ta'
                ? "'Noto Sans Tamil', sans-serif"
                : "'Inter', sans-serif",
            fontSize: '14px',
            margin: 0,
            textAlign: 'center',
          }}
        >
          {lang === 'ta' ? 'உற்பத்தி பட்டியல் ERP' : 'Production Tracking ERP'}
        </p>
      </div>

      {/* Card */}
      <div style={{
        background: 'var(--color-card)',
        borderRadius: '20px',
        padding: '28px 24px',
        width: '100%',
        maxWidth: '390px',
        boxShadow: '0 20px 60px rgba(0,0,0,0.28)',
      }}>
        <h2 style={{
          fontFamily: "'Poppins', sans-serif",
          fontWeight: 600,
          fontSize: '18px',
          color: 'var(--color-main-text)',
          margin: '0 0 20px',
        }}>
          {lang === 'ta' ? 'உள்நுழைய' : 'Sign In'}
        </h2>

        {serverError && (
          <div style={{
            background: '#FEF2F2',
            border: '1px solid #FECACA',
            color: '#DC2626',
            padding: '10px 14px',
            borderRadius: '10px',
            marginBottom: '16px',
            fontSize: '13px',
            fontWeight: 500,
          }}>
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div>
            <label className="form-label">
              {lang === 'ta' ? 'பயனர் பெயர்' : 'Username'}
            </label>
            <input
              type="text"
              autoCapitalize="none"
              autoCorrect="off"
              {...register('username', { required: 'Username is required' })}
              className={`form-input ${errors.username ? 'error' : ''}`}
              placeholder="Enter username"
            />
            {errors.username && <p className="form-error">{errors.username.message}</p>}
          </div>

          <div>
            <label className="form-label">
              {lang === 'ta' ? 'கடவுச்சொல்' : 'Password'}
            </label>
            <input
              type="password"
              {...register('password', { required: 'Password is required' })}
              className={`form-input ${errors.password ? 'error' : ''}`}
              placeholder="Enter password"
            />
            {errors.password && <p className="form-error">{errors.password.message}</p>}
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="btn-primary"
            style={{ marginTop: '4px' }}
          >
            {isLoading
              ? (lang === 'ta' ? 'உள்நுழைகிறது...' : 'Signing in...')
              : (lang === 'ta' ? 'உள்நுழைய' : 'Sign In')}
          </button>
        </form>
      </div>
    </div>
  )
}

export default Login
