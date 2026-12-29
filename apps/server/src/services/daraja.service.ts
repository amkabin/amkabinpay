import { z } from 'zod';
import { env, daraja } from '../config/env.js';
import { stkPassword, darajaTimestamp, parseDarajaDate } from '../lib/daraja-time.js';
import { badRequest, badGateway } from '../lib/errors.js';
import { parseBody } from '../lib/http.js';
import { mpesaCallbackSchema } from '../lib/validation.js';

const tokenSchema = z.object({ access_token: z.string().min(1), expires_in: z.string() });
const stkPushSchema = z.object({
  MerchantRequestID: z.string().optional(),
  CheckoutRequestID: z.string().optional(),
  ResponseCode: z.string(),
  ResponseDescription: z.string().optional(),
  CustomerMessage: z.string().optional(),
  errorMessage: z.string().optional(),
});
const stkQuerySchema = z.object({
  ResponseCode: z.string(),
  ResponseDescription: z.string().optional(),
  MerchantRequestID: z.string().optional(),
  CheckoutRequestID: z.string().optional(),
  ResultCode: z.string().optional(),
  ResultDesc: z.string().optional(),
});

let cachedToken: { value: string; expiresAt: number } | null = null;

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    throw badGateway('Daraja returned an unreadable response.');
  }
}

export async function getDarajaAccessToken(): Promise<string> {
  if (!env.DARAJA_CONSUMER_KEY || !env.DARAJA_CONSUMER_SECRET) throw badGateway('Daraja credentials are not configured.');
  const now = Date.now();
  if (cachedToken && now < cachedToken.expiresAt - 60_000) return cachedToken.value;
  const auth = Buffer.from(`${env.DARAJA_CONSUMER_KEY}:${env.DARAJA_CONSUMER_SECRET}`).toString('base64');
  let response: Response;
  try {
    response = await fetch(`${daraja.baseUrl}/oauth/v1/generate?grant_type=client_credentials`, { method: 'GET', headers: { Authorization: `Basic ${auth}` } });
  } catch {
    throw badGateway('Unable to reach Daraja OAuth server.');
  }
  if (!response.ok) throw badGateway(`Daraja OAuth failed (${response.status}).`);
  const parsed = tokenSchema.safeParse(await readJson(response));
  if (!parsed.success) throw badGateway('Daraja OAuth returned an unexpected response.');
  const expiresIn = Number(parsed.data.expires_in) * 1000 || 3_600_000;
  cachedToken = { value: parsed.data.access_token, expiresAt: now + expiresIn };
  return parsed.data.access_token;
}

interface StkPushRequest { phoneNumber: string; amount: number; description: string; accountReference: string; transactionReference: string; callbackUrl: string; }
export interface StkPushResponse { MerchantRequestID: string; CheckoutRequestID: string; ResponseCode: string; ResponseDescription: string; CustomerMessage: string; }

export async function initiateStkPush(input: StkPushRequest): Promise<StkPushResponse> {
  const token = await getDarajaAccessToken();
  const timestamp = darajaTimestamp();
  const password = stkPassword(env.DARAJA_SHORTCODE, env.DARAJA_PASSKEY, timestamp);
  const payload = {
    BusinessShortCode: env.DARAJA_SHORTCODE,
    Password: password,
    Timestamp: timestamp,
    TransactionType: env.DARAJA_TRANSACTION_TYPE,
    Amount: input.amount,
    PartyA: input.phoneNumber,
    PartyB: env.DARAJA_SHORTCODE,
    PhoneNumber: input.phoneNumber,
    CallBackURL: input.callbackUrl,
    AccountReference: input.accountReference,
    TransactionDesc: input.description,
  };
  let response: Response;
  try {
    response = await fetch(`${daraja.baseUrl}/mpesa/stkpush/v1/processrequest`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  } catch {
    throw badGateway('Unable to reach Daraja STK Push endpoint.');
  }
  const parsed = stkPushSchema.safeParse(await readJson(response));
  if (!parsed.success) throw badGateway('Daraja STK Push returned an unexpected response.');
  const body = parsed.data;
  if (!response.ok || body.ResponseCode !== '0' || !body.MerchantRequestID || !body.CheckoutRequestID) {
    throw badGateway(body.errorMessage || body.ResponseDescription || body.CustomerMessage || `Daraja STK Push failed (${response.status}).`);
  }
  return {
    MerchantRequestID: body.MerchantRequestID,
    CheckoutRequestID: body.CheckoutRequestID,
    ResponseCode: body.ResponseCode,
    ResponseDescription: body.ResponseDescription ?? '',
    CustomerMessage: body.CustomerMessage ?? '',
  };
}

export interface StkQueryResponse { ResponseCode: string; ResponseDescription?: string; MerchantRequestID?: string; CheckoutRequestID?: string; ResultCode?: string; ResultDesc?: string; }

export async function queryStkStatus(checkoutRequestId: string): Promise<StkQueryResponse> {
  const token = await getDarajaAccessToken();
  const timestamp = darajaTimestamp();
  const password = stkPassword(env.DARAJA_SHORTCODE, env.DARAJA_PASSKEY, timestamp);
  let response: Response;
  try {
    response = await fetch(`${daraja.baseUrl}/mpesa/stkpushquery/v1/query`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ BusinessShortCode: env.DARAJA_SHORTCODE, Password: password, Timestamp: timestamp, CheckoutRequestID: checkoutRequestId }),
    });
  } catch {
    throw badGateway('Unable to reach Daraja STK Query endpoint.');
  }
  const parsed = stkQuerySchema.safeParse(await readJson(response));
  if (!parsed.success) throw badGateway('Daraja STK Query returned an unexpected response.');
  if (!response.ok) throw badGateway(`Daraja STK Query failed (${response.status}).`);
  return parsed.data;
}

export interface ParsedCallback {
  checkoutRequestId: string;
  merchantRequestId: string;
  resultCode: number;
  resultDescription: string;
  amount?: number;
  mpesaReceiptNumber?: string;
  transactionDate?: Date;
  phoneNumber?: string;
  raw: unknown;
}

export function parseMpesaCallback(payload: unknown): ParsedCallback {
  const body = parseBody(mpesaCallbackSchema, payload);
  const stk = body.Body.stkCallback;
  const checkoutRequestId = String(stk.CheckoutRequestID);
  if (!checkoutRequestId) throw badRequest('Missing CheckoutRequestID in callback.');
  const resultDescription = stk.ResultDesc ?? stk.ResultDescription ?? '';
  const metadata = stk.CallbackMetadata?.Item ?? [];
  const get = (name: string) => metadata.find((item) => item.Name === name)?.Value;
  const amountValue = get('Amount');
  const receipt = get('MpesaReceiptNumber');
  const txDate = get('TransactionDate');
  const phone = get('PhoneNumber');
  return {
    checkoutRequestId,
    merchantRequestId: String(stk.MerchantRequestID ?? ''),
    resultCode: stk.ResultCode,
    resultDescription,
    amount: amountValue === undefined ? undefined : Number(amountValue),
    mpesaReceiptNumber: receipt === undefined ? undefined : String(receipt),
    transactionDate: txDate === undefined ? undefined : parseDarajaDate(String(txDate)) ?? undefined,
    phoneNumber: phone === undefined ? undefined : String(phone),
    raw: body,
  };
}

export function isCallbackSuccess(resultCode: number): boolean { return resultCode === 0; }
