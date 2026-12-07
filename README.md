# Njs-property

Full-stack web platform for **NJS Property Group** (Chartered Surveyors), consisting of a Node.js/Express + Prisma backend and a React + Vite frontend.

## Project Structure

- `backend/` — Express REST API, Prisma ORM (`prisma/schema.prisma`), email & PDF services, and tests
- `frontend/` — React + Vite + Tailwind CSS application (public website, customer, surveyor, and staff/admin portals)

## Local Setup

### Backend
```bash
cd backend
cp .env.example .env
npm install
npx prisma generate
npm run dev
```

### Frontend
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```
