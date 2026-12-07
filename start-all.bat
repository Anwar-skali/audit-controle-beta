@echo off
chcp 65001 > nul
echo ======================================================================
echo   Démarrage Complet du MVP — Plateforme d'Audit (Java + Python AI + React)
echo ======================================================================

echo [1/9] Démarrage de l'infrastructure Docker (Postgres, Kafka, Kafka UI, Mailpit, Redis)...
docker compose up -d
timeout /t 8 /nobreak > nul
docker exec kafka /opt/kafka/bin/kafka-topics.sh --bootstrap-server kafka:29092 --create --if-not-exists --topic notification.email.requested --partitions 3 --replication-factor 1 2>nul

echo [2/9] Démarrage de Config Server (Port 8888)...
start "CONFIG-SERVER (8888)" cmd /k "title Config Server (8888) && java -jar config-server\target\config-server-1.0.0-SNAPSHOT.jar"

echo [3/9] Démarrage de Eureka Server (Port 8761)...
start "EUREKA-SERVER (8761)" cmd /k "title Eureka Server (8761) && java -jar eureka-server\target\eureka-server-1.0.0-SNAPSHOT.jar"
echo Attente de 15 secondes pour l'initialisation d'Eureka...
timeout /t 15 /nobreak > nul

echo [4/9] Démarrage de Supplier Service (Port 8081)...
start "SUPPLIER-SERVICE (8081)" cmd /k "title Supplier Service (8081) && java -jar supplier-service\target\supplier-service-1.0.0-SNAPSHOT.jar"

echo [5/9] Démarrage de Transaction Service (Port 8082)...
start "TRANSACTION-SERVICE (8082)" cmd /k "title Transaction Service (8082) && java -jar transaction-service\target\transaction-service-1.0.0-SNAPSHOT.jar"

echo [6/9] Démarrage de Finding Service (Port 8083)...
start "FINDING-SERVICE (8083)" cmd /k "title Finding Service (8083) && java -jar finding-service\target\finding-service-1.0.0-SNAPSHOT.jar"

echo [7/9] Démarrage de Notification Service (Port 8084)...
start "NOTIFICATION-SERVICE (8084)" cmd /k "title Notification Service (8084) && java -jar notification-service\target\notification-service-1.0.0-SNAPSHOT.jar"

echo [8/9] Démarrage de AI FastAPI Service (Port 8086 - Gemini + RAG + ML)...
start "AI-SERVICE (8086)" cmd /k "title AI Service (8086) && cd ai-service && .venv\Scripts\python.exe -m uvicorn app.main:app --host 0.0.0.0 --port 8086"

echo [9/9] Démarrage de API Gateway (Port 8085) et Frontend React (Port 5173)...
start "API-GATEWAY (8085)" cmd /k "title API Gateway (8085) && java -jar api-gateway\target\api-gateway-1.0.0-SNAPSHOT.jar"
start "FRONTEND-REACT (5173)" cmd /k "title Frontend React (5173) && cd frontend && npm run dev"

echo ======================================================================
echo   MVP Complet Démarré !
echo ======================================================================
echo  - Application Frontend : http://localhost:5173
echo  - API Gateway (JWT)    : http://localhost:8085
echo  - AI FastAPI Docs      : http://localhost:8086/docs
echo  - Eureka Dashboard     : http://localhost:8761
echo  - Config Server        : http://localhost:8888
echo  - Kafka UI             : http://localhost:8090
echo  - Mailpit (Emails)     : http://localhost:8025
echo ======================================================================
pause
