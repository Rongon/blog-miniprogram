<script setup lang="ts">
import { computed, ref } from 'vue';
import { onReady, onShow, onUnload } from '@dcloudio/uni-app';
import MarkdownView from '@/components/MarkdownView.vue';
import {
  AI_MAX_MESSAGE_LENGTH,
  aiErrorMessage,
  startAiChat,
  type AiChatError,
  type AiChatHandle,
  type AiMessage,
  type AiRole,
} from '@/services/ai';
import { applyNativeTheme, useTheme } from '@/stores/theme';
import { clearAiChatState, loadAiChatState, saveAiChatState } from '@/utils/aiChatStorage';

const { themeClass } = useTheme();

type MessageStatus = 'done' | 'failed' | 'streaming' | 'stopped' | 'error';

interface ChatMessage {
  id: string;
  role: AiRole;
  content: string;
  /**
   * 用户消息：done = 已进入对话上下文；failed = 本轮没有得到回答（不计入后续历史）。
   * AI 消息：streaming / done / stopped（有部分内容）/ error（有部分内容但中断）。
   */
  status: MessageStatus;
}

interface FailedAttempt {
  message: string;
  code: string;
  question: string;
  userMessageId: string;
  kind: 'error' | 'stopped';
}

interface SuggestionItem {
  prompt: string;
}

const suggestions: SuggestionItem[] = [
  { prompt: '这个博客主要写了什么？' },
  { prompt: '介绍一下 Blog 项目的技术栈和取舍' },
  { prompt: '站点是怎么验证性能优化的？' },
  { prompt: '怎样联系站长？' },
];

/* ---------------- 页面与滚动状态 ---------------- */
const restoredChat = loadAiChatState();
const messages = ref<ChatMessage[]>(restoredChat?.messages ?? []);
const generating = ref(false);
const lastFailed = ref<FailedAttempt | null>(restoredChat?.lastFailed ?? null);
const bottomAnchorId = ref('');
const stickToBottom = ref(true);
const scrollViewportHeight = ref(0);

let idSeq = 0;
let requestSeq = 0;
let activeHandle: AiChatHandle | null = null;
let activeUserId = '';
let activeAssistantId = '';
let activeQuestion = '';
let anchorFlip = false;
let scrollTimer: ReturnType<typeof setTimeout> | null = null;
let suggestionSeq = 0;

function makeId(prefix: string): string {
  idSeq += 1;
  return `${prefix}-${Date.now()}-${idSeq}`;
}

function scrollToBottomSoon(): void {
  // 节流而不是 debounce：连续 token 到达时定时器不会被反复重置，滚动不会一直挨饿。
  if (scrollTimer !== null) return;
  scrollTimer = setTimeout(() => {
    scrollTimer = null;
    anchorFlip = !anchorFlip;
    bottomAnchorId.value = anchorFlip ? 'chat-bottom-b' : 'chat-bottom-a';
  }, 48);
}

function measureScrollViewport(): void {
  uni.createSelectorQuery()
    .select('.chat-scroll')
    .boundingClientRect((rect) => {
      const info = Array.isArray(rect) ? rect[0] : rect;
      if (info && typeof info === 'object' && 'height' in info) {
        const height = Number((info as { height: number }).height);
        if (Number.isFinite(height) && height > 0) scrollViewportHeight.value = height;
      }
    })
    .exec();
}

function onChatScroll(event: { detail?: { scrollTop?: number; scrollHeight?: number; deltaY?: number } }): void {
  const detail = (event && event.detail) || {};
  const top = typeof detail.scrollTop === 'number' ? detail.scrollTop : 0;
  const height = typeof detail.scrollHeight === 'number' ? detail.scrollHeight : 0;
  if (height > 0 && scrollViewportHeight.value > 0) {
    // 距离底部 96px 以内视为“跟随最新内容”；用户往上翻阅读旧消息时停止自动滚动。
    stickToBottom.value = height - top - scrollViewportHeight.value <= 96;
    return;
  }
  const deltaY = typeof detail.deltaY === 'number' ? detail.deltaY : 0;
  if (deltaY < -6) stickToBottom.value = false;
  else if (deltaY > 6) stickToBottom.value = true;
}

