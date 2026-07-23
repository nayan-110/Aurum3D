import React from 'react';
import { TrendingUp, X, Activity } from 'lucide-react';

export default function StockGraph({ isOpen, onClose, t }) {
  if (!isOpen) return null;

  const rates = [
    { name: t.gold, rate: '₹15,611 /g', trend: '+1.2%', color: '#f59e0b', data: [40, 45, 42, 50, 48, 55, 60] },
    { name: t.silver, rate: '₹275 /g', trend: '-0.5%', color: '#94a3b8', data: [20, 22, 19, 21, 18, 20, 19] },
    { name: t.diamond, rate: '₹5,00,000 /ct', trend: '+0.8%', color: '#38bdf8', data: [50, 52, 55, 54, 58, 60, 62] },
    { name: t.platinum, rate: '₹6,111 /g', trend: '+2.1%', color: '#e2e8f0', data: [30, 32, 35, 33, 38, 40, 42] },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/60 backdrop-blur-md animate-in fade-in duration-300">
      <div className="bg-[#0f111a] border border-slate-800 w-full max-w-2xl rounded-3xl shadow-2xl flex flex-col overflow-hidden">
        <div className="p-6 border-b border-slate-800 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <Activity className="text-amber-500 w-6 h-6" />
            <h3 className="text-xl font-bold text-white tracking-tight">{t.stockGraph}</h3>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-slate-800 rounded-full transition-colors">
            <X className="w-6 h-6 text-slate-400" />
          </button>
        </div>

        <div className="p-8 grid grid-cols-1 md:grid-cols-2 gap-6">
          {rates.map((item, idx) => {
            const max = Math.max(...item.data);
            const min = Math.min(...item.data);
            const range = max - min || 1;
            const points = item.data.map((val, i) => {
              const x = (i * 100) / (item.data.length - 1);
              const y = 35 - ((val - min) / range) * 30; // pad top and bottom
              return `${x} ${y}`;
            });
            const pathData = `M ${points.join(' L ')}`;
            const areaData = `M 0 40 L ${points.join(' L ')} L 100 40 Z`;

            return (
            <div key={idx} className="p-5 rounded-2xl bg-[#070809] border border-slate-800 hover:border-slate-700 transition-all flex flex-col">
              <div className="flex justify-between items-start mb-2">
                <div>
                  <p className="text-[10px] text-slate-500 uppercase font-bold tracking-widest">{item.name}</p>
                  <p className="text-xl font-bold text-white mt-1">{item.rate}</p>
                </div>
                <div className={`flex items-center gap-1 text-[10px] font-bold px-2 py-1 rounded-full ${item.trend.startsWith('+') ? 'bg-emerald-500/10 text-emerald-500' : 'bg-red-500/10 text-red-500'}`}>
                  <TrendingUp className="w-3 h-3" />
                  {item.trend}
                </div>
              </div>

              {/* Simple SVG Sparkline */}
              <div className="h-16 w-full mt-2">
                <svg viewBox="0 0 100 40" className="w-full h-full overflow-visible">
                  <path
                    d={pathData}
                    fill="none"
                    stroke={item.color}
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="drop-shadow-[0_0_8px_rgba(245,158,11,0.3)]"
                  />
                  {/* Gradient Area Below */}
                  <path
                    d={areaData}
                    fill={`url(#grad-${idx})`}
                    opacity="0.1"
                  />
                  <defs>
                    <linearGradient id={`grad-${idx}`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={item.color} />
                      <stop offset="100%" stopColor="transparent" />
                    </linearGradient>
                  </defs>
                </svg>
              </div>
            </div>
          )})}
        </div>
      </div>
    </div>
  );
}
