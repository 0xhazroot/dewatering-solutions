# ☁️ Dewatering Solutions — Docker & Cloud Infrastructure

Este directorio contiene la orquestación de contenedores de **Dewatering Solutions Platform** (Frontend Nginx Alpine + Backend Node.js 22 Express 5 + PostgreSQL 16 con `pgvector`).

## 🐳 Docker Compose

### 🛠️ Desarrollo Local (con Hot-Reload)
Ejecutar desde la raíz del proyecto:

```bash
docker compose -f docker/docker-compose.dev.yml up -d
```

- **Frontend (Vite HMR):** http://localhost:5173
- **Backend (Express API):** http://localhost:3000/api/health
- **PostgreSQL 16 (`pgvector`):** `localhost:5432`

### 🚀 Producción (AWS EC2 / Staging)
Levanta el stack completo con Multi-Stage Build en Nginx, Backend aislado y PostgreSQL 16 persistente:

```bash
docker compose --env-file backend/.env -f docker/docker-compose.yml up -d --build
docker exec dewatering_solutions_backend npm run db:migrate
docker exec dewatering_solutions_backend npm run db:seed
```

- **Plataforma Unificada (Nginx Reverse Proxy):** http://localhost:80
- **Health Check (BD + AWS S3):** http://localhost:80/api/health
