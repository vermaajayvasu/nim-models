export type ModelOption = {
  value: string;
  label: string;
  group?: string;
};

export const MODEL_GROUP_ORDER = [
  "Popular",
  "Reasoning",
  "Multimodal",
  "NVIDIA",
  "General",
];

export const MODEL_OPTIONS: ModelOption[] = [
  { value: "meta/llama-3.3-70b-instruct", label: "Llama 3.3 70B", group: "Popular" },
  { value: "meta/llama-3.1-70b-instruct", label: "Llama 3.1 70B", group: "Popular" },
  { value: "meta/llama-3.1-8b-instruct", label: "Llama 3.1 8B", group: "Popular" },
  { value: "deepseek-ai/deepseek-v4-flash", label: "DeepSeek V4 Flash", group: "Reasoning" },
  { value: "deepseek-ai/deepseek-v4-pro", label: "DeepSeek V4 Pro", group: "Reasoning" },
  { value: "deepseek-ai/deepseek-v3.2", label: "DeepSeek V3.2", group: "Reasoning" },
  { value: "deepseek-ai/deepseek-r1", label: "DeepSeek R1", group: "Reasoning" },
  { value: "moonshotai/kimi-k2.6", label: "Kimi K2.6", group: "Multimodal" },
  { value: "moonshotai/kimi-k2.5", label: "Kimi K2.5", group: "Multimodal" },
  { value: "z-ai/glm5", label: "GLM-5", group: "Reasoning" },
  { value: "z-ai/glm4.7", label: "GLM-4.7", group: "Reasoning" },
  { value: "nvidia/llama-3.1-nemotron-70b-instruct", label: "Nemotron 70B", group: "NVIDIA" },
  { value: "nvidia/llama-3.3-nemotron-super-49b-v1", label: "Nemotron Super 49B", group: "NVIDIA" },
  { value: "mistralai/mixtral-8x7b-instruct-v0.1", label: "Mixtral 8x7B", group: "General" },
  { value: "mistralai/mistral-7b-instruct-v0.3", label: "Mistral 7B", group: "General" },
  { value: "google/gemma-2-9b-it", label: "Gemma 2 9B", group: "General" },
  { value: "google/gemma-2-27b-it", label: "Gemma 2 27B", group: "General" },
  { value: "microsoft/phi-4-multimodal-instruct", label: "Phi-4 Multimodal", group: "Multimodal" },
  { value: "qwen/qwq-32b", label: "Qwen QwQ 32B", group: "Reasoning" },
  { value: "qwen/qwen2.5-7b-instruct", label: "Qwen 2.5 7B", group: "General" },
];

export function getModelLabel(value: string): string {
  return MODEL_OPTIONS.find((model) => model.value === value)?.label ?? value;
}

export function groupModels(models: ModelOption[]) {
  const grouped = new Map<string, ModelOption[]>();
  for (const model of models) {
    const group = model.group ?? "Other";
    const list = grouped.get(group) ?? [];
    list.push(model);
    grouped.set(group, list);
  }
  return grouped;
}
