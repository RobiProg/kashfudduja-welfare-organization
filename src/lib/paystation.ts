function getBaseUrl(): string {
  const custom = process.env.PAYSTATION_BASE_URL?.trim();
  if (custom) return custom.replace(/\/+$/, '');
  return process.env.PAYSTATION_SANDBOX === 'true'
    ? 'https://sandbox.paystation.com.bd'
    : 'https://api.paystation.com.bd';
}

function getCredentials() {
  const merchantId = (
    process.env.PAYSTATION_MERCHANT_ID ||
    process.env.PAYSTATION_STORE_ID ||
    ''
  ).trim();
  const password = (
    process.env.PAYSTATION_PASSWORD ||
    process.env.PAYSTATION_API_KEY ||
    ''
  ).trim();
  return { merchantId, password };
}

interface PaystationInitiateResponse {
  status_code?: string | number;
  status?: string;
  message?: string;
  payment_url?: string;
  gateway_url?: string;
  invoice_number?: string;
  payment_amount?: string | number;
}

export interface PaystationVerifyResponse {
  status: 'VALID' | 'PENDING' | 'FAILED';
  tran_id: string;
  trx_id: string;
  amount: number;
  currency: string;
  payment_method?: string;
  raw?: unknown;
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
  failUrl?: string;
  cancelUrl?: string;
  ipnUrl?: string;
}): Promise<{ gatewayUrl: string; sessionKey: string }> {
  const baseUrl = getBaseUrl();
  const { merchantId, password } = getCredentials();

  if (!merchantId || !password) {
    throw new Error('Paystation credentials are not configured');
  }

  const requestBody = {
    merchantId,
    password,
    invoice_number: params.tranId,
    currency: params.currency,
    payment_amount: String(params.amount),
    reference: params.tranId,
    cust_name: params.customerName || 'Donor',
    cust_phone: params.customerPhone || '01700000000',
    cust_email: params.customerEmail || 'donor@kashfudduja.org',
    cust_address: params.customerAddress || 'Dhaka, Bangladesh',
    callback_url: params.successUrl,
    checkout_items: params.productName,
  };

  const response = await fetch(`${baseUrl}/initiate-payment`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(requestBody),
  });

  const data = (await response.json()) as PaystationInitiateResponse;
  const paymentUrl = data.payment_url || data.gateway_url;
  const ok =
    (String(data.status_code) === '200' || data.status?.toLowerCase() === 'success') &&
    Boolean(paymentUrl);

  if (!ok || !paymentUrl) {
    throw new Error(data.message || 'Paystation payment initiation failed');
  }

  return {
    gatewayUrl: paymentUrl,
    sessionKey: data.invoice_number || params.tranId,
  };
}

export async function queryPayment(tranId: string): Promise<PaystationVerifyResponse> {
  const baseUrl = getBaseUrl();
  const { merchantId } = getCredentials();

  if (!merchantId) {
    throw new Error('Paystation merchantId is not configured');
  }

  const response = await fetch(`${baseUrl}/transaction-status`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      merchantId,
    },
    body: JSON.stringify({ invoice_number: tranId }),
  });

  const json = (await response.json()) as {
    status_code?: string | number;
    status?: string;
    message?: string;
    data?: {
      invoice_number?: string;
      trx_status?: string;
      trx_id?: string;
      payment_amount?: string | number;
      request_amount?: string | number;
      payment_method?: string;
    };
  };

  const trxStatus = json.data?.trx_status?.toLowerCase() || '';
  const invoice = json.data?.invoice_number || tranId;
  const trxId = json.data?.trx_id || invoice;
  const amount = Number(json.data?.payment_amount ?? json.data?.request_amount ?? 0);

  let status: 'VALID' | 'PENDING' | 'FAILED' = 'FAILED';
  if (trxStatus === 'successful' || trxStatus === 'success' || trxStatus === 'valid') {
    status = 'VALID';
  } else if (trxStatus === 'processing' || trxStatus === 'pending' || trxStatus === 'initiated') {
    status = 'PENDING';
  }

  return {
    status,
    tran_id: invoice,
    trx_id: trxId,
    amount,
    currency: 'BDT',
    payment_method: json.data?.payment_method,
    raw: json,
  };
}

export async function verifyPayment(invoiceOrSession: string): Promise<PaystationVerifyResponse> {
  return queryPayment(invoiceOrSession);
}

export function isPaymentSuccessful(verifyResponse: PaystationVerifyResponse): boolean {
  return verifyResponse.status === 'VALID';
}

export function getReturnUrls(baseUrl: string) {
  return {
    successUrl: `${baseUrl}/payments/return`,
    failUrl: `${baseUrl}/payments/return`,
    cancelUrl: `${baseUrl}/payments/return`,
    ipnUrl: `${baseUrl}/api/payments/webhook`,
  };
}
