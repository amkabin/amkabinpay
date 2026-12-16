import 'dotenv/config';
import type http from 'node:http';
import express from 'express';
import type { Application, NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import { env } from './config/env.js';
import { prisma } from './lib/prisma.js';
import { AppError } from './lib/errors.js';
import authRouter from './routes/auth.js';
import paymentRouter from './routes/payments.js';
import receiptRouter from './routes/receipts.js';
import callbackRouter from './routes/callbacks.js';
import adminRouter from './routes/admin.js';

const app: Application = express();

// Trust proxy (behind tunnel/load balancer for Daraja callbacks).
app.set('trust proxy', 1);

// Security headers.
app.use(
  helmet({
    contentSecurityPolicy: env.NODE_ENV === 'production' ? undefined : false,
    crossOriginEmbedderPolicy: false,
  }),
);

// Strict CORS allowlist.
app.use(
  cors({
    origin: env.FRONTEND_URL,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'X-CSRF-Token'],
  }),
);

app.use(cookieParser());
app.use(express.raw({ type: '*/*' }));

// Read the raw request body and parse JSON manually. Express 5's
// express.json() throws opaque SyntaxErrors on valid JSON bodies in
// production (Node 26). Returning a Promise makes Express 5 await the
// body read before calling the next handler.
app.use((req: Request, _res: Response, next: NextFunction) => {
  return new Promise<void>((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => chunks.push(chunk));
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf-8');
      try {
        req.body = raw ? JSON.parse(raw) : {};
      } catch {
        req.body = {};
      }
      resolve();
    });
    req.on('error', reject);
  });
});

// Rate limits.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: 'Too many auth attempts. Please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
});

const paymentLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  message: 'Too many payment requests. Please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
});

// Health check.
app.get('/health', (_req: Request, res: Response) => {
  res.json({ success: true, data: { status: 'ok' } });
});

app.use('/api/auth', authLimiter, authRouter);
app.use('/api/payments', paymentLimiter, paymentRouter);
app.use('/api/receipts', receiptRouter);
app.use('/api/callbacks/mpesa', callbackRouter);
app.use('/api/admin', adminRouter);

// Central error handler.
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof AppError) {
    return res.status(err.status).json({
      success: false,
      error: { code: err.code, message: err.message, details: err.details },
    });
  }

  const message =
    env.NODE_ENV === 'production'
      ? 'Something went wrong.'
      : err instanceof Error
        ? err.message
        : 'Something went wrong.';

  return res.status(500).json({
    success: false,
    error: { code: 'INTERNAL_ERROR', message },
  });
});

// 404.
app.use((_req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    error: { code: 'NOT_FOUND', message: 'Route not found.' },
  });
});

let server: http.Server | undefined;
if (env.NODE_ENV !== 'test') {
  server = app.listen(env.PORT, () => {
    console.log(`Amkabin Pay server listening on :${env.PORT} (${env.NODE_ENV})`);
  });
}

export { server };

process.on('SIGTERM', async () => {
  if (server) await server.close();
  await prisma.$disconnect();
});

process.on('SIGINT', async () => {
  if (server) await server.close();
  await prisma.$disconnect();
});

export default app;
