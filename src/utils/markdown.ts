/**
 * 小程序专用 Markdown → rich-text nodes 等价结构解析器。
 * 不依赖 DOM、不生成 HTML 字符串；模板用 <text>/<view> 按节点渲染，因此不会执行原始 HTML。
 * 支持：标题、段落、加粗、斜体、删除线、链接、行内代码、围栏代码块、有序/无序列表、引用、表格、分隔线、独立图片。
 * 链接与图片只接受明确的白名单协议/路径，javascript: 等危险协议会被移除。
 */

export interface InlineToken {
  type: 'text' | 'code';
  text: string;
  bold?: boolean;
  italic?: boolean;
  strike?: boolean;
  /** 只允许 http(s)、mailto、站内绝对路径和文内锚点。 */
  href?: string;
}

export type TableAlign = 'left' | 'center' | 'right' | 'none';

export type MarkdownBlock =
  | { type: 'heading'; level: 1 | 2 | 3 | 4 | 5 | 6; tokens: InlineToken[] }
  | { type: 'paragraph'; tokens: InlineToken[] }
  | { type: 'code'; lang: string; code: string }
  | { type: 'list'; ordered: boolean; start: number; items: InlineToken[][] }
  | { type: 'quote'; paragraphs: InlineToken[][] }
  | { type: 'table'; align: TableAlign[]; header: InlineToken[][]; rows: InlineToken[][][] }
  | { type: 'hr' }
  | { type: 'image'; src: string; alt: string };

interface InlineStyle {
  bold?: boolean;
  italic?: boolean;
  strike?: boolean;
}

interface ParsedLink {
  label: string;
  url: string;
  end: number;
}

interface ParsedListMarker {
  indent: number;
  ordered: boolean;
  marker: string;
  start: number;
  content: string;
}

