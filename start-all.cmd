@echo off
setlocal
cd /d "%~dp0"

set "OLLAMA_EXE=%LOCALAPPDATA%\Programs\Ollama\ollama.exe"
set "OLLAMA_MODEL=qwen2.5:7b"

if not exist "%OLLAMA_EXE%" (
  echo Ollama wurde nicht gefunden:
  echo %OLLAMA_EXE%
  pause
  exit /b 1
)

powershell -NoProfile -ExecutionPolicy Bypass -Command "try { $client = [Net.Sockets.TcpClient]::new(); $client.Connect('127.0.0.1', 11434); $client.Close(); exit 0 } catch { exit 1 }"
if errorlevel 1 (
  echo Starte Ollama...
  start "Ollama" /min "%OLLAMA_EXE%" serve
  timeout /t 3 /nobreak >nul
)

echo Starte AI Quest Minigame mit %OLLAMA_MODEL%...
node server.js
if errorlevel 1 pause
