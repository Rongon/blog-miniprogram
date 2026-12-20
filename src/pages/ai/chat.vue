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
    <!-- 顶部工具行：原生导航栏已提供标题与返回，这里保留匿名提示与清空 -->
    <view class="chat-top">
      <view class="chat-top-inner">
        <view class="chat-top-copy">
          <text class="eyebrow">ASK RONGON AI · 匿名问答</text>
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
      <view class="chat-stream">
        <!-- 空会话：欢迎语，不预设示例问题 -->
        <view v-if="messages.length === 0" class="welcome">
          <view class="welcome-mark">
            <text class="welcome-mark-text serif">AI</text>
          </view>
          <text class="eyebrow welcome-eyebrow">RONGON AI · 匿名问答</text>
          <text class="welcome-title serif">有技术问题，问问 AI 助手。</text>
          <text class="welcome-lead">可以聊文章里的技术取舍、项目实践，也可以让它帮你找找这个站的内容。回答由 AI 生成，涉及事实请回原文核对。</text>
          <view class="welcome-rule"></view>
          <text class="welcome-foot">匿名可用 · 不需要登录 · 对话仅保存在本机，可随时清空</text>
        </view>

        <!-- 消息列表 -->
        <view v-else class="msg-list">
          <view
            v-for="message in messages"
            :key="message.id"
            :class="['msg-row', message.role === 'user' ? 'msg-row-user' : 'msg-row-ai']"
          >
            <text class="msg-role">{{ message.role === 'user' ? '你' : 'AI' }}</text>

            <!-- 用户气泡 -->
            <view v-if="message.role === 'user'" class="bubble bubble-user">
              <text class="bubble-text-user" :user-select="true">{{ message.content }}</text>
            </view>

            <!-- AI 气泡：正文按 Markdown 渲染；流式过程中随内容增长 -->
            <view v-else class="bubble bubble-ai">
              <view v-if="message.status === 'streaming' && !message.content" class="typing">
                <view class="typing-dots">
                  <view class="typing-dot typing-dot-1"></view>
                  <view class="typing-dot typing-dot-2"></view>
                  <view class="typing-dot typing-dot-3"></view>
                </view>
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
      <view class="composer-inner">
        <view class="composer-row">
          <view :class="['input-wrap', overLimit ? 'input-wrap-over' : '']">
            <textarea
              class="chat-input"
              :value="draft"
              :maxlength="-1"
              placeholder="说点什么……"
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
  transition: background-color 0.24s ease, color 0.24s ease;
}

/* 顶部工具行 */
.chat-top {
  flex-shrink: 0;
  padding: 24rpx 28rpx 12rpx;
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
  margin-top: 6rpx;
  font-size: 29rpx;
  font-weight: 700;
  line-height: 1.5;
  color: var(--ink);
}

.clear-pill {
  flex-shrink: 0;
  margin-left: 18rpx;
  padding: 8rpx 22rpx;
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
  padding: 20rpx 28rpx 36rpx;
}

.bottom-anchor {
  height: 2rpx;
}

/* 空会话 */
.welcome {
  padding: 56rpx 8rpx 24rpx;
}

.welcome-mark {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 92rpx;
  height: 92rpx;
  margin-bottom: 30rpx;
  border-radius: 50%;
  border: 2rpx solid var(--ink);
  background-color: var(--surface);
}

.welcome-mark-text {
  font-size: 32rpx;
  font-weight: 700;
  line-height: 1;
  color: var(--ink);
}

.welcome-eyebrow {
  color: var(--muted);
  letter-spacing: 3rpx;
}

.welcome-title {
  display: block;
  margin-top: 14rpx;
  font-size: 50rpx;
  font-weight: 700;
  line-height: 1.45;
  color: var(--ink);
}

.welcome-lead {
  display: block;
  margin-top: 22rpx;
  font-size: 27rpx;
  line-height: 1.85;
  color: var(--ink-2);
}

.welcome-rule {
  width: 72rpx;
  height: 4rpx;
  margin-top: 38rpx;
  background-color: var(--warm);
}

.welcome-foot {
  display: block;
  margin-top: 22rpx;
  font-size: 22rpx;
  line-height: 1.7;
  color: var(--muted);
}

/* 消息列表 */
.msg-list {
  padding-top: 8rpx;
}

.msg-row {
  display: flex;
  flex-direction: column;
  margin-bottom: 34rpx;
}

.msg-row-user {
  align-items: flex-end;
}

.msg-row-ai {
  align-items: flex-start;
}

.msg-role {
  margin: 0 10rpx 10rpx;
  font-size: 20rpx;
  font-weight: 600;
  line-height: 1.4;
  letter-spacing: 2rpx;
  color: var(--muted);
}

.bubble {
  border-radius: 28rpx;
}

.bubble-user {
  max-width: 86%;
  padding: 22rpx 26rpx;
  border-bottom-right-radius: 6rpx;
  background-color: var(--ink);
  color: var(--surface);
  box-shadow: var(--shadow-soft);
}

.bubble-text-user {
  display: block;
  font-size: 28rpx;
  line-height: 1.7;
  color: var(--surface);
  word-break: break-word;
  white-space: pre-wrap;
}

.bubble-ai {
  width: 100%;
  padding: 26rpx 28rpx;
  border-top-left-radius: 6rpx;
  background-color: var(--surface);
  border: 2rpx solid var(--line-soft);
  color: var(--ink);
  box-shadow: var(--shadow-soft);
}

