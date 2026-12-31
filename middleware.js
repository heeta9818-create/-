import { NextResponse } from "next/server";
import { APP_ORIGIN } from "./app/lib/helper/host.js";

// 안드로이드 앱이 손님용 주소 네 개를 쓸 수 있게 한다. 관리자 주소는 열지 않는다.
export const config = { matcher: ["/api/helper/info", "/api/helper/parse", "/api/helper/home", "/api/helper/preview"] };
export function middleware(req) {
  const app = req.headers.get("origin") === APP_ORIGIN;
  const res = app && req.method === "OPTIONS" ? new NextResponse(null, { status: 204 }) : NextResponse.next();
  res.headers.set("Vary", "Origin");
  if (app) {
    res.headers.set("Access-Control-Allow-Origin", APP_ORIGIN);
    res.headers.set("Access-Control-Allow-Headers", "Content-Type");
    res.headers.set("Access-Control-Allow-Methods", "GET, POST");
  }
  return res;
}
