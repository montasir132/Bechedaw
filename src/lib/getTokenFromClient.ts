import { authClient } from "./auth-client";

/**
 * Browser-side JWT retrieval via Better Auth's token endpoint (session
 * cookie). NOTE: this only works in the browser — Server Components must
 * mint the token server-side with `auth.api.getToken({ headers })` instead
 * (see /checkout/success). Calling this from the server always fails
 * because there is no browser session there.
 */
interface TokenErrorShape {
    status?: number;
    statusText?: string;
    code?: string;
    message?: string;
}

export const getTokenFromClient = async (): Promise<string> => {
    let data: { token?: string } | null = null;
    let error: TokenErrorShape | null = null;
    try {
        const res = await authClient.token();
        data = res.data;
        error = (res.error as TokenErrorShape | null) ?? null;
    } catch (e) {
        error = { message: e instanceof Error ? e.message : "Network error" };
    }

    if (error || !data?.token) {
        // Log structured fields only — the raw better-fetch error object
        // serializes to `{}` in the console and hides the real cause.
        console.error("Token Error:", {
            status: error?.status,
            statusText: error?.statusText,
            code: error?.code,
            message: error?.message ?? "No token returned (session missing or expired).",
        });
        const suffix = error?.status ? ` (HTTP ${error.status})` : "";
        throw new Error(`Unable to retrieve authentication token${suffix}. Please sign in again.`);
    }

    return data.token;
};