import { useNavigate } from 'react-router-dom'
import { Sparkles, ArrowRight } from 'lucide-react'

export default function LandingPage() {
  const navigate = useNavigate()

  return (
    <div className="min-h-screen bg-[#0a0c14] text-white flex flex-col items-center justify-center relative overflow-hidden">

      {/* Header */}
      <header className="absolute top-0 left-0 right-0 p-8 flex justify-between items-center z-20">
        <div className="flex items-center gap-2 cursor-pointer" onClick={() => navigate('/')}>
           <Sparkles className="w-6 h-6 text-amber-500" />
           <span className="font-bold tracking-widest text-sm uppercase text-amber-500/80">Aurum Studio</span>
        </div>
        <div className="flex items-center gap-6">
          <button 
            onClick={() => navigate('/login')}
            className="text-sm font-bold text-slate-400 hover:text-white transition-colors uppercase tracking-widest"
          >
            Sign In
          </button>
          <button 
            onClick={() => navigate('/signup')}
            className="px-5 py-2 rounded-full border border-amber-500/30 bg-amber-500/5 text-amber-500 text-xs font-bold hover:bg-amber-500/10 transition-all uppercase tracking-widest"
          >
            Register
          </button>
        </div>
      </header>

      {/* Ambient glow blobs */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] rounded-full bg-amber-500/10 blur-[120px] pointer-events-none" />
      <div className="absolute bottom-1/4 left-1/3 w-[400px] h-[400px] rounded-full bg-indigo-500/10 blur-[100px] pointer-events-none" />

      {/* Main content */}
      <div className="relative z-10 flex flex-col items-center text-center px-6 max-w-3xl mx-auto">

        {/* Logo - Text based for seamless integration */}
        <div className="mb-6 flex items-center justify-center gap-2 animate-[fadeIn_0.8s_ease-out]">
          <span style={{
            fontFamily: "'Cormorant Garamond', serif",
            fontSize: '4rem',
            fontWeight: '700',
            letterSpacing: '0.2em',
            background: 'linear-gradient(135deg, #f59e0b, #fde68a, #d97706)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            lineHeight: 1,
            filter: 'drop-shadow(0 0 20px rgba(251,191,36,0.3))'
          }}>
            AURUM
          </span>
          <span style={{
            fontFamily: "'Cormorant Garamond', serif",
            fontSize: '4rem',
            fontWeight: '700',
            letterSpacing: '0.2em',
            background: 'linear-gradient(135deg, #f59e0b, #fde68a, #d97706)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            lineHeight: 1,
            filter: 'drop-shadow(0 0 20px rgba(251,191,36,0.3))',
            fontVariantNumeric: 'lining-nums',
          }}>
            3D
          </span>
        </div>



        {/* Badge */}
        <div className="flex items-center gap-2 mb-6 px-4 py-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 text-amber-400 text-xs font-medium tracking-wider animate-[fadeIn_1s_ease-out]">
          <Sparkles className="w-3 h-3" />
          AI-POWERED · OPEN SOURCE · FREE
        </div>

        {/* Headline */}
        <h1 className="text-5xl md:text-6xl font-bold leading-tight mb-6 animate-[fadeIn_1.1s_ease-out]">
          From{' '}
          <span className="bg-clip-text text-transparent bg-gradient-to-r from-amber-400 to-yellow-600">
            Sketch to Sparkle
          </span>
          <br />in Seconds
        </h1>

        {/* Tagline */}
        <p className="text-lg md:text-xl text-slate-400 mb-12 max-w-xl leading-relaxed animate-[fadeIn_1.2s_ease-out]">
          Upload any 2D jewelry image and watch our AI craft a stunning,
          fully interactive <span className="text-white font-medium">3D replica</span> — ready to customize and download.
        </p>

        {/* CTA Button */}
        <button
          onClick={() => navigate('/login')}
          className="group flex items-center gap-3 px-8 py-4 bg-gradient-to-r from-amber-500 to-yellow-600 hover:from-amber-400 hover:to-yellow-500 text-black font-bold text-lg rounded-xl transition-all duration-300 shadow-[0_0_40px_rgba(251,191,36,0.35)] hover:shadow-[0_0_60px_rgba(251,191,36,0.55)] active:scale-95 animate-[fadeIn_1.3s_ease-out]"
        >
          Start Generating
          <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
        </button>

        {/* Sub text */}
        <p className="mt-6 text-slate-600 text-sm animate-[fadeIn_1.5s_ease-out]">
          AI Powered · Works with JPG & PNG
        </p>

      </div>

      {/* Bottom decorative rings */}
      <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[800px] h-[400px] rounded-full border border-amber-500/10 pointer-events-none" />
      <div className="absolute bottom-[-100px] left-1/2 -translate-x-1/2 w-[600px] h-[400px] rounded-full border border-amber-500/5 pointer-events-none" />

      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(20px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  )
}
