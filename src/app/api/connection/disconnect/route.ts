import { NextRequest, NextResponse } from "next/server";
import {
  getSapSessionFromCookies,
  isHttpsRequest,
  SAP_SESSION_COOKIE_NAME,
} from "@/lib/auth/sap-session";
import { closeSapPoolForConfig } from "@/lib/db/sap-client";

export async function POST(request: NextRequest) {
  const currentSession = await getSapSessionFromCookies();
  if (currentSession) {
    await closeSapPoolForConfig(currentSession);
  }

  const response = NextResponse.json(
    { connected: false },
    {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    }
  );

  response.cookies.set({
    name: SAP_SESSION_COOKIE_NAME,
    value: "",
    httpOnly: true,
    sameSite: "strict",
    secure: isHttpsRequest(request),
    path: "/",
    maxAge: 0,
  });

  return response;
}
