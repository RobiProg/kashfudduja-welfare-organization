"use client";

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { StatusBadge } from '@/components/ui/status-badge';

function PaymentReturnContent() {
  const searchParams = useSearchParams();
  const rawStatus = (searchParams.get('status') || '').toLowerCase();
  const transactionId =
    searchParams.get('invoice_number') ||
    searchParams.get('transactionId') ||
    searchParams.get('tran_id');
  const sessionKey = searchParams.get('sessionkey') || searchParams.get('sessionKey');

  const isExplicitCancel = rawStatus === 'canceled' || rawStatus === 'cancelled';
  const isExplicitFail = rawStatus === 'failed';
  const shouldVerify = Boolean(transactionId || sessionKey) && !isExplicitCancel && !isExplicitFail;

  const [state, setState] = useState<{
    loading: boolean;
    status: 'COMPLETED' | 'FAILED' | 'CANCELLED' | 'PENDING';
    receiptNo?: string | null;
    txId?: string | null;
    error?: string;
  }>({
    loading: shouldVerify,
    status: isExplicitFail ? 'FAILED' : isExplicitCancel ? 'CANCELLED' : 'PENDING',
    txId: transactionId,
  });

  useEffect(() => {
    if (!shouldVerify) return;

    let active = true;
    fetch('/api/payments/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        transactionId: transactionId || undefined,
        sessionKey: sessionKey || undefined,
      }),
    })
      .then(async (res) => {
        const data = await res.json();
        if (!active) return;
        if (res.ok && data.status === 'COMPLETED') {
          setState({
            loading: false,
            status: 'COMPLETED',
            receiptNo: data.receiptNo,
            txId: data.transactionId,
          });
        } else if (res.ok && data.status === 'PENDING') {
          setState({
            loading: false,
            status: 'PENDING',
            txId: data.transactionId || transactionId,
            error: 'Payment is still processing at Paystation. Please refresh shortly.',
          });
        } else {
          setState({
            loading: false,
            status: 'FAILED',
            txId: data.transactionId || transactionId,
            error: data.error || 'Payment could not be verified.',
          });
        }
      })
      .catch(() => {
        if (!active) return;
        setState({
          loading: false,
          status: 'PENDING',
          txId: transactionId,
          error: 'Could not reach verification server. Please check back shortly.',
        });
      });

    return () => {
      active = false;
    };
  }, [sessionKey, shouldVerify, transactionId]);

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-lg">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <CardTitle>
              {state.loading
                ? 'Verifying Payment...'
                : state.status === 'COMPLETED'
                  ? 'Payment Successful'
                  : state.status === 'CANCELLED'
                    ? 'Payment Cancelled'
                    : state.status === 'FAILED'
                      ? 'Payment Failed'
                      : 'Payment Pending'}
            </CardTitle>
            {!state.loading && state.status && <StatusBadge status={state.status} />}
          </CardHeader>
          <CardContent className="space-y-4">
            {state.loading && (
              <p className="text-slate-600 text-sm">Please wait while we confirm your transaction with Paystation.</p>
            )}
            {!state.loading && state.status === 'COMPLETED' && (
              <div className="space-y-2 rounded-lg bg-emerald-50 border border-emerald-200 p-4">
                <p className="text-emerald-800 font-medium text-sm">Thank you! Your payment has been confirmed.</p>
                {state.receiptNo && (
                  <p className="text-xs text-emerald-700">
                    Receipt Number: <span className="font-mono font-semibold">{state.receiptNo}</span>
                  </p>
                )}
              </div>
            )}
            {!state.loading && state.error && (
              <p className="text-sm text-rose-600">{state.error}</p>
            )}
            <div className="flex flex-wrap gap-3 pt-2">
              {state.status === 'COMPLETED' && state.txId && (
                <Button asChild variant="outline">
                  <a href={`/api/receipts/${state.txId}`} target="_blank" rel="noreferrer">
                    Download Receipt (PDF)
                  </a>
                </Button>
              )}
              <Button asChild>
                <Link href="/dashboard">Go to Dashboard</Link>
              </Button>
              <Button asChild variant="ghost">
                <Link href="/">Home</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function PaymentReturnPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-50 flex items-center justify-center px-4 py-12 text-sm text-slate-600">Processing...</div>}>
      <PaymentReturnContent />
    </Suspense>
  );
}
