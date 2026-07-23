# Aurum 3D

Aurum 3D is a premium, full-stack web application designed for jewelry designers and studios. It transforms 2D sketches and reference images into high-quality, interactive 3D models using AI-powered generation (via Trellis and Meshy APIs). The application features a fully interactive 3D studio with real-time material customization, dynamic pricing quotes, and historical design management.

---

## 🚀 Key Features

- **AI 3D Generation**: Convert simple 2D images into detailed 3D jewelry models (Rings, Necklaces, Earrings, Bangles) using state-of-the-art AI generation pipelines.
- **Interactive 3D Studio**: Real-time rendering using Three.js / React Three Fiber.
- **Material Customization**: Instantly switch metals (Gold, Silver, Platinum), adjust polish levels, gemstone colors, and physical dimensions.
- **Smart Budget Calculator**: Dynamic cost estimation based on daily live gold/silver rates, item weight, finishing complexity, and stone allocations.
- **Design History**: View and manage previously generated 3D models, sorted by creation date.
- **Premium User Interface**: Dark-mode optimized, glassmorphic UI with animated transitions for a high-end luxury feel.

---

## 🏗️ Architecture Stack

### Frontend
- **Framework**: React.js with Vite
- **Styling**: Tailwind CSS, Lucide React (Icons)
- **3D Engine**: Three.js, React Three Fiber (`@react-three/fiber`), React Three Drei (`@react-three/drei`)
- **Routing**: React Router DOM

### Backend
- **Framework**: FastAPI (Python)
- **AI Integrations**: Gradio Client (Trellis Space), Meshy API
- **Model Storage**: Generated files are stored in `backend/static/models` and served statically to the frontend.
- **Database**: Local JSON storage for mock authentication and history tracking (`users.json`, `metadata.json`).

---

## ⚙️ Setup Instructions

### 1. Backend Setup

Navigate to the `backend` folder and install Python dependencies:
```bash
cd backend
pip install -r requirements.txt
```

Set up your `.env` file inside the `backend` folder. You must obtain API Tokens for the AI generation services:
```env
TRELLIS_API_KEY=hf_your_huggingface_token
MESHY_API_KEY=your_meshy_api_key
```

Run the backend server:
```bash
uvicorn main:app --reload
```
The FastAPI backend will start on `http://localhost:8000`.

### 2. Frontend Setup

Navigate to the `frontend` folder and install Node dependencies:
```bash
cd frontend
npm install
```

Start the Vite development server:
```bash
npm run dev
```
The React frontend will be accessible at `http://localhost:5173`.

---

## 📋 Recent Updates
- **Custom Authentication Flow:** Dedicated Login and Signup pages with premium aesthetics.
- **Recent Designs Dashboard**: Accurate chronological sorting and easy reloading of past generations.
- **Live Pricing Integration:** The Budget Calculator now pulls real-time precious metal rates to provide accurate design quotes.
- **Optimized 3D Viewer:** Reverted experimental mesh-splitting to ensure stable, high-performance rendering of complex jewelry geometry without click-interaction bugs.

---

*Note: The Virtual Try-On and experimental 3D Mesh Segmentation features have been removed from this stable release branch to prioritize rendering performance and application stability.*
