@echo off
chcp 65001 >nul
title Devin 中文包还原
cd /d "%~dp0"

echo ==========================================
echo   还原 Devin Desktop 为英文原版
echo ==========================================
echo.

where node >nul 2>&1
if errorlevel 1 (
  echo [错误] 未检测到 Node.js。
  pause
  exit /b 1
)

node src/cli/index.mjs restore --yes
node src/cli/index.mjs nls-restore --yes

echo.
echo 已还原。请重启 Devin Desktop。
echo.
pause
