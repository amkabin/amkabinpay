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

// Strict CORS allowlist for both customer and admin frontends.
const corsOrigin = (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) => {
  const allowed = [env.FRONTEND_URL, env.ADMIN_URL].filter(Boolean);
  if (!origin || allowed.includes(origin)) {
    callback(null, true);
  } else {
    callback(new Error(`Not allowed by CORS: ${origin}`));
  }
};

app.use(
  cors({
    origin: corsOrigin,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'X-CSRF-Token'],
  }),
);

app.use(cookieParser());
app.use(express.json({ limit: '1mb' }));

// Express 5's body-parser throws SyntaxError on invalid JSON. Catch it
// here and return a clear 400 instead of a 500 INTERNAL_ERROR.
app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
  if (err instanceof SyntaxError && 'body' in err) {
    return res.status(400).json({ success: false, error: { code: 'BAD_REQUEST', message: 'Invalid JSON body.' } });
  }
  next(err);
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
