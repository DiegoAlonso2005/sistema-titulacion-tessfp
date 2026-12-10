# Inicia el Sistema de Titulacion TESSFEP (backend FastAPI + frontend Vite)
# Uso:  .\start.ps1
# (Archivo en ASCII a proposito: PowerShell 5.1 corrompe acentos en .ps1 sin BOM.)
$ErrorActionPreference = 'Stop'
$Root = $PSScriptRoot

Write-Host "== Sistema de Titulacion TESSFEP ==" -ForegroundColor Cyan

# 0) Integridad: aborta si hay archivos vacios
& powershell -NoProfile -ExecutionPolicy Bypass -File "$Root\verificar.ps1" -Silencioso
if ($LASTEXITCODE -ne 0) { Write-Host "Hay archivos vacios. Ejecuta .\verificar.ps1 para ver cuales." -ForegroundColor Red; exit 1 }

# 1) Backend
Write-Host "[1/3] Backend (Python)..." -ForegroundColor Yellow
Set-Location "$Root\backend"
if (-not (Test-Path "venv\Scripts\python.exe")) {
    python -m venv venv
    if ($LASTEXITCODE -ne 0) { throw "No se pudo crear el entorno virtual. Esta instalado Python 3.10+?" }
}
& .\venv\Scripts\python.exe -m pip install -q --upgrade pip
& .\venv\Scripts\python.exe -m pip install -q -r requirements.txt
if ($LASTEXITCODE -ne 0) { throw "Fallo la instalacion de dependencias de Python." }

# 2) Frontend
Write-Host "[2/3] Frontend (Node)..." -ForegroundColor Yellow
Set-Location "$Root\frontend"
if (-not (Test-Path "node_modules")) {
    & npm.cmd install
    if ($LASTEXITCODE -ne 0) { throw "Fallo npm install. Esta instalado Node.js 18+?" }
}

# 3) Lanzar ambos en ventanas propias (cierralas para detener el sistema)
Write-Host "[3/3] Iniciando servidores..." -ForegroundColor Yellow
Start-Process powershell -WorkingDirectory "$Root\backend" -ArgumentList '-NoExit','-Command','.\venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000'
Start-Sleep -Seconds 3
Start-Process powershell -WorkingDirectory "$Root\frontend" -ArgumentList '-NoExit','-Command','npm.cmd run dev'
Start-Sleep -Seconds 4
Start-Process "http://localhost:5173"

Write-Host ""
Write-Host "Frontend : http://localhost:5173" -ForegroundColor Green
Write-Host "API docs : http://localhost:8000/docs" -ForegroundColor Green
Write-Host "Usuarios : jefa.division / Tessfep2024!   |   secretaria / Secretaria2024!"
Write-Host "Para detener: cierra las dos ventanas de PowerShell que se abrieron."
Set-Location $Root

