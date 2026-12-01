export class AiGenerationError extends Error {
  usage: { prompt_tokens?: number; completion_tokens?: number; cost?: number } | null = null;
  actualModel?: string;
  constructor(
    public code: string,
    message: string,
    public status = 502,
  ) {
    super(message);
    this.name = "AiGenerationError";
  }
}
