@echo off
chcp 65001 > nul
echo Arrêt des microservices Java, Python AI et du Frontend...
taskkill /F /FI "WINDOWTITLE eq Config Server*" /T 2>nul
taskkill /F /FI "WINDOWTITLE eq Eureka Server*" /T 2>nul
taskkill /F /FI "WINDOWTITLE eq Supplier Service*" /T 2>nul
taskkill /F /FI "WINDOWTITLE eq Transaction Service*" /T 2>nul
taskkill /F /FI "WINDOWTITLE eq Finding Service*" /T 2>nul
taskkill /F /FI "WINDOWTITLE eq Notification Service*" /T 2>nul
taskkill /F /FI "WINDOWTITLE eq AI Service*" /T 2>nul
taskkill /F /FI "WINDOWTITLE eq API Gateway*" /T 2>nul
taskkill /F /FI "WINDOWTITLE eq Frontend React*" /T 2>nul

echo Arrêt des conteneurs Docker...
docker compose stop
echo ======================================================================
echo   Tous les services, le frontend et les conteneurs ont été arrêtés.
echo ======================================================================
pause
