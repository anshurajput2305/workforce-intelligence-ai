# Start Workforce Intelligence AI (Backend + Frontend)
$root = Split-Path -Parent $MyInvocation.MyCommand.Path

Write-Host "Starting Workforce Intelligence AI Backend on http://127.0.0.1:8000 ..." -ForegroundColor Cyan
$backend = Start-Process -FilePath "$root\backend\.venv\Scripts\uvicorn.exe" `
    -ArgumentList "backend.main:app --host 127.0.0.1 --port 8000 --reload" `
    -WorkingDirectory $root -PassThru

Start-Sleep -Seconds 2

Write-Host "Starting Workforce Intelligence AI Frontend on http://localhost:5173 ..." -ForegroundColor Green
try {
    npm --prefix "$root\frontend" run dev
} finally {
    if ($backend -and !$backend.HasExited) {
        Stop-Process -Id $backend.Id -Force -ErrorAction SilentlyContinue
    }
}