/* ---------------- 输入 ---------------- */
const draft = ref('');
const draftLength = computed(() => Array.from(draft.value).length);
const overLimit = computed(() => draftLength.value > AI_MAX_MESSAGE_LENGTH);
const canSend = computed(() => !generating.value && draftLength.value > 0 && !overLimit.value);

function onDraftInput(event: { detail: { value: string } }): void {
  draft.value = event.detail.value;
}

function onConfirm(event?: { detail?: { value?: string } }): void {
  if (event && event.detail && typeof event.detail.value === 'string') {
    draft.value = event.detail.value;
  }
  submitDraft();
}

function submitDraft(): void {
  if (generating.value) return;
  const text = draft.value;
  if (sendQuestion(text)) draft.value = '';
}

function askSuggestion(prompt: string): void {
  if (generating.value) return;
  const current = draft.value.trim();
  if (current && current !== prompt) {
    const thisSeq = ++suggestionSeq;
    uni.showModal({
      title: '使用这个示例问题？',
      content: '输入框里已经有内容，点击示例问题会用它的内容替换当前草稿。',
      confirmText: '使用示例',
      cancelText: '保留草稿',
      success: (result) => {
        if (result.confirm && thisSeq === suggestionSeq && !generating.value) {
          draft.value = '';
          sendQuestion(prompt);
        }
      },
    });
    return;
  }
  draft.value = '';
  sendQuestion(prompt);
}

function notify(title: string, duration = 2000): void {
  uni.showToast({ title, icon: 'none', duration });
}

function persistConversation(): void {
  // 存储配额/权限出错不应打断正在进行的问答；saveAiChatState 内部已吞掉异常。
  saveAiChatState(messages.value, lastFailed.value);
}

/* ---------------- 对话主流程 ---------------- */
function buildHistory(): AiMessage[] {
  // 失败/被停止且没有回答的用户消息、中断且仅部分输出的 AI 消息都不进入后续上下文。
  const history: AiMessage[] = [];
  for (const message of messages.value) {
    if (message.role === 'user') {
      if (message.status === 'done') history.push({ role: 'user', content: message.content });
      continue;
    }
    const usable = message.content.trim().length > 0 && (message.status === 'done' || message.status === 'stopped');
    if (usable) history.push({ role: 'assistant', content: message.content });
  }
  return history;
}

function settleFailure(
  token: number,
  assistantId: string,
  userId: string,
  question: string,
  error: AiChatError,
): void {
  if (token !== requestSeq) return;
  activeHandle = null;
  generating.value = false;

  const user = messages.value.find((item) => item.id === userId);
  if (user && user.status === 'done') user.status = 'failed';
  const assistant = messages.value.find((item) => item.id === assistantId);
  if (assistant) {
    if (assistant.content.trim().length > 0) {
      assistant.status = 'error';
    } else {
      messages.value = messages.value.filter((item) => item.id !== assistantId);
    }
  }
  lastFailed.value = {
    message: error.message || aiErrorMessage(error.code),
    code: error.code,
    question,
    userMessageId: userId,
    kind: 'error',
  };
  activeUserId = '';
  activeAssistantId = '';
  activeQuestion = '';
  persistConversation();
  if (stickToBottom.value) scrollToBottomSoon();
}

