# HR Nexo Frontend

React + TypeScript + Vite web client for HR Nexo (Super Admin, Company Admin, HR, Manager, Employee Self-Service, Partner Portal, and public Careers / Job Application / Offer Response portals).

## Prerequisites

- Node.js 20+
- Running HR Nexo Backend API (`http://localhost:3000/api/v1`)

## Setup

```bash
cp .env.example .env
npm install
```

Configure `VITE_API_URL` in `.env` if the backend runs on a non-default origin:

```env
VITE_API_URL=http://localhost:3000/api/v1
```

## Scripts

- `npm run dev` — Start Vite development server (`http://localhost:5173`)
- `npm run typecheck` — Run TypeScript type checking (`tsc --noEmit -p tsconfig.app.json`)
- `npm run lint` — Run ESLint across the repository
- `npm run build` — Build production bundle to `dist/`
- `npm run preview` — Preview the production build locally
