import { env, daraja } from '../config/env.js';
import { stkPassword, darajaTimestamp, parseDarajaDate } from '../lib/daraja-time.js';
import { badRequest, badGateway } from '../lib/errors.js';

interface DarajaToken { access_token: string; expires_in: string; }
let cachedToken: { value: string; expiresAt: number } | null = null;

export async function getDarajaAccessToken(): Promise<string> {
  if (!env.DARAJA_CONSUMER_KEY || !env.DARAJA_CONSUMER_SECRET) throw badGateway('Daraja credentials are not configured.');
  const now = Date.now();
  if (cachedToken && now < cachedToken.expiresAt - 60_000) return cachedToken.value;
  const auth = Buffer.from(`${env.DARAJA_CONSUMER_KEY}:${env.DARAJA_CONSUMER_SECRET}`).toString('base64');
  let response: Response;
  try {
    response = await fetch(`${daraja.baseUrl}/oauth/v1/generate?grant_type=client_credentials`, { method: 'GET', headers: { Authorization: `Basic ${auth}` } });
  } catch (error) {
    throw badGateway('Unable to reach Daraja OAuth server.', String(error));
  }
  if (!response.ok) throw badGateway(`Daraja OAuth failed (${response.status}).`);
  const token = (await response.json()) as DarajaToken;
  const expiresIn = Number(token.expires_in) * 1000 || 3_600_000;
  cachedToken = { value: token.access_token, expiresAt: now + expiresIn };
  return token.access_token;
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
  } catch (error) {
    throw badGateway('Unable to reach Daraja STK Push endpoint.', String(error));
  }
  const body = (await response.json()) as StkPushResponse & { errorMessage?: string };
  if (!response.ok || body.ResponseCode !== '0') {
    throw badGateway(body.errorMessage || body.ResponseDescription || body.CustomerMessage || `Daraja STK Push failed (${response.status}).`);
  }
  return { MerchantRequestID: body.MerchantRequestID, CheckoutRequestID: body.CheckoutRequestID, ResponseCode: body.ResponseCode, ResponseDescription: body.ResponseDescription, CustomerMessage: body.CustomerMessage };
}

export interface StkQueryResponse { ResponseCode: string; ResponseDescription: string; MerchantRequestID: string; CheckoutRequestID: string; ResultCode?: string; ResultDesc?: string; }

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
  } catch (error) {
    throw badGateway('Unable to reach Daraja STK Query endpoint.', String(error));
  }
  const body = (await response.json()) as StkQueryResponse;
  if (!response.ok) throw badGateway(`Daraja STK Query failed (${response.status}).`);
  return body;
}

export interface ParsedCallback { checkoutRequestId: string; merchantRequestId: string; resultCode: number; resultDescription: string; amount?: number; mpesaReceiptNumber?: string; transactionDate?: Date; phoneNumber?: string; }

export function parseMpesaCallback(payload: unknown): ParsedCallback {
  const body = payload as { Body?: { stkCallback?: Record<string, unknown> } };
  const stk = body?.Body?.stkCallback;
  if (!stk) throw badRequest('Invalid M-Pesa callback payload.');
  const checkoutRequestId = String(stk.CheckoutRequestID ?? '');
  const merchantRequestId = String(stk.MerchantRequestID ?? '');
  const resultCode = Number(stk.ResultCode ?? -1);
  const resultDescription = String(stk.ResultDesc ?? stk.ResultDescription ?? '');
  let amount: number | undefined;
  let mpesaReceiptNumber: string | undefined;
  let transactionDateRaw: string | undefined;
  let phoneNumber: string | undefined;
  const metadata = (stk.CallbackMetadata as { Item?: Array<{ Name: string; Value?: unknown }> } | undefined)?.Item;
  if (Array.isArray(metadata)) {
    const get = (name: string) => metadata.find((item) => item.Name === name)?.Value;
    const amountValue = get('Amount');
    amount = amountValue === undefined ? undefined : Number(amountValue);
    const receipt = get('MpesaReceiptNumber');
    mpesaReceiptNumber = receipt === undefined ? undefined : String(receipt);
    const txDate = get('TransactionDate');
    transactionDateRaw = txDate === undefined ? undefined : String(txDate);
    const phone = get('PhoneNumber');
    phoneNumber = phone === undefined ? undefined : String(phone);
  }
  const transactionDate = transactionDateRaw ? parseDarajaDate(transactionDateRaw) ?? undefined : undefined;
  return { checkoutRequestId, merchantRequestId, resultCode, resultDescription, amount, mpesaReceiptNumber, transactionDate, phoneNumber };
}

export function isCallbackSuccess(resultCode: number): boolean { return resultCode === 0; }
