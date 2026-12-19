import { NextRequest, NextResponse } from "next/server";
import { parseScenarioWithAI } from "@/lib/ai";
import {
  checkDistributedRateLimit,
  getClientIp,
  parseScenarioLimiter,
} from "@/lib/rateLimit";
import { parseScenarioRequestSchema } from "@/lib/validation";

export const runtime = "nodejs";

const MAX_BODY_BYTES = 8 * 1024; // 8 KB
const NO_STORE_HEADERS = { "Cache-Control": "no-store, max-age=0" };

export async function POST(request: NextRequest) {
  const ip = getClientIp(request.headers);
  const limit = await checkDistributedRateLimit({
    routeKey: "parse-scenario",
    ip,
    fallbackLimiter: parseScenarioLimiter,
    maxRequests: 20,
    windowSeconds: 60,
  });
  if (!limit.allowed) {
    return NextResponse.json(
      {
        error: `Rate limit exceeded. Please wait ${limit.retryAfterSeconds}s and try again.`,
      },
      {
        status: 429,
        headers: {
          ...NO_STORE_HEADERS,
          "Retry-After": String(limit.retryAfterSeconds),
        },
      }
    );
  }

  let rawText: string;
  try {
    const contentLength = Number(request.headers.get("content-length") ?? "0");
    if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
      return NextResponse.json(
        { error: "Request payload exceeds 8 KB limit." },
        { status: 413, headers: NO_STORE_HEADERS }
      );
    }
    rawText = await request.text();
    if (Buffer.byteLength(rawText, "utf8") > MAX_BODY_BYTES) {
      return NextResponse.json(
        { error: "Request payload exceeds 8 KB limit." },
        { status: 413, headers: NO_STORE_HEADERS }
      );
    }
  } catch {
    return NextResponse.json(
      { error: "Unable to read request body." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  let body: unknown;
  try {
    body = JSON.parse(rawText);
  } catch {
    return NextResponse.json(
      { error: "Request body must be valid JSON." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const parsed = parseScenarioRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid scenario prompt.",
        details: parsed.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        })),
      },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const result = await parseScenarioWithAI(parsed.data.prompt);
  return NextResponse.json(result, {
    status: 200,
    headers: {
      ...NO_STORE_HEADERS,
      "X-RateLimit-Remaining": String(limit.remaining),
    },
  });
}
