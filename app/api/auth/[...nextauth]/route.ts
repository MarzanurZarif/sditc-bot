import NextAuth from "next-auth";
import { NextRequest } from "next/server";
import { authOptions } from "@/lib/auth";

const handler = NextAuth(authOptions);

// Discord now appends an RFC 9207 `iss` parameter to the OAuth callback. next-auth v4
// (openid-client) throws "issuer must be configured on the issuer" when it sees it,
// because the Discord provider has no issuer set. We remove the parameter before
// next-auth reads the request.
function withoutIss(req: NextRequest) {
    const url = new URL(req.url);
    if (!url.searchParams.has("iss")) return req;
    url.searchParams.delete("iss");
    return new NextRequest(url, req);
}

export async function GET(req: NextRequest, ctx: any) {
    return handler(withoutIss(req), ctx);
}
export async function POST(req: NextRequest, ctx: any) {
    return handler(req, ctx);
}