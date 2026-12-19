# AdversarialShield Interactive System Launcher
# Starts both backend API and frontend dev server

Write-Host "🚀 Starting AdversarialShield Interactive System..." -ForegroundColor Green
Write-Host ""

# Check if backend dependencies are installed
Write-Host "📦 Checking backend dependencies..." -ForegroundColor Cyan
python -c "import fastapi" 2>$null
if ($LASTEXITCODE -ne 0) {
    Write-Host "❌ FastAPI not installed. Installing backend dependencies..." -ForegroundColor Yellow
    pip install -r backend/requirements.txt
}

# Check if frontend dependencies are installed
Write-Host "📦 Checking frontend dependencies..." -ForegroundColor Cyan
if (-not (Test-Path "frontend/node_modules")) {
    Write-Host "❌ Node modules not found. Installing frontend dependencies..." -ForegroundColor Yellow
    Set-Location frontend
    npm install
    Set-Location ..
}

Write-Host ""
Write-Host "✅ All dependencies ready!" -ForegroundColor Green
Write-Host ""

# Start backend in new terminal
Write-Host "🔧 Starting Backend API on http://localhost:8000..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$PWD'; python backend/api.py"

# Wait a bit for backend to start
Start-Sleep -Seconds 3

# Start frontend in new terminal
Write-Host "🎨 Starting Frontend on http://127.0.0.1:5173..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$PWD\frontend'; npm run dev"

Write-Host ""
Write-Host "✨ AdversarialShield is starting up!" -ForegroundColor Green
Write-Host ""
Write-Host "📍 Backend API:  http://localhost:8000" -ForegroundColor Yellow
Write-Host "📍 Frontend UI:  http://127.0.0.1:5173" -ForegroundColor Yellow
Write-Host ""
Write-Host "🎮 Navigate to:" -ForegroundColor Cyan
Write-Host "   • http://127.0.0.1:5173/arena - Live Battle Arena" -ForegroundColor White
Write-Host "   • http://127.0.0.1:5173/playground - Interactive Testing" -ForegroundColor White
Write-Host "   • http://127.0.0.1:5173/dashboard - Performance Dashboard" -ForegroundColor White
Write-Host ""
Write-Host "Press Ctrl+C in each terminal window to stop the servers" -ForegroundColor Gray
Write-Host ""