/** 返回是否成功发起请求（用于决定是否清空输入框）。 */
function sendQuestion(question: string): boolean {
  if (generating.value) return false;
  const trimmed = question.trim();
  const length = Array.from(trimmed).length;
  if (length === 0) {
    notify('先输入你想问的问题');
    return false;
  }
  if (length > AI_MAX_MESSAGE_LENGTH) {
    notify(`单条消息最多 ${AI_MAX_MESSAGE_LENGTH} 字，请精简后再发送`, 2400);
    return false;
  }

  const userId = makeId('u');
  const assistantId = makeId('a');
  messages.value = [
    ...messages.value,
    { id: userId, role: 'user', content: trimmed, status: 'done' },
    { id: assistantId, role: 'assistant', content: '', status: 'streaming' },
  ];
  lastFailed.value = null;
  stickToBottom.value = true;
  generating.value = true;
  activeUserId = userId;
  activeAssistantId = assistantId;
  activeQuestion = trimmed;

  const token = ++requestSeq;
  const history = buildHistory();

  activeHandle = startAiChat(history, {
    onDelta(text: string): void {
      if (token !== requestSeq) return;
      const assistant = messages.value.find((item) => item.id === assistantId);
      if (!assistant) return;
      assistant.content += text;
      if (stickToBottom.value) scrollToBottomSoon();
    },
    onDone(): void {
      if (token !== requestSeq) return;
      const assistant = messages.value.find((item) => item.id === assistantId);
      if (!assistant || assistant.content.trim().length === 0) {
        settleFailure(token, assistantId, userId, trimmed, {
          code: 'EMPTY_RESPONSE',
          message: aiErrorMessage('EMPTY_RESPONSE'),
        });
        return;
      }
      activeHandle = null;
      generating.value = false;
      assistant.status = 'done';
      lastFailed.value = null;
      activeUserId = '';
      activeAssistantId = '';
      activeQuestion = '';
      persistConversation();
      if (stickToBottom.value) scrollToBottomSoon();
    },
    onError(error: AiChatError): void {
      settleFailure(token, assistantId, userId, trimmed, error);
    },
  });

  scrollToBottomSoon();
  return true;
}

function stopGenerating(): void {
  if (!generating.value) return;
  const token = requestSeq;
  const assistantId = activeAssistantId;
  const userId = activeUserId;
  const question = activeQuestion;

  // 递增序号并 abort：即使底层仍回调也不会写入已停止的会话。
  requestSeq += 1;
  if (activeHandle) {
    activeHandle.abort();
    activeHandle = null;
  }
  generating.value = false;
  activeUserId = '';
  activeAssistantId = '';
  activeQuestion = '';

  const assistant = messages.value.find((item) => item.id === assistantId);
  const user = messages.value.find((item) => item.id === userId);
  if (assistant && assistant.content.trim().length > 0) {
    assistant.status = 'stopped';
    lastFailed.value = null;
  } else {
    if (assistant) messages.value = messages.value.filter((item) => item.id !== assistantId);
    if (user && user.status === 'done') user.status = 'failed';
    if (token === requestSeq - 1) {
      lastFailed.value = {
        message: '已停止生成，这次没有产生回答。可以重新提问，或换一种问法。',
        code: '',
        question,
        userMessageId: userId,
        kind: 'stopped',
      };
    }
  }
  persistConversation();
  if (stickToBottom.value) scrollToBottomSoon();
}

function retryLast(): void {
  if (generating.value) return;
  const failed = lastFailed.value;
  if (!failed) return;
  const index = messages.value.findIndex((item) => item.id === failed.userMessageId);
  if (index < 0) {
    lastFailed.value = null;
    return;
  }
  // 去掉失败的那一轮（用户问题 + 可能的中断残留），再以同一问题重新发起。
  messages.value = messages.value.slice(0, index);
  lastFailed.value = null;
  if (!sendQuestion(failed.question)) {
    // 理论上不会失败（原问题已经过校验）；若失败，恢复可重试状态。
    lastFailed.value = failed;
  }
}

function clearConversation(): void {
  requestSeq += 1;
  if (activeHandle) {
    activeHandle.abort();
    activeHandle = null;
  }
  if (scrollTimer !== null) {
    clearTimeout(scrollTimer);
    scrollTimer = null;
  }
  generating.value = false;
  messages.value = [];
  draft.value = '';
  lastFailed.value = null;
  activeUserId = '';
  activeAssistantId = '';
  activeQuestion = '';
  bottomAnchorId.value = '';
  anchorFlip = false;
  stickToBottom.value = true;
  clearAiChatState();
}

function requestClear(): void {
  if (generating.value) {
    uni.showModal({
      title: '清空对话？',
      content: '正在生成的回答会被立即停止，本机保存的对话记录会一起清除，且无法恢复。',
      confirmText: '清空',
      confirmColor: '#B3443C',
      cancelText: '取消',
      success: (result) => {
        if (result.confirm) clearConversation();
      },
    });
    return;
  }
  if (!messages.value.length) return;
  uni.showModal({
    title: '清空对话？',
    content: '本机保存的对话记录会被清除，无法恢复。之后提问时，最近的对话仍会发送给 AI 服务作为上下文。',
    confirmText: '清空',
    confirmColor: '#B3443C',
    cancelText: '取消',
    success: (result) => {
      if (result.confirm) clearConversation();
    },
  });
}

