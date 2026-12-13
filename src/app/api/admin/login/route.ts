import { NextRequest } from "next/server";
import { z } from "zod";
import {
  ADMIN_COOKIE_NAME,
  createAdminSessionToken,
} from "@/lib/security/adminAuth";
import { errorResponse, okResponse } from "@/lib/validation/api";

const LoginSchema = z.object({
  password: z.string().min(1),
});

export async function POST(req: NextRequest) {
  try {
    const body = LoginSchema.safeParse(await req.json());
    if (!body.success) {
      return errorResponse("INVALID_BODY", "Password is required.", 400);
    }

    const expected = process.env.ADMIN_PASSWORD;
    if (!expected || body.data.password !== expected) {
      return errorResponse("UNAUTHORIZED", "Invalid responder password.", 401);
    }

    const token = createAdminSessionToken();
    const isHttps =
      req.nextUrl.protocol === "https:" ||
      req.headers.get("x-forwarded-proto") === "https";
    const res = okResponse({ authenticated: true });
    res.cookies.set(ADMIN_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: isHttps,
      path: "/",
      maxAge: 12 * 60 * 60,
    });
    return res;
  } catch {
    return errorResponse("LOGIN_FAILED", "Login failed.", 500);
  }
}
