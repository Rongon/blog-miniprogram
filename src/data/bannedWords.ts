/**
 * 禁止词提示表（与线上 Web / API 的 validation.js 保持一致）。
 *
 * 这里只用于提交前的即时提示，减少一次必然失败的请求；真正的边界在服务端。
 * 词语有变动时需同步更新三个位置：本文件、Program2026/src/data/bannedWords.ts、
 * Program2026/cloud-functions/api/lib/validation.js。
 */
const BANNED_WORDS = ['代开发票', '加微信', '博彩', '刷单', '办证', '贷款', '色情', '赌博'];

export interface BannedResult {
  ok: boolean;
  /** 命中的词，用于在界面上给出明确提示。 */
  word?: string;
}

/** 与后端相同：去掉所有空白后做子串匹配。 */
export function checkBannedWords(text: string): BannedResult {
  const normalized = String(text).replace(/\s+/g, '');
  const hit = BANNED_WORDS.find((word) => normalized.includes(word));
  return hit ? { ok: false, word: hit } : { ok: true };
}