/* ---------------- 页面生命周期 ---------------- */
onReady(() => {
  measureScrollViewport();
  // 重新进入时若恢复了对话，直接定位到最新一条。
  if (messages.value.length > 0) scrollToBottomSoon();
});

onShow(() => {
  applyNativeTheme();
  // 从系统设置/分屏返回后滚动视口可能变化，下次交互前重新量一次。
  setTimeout(() => measureScrollViewport(), 80);
});

onUnload(() => {
  requestSeq += 1;
  if (activeHandle) {
    activeHandle.abort();
    activeHandle = null;
  }
  if (scrollTimer !== null) {
    clearTimeout(scrollTimer);
    scrollTimer = null;
  }
  // 离开页面即停止生成；生成中的最后一条会由存储层整理为已收到的部分（或标记未完成）。
  persistConversation();
});
</script>

<template>
  <view :class="['chat-page', themeClass]">
    <!-- 顶部：对话标题 + 清空 -->
    <view class="chat-top">
      <view class="shell chat-top-inner">
        <view class="chat-top-copy">
          <text class="eyebrow">RONGON AI · 匿名问答</text>
          <text class="chat-title serif">把问题交给 AI，把判断留给自己。</text>
        </view>
        <view
          v-if="messages.length > 0 || generating"
          class="clear-pill"
          hover-class="clear-pill-hover"
          @tap="requestClear"
        >
          <text class="clear-pill-text">清空对话</text>
        </view>
      </view>
    </view>

    <!-- 消息区 -->
    <scroll-view
      class="chat-scroll"
      scroll-y
      :scroll-into-view="bottomAnchorId"
      :scroll-with-animation="true"
      :enhanced="true"
      :show-scrollbar="false"
      @scroll="onChatScroll"
    >
      <view class="shell chat-stream">
        <!-- 空会话：欢迎与示例问题 -->
        <view v-if="messages.length === 0" class="welcome">
          <view class="welcome-card">
            <view class="welcome-top">
              <view class="welcome-seal">
                <text class="welcome-seal-text serif">问</text>
              </view>
              <view class="welcome-top-copy">
                <text class="eyebrow">ASK RONGON AI</text>
                <text class="welcome-title serif">关于这个站，问我。</text>
              </view>
            </view>
            <text class="welcome-lead">可以聊文章里的技术取舍、项目实践，也可以让我帮你找找这个站的内容。回答由 AI 生成，涉及事实请回原文核对。</text>

            <view class="welcome-divider"></view>
            <text class="welcome-suggest-label">或者，从这些问题开始</text>
            <view class="suggest-list">
              <view
                v-for="(item, index) in suggestions"
                :key="item.prompt"
                class="suggest-item"
                hover-class="suggest-hover"
                @tap="askSuggestion(item.prompt)"
              >
                <text class="suggest-index serif">{{ index + 1 < 10 ? '0' + (index + 1) : index + 1 }}</text>
                <text class="suggest-text">{{ item.prompt }}</text>
                <text class="suggest-arrow">→</text>
              </view>
            </view>
          </view>
          <view class="welcome-foot">
            <view class="welcome-dot"></view>
            <text class="welcome-foot-text">匿名可用 · 不需要登录 · 对话仅保存在本机，可随时清空</text>
          </view>
        </view>

        <!-- 消息列表 -->
        <view v-else class="msg-list">
          <view
            v-for="message in messages"
            :key="message.id"
            :class="['msg-row', message.role === 'user' ? 'msg-row-user' : 'msg-row-ai']"
          >
            <!-- AI 标识：站点字母，不是用户头像 -->
            <view v-if="message.role === 'assistant'" class="ai-badge">
              <text class="ai-badge-text serif">R.</text>
            </view>

            <view :class="['msg-col', message.role === 'user' ? 'msg-col-user' : 'msg-col-ai']">
              <!-- 用户气泡 -->
              <view v-if="message.role === 'user'" class="bubble bubble-user">
                <text class="bubble-text-user" :user-select="true">{{ message.content }}</text>
              </view>

              <!-- AI 气泡：正文按 Markdown 渲染；流式过程中随内容增长 -->
              <view v-else class="bubble bubble-ai">
                <view v-if="message.status === 'streaming' && !message.content" class="typing">
                  <view class="typing-dot typing-dot-1"></view>
                  <view class="typing-dot typing-dot-2"></view>
                  <view class="typing-dot typing-dot-3"></view>
                  <text class="typing-text">正在思考…</text>
                </view>
                <view v-if="message.content" class="ai-markdown">
                  <MarkdownView :markdown="message.content" :selectable="true" :compact="true" />
                </view>
              </view>

              <!-- 消息状态说明 -->
              <view v-if="message.role === 'assistant'" class="msg-meta">
                <template v-if="message.status === 'streaming'">
                  <view class="stream-caret"></view>
                  <text class="msg-meta-text">正在生成</text>
                </template>
                <text v-else-if="message.status === 'stopped'" class="msg-meta-text msg-meta-warn">已停止生成 · 上方为已收到的内容</text>
                <text v-else-if="message.status === 'error'" class="msg-meta-text msg-meta-error">回答中断 · 上方为已收到的部分内容</text>
                <text v-else class="msg-meta-text">AI 生成 · 涉及事实请核对原文</text>
              </view>
              <view v-else-if="message.status === 'failed'" class="msg-meta msg-meta-user">
                <text class="msg-meta-text msg-meta-warn">回答未完成</text>
              </view>
            </view>
          </view>

          <!-- 失败重试卡片 -->
          <view v-if="lastFailed" class="error-row">
            <view class="error-card">
              <view class="error-head">
                <view class="error-mark">
                  <text class="error-mark-text">!</text>
                </view>
                <text class="error-title">{{ lastFailed.kind === 'stopped' ? '已停止生成' : '这次没有完成回答' }}</text>
              </view>
              <text class="error-message">{{ lastFailed.message }}</text>
              <view class="error-foot">
                <text v-if="lastFailed.code" class="error-code">{{ lastFailed.code }}</text>
                <button class="retry-btn" hover-class="retry-btn-hover" @tap="retryLast">
                  {{ lastFailed.kind === 'stopped' ? '重新提问' : '重试这次提问' }}
                </button>
              </view>
            </view>
          </view>
        </view>

        <!-- scroll-into-view 的两个交替锚点，用于流式更新时反复滚到底部 -->
        <view id="chat-bottom-a" class="bottom-anchor"></view>
        <view id="chat-bottom-b" class="bottom-anchor"></view>
      </view>
    </scroll-view>

    <!-- 底部输入区 -->
    <view class="composer">
      <view class="shell composer-inner">
        <view class="composer-row">
          <view :class="['input-wrap', overLimit ? 'input-wrap-over' : '']">
            <textarea
              class="chat-input"
              :value="draft"
              :maxlength="-1"
              placeholder="问点什么……（最多 2000 字）"
              placeholder-class="field-placeholder"
              :show-confirm-bar="false"
              :adjust-position="true"
              :cursor-spacing="24"
              confirm-type="send"
              :confirm-hold="false"
              @input="onDraftInput"
              @confirm="onConfirm"
            />
          </view>
          <button
            v-if="generating"
            class="send-btn stop-btn"
            hover-class="send-btn-hover"
            @tap="stopGenerating"
          >停止</button>
          <button
            v-else
            :class="['send-btn', canSend ? '' : 'send-btn-disabled']"
            :disabled="!canSend"
            hover-class="send-btn-hover"
            @tap="submitDraft"
          >发送</button>
        </view>
        <view class="composer-meta">
          <text :class="['composer-note', overLimit ? 'composer-note-over' : '']">
            {{ overLimit ? '超出 ' + (draftLength - AI_MAX_MESSAGE_LENGTH) + ' 字，请精简后再发送' : '匿名可用 · 每次携带最近 10 条历史' }}
          </text>
          <text :class="['composer-count', overLimit ? 'composer-count-over' : '']">{{ draftLength }}/{{ AI_MAX_MESSAGE_LENGTH }}</text>
        </view>
      </view>
    </view>
  </view>
