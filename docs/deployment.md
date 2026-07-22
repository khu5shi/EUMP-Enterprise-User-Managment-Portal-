# Deployment & Production Setup Guidelines

## Environment Setup Checklist

Ensure all environment variables listed in `.env` are configured correctly for local development and production deployments.

### Required Server Variables
- `PORT`: HTTP listener port (Default: `5001`).
- `NODE_ENV`: Target environment (`development` or `production`).
- `FRONTEND_URL`: Allowed CORS origin (e.g. `http://localhost:3000` or `https://your-domain.com`).
- `MONGODB_URI`: Connection string to MongoDB instance.
- `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET`: 256-bit cryptographic keys.

---

## Production Build & Execution

### 1. Backend Build & Startup
```bash
cd backend
npm run build
npm start
```
*Compiles TypeScript to JavaScript in `dist/` and runs Node.js server.*

### 2. Frontend Build & Startup
```bash
cd frontend
npm run build
npm start
```
*Generates optimized production build in `.next/` and launches Node.js server.*

---

## Production Monitoring & Health Checks

- **Health Endpoint:** `GET /health` returns status `200 OK` with system timestamp.
- **Log Management:** Express requests are logged via Morgan integrated into custom logger formatters.
- **Process Management:** Use PM2 or Docker container orchestrators for auto-restarting Node.js server instances.
