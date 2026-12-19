import { NextResponse } from "next/server";
import { getGeminiModel, hasGeminiApiKey } from "@/lib/ai";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const aiConfigured = hasGeminiApiKey();
  return NextResponse.json(
    {
      status: "ok",
      aiConfigured,
      mode: aiConfigured ? "gemini" : "fallback",
      model: aiConfigured ? getGeminiModel() : null,
      timestamp: new Date().toISOString(),
    },
    {
      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    }
  );
}
