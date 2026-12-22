import { config, publicConfig } from "@/lib/provider";
import { summarize } from "@/lib/summarize";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

function env() {
  const { LLM_PROVIDER, GROQ_API_KEY, GROQ_MODEL, OPENAI_API_KEY, OPENAI_MODEL } = process.env;
  return { LLM_PROVIDER, GROQ_API_KEY, GROQ_MODEL, OPENAI_API_KEY, OPENAI_MODEL };
}

export function GET() {
  return Response.json(publicConfig(env()), { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  return summarize(request, config(env()));
}