.ai-markdown {
  width: 100%;
}

/* 思考中：三点呼吸 */
.typing {
  display: flex;
  flex-direction: row;
  align-items: center;
  min-height: 52rpx;
}

.typing-dots {
  display: flex;
  flex-direction: row;
  align-items: center;
  margin-right: 18rpx;
}

.typing-dot {
  width: 10rpx;
  height: 10rpx;
  margin-right: 8rpx;
  border-radius: 50%;
  background-color: var(--muted);
  animation: typing-breathe 1.2s ease-in-out infinite;
}

.typing-dot-2 {
  animation-delay: 0.16s;
}

.typing-dot-3 {
  margin-right: 0;
  animation-delay: 0.32s;
}

.typing-text {
  font-size: 25rpx;
  line-height: 1.6;
  color: var(--muted);
}

@keyframes typing-breathe {
  0%, 80%, 100% {
    opacity: 0.28;
    transform: translateY(0);
  }
  40% {
    opacity: 1;
    transform: translateY(-4rpx);
  }
}

/* 消息状态说明 */
.msg-meta {
  display: flex;
  flex-direction: row;
  align-items: center;
  margin: 12rpx 8rpx 0;
}

.msg-meta-user {
  justify-content: flex-end;
}

.msg-meta-text {
  font-size: 21rpx;
  line-height: 1.6;
  color: var(--muted);
}

.msg-meta-warn {
  color: var(--warm);
}

.msg-meta-error {
  color: var(--danger);
}

.stream-caret {
  width: 8rpx;
  height: 24rpx;
  margin-right: 10rpx;
  background-color: var(--accent);
  animation: caret-blink 0.9s steps(1, end) infinite;
}

@keyframes caret-blink {
  0%, 49% {
    opacity: 1;
  }
  50%, 100% {
    opacity: 0.15;
  }
}

/* 失败重试卡片 */
.error-row {
  margin-top: 6rpx;
}

.error-card {
  padding: 26rpx 28rpx;
  border-radius: 26rpx;
  background-color: var(--surface);
  border: 2rpx solid var(--line-soft);
  box-shadow: var(--shadow-soft);
}

.error-head {
  display: flex;
  flex-direction: row;
  align-items: center;
}

.error-mark {
  width: 38rpx;
  height: 38rpx;
  border-radius: 50%;
  background-color: var(--danger-soft);
  display: flex;
  align-items: center;
  justify-content: center;
}

.error-mark-text {
  font-size: 24rpx;
  font-weight: 700;
  line-height: 1;
  color: var(--danger);
}

.error-title {
  margin-left: 14rpx;
  font-size: 27rpx;
  font-weight: 700;
  line-height: 1.5;
  color: var(--ink);
}

.error-message {
  display: block;
  margin-top: 14rpx;
  font-size: 25rpx;
  line-height: 1.75;
  color: var(--ink-2);
}

.error-foot {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  margin-top: 18rpx;
}

.error-code {
  font-size: 20rpx;
  line-height: 1.5;
  letter-spacing: 1rpx;
  color: var(--muted);
}

.retry-btn {
  margin: 0;
  padding: 0 28rpx;
  height: 66rpx;
  line-height: 62rpx;
  border-radius: 999rpx;
  font-size: 24rpx;
  font-weight: 700;
  color: var(--surface);
  background-color: var(--ink);
  border: 2rpx solid var(--ink);
}

.retry-btn::after {
  border: none;
}

.retry-btn-hover {
  opacity: 0.78;
}

/* 底部输入区 */
.composer {
  flex-shrink: 0;
  background-color: var(--bg-elev);
  border-top: 2rpx solid var(--line-soft);
  padding: 20rpx 28rpx calc(18rpx + env(safe-area-inset-bottom));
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
  padding: 16rpx 24rpx;
  border-radius: 26rpx;
  background-color: var(--surface);
  border: 2rpx solid var(--line);
  transition: border-color 0.2s ease;
}

.input-wrap-over {
  border-color: var(--danger);
}

.chat-input {
  width: 100%;
  height: 64rpx;
  min-height: 64rpx;
  max-height: 196rpx;
  font-size: 28rpx;
  line-height: 40rpx;
  color: var(--ink);
}

.field-placeholder {
  color: var(--muted);
  opacity: 0.72;
}

.send-btn {
  flex-shrink: 0;
  margin: 0 0 0 16rpx;
  padding: 0 30rpx;
  width: auto;
  min-width: 122rpx;
  height: 96rpx;
  line-height: 96rpx;
  border-radius: 26rpx;
  font-size: 27rpx;
  font-weight: 700;
  color: var(--accent-contrast);
  background-color: var(--accent);
  border: none;
}

.send-btn::after {
  border: none;
}

.send-btn-hover {
  opacity: 0.82;
}

.stop-btn {
  background-color: var(--warm);
  color: #21140f;
}

.send-btn-disabled {
  background-color: var(--surface-2);
  color: var(--muted);
}

.composer-meta {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  margin-top: 12rpx;
  padding: 0 4rpx;
}

.composer-note {
  flex: 1;
  min-width: 0;
  font-size: 21rpx;
  line-height: 1.6;
  color: var(--muted);
}

.composer-count {
  flex-shrink: 0;
  margin-left: 16rpx;
  font-size: 21rpx;
  line-height: 1.6;
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}

.composer-note-over,
.composer-count-over {
  color: var(--danger);
  font-weight: 700;
}
</style>
