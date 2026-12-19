import { RiskVectorApp } from "@/components/RiskVectorApp";
import { getGeminiModel, hasGeminiApiKey } from "@/lib/ai";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const aiConfigured = hasGeminiApiKey();
  const aiModel = aiConfigured ? getGeminiModel() : null;

  return (
    <RiskVectorApp
      initialAiConfigured={aiConfigured}
      initialAiModel={aiModel}
    />
  );
}
