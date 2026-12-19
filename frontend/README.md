# AdversarialShield Frontend

**Modern React + Framer Motion + Three.js Dashboard**

## 🚀 Quick Start

### Prerequisites
- Node.js 18+ and npm/yarn
- Python backend running (FastAPI)

### Installation

```powershell
# Navigate to frontend folder
cd frontend

# Install dependencies
npm install

# Start development server
npm run dev
```

**Open browser**: http://localhost:3000

---

## ✨ Features

### 🎨 Design Elements
- **Animated gradient background** (like zkpass.org)
- **3D particle field** (Three.js)
- **Framer Motion animations** (smooth, professional)
- **Glassmorphism cards** (frosted glass effect)
- **Gradient text** (animated rainbow)
- **3D hover effects** (cards rotate on hover)
- **Responsive design** (mobile-friendly)

### 📄 Pages
1. **Overview** - Hero + Dashboard
2. **Models** - Model comparison
3. **Attacks** - Attack results
4. **Arena** - Red vs Blue simulation
5. **Gate** - Robustness certification

---

## 🛠️ Tech Stack

- **React 18** - UI library
- **Framer Motion 10** - Animations
- **Three.js + React Three Fiber** - 3D particles
- **Tailwind CSS** - Styling
- **Vite** - Build tool
- **React Router** - Navigation
- **Lucide React** - Icons
- **Axios** - API calls

---

## 📁 Project Structure

```
frontend/
├── src/
│   ├── components/
│   │   ├── Navbar.jsx           # Navigation bar
│   │   ├── Hero.jsx             # Landing hero section
│   │   └── ParticleBackground.jsx # 3D particles
│   ├── pages/
│   │   ├── Dashboard.jsx        # Main dashboard
│   │   ├── Models.jsx           # Model comparison
│   │   ├── Attacks.jsx          # Attack results
│   │   ├── Arena.jsx            # Arena simulation
│   │   └── Gate.jsx             # Robustness gate
│   ├── App.jsx                  # Main app component
│   ├── main.jsx                 # Entry point
│   └── index.css                # Global styles
├── public/                      # Static assets
├── index.html                   # HTML template
├── package.json                 # Dependencies
├── vite.config.js               # Vite config
└── tailwind.config.js           # Tailwind config
```

---

## 🎨 Customization

### Colors

Edit `tailwind.config.js`:

```javascript
colors: {
  primary: {
    500: '#6366f1',  // Change main color
  },
  accent: {
    purple: '#8b5cf6',
    cyan: '#06b6d4',
  }
}
```

### Animations

Edit `src/components/Hero.jsx`:

```javascript
animate={{
  y: [0, -10, 0],  // Float effect
}}
transition={{
  duration: 3,      // Speed
  repeat: Infinity  // Loop
}}
```

---

## 🔌 Connect to Backend

Edit `vite.config.js`:

```javascript
server: {
  proxy: {
    '/api': {
      target: 'http://localhost:8000',  // Python FastAPI
      changeOrigin: true,
    }
  }
}
```

Then in your React code:

```javascript
import axios from 'axios'

const fetchModels = async () => {
  const response = await axios.get('/api/models')
  return response.data
}
```

---

## 📦 Build for Production

```powershell
# Build optimized bundle
npm run build

# Preview production build
npm run preview
```

Output goes to `dist/` folder.

---

## 🎯 Animation Highlights

### Hero Title
```jsx
<motion.h1
  initial={{ opacity: 0, y: 20 }}
  animate={{ opacity: 1, y: 0 }}
  transition={{ duration: 0.8 }}
>
  AdversarialShield
</motion.h1>
```

### Metric Cards
```jsx
<motion.div
  whileHover={{ scale: 1.05, rotateY: 5 }}
  className="glass-card"
>
  {/* Card content */}
</motion.div>
```

### Stagger Animation
```jsx
<motion.div
  variants={containerVariants}
  initial="hidden"
  animate="visible"
>
  {items.map((item) => (
    <motion.div variants={itemVariants}>
      {item}
    </motion.div>
  ))}
</motion.div>
```

---

## 🐛 Troubleshooting

### Issue: npm install fails

```powershell
# Clear cache
npm cache clean --force

# Try again
npm install
```

### Issue: Port 3000 already in use

Edit `vite.config.js`:

```javascript
server: {
  port: 3001,  // Change port
}
```

### Issue: Three.js particles not showing

Check browser console. Three.js requires WebGL support.

---

## 📸 Screenshots

After running `npm run dev`, you'll see:

1. **Animated gradient background** (blue → purple → black)
2. **3D particle field** (rotating points)
3. **Hero section** with:
   - Floating shield icon
   - Gradient animated title
   - Modern badges
   - Glassmorphism cards
4. **Dashboard** with:
   - 4 metric cards with hover effects
   - Animated bar charts
   - Model comparison
5. **Smooth page transitions**

---

## 🚀 Deployment

### Vercel (Recommended)

```powershell
# Install Vercel CLI
npm i -g vercel

# Deploy
cd frontend
vercel
```

### Netlify

```powershell
# Build
npm run build

# Upload dist/ folder to Netlify
```

---

## 🎓 For Your Presentation

1. **Launch**: `npm run dev`
2. **Full-screen**: Press F11
3. **Navigate**: Click through pages
4. **Show animations**: Hover over cards
5. **Impress**: Modern, professional UI! ✨

---

## 📚 Learn More

- [Framer Motion Docs](https://www.framer.com/motion/)
- [React Three Fiber](https://docs.pmnd.rs/react-three-fiber)
- [Tailwind CSS](https://tailwindcss.com/docs)
- [Vite Guide](https://vitejs.dev/guide/)

---

**Enjoy your stunning React dashboard!** 🎨⚡🚀
