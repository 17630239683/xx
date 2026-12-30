export interface ModelDescriptor {
  code: string;
  provider: string;
  model: string;
  baseUrl: string;
  enabled: boolean;
  isDefault: boolean;
  capabilities: string[];
}
export interface ChatMessage { role: 'system' | 'user' | 'assistant'; content: string }
export interface ChatRequest { model: string; messages: ChatMessage[]; temperature?: number; maxTokens?: number }
export interface ChatResponse { content: string; model: string; usage?: unknown }
export interface AIProvider { readonly descriptor: ModelDescriptor; chat(input: ChatRequest): Promise<ChatResponse>; healthCheck(): Promise<boolean> }
