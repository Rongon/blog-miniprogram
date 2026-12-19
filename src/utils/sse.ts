/**
 * 面向微信小程序 onChunkReceived(ArrayBuffer) 的流式 SSE 解码工具。
 * 不依赖 TextDecoder / DOM / Node；可独立做单元测试（见 scripts/test-sse.mjs）。
 */

/** 把 ArrayBuffer / 任意 TypedArray 统一成 Uint8Array，不复制已有视图。 */
export function toUint8(input: ArrayBuffer | ArrayBufferView): Uint8Array {
  if (input instanceof Uint8Array) return input;
  if (ArrayBuffer.isView(input)) return new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
  return new Uint8Array(input as ArrayBuffer);
}

/**
 * 增量 UTF-8 解码器：多字节字符（中文、emoji 等）被网络拆到多个 chunk 时，
 * 不完整的尾字节会留到下一次 decode 与后续字节合并；非法序列用 U+FFFD 替换。
 */
export class Utf8StreamDecoder {
  private pending: number[] = [];

  decode(input: ArrayBuffer | ArrayBufferView): string {
    const chunk = toUint8(input);
    if (chunk.length === 0) return '';
    let data: Uint8Array;
    if (this.pending.length) {
      data = new Uint8Array(this.pending.length + chunk.length);
      data.set(this.pending, 0);
      data.set(chunk, this.pending.length);
      this.pending = [];
    } else {
      data = chunk;
    }

    let out = '';
    let i = 0;
    while (i < data.length) {
      const b0 = data[i];
      if (b0 < 0x80) {
        out += String.fromCharCode(b0);
        i++;
        continue;
      }

      let needed = 0;
      let cp = 0;
      let min = 0;
      if ((b0 & 0xe0) === 0xc0) {
        needed = 2;
        cp = b0 & 0x1f;
        min = 0x80;
      } else if ((b0 & 0xf0) === 0xe0) {
        needed = 3;
        cp = b0 & 0x0f;
        min = 0x800;
      } else if ((b0 & 0xf8) === 0xf0) {
        needed = 4;
        cp = b0 & 0x07;
        min = 0x10000;
      } else {
        // 孤立的续字节或非法首字节
        out += '\ufffd';
        i++;
        continue;
      }

      if (i + needed > data.length) {
        // 合法首字节但后续字节还没到齐：保存整个序列，等下一 chunk
        for (let k = i; k < data.length; k++) this.pending.push(data[k]);
        break;
      }

      let valid = true;
      for (let k = 1; k < needed; k++) {
        const b = data[i + k];
        if ((b & 0xc0) !== 0x80) {
          valid = false;
          break;
        }
        cp = (cp << 6) | (b & 0x3f);
      }
      if (!valid) {
        out += '\ufffd';
        i++;
        continue;
      }
      if (cp < min || cp > 0x10ffff || (cp >= 0xd800 && cp <= 0xdfff)) {
        out += '\ufffd';
        i += needed;
        continue;
      }
      out += String.fromCodePoint(cp);
      i += needed;
    }
    return out;
  }

  /** 流结束时调用：如果还剩不完整的多字节序列，输出一个替换字符。 */
  flush(): string {
    if (!this.pending.length) return '';
    this.pending = [];
    return '\ufffd';
  }
}

export interface SseEvent {
  /** 已按 SSE 规范用换行拼接的 data 字段。 */
  data: string;
  /** 可选 event 字段（例如 error）。 */
  event?: string;
}

/**
 * 增量 SSE 解析器（WHATWG 事件流规范子集）：
 * - 按 \n、\r\n、\r 切行，并处理 EOL 被拆到两个 chunk 的情况；
 * - 多个 data: 行用 \n 拼接，空行分发事件；
 * - 忽略以 : 开头的注释行、id/retry 字段；
 * - 事件可以跨任意多次 feed 到达，JSON 不会被 chunk 边界截断。
 */
export class SseParser {
  private buffer = '';
  private dataLines: string[] = [];
  private eventType = '';
  private onEvent: (event: SseEvent) => void;

  constructor(onEvent: (event: SseEvent) => void) {
    this.onEvent = onEvent;
  }

  feed(text: string): void {
    if (!text) return;
    this.buffer += text;
    for (;;) {
      let lineEnd = -1;
      let eolLength = 0;
      for (let i = 0; i < this.buffer.length; i++) {
        const ch = this.buffer[i];
        if (ch === '\n') {
          lineEnd = i;
          eolLength = 1;
          break;
        }
        if (ch === '\r') {
          // 末尾的 \r 可能是 \r\n 的前半截，等下一个 chunk 再判断，避免吐出错误的空行
          if (i === this.buffer.length - 1) return;
          lineEnd = i;
          eolLength = this.buffer[i + 1] === '\n' ? 2 : 1;
          break;
        }
      }
      if (lineEnd === -1) return;
      const line = this.buffer.slice(0, lineEnd);
      this.buffer = this.buffer.slice(lineEnd + eolLength);
      this.consumeLine(line);
    }
  }

  private consumeLine(line: string): void {
    if (line === '') {
      this.dispatch();
      return;
    }
    if (line.startsWith(':')) return;
    const colon = line.indexOf(':');
    const field = colon === -1 ? line : line.slice(0, colon);
    let value = colon === -1 ? '' : line.slice(colon + 1);
    if (value.startsWith(' ')) value = value.slice(1);
    if (field === 'data') this.dataLines.push(value);
    else if (field === 'event') this.eventType = value;
    // id / retry / 未知字段忽略
  }

  private dispatch(): void {
    if (this.dataLines.length) {
      const data = this.dataLines.join('\n');
      const event: SseEvent = { data };
      if (this.eventType) event.event = this.eventType;
      this.dataLines = [];
      this.eventType = '';
      this.onEvent(event);
    } else {
      this.eventType = '';
    }
  }

  /** 流结束：处理末尾没有换行/空行的残留事件。 */
  finish(): void {
    if (this.buffer.endsWith('\r')) {
      // 把末尾 \r 当作换行交给 feed；可能连带分发一个空行结束事件
      this.buffer += '\n';
    }
    this.feed('\n');
    if (this.buffer) {
      const rest = this.buffer;
      this.buffer = '';
      this.consumeLine(rest);
    }
    // finish 阶段补一个空行，让最后一条 data 也能分发
    if (this.dataLines.length) this.dispatch();
    this.eventType = '';
  }
}
