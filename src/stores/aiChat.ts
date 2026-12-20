import { reactive } from 'vue';
import {
  AI_MAX_MESSAGE_LENGTH,
  aiErrorMessage,
  startAiChat,
  type AiChatError,
  type AiChatHandle,
  type AiMessage,
  type AiRole,
} from '@/services/ai';

export interface AiChatMessage {
  role: AiRole;
  content: string;
}

interface AiChatState {
  messages: AiChatMessage[];
  streaming: boolean;
  error: string | null;
}

/** 与 Flutter 的 aiChatProvider 一致：页面反复进出时保留同一份会话，只在内存里，不落盘。 */
const state = reactive<AiChatState>({
  messages: [],
  streaming: false,
  error: null,
});

let activeHandle: AiChatHandle | null = null;
let generation = 0;

function buildHistory(): AiMessage[] {
  return state.messages
    .filter((message) => message.content.trim().length > 0)
    .map((message) => ({ role: message.role, content: message.content }));
}

function send(raw: string): boolean {
  if (state.streaming) return false;
  const text = raw.trim();
  if (!text) return false;
  if (Array.from(text).length > AI_MAX_MESSAGE_LENGTH) {
    state.error = `单条消息最多 ${AI_MAX_MESSAGE_LENGTH} 个字。`;
    return false;
  }

  state.error = null;
  state.messages.push({ role: 'user', content: text });
  state.messages.push({ role: 'assistant', content: '' });
  state.streaming = true;

  const token = ++generation;
  activeHandle = startAiChat(buildHistory(), {
    onDelta(delta: string): void {
      if (token !== generation) return;
      const last = state.messages[state.messages.length - 1];
      if (last && last.role === 'assistant') last.content += delta;
    },
    onDone(): void {
      if (token !== generation) return;
      activeHandle = null;
      state.streaming = false;
      const last = state.messages[state.messages.length - 1];
      if (last && last.role === 'assistant' && last.content.trim().length === 0) {
        state.messages.pop();
        state.error = 'AI 没有给出回答，稍后再试。';
      }
    },
    onError(error: AiChatError): void {
      if (token !== generation) return;
      activeHandle = null;
      state.streaming = false;
      const last = state.messages[state.messages.length - 1];
      if (last && last.role === 'assistant' && last.content.trim().length === 0) {
        state.messages.pop();
      }
      const message = error.message && error.message.trim() ? error.message : aiErrorMessage(error.code);
      state.error = message || '出了点问题，稍后再试。';
    },
  });
  return true;
}

function stop(): void {
  if (!state.streaming) return;
  generation += 1;
  activeHandle?.abort();
  activeHandle = null;
  state.streaming = false;
  const last = state.messages[state.messages.length - 1];
  if (last && last.role === 'assistant' && last.content.trim().length === 0) state.messages.pop();
}

function clear(): void {
  generation += 1;
  activeHandle?.abort();
  activeHandle = null;
  state.messages = [];
  state.streaming = false;
  state.error = null;
}

export function useAiChat() {
  return { state, send, stop, clear };
}
