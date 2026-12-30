import type { AIProvider, ChatRequest, ChatResponse, ModelDescriptor } from './types.js';

/** OpenAI Chat Completions 兼容协议适配器，可用于国产模型网关及本地模型服务。 */
export class OpenAICompatibleProvider implements AIProvider {
  readonly descriptor: ModelDescriptor;
  private readonly apiKey: string;
  constructor(descriptor: ModelDescriptor, apiKey: string) {
    this.descriptor = descriptor;
    this.apiKey = apiKey;
  }

  async chat(input: ChatRequest): Promise<ChatResponse> {
    if (!this.descriptor.baseUrl) throw new Error(`模型 ${this.descriptor.code} 未配置 baseUrl`);
    const endpoint = `${this.descriptor.baseUrl.replace(/\/$/, '')}/chat/completions`;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(this.apiKey ? { Authorization: `Bearer ${this.apiKey}` } : {}),
      },
      body: JSON.stringify({
        model: this.descriptor.model,
        messages: input.messages,
        temperature: input.temperature ?? 0.3,
        max_tokens: input.maxTokens ?? 4000,
      }),
      signal: AbortSignal.timeout(120_000),
    });
    const body = await response.json().catch(() => ({})) as any;
    if (!response.ok) throw new Error(body?.error?.message || `模型服务请求失败 (${response.status})`);
    const content = body?.choices?.[0]?.message?.content;
    if (typeof content !== 'string' || !content.trim()) throw new Error('模型返回内容为空或格式不兼容');
    return { content, model: body.model || this.descriptor.model, usage: body.usage };
  }

  async healthCheck(): Promise<boolean> {
    try {
      await this.chat({ model: this.descriptor.model, messages: [{ role: 'user', content: 'ping' }], maxTokens: 8 });
      return true;
    } catch { return false; }
  }
}
