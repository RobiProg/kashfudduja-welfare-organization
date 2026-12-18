const PAYSTATION_API_URL = process.env.PAYSTATION_SANDBOX === 'true'
  ? 'https://sandbox.paystation.com.bd/api'
  : 'https://api.paystation.com.bd/api';

const STORE_ID = process.env.PAYSTATION_STORE_ID!;
const API_KEY = process.env.PAYSTATION_API_KEY!;

interface PaystationInitiateRequest {
  store_id: string;
  tran_id: string;
  amount: number;
  currency: string;
  success_url: string;
  fail_url: string;
  cancel_url: string;
  ipn_url: string;
  cus_name: string;
  cus_email: string;
  cus_phone: string;
  cus_add1: string;
  cus_city: string;
  cus_country: string;
  shipping_method: string;
  product_name: string;
  product_category: string;
  product_profile: string;
}

interface PaystationInitiateResponse {
  status: 'SUCCESS' | 'FAILED';
  gateway_url?: string;
  sessionkey?: string;
  message?: string;
}

interface PaystationVerifyResponse {
  status: 'VALID' | 'INVALID' | 'FAILED';
  tran_id: string;
  amount: number;
  currency: string;
  card_type?: string;
  card_issuer?: string;
  card_brand?: string;
  card_issuer_country?: string;
  currency_amount?: number;
  currency_type?: string;
  currency_rate?: number;
  verify_sign?: string;
  verify_key?: string;
  risk_level?: string;
  risk_title?: string;
}

export async function initiatePayment(params: {
  tranId: string;
  amount: number;
  currency: 'BDT';
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  customerAddress: string;
  productName: string;
  successUrl: string;
  failUrl: string;
  cancelUrl: string;
  ipnUrl: string;
}): Promise<{ gatewayUrl: string; sessionKey: string }> {
  const requestBody: PaystationInitiateRequest = {
    store_id: STORE_ID,
    tran_id: params.tranId,
    amount: params.amount,
    currency: params.currency,
    success_url: params.successUrl,
    fail_url: params.failUrl,
    cancel_url: params.cancelUrl,
    ipn_url: params.ipnUrl,
    cus_name: params.customerName,
    cus_email: params.customerEmail,
    cus_phone: params.customerPhone,
    cus_add1: params.customerAddress,
    cus_city: 'Dhaka',
    cus_country: 'Bangladesh',
    shipping_method: 'NO',
    product_name: params.productName,
    product_category: 'Donation',
    product_profile: 'general',
  };

  const response = await fetch(`${PAYSTATION_API_URL}/initiate`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Basic ${Buffer.from(`${STORE_ID}:${API_KEY}`).toString('base64')}`,
    },
    body: JSON.stringify(requestBody),
  });

  const data: PaystationInitiateResponse = await response.json();

  if (data.status !== 'SUCCESS' || !data.gateway_url || !data.sessionkey) {
    throw new Error(data.message || 'Payment initiation failed');
  }

  return {
    gatewayUrl: data.gateway_url,
    sessionKey: data.sessionkey,
  };
}

export async function verifyPayment(sessionKey: string): Promise<PaystationVerifyResponse> {
  const response = await fetch(`${PAYSTATION_API_URL}/verify`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Basic ${Buffer.from(`${STORE_ID}:${API_KEY}`).toString('base64')}`,
    },
    body: JSON.stringify({ sessionkey: sessionKey }),
  });

  const data: PaystationVerifyResponse = await response.json();
  return data;
}

export async function queryPayment(tranId: string): Promise<PaystationVerifyResponse> {
  const response = await fetch(`${PAYSTATION_API_URL}/query`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Basic ${Buffer.from(`${STORE_ID}:${API_KEY}`).toString('base64')}`,
    },
    body: JSON.stringify({ tran_id: tranId }),
  });

  const data: PaystationVerifyResponse = await response.json();
  return data;
}

export function isPaymentSuccessful(verifyResponse: PaystationVerifyResponse): boolean {
  return verifyResponse.status === 'VALID';
}

export function getReturnUrls(baseUrl: string) {
  return {
    successUrl: `${baseUrl}/payments/return?status=success`,
    failUrl: `${baseUrl}/payments/return?status=failed`,
    cancelUrl: `${baseUrl}/payments/return?status=cancelled`,
    ipnUrl: `${baseUrl}/api/payments/webhook`,
  };
}