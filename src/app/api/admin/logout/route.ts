import { ADMIN_COOKIE_NAME } from "@/lib/security/adminAuth";
import { okResponse } from "@/lib/validation/api";

export async function POST() {
  const res = okResponse({ authenticated: false });
  res.cookies.delete(ADMIN_COOKIE_NAME);
  return res;
}