const MAX_INLINE_DEPTH = 8;
const FENCE_RE = /^ {0,3}(`{3,}|~{3,})(.*)$/;
const HEADING_RE = /^ {0,3}(#{1,6})(?:[ \t]+(.*?))?[ \t]*$/;
const HR_RE = /^ {0,3}([-*_])(?:[ \t]*\1){2,}[ \t]*$/;
const LIST_RE = /^( {0,3})([-+*]|\d{1,9}[.)])([ \t]+)(.*)$/;
const IMAGE_LINE_RE = /^ {0,3}!\[([^\]]*)\]\(\s*(<[^>]+>|[^\s)]+)(?:\s+["'][^"']*["'])?\s*\)\s*$/;
const ESCAPABLE = /[\\`*_{}[\]()#+\-.!|~>]/;

function textToken(text: string, style: InlineStyle, href: string): InlineToken {
  const token: InlineToken = { type: 'text', text };
  if (style.bold) token.bold = true;
  if (style.italic) token.italic = true;
  if (style.strike) token.strike = true;
  if (href) token.href = href;
  return token;
}

function sameTextStyle(a: InlineToken, b: InlineToken): boolean {
  return (
    a.type === 'text' &&
    b.type === 'text' &&
    Boolean(a.bold) === Boolean(b.bold) &&
    Boolean(a.italic) === Boolean(b.italic) &&
    Boolean(a.strike) === Boolean(b.strike) &&
    (a.href || '') === (b.href || '')
  );
}

function mergeTokens(tokens: InlineToken[]): InlineToken[] {
  const merged: InlineToken[] = [];
  for (const token of tokens) {
    if (!token.text) continue;
    const last = merged[merged.length - 1];
    if (last && sameTextStyle(last, token)) last.text += token.text;
    else merged.push(token);
  }
  return merged;
}

/** 允许复制到浏览器打开或站内跳转的链接；拒绝 javascript:/data: 等协议。 */
export function sanitizeHref(raw: string): string {
  let url = raw.trim();
  if (!url) return '';
  if (/^www\./i.test(url)) url = `https://${url}`;
  if (/^(https?:\/\/|mailto:)/i.test(url)) return url;
  if (url.startsWith('#')) return url;
  if (url.startsWith('/') && !url.startsWith('//')) return url;
  return '';
}

/** 独立图片只接受项目内静态资源或 HTTPS 远程图。 */
export function sanitizeImageSrc(raw: string): string {
  const src = raw.trim();
  if (/^\/static\/[A-Za-z0-9_\-./]+$/.test(src) && !src.includes('..')) return src;
  if (/^https:\/\/[^\s"'<>]+$/i.test(src)) return src;
  return '';
}

/** 解析 `[label](url "title")`；start 必须指向 `[`。支持链接文字中的嵌套方括号与 URL 中的成对括号。 */
function readLink(source: string, start: number): ParsedLink | null {
  if (source[start] !== '[') return null;
  let depth = 0;
  let close = -1;
  for (let i = start; i < source.length; i++) {
    const ch = source[i];
    if (ch === '\\') {
      i++;
      continue;
    }
    if (ch === '`') {
      // 链接文字里的行内代码可能包含方括号，跳过整段代码。
      let run = 1;
      while (source[i + run] === '`') run++;
      const ticks = '`'.repeat(run);
      const end = source.indexOf(ticks, i + run);
      if (end !== -1) {
        i = end + run - 1;
        continue;
      }
    }
    if (ch === '[') depth++;
    else if (ch === ']') {
      depth--;
      if (depth === 0) {
        close = i;
        break;
      }
    }
  }
  if (close === -1 || source[close + 1] !== '(') return null;

  let k = close + 2;
  while (k < source.length && /\s/.test(source[k])) k++;
  if (k >= source.length) return null;

  let url = '';
  if (source[k] === '<') {
    const end = source.indexOf('>', k + 1);
    if (end === -1) return null;
    url = source.slice(k + 1, end);
    k = end + 1;
  } else {
    let parens = 0;
    while (k < source.length) {
      const ch = source[k];
      if (/\s/.test(ch)) break;
      if (ch === '(') {
        parens++;
        url += ch;
        k++;
        continue;
      }
      if (ch === ')') {
        if (parens === 0) break;
        parens--;
        url += ch;
        k++;
        continue;
      }
      url += ch;
      k++;
    }
  }
  while (k < source.length && /\s/.test(source[k])) k++;
  // 可选标题："..." / '...' / (...)
  if (source[k] === '"' || source[k] === "'" || source[k] === '(') {
    const opener = source[k];
    const closer = opener === '(' ? ')' : opener;
    let t = k + 1;
    while (t < source.length && source[t] !== closer) {
      if (source[t] === '\\') t++;
      t++;
    }
    if (t < source.length) {
      k = t + 1;
      while (k < source.length && /\s/.test(source[k])) k++;
    }
  }
  if (source[k] !== ')') return null;
  return { label: source.slice(start + 1, close), url: url.trim(), end: k + 1 };
}

/** 把 `\n` 还原成硬换行语义：行尾两个空格或反斜杠为硬换行，其余软换行合并为空格。 */
function normalizeSoftBreaks(text: string): string {
  const lines = text.split('\n');
  let out = '';
  for (let i = 0; i < lines.length; i++) {
    let line = lines[i];
    const isLast = i === lines.length - 1;
    let hard = false;
    if (line.endsWith('  ')) {
      line = line.replace(/ +$/, '');
      hard = true;
    } else if (line.endsWith('\\')) {
      line = line.slice(0, -1);
      hard = true;
    }
    out += line;
    if (!isLast) out += hard ? '\n' : ' ';
  }
  return out;
}

/**
 * 查找与开头定界符配对的闭合位置。
 * 连续的同种定界符（例如粗体里再嵌套斜体：`**粗体 *斜体***`）从整段末尾取定界符：
 * 最后 2 个 `*` 关闭粗体，前面的 `*` 留给内层斜体，避免把内层的闭合星号吃掉。
 */
function findClosingDelimiter(source: string, char: string, length: number, from: number): number {
  let pos = from;
  while (pos < source.length) {
    if (source[pos] !== char) {
      pos++;
      continue;
    }
    // 前面有奇数个反斜杠的字符是被转义的，不参与闭合匹配。
    let slashes = 0;
    for (let k = pos - 1; k >= from && source[k] === '\\'; k--) slashes++;
    let runEnd = pos;
    while (runEnd < source.length && source[runEnd] === char) runEnd++;
    const runLength = runEnd - pos;
    if (slashes % 2 === 0 && runLength >= length) return runEnd - length;
    pos = runEnd;
  }
  return -1;
}

/** 解析行内 Markdown。 */
export function parseInline(source: string, initialStyle: InlineStyle = {}, initialHref = '', depth = 0): InlineToken[] {
  if (!source) return [];
  if (depth > MAX_INLINE_DEPTH) {
    return [textToken(source, initialStyle, initialHref)];
  }
  const style: InlineStyle = { ...initialStyle };
  const href = initialHref;
  const tokens: InlineToken[] = [];
  let buffer = '';
  const flush = () => {
    if (buffer) {
      tokens.push(textToken(buffer, style, href));
      buffer = '';
    }
  };
  const pushRecursive = (inner: string, nextStyle: InlineStyle, nextHref = href) => {
    flush();
    const children = parseInline(inner, nextStyle, nextHref, depth + 1);
    for (const child of children) tokens.push(child);
  };

  let i = 0;
  while (i < source.length) {
    const ch = source[i];

    if (ch === '\\') {
      const next = source[i + 1];
      if (next && ESCAPABLE.test(next)) {
        buffer += next;
        i += 2;
        continue;
      }
      buffer += '\\';
      i++;
      continue;
    }

    if (ch === '`') {
      let run = 1;
      while (source[i + run] === '`') run++;
      const ticks = '`'.repeat(run);
      const close = source.indexOf(ticks, i + run);
      if (close !== -1) {
        flush();
        let code = source.slice(i + run, close).replace(/\n/g, ' ');
        if (code.length >= 2 && code.startsWith(' ') && code.endsWith(' ') && /[^ ]/.test(code)) code = code.slice(1, -1);
        const token: InlineToken = { type: 'code', text: code };
        if (style.bold) token.bold = true;
        if (style.italic) token.italic = true;
        if (style.strike) token.strike = true;
        if (href) token.href = href;
        tokens.push(token);
        i = close + run;
        continue;
      }
      buffer += ticks;
      i += run;
      continue;
    }

    if (ch === '!' && source[i + 1] === '[') {
      const link = readLink(source, i + 1);
      if (link) {
        flush();
        // 正文中间的图片不直接内嵌渲染，给出可点击复制地址的等价文本节点，避免不可预期的大图撑破排版。
        const url = sanitizeImageSrc(link.url) || sanitizeHref(link.url);
        const token = textToken(`［图片：${link.label || '未命名'}］`, style, url);
        tokens.push(token);
        i = link.end;
        continue;
      }
    }

    if (ch === '[') {
      const link = readLink(source, i);
      if (link) {
        const url = sanitizeHref(link.url);
        if (url) {
          pushRecursive(link.label, style, url);
        } else {
          buffer += source.slice(i, link.end);
        }
        i = link.end;
        continue;
      }
    }

    if (ch === '<') {
      const auto = /^<((?:https?:\/\/|mailto:)[^\s<>]+)>/i.exec(source.slice(i));
      if (auto) {
        const url = sanitizeHref(auto[1]);
        if (url) {
          flush();
          tokens.push(textToken(auto[1].replace(/^mailto:/i, ''), style, url));
        } else {
          buffer += auto[0];
        }
        i += auto[0].length;
        continue;
      }
    }

    // 粗斜体 ***text*** / ___text___
    if (source.startsWith('***', i) || source.startsWith('___', i)) {
      const delim = source.slice(i, i + 3);
      const close = findClosingDelimiter(source, delim[0], 3, i + 3);
      if (close > i + 3) {
        pushRecursive(source.slice(i + 3, close), { ...style, bold: true, italic: true });
        i = close + 3;
        continue;
      }
    }

    // 加粗 **text** / __text__
    if (source.startsWith('**', i) || source.startsWith('__', i)) {
      const delim = source.slice(i, i + 2);
      const prevIsWord = i > 0 && /[A-Za-z0-9]/.test(source[i - 1]);
      if (delim === '__' && prevIsWord) {
        buffer += delim;
        i += 2;
        continue;
      }
      const close = findClosingDelimiter(source, delim[0], 2, i + 2);
      const beforeClose = close > 0 ? source[close - 1] : '';
      if (close > i + 2 && source[i + 2] !== ' ' && source[i + 2] !== '\n' && beforeClose !== ' ' && beforeClose !== '\n') {
        pushRecursive(source.slice(i + 2, close), { ...style, bold: true });
        i = close + 2;
        continue;
      }
    }

    // 删除线 ~~text~~
    if (source.startsWith('~~', i)) {
      const close = findClosingDelimiter(source, '~', 2, i + 2);
      if (close > i + 2) {
        pushRecursive(source.slice(i + 2, close), { ...style, strike: true });
        i = close + 2;
        continue;
      }
    }

    // 斜体 *text* / _text_
    if (ch === '*' || ch === '_') {
      const prevIsWord = i > 0 && /[A-Za-z0-9]/.test(source[i - 1]);
      const nextChar = source[i + 1];
      const canOpen = Boolean(nextChar) && !/\s/.test(nextChar) && !(ch === '_' && prevIsWord);
      if (canOpen) {
        // 连续星/下划线从整段的最后一个取（例如 `*斜体 **粗体***` 的最后一个 `*` 关闭斜体）。
        const close = findClosingDelimiter(source, ch, 1, i + 1);
        const beforeClose = close > 0 ? source[close - 1] : '';
        const afterClose = close >= 0 ? source[close + 1] || '' : '';
        const validClose = close > i + 1 && beforeClose !== ' ' && beforeClose !== '\t' && beforeClose !== '\n' && !(ch === '_' && /[A-Za-z0-9]/.test(afterClose));
        if (validClose) {
          pushRecursive(source.slice(i + 1, close), { ...style, italic: true });
          i = close + 1;
          continue;
        }
      }
    }

    buffer += ch;
    i++;
  }
  flush();
  return mergeTokens(tokens);
}

export function parseTableRow(line: string): string[] {
  let source = line.trim();
  if (source.startsWith('|')) source = source.slice(1);
  if (source.endsWith('|')) {
    // 末尾未转义的 | 才是表格边界
    let slashes = 0;
    for (let k = source.length - 2; k >= 0 && source[k] === '\\'; k--) slashes++;
    if (slashes % 2 === 0) source = source.slice(0, -1);
  }
  const cells: string[] = [];
  let current = '';
  let inCode = false;
  let escaped = false;
  for (const ch of source) {
    if (escaped) {
      current += ch;
      escaped = false;
      continue;
    }
    if (ch === '\\') {
      current += ch;
      escaped = true;
      continue;
    }
    if (ch === '`') {
      inCode = !inCode;
      current += ch;
      continue;
    }
    if (ch === '|' && !inCode) {
      cells.push(current.trim());
      current = '';
      continue;
    }
    current += ch;
  }
  cells.push(current.trim());
  return cells;
}

function isTableDelimiter(line: string): boolean {
  if (!line.includes('-') || !line.includes('|')) return false;
  const cells = parseTableRow(line);
  return cells.length >= 2 && cells.every((cell) => /^:?-{3,}:?$/.test(cell.trim()));
}

function isTableStart(lines: string[], index: number): boolean {
  if (index + 1 >= lines.length) return false;
  if (!lines[index].includes('|')) return false;
  if (!isTableDelimiter(lines[index + 1])) return false;
  return parseTableRow(lines[index]).length === parseTableRow(lines[index + 1]).length;
}

function parseListMarker(line: string): ParsedListMarker | null {
  const match = LIST_RE.exec(line);
  if (!match) return null;
  const marker = match[2];
  const ordered = /\d/.test(marker[0]);
  return {
    indent: match[1].length,
    ordered,
    marker,
    start: ordered ? parseInt(marker, 10) : 1,
    content: match[4],
  };
}

function isStandaloneImage(line: string): { src: string; alt: string } | null {
  const match = IMAGE_LINE_RE.exec(line);
  if (!match) return null;
  let raw = match[2];
  if (raw.startsWith('<') && raw.endsWith('>')) raw = raw.slice(1, -1);
  const src = sanitizeImageSrc(raw);
  if (!src) return null;
  return { src, alt: match[1].trim() };
}

function isFenceLine(line: string): boolean {
  return FENCE_RE.test(line);
}

/** 当前行是否开始一个新的块级结构（用于结束段落或列表项的续行）。 */
function startsBlock(lines: string[], index: number): boolean {
  const line = lines[index];
  if (!line || !line.trim()) return false;
  if (HEADING_RE.test(line) || HR_RE.test(line) || isFenceLine(line)) return true;
  if (/^ {0,3}>/.test(line)) return true;
  if (parseListMarker(line)) return true;
  if (isTableStart(lines, index)) return true;
  if (isStandaloneImage(line)) return true;
  return false;
}

/**
 * 把 Markdown 文本解析成块级节点。
 * 对未闭合围栏、无语言标注、松散列表、空行、CRLF 等常见输入保持容错。
 */
export function parseMarkdown(markdown: string): MarkdownBlock[] {
  const lines = String(markdown || '').replace(/\r\n?/g, '\n').split('\n');
  const blocks: MarkdownBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (!line.trim()) {
      i++;
      continue;
    }

    // 围栏代码块
    const fence = FENCE_RE.exec(line);
    if (fence) {
      const marker = fence[1];
      const fenceChar = marker[0];
      const fenceLength = marker.length;
      const info = fence[2].trim();
      const lang = info.split(/\s+/)[0] || '';
      const codeLines: string[] = [];
      i++;
      while (i < lines.length) {
        const closing = new RegExp(`^ {0,3}${fenceChar === '`' ? '`' : '~'}{${fenceLength},}[ \\t]*$`);
        if (closing.test(lines[i])) {
          i++;
          break;
        }
        codeLines.push(lines[i]);
        i++;
      }
      blocks.push({ type: 'code', lang, code: codeLines.join('\n') });
      continue;
    }

    // ATX 标题
    const heading = HEADING_RE.exec(line);
    if (heading) {
      const level = Math.min(6, Math.max(1, heading[1].length)) as 1 | 2 | 3 | 4 | 5 | 6;
      const content = (heading[2] || '').replace(/[ \t]+#+[ \t]*$/, '').trim();
      blocks.push({ type: 'heading', level, tokens: parseInline(content) });
      i++;
      continue;
    }

    // 分隔线
    if (HR_RE.test(line)) {
      blocks.push({ type: 'hr' });
      i++;
      continue;
    }

    // 独立图片（正文抽取产物中的图片均为独立成行的 Markdown 图片）
    const image = isStandaloneImage(line);
    if (image) {
      blocks.push({ type: 'image', src: image.src, alt: image.alt });
      i++;
      continue;
    }

    // 引用块：收集连续的 > 行，按空引用行拆成段落，仅做行内解析
    if (/^ {0,3}>/.test(line)) {
      const quoteLines: string[] = [];
      while (i < lines.length && /^ {0,3}>/.test(lines[i])) {
        quoteLines.push(lines[i].replace(/^ {0,3}> ?/, ''));
        i++;
      }
      const paragraphs: InlineToken[][] = [];
      let paragraphLines: string[] = [];
      const flushQuote = () => {
        if (paragraphLines.length) {
          paragraphs.push(parseInline(normalizeSoftBreaks(paragraphLines.join('\n'))));
          paragraphLines = [];
        }
      };
      for (const qline of quoteLines) {
        if (!qline.trim()) flushQuote();
        else paragraphLines.push(qline);
      }
      flushQuote();
      if (paragraphs.length) blocks.push({ type: 'quote', paragraphs });
      continue;
    }

    // 表格
    if (isTableStart(lines, i)) {
      const headerRaw = parseTableRow(lines[i]);
      const delimiterRaw = parseTableRow(lines[i + 1]);
      const columnCount = headerRaw.length;
      const align: TableAlign[] = delimiterRaw.slice(0, columnCount).map((cell) => {
        const left = cell.startsWith(':');
        const right = cell.endsWith(':');
        if (left && right) return 'center';
        if (left) return 'left';
        if (right) return 'right';
        return 'none';
      });
      const padCells = (cells: string[]): string[] => {
        const result = cells.slice(0, columnCount);
        while (result.length < columnCount) result.push('');
        return result;
      };
      const header = headerRaw.map((cell) => parseInline(cell));
      const rows: InlineToken[][][] = [];
      i += 2;
      while (i < lines.length) {
        const rowLine = lines[i];
        if (!rowLine.trim() || !rowLine.includes('|')) break;
        if (isFenceLine(rowLine) || HEADING_RE.test(rowLine) || /^ {0,3}>/.test(rowLine)) break;
        const cells = padCells(parseTableRow(rowLine));
        rows.push(cells.map((cell) => parseInline(cell)));
        i++;
      }
      blocks.push({ type: 'table', align, header, rows });
      continue;
    }

    // 有序 / 无序列表
    const firstMarker = parseListMarker(line);
    if (firstMarker) {
      const baseIndent = firstMarker.indent;
      const ordered = firstMarker.ordered;
      const start = firstMarker.start;
      const items: InlineToken[][] = [];
      while (i < lines.length) {
        const marker = parseListMarker(lines[i]);
        if (!marker || marker.indent !== baseIndent || marker.ordered !== ordered) {
          // 松散列表：列表项之间的空行（下一项仍是同级同类列表）不打断列表
          if (!lines[i].trim()) {
            let j = i + 1;
            while (j < lines.length && !lines[j].trim()) j++;
            const next = j < lines.length ? parseListMarker(lines[j]) : null;
            if (next && next.indent === baseIndent && next.ordered === ordered) {
              i = j;
              continue;
            }
          }
          break;
        }
        const itemLines: string[] = [marker.content];
        i++;
        while (i < lines.length) {
          const raw = lines[i];
          if (!raw.trim()) break;
          const nested = parseListMarker(raw);
          if (nested) {
            if (nested.indent > baseIndent) {
              // 嵌套列表降级为当前项内的续行文本，保留顺序标记，避免丢内容
              itemLines.push(raw.trim());
              i++;
              continue;
            }
            break;
          }
          const indentMatch = /^[ \t]*/.exec(raw);
          const indent = indentMatch ? indentMatch[0].replace(/\t/g, '    ').length : 0;
          if (indent > baseIndent) {
            itemLines.push(raw.trim());
            i++;
            continue;
          }
          if (startsBlock(lines, i)) break;
          // 懒惰续行：紧跟在列表项后的普通文本行
          itemLines.push(raw.trim());
          i++;
        }
        items.push(parseInline(normalizeSoftBreaks(itemLines.join('\n'))));
      }
      if (items.length) blocks.push({ type: 'list', ordered, start, items });
      continue;
    }

    // 普通段落：收集到空行或下一个块级结构
    const paragraphLines: string[] = [line];
    i++;
    while (i < lines.length) {
      const current = lines[i];
      if (!current.trim()) break;
      if (startsBlock(lines, i)) break;
      paragraphLines.push(current);
      i++;
    }
    const tokens = parseInline(normalizeSoftBreaks(paragraphLines.join('\n')));
    if (tokens.length) blocks.push({ type: 'paragraph', tokens });
  }

  return blocks;
}

/** 提取纯文本预览（用于 AI 会话标题等辅助场景），不用于正文渲染。 */
export function markdownToPlainText(markdown: string, maxLength = 0): string {
  const blocks = parseMarkdown(markdown);
  const parts: string[] = [];
  const inlineText = (tokens: InlineToken[]) => tokens.map((token) => token.text).join('');
  for (const block of blocks) {
    if (block.type === 'heading' || block.type === 'paragraph') parts.push(inlineText(block.tokens));
    else if (block.type === 'code') parts.push(block.code);
    else if (block.type === 'list') parts.push(block.items.map(inlineText).join('\n'));
    else if (block.type === 'quote') parts.push(block.paragraphs.map(inlineText).join('\n'));
    else if (block.type === 'table') {
      parts.push(block.header.map(inlineText).join(' | '));
      for (const row of block.rows) parts.push(row.map(inlineText).join(' | '));
    } else if (block.type === 'image') parts.push(block.alt);
  }
  const plain = parts.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  return maxLength > 0 && plain.length > maxLength ? `${plain.slice(0, maxLength)}…` : plain;
}
