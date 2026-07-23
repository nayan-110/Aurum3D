import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Sparkles, Mail, Lock, Eye, EyeOff, Loader, AlertCircle } from 'lucide-react'

export default function Login() {
  const navigate = useNavigate()
  
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState(null)

  const handleLogin = async (e) => {
    e.preventDefault()
    setIsLoading(true)
    setError(null)

    try {
      // Simulate login to http://localhost:8000/login
      // Since it's a simulated login (or actual if backend exists), we'll do a mock fetch or real fetch.
      // We'll try the real fetch, but gracefully fallback to simulation if it fails, or just simulate as requested.
      // Request: "On submit, it should simulate a login to http://localhost:8000/login."
      await new Promise(resolve => setTimeout(resolve, 1500))

      if (email && password) {
        // Success
        localStorage.setItem('auth_token', 'simulated_token_123')
        localStorage.setItem('user', JSON.stringify({ email }))
        navigate('/select')
      } else {
        throw new Error('Please enter both email and password.')
      }
    } catch (err) {
      setError(err.message || 'Login failed. Please verify your credentials.')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#0a0c14] text-white flex items-center justify-center relative overflow-hidden font-sans">
      
      {/* Background depth layers (glassmorphism glows) */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] rounded-full bg-amber-500/5 blur-[120px] pointer-events-none" />
      <div className="absolute top-1/2 left-1/2 -translate-x-[20%] -translate-y-[60%] w-[500px] h-[500px] rounded-full bg-amber-400/5 blur-[100px] pointer-events-none" />

      {/* Login Card */}
      <div className="relative z-10 w-full max-w-md p-8 md:p-10 rounded-3xl bg-[#0f111a] border border-slate-800 shadow-[0_0_50px_rgba(0,0,0,0.5)] animate-[fadeIn_0.5s_ease-out]">
        
        {/* Logo Section */}
        <div className="flex flex-col items-center mb-10">
          <div className="flex items-center justify-center gap-3 mb-2">
            <Sparkles className="w-8 h-8 text-amber-400" />
            <span style={{
              fontFamily: "'Cormorant Garamond', serif",
              fontSize: '2.5rem',
              fontWeight: '700',
              letterSpacing: '0.15em',
              background: 'linear-gradient(135deg, #f59e0b, #fde68a, #d97706)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              lineHeight: '1',
              filter: 'drop-shadow(0 0 15px rgba(251,191,36,0.2))'
            }}>
              AURUM 3D
            </span>
          </div>
          <span className="text-[10px] uppercase tracking-[0.4em] text-slate-500 font-bold">
            AI Jewelry Studio
          </span>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="mb-6 bg-rose-500/10 border border-rose-500/30 text-rose-400 p-4 rounded-xl flex items-start gap-3 animate-[fadeIn_0.3s_ease-out]">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <p className="text-sm font-medium">{error}</p>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleLogin} className="space-y-6">
          <div className="space-y-4">
            {/* Email Input */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                Email Address
              </label>
              <div className="relative group">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <Mail className="w-5 h-5 text-slate-500 group-focus-within:text-amber-500 transition-colors" />
                </div>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-11 pr-4 py-3 bg-[#070809] border border-slate-800 rounded-xl text-white placeholder-slate-600 focus:outline-none focus:border-amber-500/50 focus:ring-1 focus:ring-amber-500/50 transition-all font-medium"
                  placeholder="designer@aurum.com"
                  required
                />
              </div>
            </div>

            {/* Password Input */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                Password
              </label>
              <div className="relative group">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <Lock className="w-5 h-5 text-slate-500 group-focus-within:text-amber-500 transition-colors" />
                </div>
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-11 pr-12 py-3 bg-[#070809] border border-slate-800 rounded-xl text-white placeholder-slate-600 focus:outline-none focus:border-amber-500/50 focus:ring-1 focus:ring-amber-500/50 transition-all font-medium"
                  placeholder="••••••••"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-4 flex items-center text-slate-500 hover:text-amber-400 transition-colors"
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between text-sm">
            <label className="flex items-center gap-2 cursor-pointer group">
              <input type="checkbox" className="w-4 h-4 rounded bg-[#070809] border-slate-800 text-amber-500 focus:ring-amber-500/30 focus:ring-offset-0 focus:ring-offset-transparent" />
              <span className="text-slate-400 group-hover:text-slate-300 transition-colors line-clamp-1">Remember me</span>
            </label>
            <a href="#" className="text-amber-500 hover:text-amber-400 transition-colors font-medium hover:underline">
              Forgot password?
            </a>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="relative w-full flex items-center justify-center py-4 bg-gradient-to-r from-amber-600 to-amber-400 text-[#1a0f00] font-bold rounded-xl transition-all duration-300 hover:shadow-[0_0_20px_rgba(245,158,11,0.2)] hover:scale-[1.02] active:scale-95 disabled:opacity-70 disabled:pointer-events-none overflow-hidden group"
          >
            <div className="absolute inset-0 bg-white/20 translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-700 skew-x-12" />
            
            {isLoading ? (
              <span className="flex items-center gap-2">
                <Loader className="w-5 h-5 animate-spin" />
                AUTHENTICATING
              </span>
            ) : (
              <span className="tracking-widest">SIGN IN</span>
            )}
          </button>
        </form>

        <div className="mt-8 text-center text-slate-500 text-sm">
          Don't have an account?{' '}
          <button 
            onClick={() => navigate('/signup')} 
            className="text-amber-500 hover:text-amber-400 font-medium transition-colors"
          >
            Apply for access
          </button>
        </div>
      </div>

      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(10px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  )
}
