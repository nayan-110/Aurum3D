import React from 'react';
import { Settings as SettingsIcon, X, Moon, Sun, Globe } from 'lucide-react';

export default function Settings({ isOpen, onClose, t, language, setLanguage, isDarkMode, setIsDarkMode }) {
  if (!isOpen) return null;

  const languages = [
    { id: 'english', name: 'English' },
    { id: 'hindi', name: 'हिन्दी (Hindi)' },
    { id: 'bengali', name: 'বাংলা (Bengali)' },
    { id: 'marathi', name: 'मराठी (Marathi)' },
    { id: 'telugu', name: 'తెలుగు (Telugu)' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/60 backdrop-blur-md animate-in fade-in duration-300">
      <div className="bg-[#0f111a] border border-slate-800 w-full max-w-md rounded-3xl shadow-2xl flex flex-col overflow-hidden">
        <div className="p-6 border-b border-slate-800 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <SettingsIcon className="text-amber-500 w-6 h-6" />
            <h3 className="text-xl font-bold text-white tracking-tight">{t.settings}</h3>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-slate-800 rounded-full transition-colors">
            <X className="w-6 h-6 text-slate-400" />
          </button>
        </div>

        <div className="p-8 space-y-8">
          {/* Theme Toggle */}
          <div className="space-y-4">
            <label className="text-xs font-bold text-slate-500 uppercase tracking-[0.2em]">{isDarkMode ? t.darkMode : t.lightMode}</label>
            <div className="flex p-1 bg-[#070809] border border-slate-800 rounded-2xl">
              <button
                onClick={() => setIsDarkMode(false)}
                className={`flex-1 flex items-center justify-center gap-3 py-3 rounded-xl transition-all ${!isDarkMode ? 'bg-amber-500 text-[#1a0f00] font-bold shadow-lg' : 'text-slate-500 hover:text-slate-300'}`}
              >
                <Sun className="w-5 h-5" />
                <span>{t.lightMode}</span>
              </button>
              <button
                onClick={() => setIsDarkMode(true)}
                className={`flex-1 flex items-center justify-center gap-3 py-3 rounded-xl transition-all ${isDarkMode ? 'bg-amber-500 text-[#1a0f00] font-bold shadow-lg' : 'text-slate-500 hover:text-slate-300'}`}
              >
                <Moon className="w-5 h-5" />
                <span>{t.darkMode}</span>
              </button>
            </div>
          </div>

          {/* Language Selection */}
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-amber-500/50" />
              <label className="text-xs font-bold text-slate-500 uppercase tracking-[0.2em]">{t.language}</label>
            </div>
            <div className="grid grid-cols-1 gap-2">
              {languages.map((lang) => (
                <button
                  key={lang.id}
                  onClick={() => setLanguage(lang.id)}
                  className={`flex items-center justify-between px-5 py-4 rounded-2xl border transition-all ${language === lang.id ? 'bg-amber-500/10 border-amber-500/50 text-amber-500 font-bold' : 'bg-[#070809] border-slate-800 text-slate-400 hover:border-slate-700 hover:text-slate-200'}`}
                >
                  <span>{lang.name}</span>
                  {language === lang.id && <div className="w-2 h-2 rounded-full bg-amber-500 shadow-[0_0_8px_#f59e0b]" />}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="p-6 bg-[#070809] border-t border-slate-800 text-center">
          <p className="text-[10px] text-slate-600 font-bold uppercase tracking-widest leading-relaxed">
            Aurum 3D v2.0.0<br />Handcrafted for Jewelry Designers
          </p>
        </div>
      </div>
    </div>
  );
}
