export type ProviderEnv = {
  LLM_PROVIDER?: string;
  GROQ_API_KEY?: string;
  GROQ_MODEL?: string;
  OPENAI_API_KEY?: string;
  OPENAI_MODEL?: string;
};

// No automatic failover: an error on Groq must never trigger paid OpenAI calls.
export function config(env: ProviderEnv) {
  if (env.LLM_PROVIDER !== "groq") {
    return {
      provider: "openai" as const,
      model: env.OPENAI_MODEL?.trim() || "gpt-5.4",
      key: env.OPENAI_API_KEY?.trim(),
    };
  }
  return {
    provider: "groq" as const,
    model: env.GROQ_MODEL?.trim() || "openai/gpt-oss-120b",
    key: env.GROQ_API_KEY?.trim(),
  };
}

export function publicConfig(env: ProviderEnv) {
  const { provider, key } = config(env);
  return { provider, needsKey: provider === "groq" && !key };
}
