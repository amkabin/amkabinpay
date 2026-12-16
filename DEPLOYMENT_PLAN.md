# Separation Plan: Customer + Admin Frontends

## Current State
- `client/` - Single Vite app with customer + admin pages
- `server/` - Express backend
- One Render static site deployment

## Target State
- `apps/customer/` - Customer Vite app (customer pages only)
- `apps/admin/` - Admin Vite app (admin pages only, independent deployment)
- `apps/server/` - Express backend (unchanged logic)
- Two Render static sites + one Render web service

## Files to Move/Create

### apps/customer/ (from client/)
- package.json, vite.config.ts, tailwind.config.js, postcss.config.js, index.html
- src/ (customer pages + UI components + lib + assets)
- public/ (brand assets, _redirects)

### apps/admin/ (new)
- package.json, vite.config.ts, tailwind.config.js, postcss.config.js, index.html
- src/ (admin pages + admin layout + UI components + lib + assets)
- public/ (brand assets, _redirects)

### apps/server/ (from server/)
- All server source, prisma, tests, package.json, tsconfig.json

## Key Changes
1. CORS: Allow both customer and admin frontend origins
2. render.yaml: Two static sites + one web service
3. VITE_API_URL on both frontends pointing to backend