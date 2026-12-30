import { OpenAICompatibleProvider } from './providers/openai-compatible.js';
import type { AIProvider, ModelDescriptor } from './providers/types.js';

interface ModelConfig extends ModelDescriptor { apiKey: string }
function readConfigs(): ModelConfig[] {
  const raw = process.env.AI_MODELS_JSON;
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as ModelConfig[];
      return parsed.filter((m) => m.code && m.model && m.baseUrl).map((m) => ({
        ...m, enabled: m.enabled !== false, isDefault: Boolean(m.isDefault), capabilities: m.capabilities || ['chat'], apiKey: m.apiKey || '',
      }));
    } catch { throw new Error('AI_MODELS_JSON 不是有效 JSON'); }
  }
  const baseUrl = process.env.AI_BASE_URL || process.env.LOCAL_LLM_BASE_URL || '';
  const model = process.env.AI_MODEL || process.env.LOCAL_LLM_MODEL || '';
  if (!baseUrl || !model) return [];
  return [{
    code: process.env.AI_MODEL_CODE || 'default', provider: process.env.AI_PROVIDER || 'openai-compatible',
    model, baseUrl, apiKey: process.env.AI_API_KEY || '', enabled: true, isDefault: true,
    capabilities: ['chat', 'lesson-generation'],
  }];
}

export class ModelRegistry {
  private providers: AIProvider[];
  constructor() {
    this.providers = readConfigs().map(({ apiKey, ...descriptor }) => new OpenAICompatibleProvider(descriptor, apiKey));
  }
  list() { return this.providers.map((p) => ({ ...p.descriptor, configured: true })); }
  get(code?: string): AIProvider {
    const provider = code
      ? this.providers.find((p) => p.descriptor.code === code && p.descriptor.enabled)
      : this.providers.find((p) => p.descriptor.enabled && p.descriptor.isDefault) || this.providers.find((p) => p.descriptor.enabled);
    if (!provider) throw new Error('尚未配置可用 AI 模型。请在服务端配置 AI_BASE_URL、AI_MODEL、AI_API_KEY，或 AI_MODELS_JSON。');
    return provider;
  }
}
export const modelRegistry = new ModelRegistry();
