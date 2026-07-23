import React, { useState } from 'react';
import { Calculator, Sparkles, X } from 'lucide-react';

export default function BudgetCalculator({ isOpen, onClose, t, budget, onBudgetChange, onApplySuggestion }) {
  const [suggestion, setSuggestion] = useState(null);

  if (!isOpen) return null;

  const handleSuggest = () => {
    const b = budget;
    if (!b || b <= 0) return;

    let metal, gemstone, reasoning;

    if (b < 30000) {
      metal = "Silver";
      gemstone = "Amethyst / No Gemstone";
      reasoning = "Silver is affordable and elegant for this range.";
    } else if (b < 80000) {
      metal = "14K Gold / Rose Gold";
      gemstone = "Small Diamonds / Lab-grown Sapphire";
      reasoning = "Gold provides luxury while keeping costs manageable.";
    } else if (b < 200000) {
      metal = "18K Yellow Gold / White Gold";
      gemstone = "Mid-range Diamonds (0.5ct - 1ct)";
      reasoning = "Premium gold and high-quality diamonds fit perfectly here.";
    } else {
      metal = "Platinum / 22K Gold";
      gemstone = "VVS1 Premium Diamonds / Rare Gemstones";
      reasoning = "Top-tier materials for a truly heirloom piece.";
    }

    setSuggestion({ metal, gemstone, reasoning });
  };

  const handleApply = () => {
    if (!suggestion) return
    if (onApplySuggestion) onApplySuggestion(suggestion)
    onClose?.()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/60 backdrop-blur-md animate-in fade-in duration-300">
      <div className="bg-[#0f111a] border border-slate-800 w-full max-w-md rounded-3xl shadow-2xl flex flex-col overflow-hidden">
        <div className="p-6 border-b border-slate-800 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <Calculator className="text-amber-500 w-6 h-6" />
            <h3 className="text-xl font-bold text-white tracking-tight">{t.budgetCalculator}</h3>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-slate-800 rounded-full transition-colors">
            <X className="w-6 h-6 text-slate-400" />
          </button>
        </div>

        <div className="p-8 space-y-6">
          <div className="space-y-2">
            <label className="text-sm font-medium text-slate-400 uppercase tracking-wider">{t.enterBudget}</label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 font-bold">₹</span>
              <input
                type="number"
                value={budget || ''}
                onChange={(e) => onBudgetChange(parseFloat(e.target.value) || 0)}
                className="w-full pl-8 pr-4 py-3 bg-[#070809] border border-slate-800 rounded-xl text-white focus:border-amber-500/50 focus:ring-1 focus:ring-amber-500/50 transition-all outline-none"
                placeholder="e.g. 50000"
              />
            </div>
          </div>

          <button
            onClick={handleSuggest}
            className="w-full py-3 bg-gradient-to-r from-amber-600 to-amber-400 hover:from-amber-500 hover:to-amber-300 text-[#1a0f00] font-bold rounded-xl transition-all active:scale-95 shadow-lg shadow-amber-500/20"
          >
            {t.suggest}
          </button>

          {suggestion && (
            <div className="mt-6 p-5 rounded-2xl bg-amber-500/5 border border-amber-500/20 animate-in slide-in-from-bottom-2 duration-500">
              <div className="flex items-center gap-2 mb-3 text-amber-500">
                <Sparkles className="w-4 h-4" />
                <span className="text-xs font-bold uppercase tracking-widest">{t.suggestedMaterials}</span>
              </div>
              <div className="space-y-4">
                <div>
                  <p className="text-[10px] text-slate-500 uppercase font-bold">{t.metalType}</p>
                  <p className="text-slate-200 font-medium">{suggestion.metal}</p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-500 uppercase font-bold">{t.diamond}</p>
                  <p className="text-slate-200 font-medium">{suggestion.gemstone}</p>
                </div>
                <div className="pt-2 border-t border-slate-800/50">
                  <p className="text-xs italic text-slate-400 leading-relaxed">
                    "{suggestion.reasoning}"
                  </p>
                </div>
              </div>

              <button
                onClick={handleApply}
                className="mt-5 w-full py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl transition-all active:scale-95 shadow-lg hover:shadow-indigo-500/25"
              >
                Apply to Model
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
