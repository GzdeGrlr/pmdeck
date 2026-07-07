import NextAuth from "next-auth";
import { authConfig } from "@/auth.config";

// Edge middleware: session check only (no DB). The `authorized` callback in
// auth.config.ts decides which paths require a signed-in user.
export default NextAuth(authConfig).auth;

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/projects/:path*",
    "/generate/:path*",
    "/outputs/:path*",
    "/settings/:path*",
    "/dashboard",
    "/projects",
    "/generate",
  ],
};
