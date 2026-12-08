# Force Cache Reload Script
# This script clears Vite cache and provides instructions for browser cache

Write-Host "🔄 FORCE CACHE RELOAD SCRIPT" -ForegroundColor Cyan
Write-Host "================================" -ForegroundColor Cyan
Write-Host ""

# Step 1: Clear Vite cache
Write-Host "Step 1: Clearing Vite cache..." -ForegroundColor Yellow
if (Test-Path "node_modules/.vite") {
    Remove-Item -Recurse -Force "node_modules/.vite"
    Write-Host "✅ Vite cache cleared" -ForegroundColor Green
} else {
    Write-Host "⚠️  Vite cache folder not found (already clean)" -ForegroundColor Yellow
}
Write-Host ""

# Step 2: Instructions for browser
Write-Host "Step 2: Clear Browser Cache" -ForegroundColor Yellow
Write-Host "================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "OPTION A - Hard Refresh (FASTEST):" -ForegroundColor Green
Write-Host "  1. Make sure dev server is running (npm run dev)" -ForegroundColor White
Write-Host "  2. In browser, press: Ctrl + Shift + R" -ForegroundColor White
Write-Host "  3. Or press: Ctrl + F5" -ForegroundColor White
Write-Host ""
Write-Host "OPTION B - DevTools Disable Cache:" -ForegroundColor Green
Write-Host "  1. Open Chrome DevTools (F12)" -ForegroundColor White
Write-Host "  2. Go to Network tab" -ForegroundColor White
Write-Host "  3. Check 'Disable cache' checkbox" -ForegroundColor White
Write-Host "  4. Keep DevTools open and refresh (F5)" -ForegroundColor White
Write-Host ""
Write-Host "OPTION C - Clear Site Data:" -ForegroundColor Green
Write-Host "  1. Open Chrome DevTools (F12)" -ForegroundColor White
Write-Host "  2. Go to Application tab" -ForegroundColor White
Write-Host "  3. Click 'Storage' in left sidebar" -ForegroundColor White
Write-Host "  4. Click 'Clear site data' button" -ForegroundColor White
Write-Host ""
Write-Host "OPTION D - Incognito Window (MOST RELIABLE):" -ForegroundColor Green
Write-Host "  1. Press: Ctrl + Shift + N" -ForegroundColor White
Write-Host "  2. Navigate to: http://localhost:5173" -ForegroundColor White
Write-Host "  3. Login and test" -ForegroundColor White
Write-Host ""

# Step 3: Verification
Write-Host "Step 3: Verify Fix is Working" -ForegroundColor Yellow
Write-Host "================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "After clearing cache, check console logs for:" -ForegroundColor White
Write-Host "  ✓ 🧪 TEST: About to start dealer extra discount calculation" -ForegroundColor Green
Write-Host "  ✓ 🔍 DEALER EXTRA DISCOUNT CHECK START" -ForegroundColor Green
Write-Host "  ✓ Line numbers in 800+ range (not 781-786)" -ForegroundColor Green
Write-Host ""
Write-Host "Check UI for:" -ForegroundColor White
Write-Host "  ✓ Purple 'Dealer Extra Discount' section appears IMMEDIATELY" -ForegroundColor Green
Write-Host "  ✓ Shows dealer extra discount without selecting level discount" -ForegroundColor Green
Write-Host ""

# Step 4: Restart dev server
Write-Host "Step 4: Restart Dev Server" -ForegroundColor Yellow
Write-Host "================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "Press any key to restart dev server..." -ForegroundColor Yellow
$null = $Host.UI.RawUI.ReadKey("NoEcho,IncludeKeyDown")
Write-Host ""
Write-Host "Starting dev server..." -ForegroundColor Green
Write-Host ""

# Start dev server
npm run dev