</template>

<style scoped>
.chat-page {
  height: 100vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background-color: var(--bg);
  color: var(--ink);
  background-image: radial-gradient(circle at 8% 0%, var(--glow-warm) 0, transparent 42%),
    radial-gradient(circle at 96% 4%, var(--glow-accent) 0, transparent 38%);
  background-repeat: no-repeat;
  transition: background-color 0.24s ease, color 0.24s ease;
}

/* 顶部 */
.chat-top {
  flex-shrink: 0;
  padding-top: 20rpx;
  padding-bottom: 14rpx;
}

.chat-top-inner {
  display: flex;
  flex-direction: row;
  align-items: flex-end;
  justify-content: space-between;
}

.chat-top-copy {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.chat-title {
  display: block;
  margin-top: 6rpx;
  font-size: 33rpx;
  font-weight: 700;
  line-height: 1.45;
  letter-spacing: 0.3rpx;
  color: var(--ink);
}

.clear-pill {
  flex-shrink: 0;
  margin-left: 18rpx;
  margin-bottom: 4rpx;
  padding: 10rpx 22rpx;
  border-radius: 999rpx;
  background-color: var(--surface);
  border: 2rpx solid var(--line-soft);
  box-shadow: var(--shadow-soft);
}

.clear-pill-hover {
  opacity: 0.7;
}

.clear-pill-text {
  font-size: 23rpx;
  font-weight: 600;
  line-height: 1.5;
  color: var(--ink-2);
  white-space: nowrap;
}

/* 滚动区 */
.chat-scroll {
  flex: 1;
  height: 0;
  min-height: 0;
  width: 100%;
}

.chat-stream {
  padding-top: 10rpx;
  padding-bottom: 34rpx;
}

.bottom-anchor {
  height: 2rpx;
}

/* 欢迎区 */
.welcome {
  padding-top: 12rpx;
}

.welcome-card {
  position: relative;
  overflow: hidden;
  padding: 32rpx 30rpx 24rpx;
  border-radius: 32rpx;
  background-color: var(--surface);
  border: 2rpx solid var(--line-soft);
  box-shadow: var(--shadow);
}

.welcome-top {
  display: flex;
  flex-direction: row;
  align-items: center;
}

.welcome-seal {
  width: 92rpx;
  height: 92rpx;
  flex-shrink: 0;
  border-radius: 28rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: var(--accent-soft);
  border: 2rpx solid var(--accent-soft);
  transform: rotate(-3deg);
}

.welcome-seal-text {
  font-size: 42rpx;
  font-weight: 700;
  line-height: 1;
  color: var(--accent);
}

.welcome-top-copy {
  flex: 1;
  min-width: 0;
  margin-left: 22rpx;
  display: flex;
  flex-direction: column;
}

.welcome-title {
  display: block;
  margin-top: 4rpx;
  font-size: 42rpx;
  font-weight: 700;
  line-height: 1.4;
  letter-spacing: 0.5rpx;
  color: var(--ink);
}

.welcome-lead {
  display: block;
  margin-top: 22rpx;
  font-size: 27rpx;
  line-height: 1.82;
  color: var(--ink-2);
}

.welcome-divider {
  height: 2rpx;
  margin: 26rpx 0 22rpx;
  background-color: var(--line-soft);
}

.welcome-suggest-label {
  display: block;
  font-size: 22rpx;
  font-weight: 700;
  line-height: 1.6;
  letter-spacing: 2rpx;
  color: var(--muted);
}

.suggest-list {
  margin-top: 10rpx;
}

.suggest-item {
  display: flex;
  flex-direction: row;
  align-items: center;
  padding: 20rpx 16rpx;
  margin-top: 8rpx;
  border-radius: 18rpx;
  border: 2rpx solid transparent;
}

.suggest-item:active {
  opacity: 0.7;
}

.suggest-hover {
  background-color: var(--bg-elev);
  border-color: var(--line-soft);
}

.suggest-index {
  flex-shrink: 0;
  width: 52rpx;
  font-size: 25rpx;
  font-weight: 700;
  line-height: 1.6;
  color: var(--warm);
}

.suggest-text {
  flex: 1;
  min-width: 0;
  font-size: 28rpx;
  font-weight: 500;
  line-height: 1.65;
  color: var(--ink);
}

.suggest-arrow {
  flex-shrink: 0;
  margin-left: 14rpx;
  font-size: 28rpx;
  line-height: 1.6;
  color: var(--accent);
}

.welcome-foot {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  margin-top: 24rpx;
  padding: 0 10rpx;
}

.welcome-dot {
  width: 8rpx;
  height: 8rpx;
  border-radius: 50%;
  background-color: var(--warm);
  margin-right: 12rpx;
}

.welcome-foot-text {
  font-size: 22rpx;
  line-height: 1.7;
  color: var(--muted);
  text-align: center;
}

/* 消息列表 */
.msg-row {
  display: flex;
  flex-direction: row;
  align-items: flex-start;
  margin-bottom: 26rpx;
}

.msg-row-user {
  justify-content: flex-end;
}

.ai-badge {
  flex-shrink: 0;
  width: 60rpx;
  height: 60rpx;
  margin-top: 4rpx;
  margin-right: 14rpx;
  border-radius: 20rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: var(--accent-soft);
}

.ai-badge-text {
  font-size: 25rpx;
  font-weight: 700;
  line-height: 1;
  color: var(--accent);
}

.msg-col {
  display: flex;
  flex-direction: column;
}

.msg-col-ai {
  flex: 1;
  min-width: 0;
  align-items: flex-start;
}

.msg-col-user {
  flex: 0 1 auto;
  max-width: 86%;
  align-items: flex-end;
}

.bubble {
  max-width: 100%;
  word-break: break-word;
  overflow-wrap: break-word;
}

.bubble-user {
  padding: 20rpx 26rpx;
  border-radius: 28rpx 8rpx 28rpx 28rpx;
  background-color: var(--accent);
  box-shadow: var(--shadow-soft);
}

.bubble-text-user {
  display: block;
  font-size: 29rpx;
  line-height: 1.75;
  color: var(--accent-contrast);
  white-space: pre-wrap;
  word-break: break-word;
}

.bubble-ai {
  width: 100%;
  padding: 20rpx 24rpx;
  border-radius: 8rpx 28rpx 28rpx 28rpx;
  background-color: var(--surface);
  border: 2rpx solid var(--line-soft);
  box-shadow: var(--shadow-soft);
}

.ai-markdown {
  width: 100%;
}

/* 正在思考 */
.typing {
  display: flex;
  flex-direction: row;
  align-items: center;
  padding: 6rpx 0;
}

.typing-dot {
  width: 12rpx;
  height: 12rpx;
  border-radius: 50%;
  margin-right: 10rpx;
  background-color: var(--warm);
  animation: typing-pulse 1.2s ease-in-out infinite;
}

.typing-dot-2 {
  animation-delay: 0.16s;
}

.typing-dot-3 {
  animation-delay: 0.32s;
}

.typing-text {
  margin-left: 8rpx;
  font-size: 25rpx;
  line-height: 1.6;
  color: var(--muted);
}

@keyframes typing-pulse {
  0%,
  80%,
  100% {
    opacity: 0.28;
    transform: translateY(0);
  }
  40% {
    opacity: 1;
    transform: translateY(-5rpx);
  }
}

/* 消息元信息 */
.msg-meta {
  display: flex;
  flex-direction: row;
  align-items: center;
  margin-top: 10rpx;
  padding: 0 4rpx;
}

.msg-meta-user {
  justify-content: flex-end;
}

.msg-meta-text {
  font-size: 21rpx;
  line-height: 1.55;
  color: var(--muted);
}

.msg-meta-warn {
  color: var(--warm);
}

.msg-meta-error {
  color: var(--danger);
}

.stream-caret {
  width: 6rpx;
  height: 24rpx;
  margin-right: 10rpx;
  border-radius: 4rpx;
  background-color: var(--warm);
  animation: caret-blink 0.9s steps(2, start) infinite;
}

@keyframes caret-blink {
  0%,
  100% {
    opacity: 1;
  }
  50% {
    opacity: 0.15;
  }
}

/* 失败卡片 */
.error-row {
  margin-left: 74rpx;
  margin-bottom: 26rpx;
}

.error-card {
  padding: 24rpx 24rpx 22rpx;
  border-radius: 8rpx 26rpx 26rpx 26rpx;
  background-color: var(--danger-soft);
  border: 2rpx solid var(--danger-soft);
}

.error-head {
  display: flex;
  flex-direction: row;
  align-items: center;
}

.error-mark {
  width: 34rpx;
  height: 34rpx;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: var(--danger);
  margin-right: 12rpx;
  flex-shrink: 0;
}

.error-mark-text {
  font-size: 24rpx;
  font-weight: 700;
  line-height: 1;
  color: var(--surface);
}

.error-title {
  flex: 1;
  min-width: 0;
  font-size: 27rpx;
  font-weight: 700;
  line-height: 1.55;
  color: var(--danger);
}

.error-message {
  display: block;
  margin-top: 10rpx;
  font-size: 26rpx;
  line-height: 1.75;
  color: var(--ink);
  word-break: break-word;
}

.error-foot {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  margin-top: 16rpx;
}

.error-code {
  font-size: 21rpx;
  line-height: 1.6;
  letter-spacing: 1rpx;
  color: var(--muted);
  margin-right: 12rpx;
}

.retry-btn {
  margin: 0;
  padding: 0 28rpx;
  height: 66rpx;
  line-height: 66rpx;
  border-radius: 999rpx;
  border: none;
  background-color: var(--danger);
  color: var(--surface);
  font-size: 24rpx;
  font-weight: 700;
}

.retry-btn::after {
  border: none;
}

.retry-btn-hover {
  opacity: 0.78;
}

/* 输入区 */
.composer {
  flex-shrink: 0;
  padding-top: 16rpx;
  padding-bottom: 16rpx;
  /* 先写 constant 兼容旧版 iOS WebView，再写 env；底部安全区避免被 Home 指示条遮挡 */
  padding-bottom: calc(16rpx + constant(safe-area-inset-bottom));
  padding-bottom: calc(16rpx + env(safe-area-inset-bottom));
  background-color: var(--bg-elev);
  border-top: 2rpx solid var(--line-soft);
  box-shadow: 0 -8rpx 24rpx rgba(0, 0, 0, 0.04);
}

.composer-inner {
  display: flex;
  flex-direction: column;
}

.composer-row {
  display: flex;
  flex-direction: row;
  align-items: flex-end;
}

.input-wrap {
  flex: 1;
  min-width: 0;
  padding: 12rpx 20rpx;
  border-radius: 26rpx;
  background-color: var(--surface);
  border: 2rpx solid var(--line);
}

.input-wrap-over {
  border-color: var(--danger);
}

.chat-input {
  display: block;
  width: 100%;
  height: 92rpx;
  padding: 0;
  margin: 0;
  font-size: 28rpx;
  line-height: 46rpx;
  color: var(--ink);
  background-color: transparent;
}

.send-btn {
  flex-shrink: 0;
  width: auto;
  min-width: 124rpx;
  height: 88rpx;
  line-height: 88rpx;
  margin: 0 0 10rpx 14rpx;
  padding: 0 28rpx;
  border: none;
  border-radius: 26rpx;
  background-color: var(--accent);
  color: var(--accent-contrast);
  font-size: 27rpx;
  font-weight: 700;
  text-align: center;
}

.send-btn::after {
  border: none;
}

.send-btn-hover {
  opacity: 0.82;
}

.stop-btn {
  background-color: var(--warm);
  color: var(--accent-contrast);
}

.send-btn-disabled,
.send-btn[disabled] {
  background-color: var(--surface-2);
  color: var(--muted);
}

.composer-meta {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  padding: 10rpx 8rpx 0;
}

.composer-note {
  flex: 1;
  min-width: 0;
  font-size: 21rpx;
  line-height: 1.55;
  color: var(--muted);
  margin-right: 12rpx;
}

.composer-note-over {
  color: var(--danger);
  font-weight: 600;
}

.composer-count {
  flex-shrink: 0;
  font-size: 22rpx;
  line-height: 1.55;
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}

.composer-count-over {
  color: var(--danger);
  font-weight: 700;
}
</style>
