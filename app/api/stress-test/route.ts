import { NextRequest, NextResponse } from "next/server";
import { generateRiskInsight } from "@/lib/ai";
import {
  checkDistributedRateLimit,
  getClientIp,
  stressTestLimiter,
} from "@/lib/rateLimit";
import {
  DEFAULT_SENSITIVITY_MATRIX,
  StressEngineError,
  runStressTest,
} from "@/lib/stressEngine";
import type { StressTestResponse } from "@/lib/types";
import { stressTestRequestSchema } from "@/lib/validation";

export const runtime = "nodejs";

const MAX_BODY_BYTES = 100 * 1024; // 100 KB
const NO_STORE_HEADERS = { "Cache-Control": "no-store, max-age=0" };

export async function POST(request: NextRequest) {
  const ip = getClientIp(request.headers);
  const limit = await checkDistributedRateLimit({
    routeKey: "stress-test",
    ip,
    fallbackLimiter: stressTestLimiter,
    maxRequests: 30,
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
        { error: "Request payload exceeds 100 KB limit." },
        { status: 413, headers: NO_STORE_HEADERS }
      );
    }
    rawText = await request.text();
    if (Buffer.byteLength(rawText, "utf8") > MAX_BODY_BYTES) {
      return NextResponse.json(
        { error: "Request payload exceeds 100 KB limit." },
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

  const parsed = stressTestRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid stress-test request payload.",
        details: parsed.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        })),
      },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const { holdings, factors, scenarioLabel, customMatrix } = parsed.data;

  // Authoritative server-side recalculation — never trust client-calculated totals.
  let mathResult;
  try {
    mathResult = runStressTest(
      holdings,
      factors,
      scenarioLabel,
      customMatrix ?? DEFAULT_SENSITIVITY_MATRIX
    );
  } catch (err) {
    const message =
      err instanceof StressEngineError
        ? err.message
        : "Deterministic stress calculation failed.";
    return NextResponse.json(
      { error: message },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const aiOutcome = await generateRiskInsight(mathResult);

  const response: StressTestResponse = {
    source: aiOutcome.source,
    ...(aiOutcome.model ? { model: aiOutcome.model } : {}),
    analyzedAt: new Date().toISOString(),
    mathResult,
    aiInsight: aiOutcome.insight,
    ...(aiOutcome.fallbackReason
      ? { fallbackReason: aiOutcome.fallbackReason }
      : {}),
  };

  return NextResponse.json(response, {
    status: 200,
    headers: {
      ...NO_STORE_HEADERS,
      "X-RateLimit-Remaining": String(limit.remaining),
    },
  });
}
