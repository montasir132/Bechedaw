import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { fetchOrderDetailsWithToken, verifyOrderPayment, type Order } from "@/lib/marketplace-api";
import { ApiError } from "@/lib/menu-api";
import Link from "next/link";

/**
 * Marketplace order checkout return page (success_url).
 * Verifies the payment via the backend and shows the result.
 */
export default async function CheckoutSuccess({
  searchParams,
}: {
  searchParams: Promise<{ session_id?: string }>;
}) {
  const { session_id } = await searchParams;

  // Verification needs the signed-in user (Better Auth session cookie).
  const hdrs = await headers();
  const session = await auth.api.getSession({ headers: hdrs });
  const user = session?.user;
  if (!user) {
    const back = `/checkout/success?session_id=${encodeURIComponent(session_id ?? "")}`;
    redirect(`/sign-in?next=${encodeURIComponent(back)}`);
  }

  if (!session_id || !session_id.startsWith("cs_")) {
    return (
      <main className="mx-auto w-full max-w-xl px-4 py-10 sm:py-16">
        <CheckoutResult
          status="invalid"
          message="Invalid or missing checkout session."
          order={null}
        />
      </main>
    );
  }

  let status: "success" | "pending" | "failed" | "expired" | "invalid" = "invalid";
  let message = "";
  let order: Order | null = null;

  // This is a Server Component: the browser authClient cannot mint a JWT
  // here (that was the "Token Error: {}" bug). Mint the JWT server-side from
  // the same session cookie instead, then call the backend with it. Payment
  // itself is still verified by the backend (Stripe session lookup +
  // idempotent finalize) — never trusted from this redirect.
  let token: string | null = null;
  try {
    const t = await auth.api.getToken({ headers: hdrs });
    token = t?.token ?? null;
  } catch {
    token = null;
  }
  if (!token) {
    status = "failed";
    message = "Your session couldn't be verified. Please sign in again, then check your orders page — a completed payment is confirmed by the backend automatically.";
    return (
      <main className="mx-auto w-full max-w-xl px-4 py-10 sm:py-16">
        <CheckoutResult status={status} message={message} order={null} />
      </main>
    );
  }

  try {
    const result = await verifyOrderPayment(session_id, token);
    if (result.paymentStatus === "paid") {
      status = "success";
      message = "Your payment was successful! The order has been confirmed.";
      // Fetch order details for display (same server-minted token).
      try {
        order = await fetchOrderDetailsWithToken(result.orderId, token);
      } catch {
        // Order fetch failed but payment succeeded.
      }
    } else if (result.paymentStatus === "pending") {
      status = "pending";
      message = "Payment is still processing. Please check your orders page shortly.";
    } else {
      status = "failed";
      message = "Payment was not completed. Please try again.";
    }
  } catch (err) {
    if (err instanceof ApiError) {
      if (err.status === 409 && err.message.includes("expired")) {
        status = "expired";
        message = "This checkout session has expired. Please start a new order.";
      } else {
        status = "failed";
        message = err.message;
      }
    } else {
      status = "failed";
      message = "Could not verify payment. Please check your orders page.";
    }
  }

  return (
    <main className="mx-auto w-full max-w-xl px-4 py-10 sm:py-16">
      <CheckoutResult status={status} message={message} order={order} />
    </main>
  );
}

function CheckoutResult({
  status,
  message,
  order,
}: {
  status: "success" | "pending" | "failed" | "expired" | "invalid";
  message: string;
  order: Order | null;
}) {
  const icons = {
    success: (
      <svg className="w-16 h-16 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
      </svg>
    ),
    pending: (
      <svg className="w-16 h-16 text-yellow-500 animate-spin" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
      </svg>
    ),
    failed: (
      <svg className="w-16 h-16 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
      </svg>
    ),
    expired: (
      <svg className="w-16 h-16 text-orange-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    ),
    invalid: (
      <svg className="w-16 h-16 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
      </svg>
    ),
  };

  const titles = {
    success: "Payment Successful",
    pending: "Payment Pending",
    failed: "Payment Failed",
    expired: "Session Expired",
    invalid: "Invalid Session",
  };

  return (
    <div className="text-center space-y-6">
      <div className="mx-auto">{icons[status]}</div>
      <h1 className="text-2xl font-bold text-foreground">{titles[status]}</h1>
      <p className="text-muted-foreground max-w-md mx-auto">{message}</p>

      {order && (
        <div className="rounded-xl border border-border bg-card p-6 text-left space-y-3 max-w-md mx-auto">
          <h2 className="text-lg font-semibold">Order Details</h2>
          <dl className="grid gap-2 sm:grid-cols-2 text-sm">
            <dt className="text-muted-foreground">Order ID</dt>
            <dd className="font-mono text-xs break-all">{order.id}</dd>
            <dt className="text-muted-foreground">Listing</dt>
            <dd className="font-semibold">{order.listingTitle}</dd>
            <dt className="text-muted-foreground">Amount</dt>
            <dd className="font-semibold">{order.amount} {order.currency.toUpperCase()}</dd>
            <dt className="text-muted-foreground">Status</dt>
            <dd className="font-semibold capitalize">{order.status}</dd>
          </dl>
        </div>
      )}

      <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-4">
        <Link
          href="/dashboard/orders"
          className="w-full sm:w-auto rounded-xl bg-primary px-6 py-3 text-center text-sm font-bold text-white hover:bg-primary-hover transition"
        >
          View My Orders
        </Link>
        <Link
          href="/marketplace"
          className="w-full sm:w-auto rounded-xl border border-border bg-card px-6 py-3 text-center text-sm font-bold text-foreground hover:bg-muted transition"
        >
          Continue Shopping
        </Link>
      </div>
    </div>
  );
}