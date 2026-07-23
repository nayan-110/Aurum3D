// App.jsx - Force HMR rebuild
import React, { useEffect, useMemo, useState, useRef } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Upload, AlertCircle, Loader, Sliders, Download, History, X, Box, Sparkles, TrendingUp, Calculator, Settings as SettingsIcon, Camera } from 'lucide-react'
import JewelryViewer from './components/JewelryViewer'
import BudgetCalculator from './components/BudgetCalculator'
import StockGraph from './components/StockGraph'
import Settings from './components/Settings'
// (Removed) Invoice PDF feature
import { translations } from './translations'

class ViewerErrorBoundary extends React.Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, message: '' }
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, message: error?.message || '3D viewer failed to load.' }
  }
  componentDidCatch() {}
  render() {
    if (this.state.hasError) {
      return (
        <div className="absolute inset-0 flex items-center justify-center p-10">
          <div className="max-w-md w-full rounded-2xl border border-red-500/30 bg-red-500/10 p-5 text-red-300">
            <p className="font-bold">Could not load this 3D model.</p>
            <p className="mt-2 text-sm text-red-200/80">{this.state.message}</p>
            <button
              className="mt-4 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-sm transition-all active:scale-95"
              onClick={() => this.setState({ hasError: false, message: '' })}
            >
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

export default function App() {
  const navigate = useNavigate()
  const { category = 'ring' } = useParams()
  
  const capCategory = category.charAt(0).toUpperCase() + category.slice(1)
  
  const [modelUrl, setModelUrl] = useState(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState(null)
  const [infoMessage, setInfoMessage] = useState(null)
  const [isDarkMode, setIsDarkMode] = useState(true)
  const [user, setUser] = useState(null)
  const [language, setLanguage] = useState('english')
  const [activeModal, setActiveModal] = useState(null) // 'stock', 'budget', 'settings'
  const [budget, setBudget] = useState(0)

  const t = translations[language]

  // If someone opens a shared link, auto-load the model + settings.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const sharedModel = params.get('model')
    const sharedMetal = params.get('metal')
    const sharedPolish = params.get('polish')
    const sharedLighting = params.get('lighting')

    if (sharedModel) setModelUrl(sharedModel)
    if (sharedMetal) setMetalType(sharedMetal)
    if (sharedPolish && !Number.isNaN(parseFloat(sharedPolish))) setPolish(parseFloat(sharedPolish))
    if (sharedLighting) setLightingMode(sharedLighting)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleLogout = () => {
    localStorage.removeItem('auth_token')
    localStorage.removeItem('user')
    navigate('/')
  }

  // Customization States
  const [metalType, setMetalType] = useState('Yellow Gold')
  const [polish, setPolish] = useState(0.15)
  const [glowIntensity, setGlowIntensity] = useState(0)
  const [lightingMode, setLightingMode] = useState('Studio')
  const [activeSmartFilter, setActiveSmartFilter] = useState(null)
  const [sortOrder, setSortOrder] = useState('newest') // 'newest' or 'oldest'

  // Smart Filter presets
  const smartFilterPresets = {
    Premium:       { metalType: 'Platinum',    glowIntensity: 0.6,  polish: 0.05 },
    Vintage:       { metalType: 'Rose Gold',   glowIntensity: 0.2,  polish: 0.55 },
    'Budget Friendly': { metalType: 'Silver', glowIntensity: 0.0,  polish: 0.3  },
  }

  const applySmartFilter = (filterName) => {
    const preset = smartFilterPresets[filterName]
    if (!preset) return
    setActiveSmartFilter(filterName)
    setMetalType(preset.metalType)
    setGlowIntensity(preset.glowIntensity)
    setPolish(preset.polish)
  }
  
  const [detectedComponents, setDetectedComponents] = useState([]) // 2D-inferred components from backend

  // Pricing Logic
  const getBaseWeight = () => {
    switch (category) {
      case 'necklace': return 15.5; // grams
      case 'bangle':   return 22.0; 
      case 'earring':  return 4.5;
      case 'ring':
      default:         return 6.0;
    }
  }

  const getWeightMultiplier = (metal) => {
    switch (metal) {
      case 'Platinum': return 1.33; // Platinum is denser
      case 'Silver':   return 0.55; // Silver is lighter
      default:         return 1.0;  // Golds
    }
  }
  
  const estimatedWeight = getBaseWeight() * getWeightMultiplier(metalType);

  const getRatePerGram = (metal) => {
    switch (metal) {
      case 'Platinum':    return 4500;
      case 'Silver':      return 95;
      case 'Yellow Gold': return 6500;
      case 'White Gold':  return 6800;
      case 'Rose Gold':   return 6600;
      default:            return 6500;
    }
  }

  const getPurity = (metal) => {
    switch(metal) {
      case 'Platinum': return '950 Pt';
      case 'Silver': return '925 Sterling';
      default: return '18K Solid';
    }
  }

  const calculatePrice = () => {
    const metalCost = estimatedWeight * getRatePerGram(metalType);
    const makingCharges = metalCost * 0.18; // 18% making charges
    
    let price = metalCost + makingCharges

    // Add default single stone cost if applicable (simplified for unsegmented rings)
    if (category === 'ring' || category === 'necklace' || category === 'earring') {
       price += 35000 // default diamond setting estimation
    }
    
    return Math.round(price)
  }

  const totalPrice = calculatePrice()

  // Designer-focused breakdown (no taxes / no making charges line items)
  const metalRate = getRatePerGram(metalType)
  const metalCostOnly = Math.round(estimatedWeight * metalRate)
  const finishLabel = polish <= 0.1 ? 'Mirror' : polish <= 0.3 ? 'Polished' : polish <= 0.6 ? 'Satin' : 'Matte'
  const finishMultiplier = polish <= 0.1 ? 1.15 : polish <= 0.3 ? 1.1 : polish <= 0.6 ? 1.05 : 1.0
  const finishingBudget = Math.round(metalCostOnly * (finishMultiplier - 1))

  // Design complexity budget: a planning buffer for iteration/detailing (not buyer pricing)
  const complexityFactor = category === 'necklace' ? 0.22 : category === 'bangle' ? 0.18 : category === 'earring' ? 0.16 : 0.14
  const complexityBudget = Math.round(metalCostOnly * complexityFactor)

  // Placeholder allocation for stones/setting work (designer budgeting, not retail)
  const stoneAllocation = (category === 'ring' || category === 'necklace' || category === 'earring') ? 35000 : 0

  const designerEstimate = metalCostOnly + finishingBudget + complexityBudget + stoneAllocation

  const [isDragging, setIsDragging] = useState(false)
  const [showHistory, setShowHistory] = useState(false)
  const [historyModels, setHistoryModels] = useState([])
  const [isFetchingHistory, setIsFetchingHistory] = useState(false)
  const [lastInputImageUrl, setLastInputImageUrl] = useState(null) // dataURL for PDF
  const [designReport, setDesignReport] = useState(null)
  const [reportOpen, setReportOpen] = useState(false)
  const [reportLoading, setReportLoading] = useState(false)

  const fetchHistory = async () => {
    setIsFetchingHistory(true)
    setShowHistory(true) // open immediately so user sees loading state
    try {
      const response = await fetch('http://localhost:8000/models')
      const data = await response.json()
      if (data.models) {
        // Show all designs (more beginner-friendly + avoids "empty" confusion)
        setHistoryModels(data.models)
      }
    } catch (err) {
      console.error("Failed to fetch history:", err)
      setError('Recent Designs could not load. Make sure the backend is running on port 8000.')
    } finally {
      setIsFetchingHistory(false)
    }
  }

  const selectHistoryModel = (model) => {
    if (!model?.glb_url) {
      setError('This saved design is missing a 3D model URL.')
      return
    }
    // Cache-bust so the viewer always reloads
    setModelUrl(`${model.glb_url}?v=${Date.now()}`)
    setShowHistory(false)
    setError(null)

    const comps = Array.isArray(model?.components) ? model.components : []
    setDetectedComponents(comps)

    // Restore material defaults from stored metadata if available
    if (comps.length) {
      const detectedMetal = comps.find(c => c.type === 'metal')?.detectedMaterial
      if (detectedMetal) setMetalType(detectedMetal)
    }
  }

  const fileInputRef = useRef(null)

  const generateFromFile = async (file) => {
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setError('Please upload an image file (JPG or PNG).')
      return
    }

    setIsLoading(true)
    setError(null)
    setInfoMessage(null)
    
    const formData = new FormData()
    formData.append('file', file)
    
    // Send category to backend for storage prefixing
    try {
      const response = await fetch(`http://localhost:8000/generate?category=${category}`, {
        method: 'POST',
        body: formData,
      })
      const data = await response.json()
      
      if (!response.ok || !data) throw new Error(data?.error || data?.detail || 'Server returned an invalid response. Please try again.')
      if (data.error) throw new Error(data.error)
      if (data.model_url) setModelUrl(data.model_url)

      // Backend now returns 2D component inference to pre-populate materials.
      const comps = Array.isArray(data.components) ? data.components : []
      setDetectedComponents(comps)
      const detectedMetal = comps.find(c => c.type === 'metal')?.detectedMaterial
      if (detectedMetal) setMetalType(detectedMetal)

      // Save the 2D input image for PDF invoice (best-effort)
      try {
        const reader = new FileReader()
        reader.onload = () => setLastInputImageUrl(reader.result)
        reader.readAsDataURL(file)
      } catch {}
      
      if (data.message) {
          setInfoMessage(`AI Engine Optimized: ${data.message}`)
          setTimeout(() => setInfoMessage(null), 8000)
      }
      
    } catch (err) {
      setError(err.message || 'Failed to generate 3D model.')
    } finally {
      setIsLoading(false)
    }
  }

  const processFile = (file) => {
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setError('Please upload an image file (JPG or PNG).')
      return
    }
    generateFromFile(file)
  }

  const handleUpload = (e) => processFile(e.target.files[0])

  const handleDrop = (e) => {
    e.preventDefault()
    setIsDragging(false)
    const file = e.dataTransfer.files[0]
    processFile(file)
  }

  const handleDragOver = (e) => {
    e.preventDefault()
    setIsDragging(true)
  }

  const handleDragLeave = () => setIsDragging(false)

  const theme = {
    bg: isDarkMode ? 'bg-[#0a0c14]' : 'bg-gray-50',
    text: isDarkMode ? 'text-slate-100' : 'text-gray-900',
    header: isDarkMode ? 'bg-[#0f111a] border-[#1e2030]' : 'bg-white border-gray-200',
    sidebar: isDarkMode ? 'bg-[#0d0f1c]/90 border-[#1e2030]' : 'bg-gray-100/90 border-gray-300',
    sectionBg: isDarkMode ? 'from-[#0a0c14] via-[#0c0e18] to-[#070809]' : 'from-gray-50 via-gray-100 to-gray-200',
  }

  // Removed component-level editing / selection

  const normalizeSuggestedMetal = (raw) => {
    if (!raw) return null
    const s = String(raw)
    if (s.includes('Silver')) return 'Silver'
    if (s.includes('Platinum')) return 'Platinum'
    if (s.toLowerCase().includes('rose')) return 'Rose Gold'
    if (s.toLowerCase().includes('white')) return 'White Gold'
    if (s.toLowerCase().includes('yellow')) return 'Yellow Gold'
    // default to a safe metal we support
    return 'Yellow Gold'
  }

  const normalizeSuggestedGem = (raw) => {
    if (!raw) return 'Diamond'
    const s = String(raw).toLowerCase()
    if (s.includes('ruby')) return 'Ruby'
    if (s.includes('emerald')) return 'Emerald'
    if (s.includes('sapphire')) return 'Sapphire'
    if (s.includes('amethyst')) return 'Amethyst'
    if (s.includes('diamond')) return 'Diamond'
    return 'Diamond'
  }

  const applyBudgetSuggestion = (suggestion) => {
    const metal = normalizeSuggestedMetal(suggestion?.metal)
    const gem = normalizeSuggestedGem(suggestion?.gemstone)

    if (metal) setMetalType(metal)

    // Apply to all known gemstone components (from 3D mesh split). If none yet,
    // fall back to 2D-detected component IDs.
    const gemIds =
      (components?.filter(c => c.type === 'gemstone').map(c => c.id) || []).length
        ? components.filter(c => c.type === 'gemstone').map(c => c.id)
        : (detectedComponents?.filter(c => c.type === 'gemstone').map(c => c.id) || [])

    if (gemIds.length) {
      setOverrides(prev => {
        const next = { ...prev }
        for (const id of gemIds) next[id] = { ...(next[id] || {}), material: gem }
        return next
      })
    }
  }

  const downloadSTL = async () => {
    if (!modelUrl) return
    try {
      // modelUrl format: http://localhost:8000/static/models/<file>.glb
      const filename = modelUrl.split('/').pop()
      const res = await fetch(`http://localhost:8000/export/stl/${filename}`)
      const data = await res.json()
      if (!res.ok) throw new Error(data?.detail || 'STL export failed')
      if (data?.stl_url) {
        // Start download in a beginner-friendly way
        const a = document.createElement('a')
        a.href = data.stl_url
        a.download = filename.replace('.glb', '.stl')
        document.body.appendChild(a)
        a.click()
        a.remove()
      }
    } catch (e) {
      setError(e?.message || 'Could not export STL')
    }
  }

  const getModelFilename = () => {
    if (!modelUrl) return null
    const clean = modelUrl.split('?')[0]
    return clean.split('/').pop()
  }

  const openDesignReport = async () => {
    const filename = getModelFilename()
    if (!filename) {
      setError('Load a 3D model first.')
      return
    }
    setReportOpen(true)
    setReportLoading(true)
    try {
      const res = await fetch(`http://localhost:8000/quality/report/${encodeURIComponent(filename)}`)
      const data = await res.json()
      if (!res.ok) throw new Error(data?.detail || 'Design report failed')
      setDesignReport(data)
    } catch (e) {
      setError(e?.message || 'Design report failed')
    } finally {
      setReportLoading(false)
    }
  }

  const shareLink = async () => {
    if (!modelUrl) {
      setError('Load a 3D model first.')
      return
    }
    const url = new URL(window.location.href)
    url.searchParams.set('model', modelUrl.split('?')[0])
    url.searchParams.set('metal', metalType)
    url.searchParams.set('polish', String(polish))
    url.searchParams.set('lighting', lightingMode)
    try {
      await navigator.clipboard.writeText(url.toString())
      setInfoMessage('Share link copied to clipboard.')
      setTimeout(() => setInfoMessage(null), 4000)
    } catch {
      setInfoMessage('Could not copy automatically. Link is in address bar now.')
      window.history.replaceState({}, '', url.toString())
      setTimeout(() => setInfoMessage(null), 6000)
    }
  }

  // (Removed) Invoice PDF helpers

  // (Removed) Improve Parts / resplit feature

  return (
    <div className={`flex flex-col h-screen ${theme.bg} ${theme.text} overflow-hidden font-sans transition-colors duration-300`}>
      {/* Top Navigation / Upload Bar */}
      <header className={`flex justify-between items-center px-6 py-4 ${theme.header} border-b shadow-md z-20`}>
        <div className="flex items-center gap-3 cursor-pointer group" onClick={() => navigate('/')}>
          <div className="flex flex-col">
            <div className="flex items-center">
              <span style={{
                fontFamily: "'Cormorant Garamond', serif",
                fontSize: '1.8rem',
                fontWeight: '800',
                letterSpacing: '0.1em',
                background: 'linear-gradient(135deg, #f59e0b, #fde68a, #d97706)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                lineHeight: 1,
                fontVariantNumeric: 'lining-nums',
              }}>
                {t.aurum} {t.threeD}
              </span>
            </div>
            <span className="text-[8px] uppercase tracking-[0.3em] text-slate-500 font-bold">Jewelry Studio</span>
          </div>
        </div>
        
        <div className="flex items-center bg-slate-900/40 p-1.5 rounded-2xl border border-slate-800/50 backdrop-blur-sm gap-2">
          {/* Stock Graph */}
          <button 
            onClick={() => setActiveModal('stock')}
            className={`flex items-center gap-2 px-4 py-2 hover:bg-slate-800/80 rounded-xl font-bold text-xs transition-all active:scale-95 group border border-transparent hover:border-slate-700 ${isDarkMode ? 'text-slate-300' : 'text-slate-200'}`}
          >
            <TrendingUp className="w-4 h-4 text-amber-500 group-hover:animate-pulse" />
            <span className="hidden sm:inline">{t.stockGraph}</span>
          </button>

          <div className="w-px h-6 bg-slate-800 mx-1" />

          {/* Recent Designs */}
          <button 
            onClick={fetchHistory}
            disabled={isFetchingHistory}
            className={`flex items-center gap-2 px-4 py-2 hover:bg-slate-800/80 rounded-xl font-bold text-xs transition-all active:scale-95 group border border-transparent hover:border-slate-700 ${isDarkMode ? 'text-slate-300' : 'text-slate-200'}`}
          >
            {isFetchingHistory ? <Loader className="w-4 h-4 animate-spin" /> : <History className="w-4 h-4 text-amber-500" />}
            <span className="hidden sm:inline">{t.recentDesigns}</span>
          </button>

          <div className="w-px h-6 bg-slate-800 mx-1" />

          {/* Upload Jewelry */}
          <input 
            type="file" 
            accept="image/jpeg, image/png, image/jpg" 
            className="hidden" 
            ref={fileInputRef}
            onChange={handleUpload}
          />
          <button 
            onClick={() => fileInputRef.current?.click()}
            disabled={isLoading}
            className="relative flex items-center gap-2 px-6 py-2 bg-gradient-to-r from-amber-600 to-amber-400 text-[#1a0f00] font-bold text-xs rounded-xl transition-all active:scale-95 disabled:opacity-50 group shadow-lg shadow-amber-500/10 overflow-hidden"
          >
            <div className="absolute inset-0 bg-white/20 translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-700 skew-x-12" />
            {isLoading ? <Loader className="w-4 h-4 animate-spin relative z-10" /> : <Upload className="w-4 h-4 relative z-10" />}
            <span className="relative z-10">{isLoading ? t.generating : t.uploadJewelry}</span>
          </button>

          <div className="w-px h-6 bg-slate-800 mx-1" />

          {/* Settings Option */}
          <button 
            onClick={() => setActiveModal('settings')}
            className={`flex items-center justify-center w-10 h-10 hover:bg-slate-800/80 rounded-xl transition-all active:scale-90 border border-transparent hover:border-slate-700 ${isDarkMode ? 'text-slate-300' : 'text-slate-200'}`}
          >
            <SettingsIcon className="w-5 h-5" />
          </button>

          <div className="w-px h-6 bg-slate-800 mx-1" />

          <div className="w-px h-6 bg-slate-800 mx-1" />

          {/* Sign Out */}
          <button 
            onClick={handleLogout}
            className="flex items-center gap-2 px-4 py-2 hover:bg-red-500/10 hover:text-red-400 rounded-xl font-bold text-xs transition-all active:scale-95 group border border-transparent hover:border-red-500/20 text-slate-400"
          >
            <X className="w-4 h-4" />
            <span className="hidden sm:inline">Sign Out</span>
          </button>
        </div>
      </header>

      {/* Main Content Split View */}
      <main className="flex flex-1 overflow-hidden relative">
        
        {/* Customization Panel (Left) */}
        <aside className={`w-80 ${theme.sidebar} backdrop-blur-xl border-r flex flex-col p-6 overflow-y-auto no-scrollbar shadow-2xl z-10 shrink-0 transition-colors duration-300`}>
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-2">
              <Sliders className={`w-5 h-5 ${isDarkMode ? 'text-indigo-400' : 'text-indigo-600'}`} />
              <h2 className={`text-lg font-bold ${isDarkMode ? 'text-slate-200' : 'text-gray-900'}`}>{t.customization}</h2>
            </div>
            <span className="px-2 py-1 rounded-md bg-amber-500/10 border border-amber-500/20 text-amber-600 text-[9px] font-black uppercase tracking-wider">
              {category}
            </span>
          </div>

          {/* Budget Calculator Trigger */}
          <button 
            onClick={() => setActiveModal('budget')}
            className={`mb-8 w-full flex items-center justify-between p-4 rounded-2xl bg-gradient-to-br from-indigo-600/20 to-indigo-900/10 border ${isDarkMode ? 'border-indigo-500/20' : 'border-indigo-300'} hover:border-indigo-500/40 transition-all group active:scale-95 shadow-lg shadow-indigo-500/5`}
          >
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-indigo-500/20 flex items-center justify-center group-hover:bg-indigo-500/30 transition-colors">
                <Calculator className={`w-4 h-4 ${isDarkMode ? 'text-indigo-400' : 'text-indigo-600'}`} />
              </div>
              <span className={`text-xs font-black uppercase tracking-widest ${isDarkMode ? 'text-slate-300' : 'text-gray-900'}`}>{t.budgetCalculator}</span>
            </div>
            <Sparkles className={`w-4 h-4 ${isDarkMode ? 'text-indigo-400' : 'text-indigo-700'} group-hover:animate-pulse`} />
          </button>

          <div className="space-y-6">
            {/* ── Smart Filters ── */}
            <div className="space-y-3">
              <label className={`text-sm font-bold uppercase tracking-wider ${isDarkMode ? 'text-slate-400' : 'text-gray-900'}`}>Smart Filters</label>
              <div className="grid grid-cols-3 gap-2">
                {Object.keys(smartFilterPresets).map(filterName => (
                  <button
                    key={filterName}
                    onClick={() => applySmartFilter(filterName)}
                    className={`px-2 py-2 text-[10px] font-bold rounded-lg transition-all duration-300 border overflow-hidden ${
                      activeSmartFilter === filterName
                      ? 'border-amber-500/60 text-amber-500 bg-amber-500/10 shadow-[0_0_10px_rgba(245,158,11,0.2)]'
                      : `${isDarkMode ? 'bg-[#0c0e18] border-[#2a2d3e] text-slate-400' : 'bg-white border-gray-400 text-gray-900'} hover:border-amber-500/40 hover:text-amber-500 active:scale-95`
                    }`}
                  >
                    {filterName === 'Premium' ? '✨' : filterName === 'Vintage' ? '🕰️' : '💰'} {filterName}
                  </button>
                ))}
              </div>
            </div>

            {/* Metal Type */}
            <div className="space-y-3">
              <label className={`text-sm font-bold uppercase tracking-wider ${isDarkMode ? 'text-slate-400' : 'text-gray-900'}`}>{t.metalType}</label>
              <div className="grid grid-cols-2 gap-2">
                {['Yellow Gold', 'White Gold', 'Rose Gold', 'Platinum', 'Silver'].map(type => (
                  <button 
                    key={type}
                    onClick={() => { setMetalType(type); setActiveSmartFilter(null) }}
                    className={`relative group px-3 py-2 text-xs font-bold rounded-md transition-all duration-300 border overflow-hidden ${
                      metalType === type 
                      ? 'border-amber-500/60 text-amber-600 shadow-[0_0_14px_rgba(245,158,11,0.3)]' 
                      : `${isDarkMode ? 'bg-[#0c0e18] border-[#2a2d3e] text-slate-400' : 'bg-white border-gray-400 text-gray-900'} hover:border-amber-500/40 hover:text-amber-600 active:scale-95`
                    }`}
                    style={{
                      background: metalType === type
                        ? 'linear-gradient(135deg, rgba(245,158,11,0.15), rgba(251,191,36,0.08))'
                        : undefined
                    }}
                  >
                    {/* shimmer on hover */}
                    <span className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-500 bg-gradient-to-r from-transparent via-amber-300/10 to-transparent skew-x-12 pointer-events-none" />
                    <span className="relative z-10">{type}</span>
                  </button>
                ))}
              </div>
            </div>



            {/* Surface Polish */}
            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <label className={`text-sm font-bold uppercase tracking-wider ${isDarkMode ? 'text-slate-400' : 'text-gray-900'}`}>{t.surfacePolish}</label>
                <span className={`text-xs px-2 py-1 rounded font-bold ${isDarkMode ? 'text-slate-300 bg-[#070809]' : 'text-gray-900 bg-gray-300'}`}>
                  {polish <= 0.1 ? t.mirror : polish <= 0.3 ? t.polished : polish <= 0.6 ? t.satin : t.matte}
                </span>
              </div>
              <input
                type="range" min="0" max="1" step="0.05"
                value={polish} onChange={e => setPolish(parseFloat(e.target.value))}
                className="w-full accent-amber-500 h-1.5 bg-gray-400 rounded-lg cursor-pointer appearance-none"
              />
              <div className={`flex justify-between text-[10px] font-bold ${isDarkMode ? 'text-slate-500' : 'text-gray-700'}`}>
                <span>{t.mirror}</span><span>{t.satin}</span><span>{t.matte}</span>
              </div>
            </div>

            {/* Glow Intensity */}
            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <label className={`text-sm font-bold uppercase tracking-wider ${isDarkMode ? 'text-slate-400' : 'text-gray-900'}`}>{t.metalGlow}</label>
                <span className={`text-xs px-2 py-1 rounded font-bold ${isDarkMode ? 'text-slate-300 bg-[#070809]' : 'text-gray-900 bg-gray-300'}`}>
                  {glowIntensity === 0 ? t.off : glowIntensity <= 0.3 ? t.subtle : glowIntensity <= 0.7 ? t.warm : t.radiant}
                </span>
              </div>
              <input
                type="range" min="0" max="1" step="0.05"
                value={glowIntensity} onChange={e => setGlowIntensity(parseFloat(e.target.value))}
                className="w-full accent-amber-500 h-1.5 bg-gray-400 rounded-lg cursor-pointer appearance-none"
              />
              <div className={`flex justify-between text-[10px] font-bold ${isDarkMode ? 'text-slate-500' : 'text-gray-700'}`}>
                <span>{t.off}</span><span>{t.warm}</span><span>{t.radiant}</span>
              </div>
            </div>

            {/* Lighting Mode */}
            <div className={`space-y-4 pt-4 border-t ${isDarkMode ? 'border-slate-700/50' : 'border-gray-200'}`}>
              <div className="flex items-center justify-between">
                <label className={`text-sm font-bold uppercase tracking-wider ${isDarkMode ? 'text-slate-400' : 'text-gray-900'}`}>{t.lightingMode}</label>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {['Studio', 'Realistic', 'Lightning'].map(mode => (
                  <button 
                    key={mode}
                    onClick={() => setLightingMode(mode)}
                    className={`px-3 py-2 text-xs font-bold rounded-lg transition-all border ${
                      lightingMode === mode 
                      ? (mode === 'Lightning' ? 'border-white/60 bg-white/10 text-white shadow-[0_0_10px_rgba(255,255,255,0.15)]' : 'border-indigo-500/60 bg-indigo-500/10 text-indigo-400 shadow-[0_0_10px_rgba(99,102,241,0.2)]')
                      : `${isDarkMode ? 'border-slate-800 text-slate-400 hover:border-slate-600' : 'border-gray-300 text-gray-600 hover:border-gray-400'}`
                    }`}
                  >
                    {mode === 'Studio' ? t.studio : mode === 'Realistic' ? t.realistic : '⚡ Wireframe'}
                  </button>
                ))}
              </div>
            </div>

            {/* Item Details Panel */}
            <div className={`space-y-3 pt-4 border-t ${isDarkMode ? 'border-slate-700/50' : 'border-gray-200'}`}>
              <div className="flex items-center justify-between">
                <label className={`text-sm font-bold uppercase tracking-wider ${isDarkMode ? 'text-slate-400' : 'text-gray-900'}`}>Item Details</label>
              </div>
              <div className={`p-4 rounded-xl text-xs font-medium space-y-2 ${isDarkMode ? 'bg-[#0c0e18] border border-slate-800 text-slate-300' : 'bg-gray-100 border border-gray-300 text-gray-700'}`}>
                <div className="flex justify-between">
                  <span className="opacity-70">Estimated Weight</span>
                  <span className="font-bold">{estimatedWeight.toFixed(2)} g</span>
                </div>
                <div className="flex justify-between">
                  <span className="opacity-70">Metal Purity</span>
                  <span className="font-bold">{getPurity(metalType)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="opacity-70">Gemstone Style</span>
                  <span className="font-bold">Standard Mix</span>
                </div>
                <div className="flex justify-between">
                  <span className="opacity-70">Dimensions</span>
                  <span className="font-bold">Generative Scale</span>
                </div>
              </div>
            </div>

            {/* Component Inspector removed */}
            
          </div>
          
          {/* Price Section */}
          <div className="mt-auto pt-6 border-t border-slate-800/10">
            <div className="bg-gradient-to-br from-amber-500/10 to-transparent p-5 rounded-3xl border border-amber-500/20 shadow-inner">
              <p className={`text-[10px] uppercase tracking-[0.2em] mb-1 font-bold ${isDarkMode ? 'text-amber-500/70' : 'text-amber-700'}`}>
                Designer estimate (breakdown)
              </p>
              <div className="flex items-baseline gap-1">
                <span className={`text-3xl font-black tracking-tighter ${isDarkMode ? 'text-amber-400' : 'text-amber-600'}`}>₹{designerEstimate.toLocaleString('en-IN')}</span>
                <span className={`text-[10px] ${isDarkMode ? 'text-slate-500' : 'text-gray-600'}`}>materials + planning</span>
              </div>

              {/* Breakdown */}
              <div className={`mt-4 p-4 rounded-2xl border ${isDarkMode ? 'border-slate-800 bg-[#070809]' : 'border-gray-300 bg-white'} text-xs`}>
                <div className="flex justify-between">
                  <span className="opacity-70">Metal material ({estimatedWeight.toFixed(2)} g × ₹{metalRate.toLocaleString('en-IN')}/g)</span>
                  <span className="font-bold">₹{metalCostOnly.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between mt-2">
                  <span className="opacity-70">Finish spec ({finishLabel})</span>
                  <span className="font-bold">₹{finishingBudget.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between mt-2">
                  <span className="opacity-70">Design complexity buffer</span>
                  <span className="font-bold">₹{complexityBudget.toLocaleString('en-IN')}</span>
                </div>
                {stoneAllocation > 0 && (
                  <div className="flex justify-between mt-2">
                    <span className="opacity-70">Stone / setting allocation (placeholder)</span>
                    <span className="font-bold">₹{stoneAllocation.toLocaleString('en-IN')}</span>
                  </div>
                )}
                <div className={`mt-3 pt-3 border-t ${isDarkMode ? 'border-slate-800' : 'border-gray-200'} flex justify-between`}>
                  <span className="opacity-70 font-bold">Total</span>
                  <span className="font-black">₹{designerEstimate.toLocaleString('en-IN')}</span>
                </div>
                <p className={`mt-2 text-[10px] ${isDarkMode ? 'text-slate-500' : 'text-gray-600'}`}>
                  Note: This is a designer budgeting estimate (materials + finish + complexity). It is not a retail quote.
                </p>
              </div>

              <div className={`mt-4 w-full h-1 rounded-full overflow-hidden ${isDarkMode ? 'bg-slate-800' : 'bg-gray-300'}`}>
                <div 
                  className="h-full bg-amber-500 transition-all duration-500 ease-out"
                  style={{ width: `${(designerEstimate / 120000) * 100}%` }}
                />
              </div>
            </div>
          </div>
        </aside>

        {/* 3D Viewer Area (Right) */}
        <section className={`flex-1 flex flex-col bg-gradient-to-b ${theme.sectionBg} relative transition-colors duration-300`}>
          
          {error && (
          <div className="fixed top-20 right-4 animate-in fade-in slide-in-from-top-4 duration-300 z-50">
            <div className="bg-red-500/10 border border-red-500/50 text-red-400 p-4 rounded-xl shadow-2xl backdrop-blur-md flex items-center gap-3">
              <AlertCircle className="w-5 h-5" />
              <p className="font-medium">{error}</p>
              <button onClick={() => setError(null)} className="ml-2 hover:text-white transition-colors">
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {infoMessage && (
          <div className="fixed top-20 right-4 animate-in fade-in slide-in-from-top-4 duration-300 z-50">
            <div className="bg-amber-500/10 border border-amber-500/50 text-amber-400 p-4 rounded-xl shadow-2xl backdrop-blur-md flex items-center gap-3">
              <Sparkles className="w-5 h-5 animate-pulse" />
              <p className="font-medium text-amber-200">{infoMessage}</p>
              <button onClick={() => setInfoMessage(null)} className="ml-2 hover:text-white transition-colors">
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        <div className="flex-1 flex overflow-hidden">
          {!modelUrl && !isLoading && (
            <div
              className={`absolute inset-0 flex flex-col items-center justify-center pointer-events-auto cursor-pointer transition-all duration-200
                ${isDragging ? 'bg-indigo-500/10' : ''}`}
              onClick={() => fileInputRef.current?.click()}
              onDrop={handleDrop}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
            >
              <div
                className={`group w-40 h-40 mb-6 rounded-3xl border-2 border-dashed flex flex-col items-center justify-center transition-all duration-300 ${
                  isDragging
                    ? 'border-amber-400 bg-amber-500/10 scale-105 shadow-[0_0_40px_rgba(251,191,36,0.25)]'
                    : 'bg-[#0c0e18] border-[#2a2d3e] hover:border-amber-500/60 hover:shadow-[0_0_35px_rgba(251,191,36,0.2)] hover:scale-105 hover:bg-amber-500/5'
                }`}>
                <Upload className={`w-10 h-10 mb-2 transition-all duration-300 ${ isDragging ? 'text-amber-400' : 'text-slate-500 group-hover:text-amber-400 group-hover:scale-110'}`} />
                <span className={`text-xs font-medium transition-colors duration-300 ${ isDragging ? 'text-amber-400' : 'text-slate-600 group-hover:text-amber-400'}`}>
                  {isDragging ? 'Drop it!' : 'Click or Drop'}
                </span>
              </div>
              <p className={`text-lg font-semibold ${isDarkMode ? 'text-slate-300' : 'text-gray-600'}`}>{t.uploadPrompt.replace('{category}', t[category] || category)}</p>
              <p className={`text-sm mt-2 max-w-xs text-center ${isDarkMode ? 'text-slate-500' : 'text-gray-400'}`}>
                {t.dragDrop.replace('{category}', t[category] || category)}
              </p>
            </div>
          )}

          {isLoading && (
            <div className="absolute inset-0 flex flex-col items-center justify-center z-10 bg-[#0a0c14]/80 backdrop-blur-sm">
              {/* Premium gold spinner */}
              <div className="relative w-24 h-24 mb-8">
                {/* Outer slow rotating ring */}
                <div className="absolute inset-0 rounded-full border-2 border-transparent animate-spin"
                  style={{
                    borderTopColor: '#f59e0b',
                    borderRightColor: 'rgba(245,158,11,0.3)',
                    animationDuration: '1.8s',
                  }}
                />
                {/* Middle counter-rotating ring */}
                <div className="absolute inset-2 rounded-full border-2 border-transparent animate-spin"
                  style={{
                    borderBottomColor: '#fde68a',
                    borderLeftColor: 'rgba(253,230,138,0.2)',
                    animationDuration: '1.2s',
                    animationDirection: 'reverse',
                  }}
                />
                {/* Inner glow dot */}
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="w-4 h-4 rounded-full bg-amber-400 animate-ping opacity-75"
                    style={{ animationDuration: '1.4s' }}
                  />
                </div>
                {/* Centre solid dot */}
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="w-2.5 h-2.5 rounded-full bg-amber-300 shadow-[0_0_12px_rgba(251,191,36,0.9)]" />
                </div>
              </div>

              <p className="text-base font-semibold tracking-widest uppercase animate-pulse"
                style={{ color: '#f59e0b', letterSpacing: '0.2em' }}>
                {t.crafting}
              </p>
              <p className="mt-2 text-sm text-slate-500">{t.processingTime}</p>

              {/* Shimmer bar */}
              <div className="mt-6 w-48 h-0.5 rounded-full overflow-hidden bg-[#1a1c28]">
                <div className="h-full bg-gradient-to-r from-amber-600 via-amber-300 to-amber-600 animate-[shimmerBar_1.8s_ease-in-out_infinite]" />
              </div>

              <style>{`
                @keyframes shimmerBar {
                  0%   { transform: translateX(-100%); }
                  100% { transform: translateX(200%); }
                }
              `}</style>
            </div>
          )}

          {modelUrl && (
            <div className="w-full h-full cursor-grab active:cursor-grabbing relative">
              <ViewerErrorBoundary>
              <JewelryViewer 
                  modelUrl={modelUrl}
                  metalType={metalType}
                  polish={polish}
                  ringScale={1.0}
                  glowIntensity={glowIntensity}
                  lightingMode={lightingMode}
                  detectedComponents={detectedComponents}
                />
              </ViewerErrorBoundary>

              {/* Download Button */}
              <div className="absolute bottom-6 right-6 flex gap-2 z-20">
                <a
                  href={modelUrl}
                  download="jewelry-model.glb"
                  className="flex items-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg font-medium text-sm transition-all shadow-lg hover:shadow-indigo-500/25 active:scale-95"
                >
                  <Download className="w-4 h-4" />
                  {t.downloadGLB}
                </a>
                <button
                  onClick={downloadSTL}
                  className="flex items-center gap-2 px-4 py-2.5 bg-slate-900/70 hover:bg-slate-900 text-white rounded-lg font-medium text-sm transition-all shadow-lg border border-slate-700/60 active:scale-95"
                >
                  <Download className="w-4 h-4" />
                  Download STL
                </button>
                <button
                  onClick={shareLink}
                  className="flex items-center gap-2 px-4 py-2.5 bg-slate-900/70 hover:bg-slate-900 text-white rounded-lg font-medium text-sm transition-all shadow-lg border border-slate-700/60 active:scale-95"
                  title="Copy shareable link"
                >
                  <Sparkles className="w-4 h-4" />
                  Share Link
                </button>
                <button
                  onClick={openDesignReport}
                  className="flex items-center gap-2 px-4 py-2.5 bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-200 rounded-lg font-medium text-sm transition-all shadow-lg border border-indigo-500/25 active:scale-95"
                  title="Design report"
                >
                  <Sparkles className="w-4 h-4" />
                  Design Report
                </button>
              </div>
            </div>
          )}


          {/* History Modal */}
          {showHistory && (
            <div className="absolute inset-0 z-50 flex items-center justify-center p-6 bg-black/60 backdrop-blur-md">
              <div className="bg-[#0f111a] border border-slate-800 w-full max-w-2xl max-h-[80vh] rounded-3xl shadow-2xl flex flex-col overflow-hidden">
                <div className="p-6 border-b border-slate-800 flex justify-between items-center">
                  <div className="flex items-center gap-3">
                    <History className="text-amber-500 w-6 h-6" />
                    <h3 className="text-xl font-bold text-white tracking-tight">{t.recentDesigns}</h3>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="flex items-center bg-slate-900/60 rounded-lg border border-slate-800 overflow-hidden">
                      <button
                        onClick={() => setSortOrder('newest')}
                        className={`px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider transition-all ${
                          sortOrder === 'newest' ? 'bg-amber-500/15 text-amber-400' : 'text-slate-500 hover:text-slate-300'
                        }`}
                      >Newest</button>
                      <button
                        onClick={() => setSortOrder('oldest')}
                        className={`px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider transition-all ${
                          sortOrder === 'oldest' ? 'bg-amber-500/15 text-amber-400' : 'text-slate-500 hover:text-slate-300'
                        }`}
                      >Oldest</button>
                    </div>
                    <button onClick={() => setShowHistory(false)} className="p-2 hover:bg-slate-800 rounded-full transition-colors">
                      <X className="w-6 h-6 text-slate-400" />
                    </button>
                  </div>
                </div>
                
                <div className="flex-1 overflow-y-auto p-6 scrollbar-thin scrollbar-thumb-slate-800 scrollbar-track-transparent">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {historyModels.length > 0 ? [...historyModels].sort((a, b) => {
                      const timeA = a.mtime || 0
                      const timeB = b.mtime || 0
                      return sortOrder === 'newest' ? timeB - timeA : timeA - timeB
                    }).map((model, idx) => (
                      <button 
                        key={idx}
                        onClick={() => selectHistoryModel(model)}
                        className="group flex flex-col p-4 rounded-2xl bg-[#070809] border border-slate-800 hover:border-amber-500/50 hover:bg-amber-500/5 transition-all text-left"
                      >
                        {/* Thumbnail View */}
                        <div className="relative w-full aspect-video rounded-xl bg-slate-900 mb-3 overflow-hidden border border-slate-800">
                           {model.image_url ? (
                             <img 
                               src={model.image_url} 
                               alt={model.pretty_name}
                               className="w-full h-full object-cover transition-transform group-hover:scale-110 duration-500"
                               onError={(e) => {
                                 e.target.onerror = null;
                                 e.target.src = 'https://via.placeholder.com/300x200?text=Design';
                               }}
                             />
                           ) : (
                             <div className="w-full h-full flex items-center justify-center">
                               <Box className="w-8 h-8 text-slate-700" />
                             </div>
                           )}
                           <div className="absolute top-2 right-2 bg-black/60 backdrop-blur-md px-2 py-0.5 rounded text-[8px] font-bold text-amber-500 uppercase">
                              {model.category || 'design'}
                           </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-slate-800 flex items-center justify-center group-hover:bg-amber-500/20 transition-colors">
                            <Box className="w-4 h-4 text-slate-500 group-hover:text-amber-500" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-bold text-slate-200 truncate">{model.pretty_name}</p>
                            <p className="text-[9px] text-slate-500 uppercase tracking-widest mt-0.5">Custom Design</p>
                          </div>
                        </div>
                      </button>
                    )) : (
                      <div className="col-span-full py-12 text-center text-slate-500">
                        <History className="w-12 h-12 mx-auto mb-4 opacity-20" />
                        <p>{t.noHistory}</p>
                      </div>
                    )}
                  </div>
                </div>
                
                <div className="p-6 bg-[#070809] border-t border-slate-800 text-center">
                  <p className="text-xs text-slate-500">{t.pickDesign}</p>
                </div>
              </div>
            </div>
          )}
        </div>
        </section>

        {/* Modals */}
        <StockGraph isOpen={activeModal === 'stock'} onClose={() => setActiveModal(null)} t={t} />
        <BudgetCalculator 
          isOpen={activeModal === 'budget'} 
          onClose={() => setActiveModal(null)} 
          t={t}
          budget={budget}
          onBudgetChange={setBudget}
          onApplySuggestion={applyBudgetSuggestion}
        />
        <Settings 
          isOpen={activeModal === 'settings'} 
          onClose={() => setActiveModal(null)} 
          t={t} 
          language={language}
          setLanguage={setLanguage}
          isDarkMode={isDarkMode}
          setIsDarkMode={setIsDarkMode}
        />

        {reportOpen && (
          <div className="fixed inset-0 z-[70] flex items-center justify-center p-6 bg-black/70 backdrop-blur-md">
            <div className="w-full max-w-2xl bg-[#0f111a] border border-slate-800 rounded-3xl shadow-2xl overflow-hidden">
              <div className="p-6 border-b border-slate-800 flex justify-between items-center">
                <div>
                  <h3 className="text-xl font-bold text-white tracking-tight">Design Report</h3>
                  <p className="text-xs text-slate-500 mt-1">Manufacturing readiness + mesh stats</p>
                </div>
                <button onClick={() => setReportOpen(false)} className="p-2 hover:bg-slate-800 rounded-full transition-colors">
                  <X className="w-6 h-6 text-slate-400" />
                </button>
              </div>
              <div className="p-6">
                {reportLoading && <p className="text-amber-400 font-bold">Loading…</p>}
                {!reportLoading && designReport && (
                  <div className="space-y-4 text-sm text-slate-200">
                    <div className="flex items-center justify-between">
                      <span className="font-bold">Readiness score</span>
                      <span className="font-black">{designReport.score}/100</span>
                    </div>
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div className="p-3 rounded-xl border border-slate-800">Triangles: <b>{designReport.metrics?.triangles}</b></div>
                      <div className="p-3 rounded-xl border border-slate-800">Vertices: <b>{designReport.metrics?.vertices}</b></div>
                      <div className="p-3 rounded-xl border border-slate-800">GLB size: <b>{designReport.metrics?.glb_size_mb} MB</b></div>
                      <div className="p-3 rounded-xl border border-slate-800">Watertight: <b>{designReport.metrics?.watertight ? 'Yes' : 'Not sure'}</b></div>
                    </div>
                    {!!designReport.warnings?.length && (
                      <div>
                        <p className="text-xs font-black uppercase tracking-widest text-slate-500">Warnings</p>
                        <ul className="mt-2 text-xs text-slate-300 space-y-1">
                          {designReport.warnings.map((w, i) => <li key={i}>- {w}</li>)}
                        </ul>
                      </div>
                    )}
                    {!!designReport.suggestions?.length && (
                      <div>
                        <p className="text-xs font-black uppercase tracking-widest text-slate-500">Suggestions</p>
                        <ul className="mt-2 text-xs text-slate-300 space-y-1">
                          {designReport.suggestions.map((s, i) => <li key={i}>- {s}</li>)}
                        </ul>
                      </div>
                    )}
                    {/* Removed: Download JSON / Export PDF buttons */}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

    </main>
    </div>
  )
}
