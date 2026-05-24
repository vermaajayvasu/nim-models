import { Hono } from "hono";
import { stream } from "hono/streaming";
import { env } from "./lib/env";

const NIM_BASE_URL = "https://integrate.api.nvidia.com/v1";

const app = new Hono();

app.post("/stream", async (c) => {
  const body = await c.req.json<{
    messages: Array<{ role: string; content: string }>;
    model?: string;
    temperature?: number;
    systemPrompt?: string;
    apiKey?: string;
  }>();

  const apiKey = body.apiKey || env.nimApiKey;
  if (!apiKey || apiKey === "nvapi--get-your-key-from-build-nvidia-com") {
    return c.json(
      { error: "NVIDIA API key required. Please add your API key in Settings or set NIM_API_KEY in the .env file. Get your key from build.nvidia.com" },
      400
    );
  }

  const model = body.model || "meta/llama-3.3-70b-instruct";
  const temperature = body.temperature ?? 0.7;

  const messages = [];
  if (body.systemPrompt) {
    messages.push({ role: "system", content: body.systemPrompt });
  }
  messages.push(...body.messages);

  try {
    const response = await fetch(`${NIM_BASE_URL}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages,
        temperature,
        stream: true,
        max_tokens: 4096,
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      return c.json(
        { error: `NIM API error: ${response.status} - ${error}` },
        502
      );
    }

    if (!response.body) {
      return c.json({ error: "No response body from NIM API" }, 502);
    }

    return stream(c, async (s) => {
      const reader = response.body!.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";

          for (const line of lines) {
            const trimmed = line.trim();
            if (trimmed.startsWith("data: ")) {
              const data = trimmed.slice(6);
              if (data === "[DONE]") {
                await s.write("event: done\ndata: [DONE]\n\n");
                return;
              }
              try {
                const parsed = JSON.parse(data);
                const content = parsed.choices?.[0]?.delta?.content;
                if (content) {
                  await s.write(
                    `data: ${JSON.stringify({ content })}\n\n`
                  );
                }
              } catch {
                // Skip invalid JSON
              }
            }
          }
        }

        const finalChunk = buffer.trim();
        if (finalChunk.startsWith("data: ")) {
          const data = finalChunk.slice(6);
          if (data && data !== "[DONE]") {
            try {
              const parsed = JSON.parse(data);
              const content = parsed.choices?.[0]?.delta?.content;
              if (content) {
                await s.write(`data: ${JSON.stringify({ content })}\n\n`);
              }
            } catch {
              // Ignore trailing partial frame
            }
          }
        }
      } finally {
        reader.releaseLock();
      }
    });
  } catch (error) {
    return c.json(
      {
        error: `Failed to connect to NIM API: ${error instanceof Error ? error.message : String(error)}`,
      },
      502
    );
  }
});

app.post("/models", async (c) => {
  const apiKey = env.nimApiKey;
  if (!apiKey || apiKey === "nvapi--get-your-key-from-build-nvidia-com") {
    return c.json({ error: "NIM_API_KEY not configured" }, 500);
  }

  try {
    const response = await fetch(`${NIM_BASE_URL}/models`, {
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
    });

    if (!response.ok) {
      return c.json(
        { error: `Failed to fetch models: ${response.status}` },
        502
      );
    }

    const data = await response.json();
    return c.json(data);
  } catch (error) {
    return c.json(
      {
        error: `Failed to fetch models: ${error instanceof Error ? error.message : String(error)}`,
      },
      502
    );
  }
});

export default app;
