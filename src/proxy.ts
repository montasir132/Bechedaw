import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { auth } from "@/lib/auth";

export async function proxy(request: NextRequest) {
    const session = await auth.api.getSession({
        headers: request.headers,
    });

    const user = session?.user;

    // Not authenticated
    if (!user) {
        const signInUrl = new URL("/sign-in", request.url);

        // Remember the requested page
        signInUrl.searchParams.set(
            "callbackUrl",
            request.nextUrl.pathname
        );

        return NextResponse.redirect(signInUrl);
    }

    return NextResponse.next();
}

export const config = {
    matcher: [
        // The dashboard is the only auth-gated public site tree; each role's
        // pages live under it and the server layout re-checks the session.
        "/dashboard/:path*","/listing/:path*",
    ],
};