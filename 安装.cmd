@echo off
chcp 65001 >nul
title Devin 中文包一键安装
cd /d "%~dp0"

echo ==========================================
echo   Devin Desktop 简体中文包 - 一键安装
echo ==========================================
echo.

where node >nul 2>&1
if errorlevel 1 (
  echo [错误] 未检测到 Node.js。
  echo 请先安装 Node.js 18+ : https://nodejs.org/
  echo.
  pause
  exit /b 1
)

echo [1/3] 检测 Devin 安装并构建语言包...
node src/cli/index.mjs update --yes
if errorlevel 1 (
  echo.
  echo [失败] 安装未完成，请把上方输出截图反馈。
  echo.
  pause
  exit /b 1
)

echo.
echo ==========================================
echo   完成！请完全退出并重启 Devin Desktop。
echo ==========================================
echo.
echo 如需还原英文原版：双击 还原.cmd
echo.
pause
