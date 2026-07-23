import React from 'react'
import { useNavigate } from 'react-router-dom'
import { ShoppingBag, ChevronRight, Sparkles } from 'lucide-react'

const categories = [
  {
    id: 'ring',
    name: 'Rings',
    icon: '💍',
    basePrice: 45000,
    color: 'from-amber-500/20 to-transparent'
  },
  {
    id: 'necklace',
    name: 'Necklaces',
    icon: '📿',
    basePrice: 85000,
    color: 'from-yellow-500/20 to-transparent'
  },
  {
    id: 'bangle',
    name: 'Bangles',
    icon: '⭕',
    basePrice: 65000,
    color: 'from-orange-500/20 to-transparent'
  },
  {
    id: 'earring',
    name: 'Earrings',
    icon: '💎',
    basePrice: 25000,
    color: 'from-amber-600/20 to-transparent'
  }
]

export default function JewelrySelection() {
  const navigate = useNavigate()

  return (
    <div className="min-h-screen bg-[#0a0c14] text-white flex flex-col font-sans overflow-x-hidden">
      {/* Background decoration */}
      <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-amber-500/5 blur-[120px] pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-indigo-500/5 blur-[120px] pointer-events-none" />

      {/* Header */}
      <header className="p-8 flex justify-between items-center relative z-10">
        <div className="flex items-center gap-2 cursor-pointer" onClick={() => navigate('/')}>
          <span style={{
            fontFamily: "'Cormorant Garamond', serif",
            fontSize: '1.8rem',
            fontWeight: '700',
            letterSpacing: '0.15em',
            background: 'linear-gradient(135deg, #f59e0b, #fde68a, #d97706)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            lineHeight: 1,
            fontVariantNumeric: 'lining-nums',
          }}>
            AURUM
          </span>
          <span style={{
            fontFamily: "'Cormorant Garamond', serif",
            fontSize: '1.8rem',
            fontWeight: '700',
            letterSpacing: '0.15em',
            background: 'linear-gradient(135deg, #f59e0b, #fde68a, #d97706)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            lineHeight: 1,
            fontVariantNumeric: 'lining-nums',
          }}>
            3D
          </span>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex flex-col items-center justify-center px-6 py-12 relative z-10 max-w-6xl mx-auto w-full">
        <div className="text-center mb-16 animate-[fadeIn_0.6s_ease-out]">
          <div className="inline-flex items-center gap-2 mb-4 px-4 py-1 rounded-full border border-amber-500/20 bg-amber-500/5 text-amber-500 text-[10px] font-bold tracking-[0.2em] uppercase">
            <Sparkles className="w-3 h-3" />
            Step 1: Choose Your Canvas
          </div>
          <h1 className="text-4xl md:text-5xl font-black mb-4 tracking-tight">
            What are we crafting today?
          </h1>
          <p className="text-slate-500 text-lg max-w-xl mx-auto">
            Select a jewelry category to begin your AI-powered 3D design journey.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 w-full">
          {categories.map((item, idx) => (
            <button
              key={item.id}
              onClick={() => navigate(`/studio/${item.id}`)}
              className={`group relative flex flex-col p-8 rounded-[2.5rem] bg-[#0f111a] border border-slate-800/50 hover:border-amber-500/50 transition-all duration-500 text-left overflow-hidden animate-[fadeIn_0.8s_ease-out]`}
              style={{ animationDelay: `${idx * 0.1}s` }}
            >
              {/* Hover background glow */}
              <div className={`absolute inset-0 bg-gradient-to-br ${item.color} opacity-0 group-hover:opacity-100 transition-opacity duration-500`} />
              
              <div className="relative z-10">
                <div className="text-4xl mb-6 transform group-hover:scale-110 group-hover:-rotate-12 transition-transform duration-500 inline-block bg-slate-900/50 w-16 h-16 flex items-center justify-center rounded-2xl border border-slate-800">
                  {item.icon}
                </div>
                
                <h3 className="text-2xl font-bold text-white mb-2 group-hover:text-amber-400 transition-colors">
                  {item.name}
                </h3>
                


                <div className="mt-8 flex items-center justify-end">
                  <div className="p-2 rounded-full bg-slate-800 text-slate-400 group-hover:bg-amber-500 group-hover:text-black transition-all">
                    <ChevronRight className="w-4 h-4" />
                  </div>
                </div>
              </div>

              {/* Decorative shimmer */}
              <div className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-1000 bg-gradient-to-r from-transparent via-white/5 to-transparent pointer-events-none" />
            </button>
          ))}
        </div>

        <button 
          onClick={() => navigate('/')}
          className="mt-16 text-slate-600 hover:text-slate-400 text-sm font-medium transition-colors flex items-center gap-2"
        >
          ← Back to overview
        </button>
      </main>

      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(20px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  )
}
