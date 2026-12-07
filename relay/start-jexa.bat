@echo off
cd /d C:\jarvis-relay

echo Starting Jexa relay server...
start /min "Jexa Relay" cmd /k "cd /d C:\jarvis-relay && node server.js"

echo Starting ngrok tunnel...
start /min "Jexa ngrok" cmd /k "cd /d C:\jarvis-relay && ngrok http 3000"

echo.
echo Both windows launched (minimized).
echo Check the ngrok window for your public URL — it looks like:
echo   https://xxxx-xx-xx-xxx-xx.ngrok-free.app
echo.
echo Paste that URL as RELAY_URL in your Lambda environment variables.
pause
