import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import App from './App.jsx'
import './index.css'

import LandingPage from './pages/LandingPage.jsx'
import JewelrySelection from './pages/JewelrySelection.jsx'
import Login from './pages/Login.jsx'
import Signup from './pages/Signup.jsx'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/select" element={<JewelrySelection />} />
        <Route path="/studio/:category" element={<App />} />
        <Route path="/studio" element={<App />} /> {/* Fallback for direct access */}
      </Routes>
    </BrowserRouter>
  </React.StrictMode>,
)
