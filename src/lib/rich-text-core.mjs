import katex from 'katex';

const DANGEROUS_BLOCK_RE =
  /<\s*(script|style|iframe|object|embed|svg|math|form|input|textarea|button|select|option|meta|link|base)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi;

const DANGEROUS_SELF_RE =
  /<\s*(script|style|iframe|object|embed|svg|math|form|input|textarea|button|select|meta|link|base)\b[^>]*\/?>/gi;

const ALLOWED_TAGS = new Set([
  'p',
  'br',
  'h1',
  'h2',
  'h3',
  'h4',
  'strong',
  'b',
  'em',
  'i',
  'u',
  's',
  'del',
  'sup',
  'sub',
  'mark',
  'ul',
  'ol',
  'li',
  'blockquote',
  'pre',
  'code',
  'hr',
  'a',
  'img',
  'figure',
  'figcaption',
  'table',
  'thead',
  'tbody',
  'tr',
  'th',
  'td',
  'details',
  'summary',
  'div',
  'span',
]);

const SELF_CLOSING_TAGS = new Set(['br', 'hr', 'img']);
const ALLOWED_CLASSES = new Set([
  'rt-callout',
  'rt-callout-info',
  'rt-callout-tip',
  'rt-callout-warning',
  'rt-callout-danger',
  'rt-align-left',
  'rt-align-center',
  'rt-align-right',
  'rt-align-justify',
  'rt-indent-1',
  'rt-indent-2',
  'rt-size-sm',
  'rt-size-lg',
  'rt-size-xl',
  'rt-color-slate',
  'rt-color-emerald',
  'rt-color-amber',
  'rt-color-rose',
  'rt-color-sky',
  'rt-color-indigo',
  'rt-color-muted',
  'rt-bg-yellow',
  'rt-bg-emerald',
  'rt-bg-sky',
  'rt-bg-rose',
  'rt-cols-2',
  'rt-col',
  'rt-accordion',
  'rt-cta-link',
  'rt-table',
  'rt-math-block',
  'rt-math-inline',
]);

function escapeHtml(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function unescapeAttr(val) {
  return String(val ?? '')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .trim();
}

function isSafeHref(raw) {
  const val = unescapeAttr(raw).replace(/[\u0000-\u0020]+/g, '');
  if (!val) return false;
  if (val.startsWith('/') || val.startsWith('#')) return !val.startsWith('//');
  const lower = val.toLowerCase();
  return lower.startsWith('https://') || lower.startsWith('http://') || lower.startsWith('mailto:');
}

function isSafeImgSrc(raw) {
  const val = unescapeAttr(raw).replace(/[\u0000-\u0020]+/g, '');
  if (!val) return false;
  if (val.startsWith('/')) return !val.startsWith('//');
  const lower = val.toLowerCase();
  return lower.startsWith('https://') || lower.startsWith('http://');
}

function parseAttributes(attrText) {
  const attrs = {};
  if (!attrText) return attrs;
  const re = /([a-zA-Z_:][a-zA-Z0-9_.:-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let match;
  while ((match = re.exec(attrText)) !== null) {
    const name = match[1].toLowerCase();
    const val = match[2] ?? match[3] ?? match[4] ?? '';
    attrs[name] = val;
  }
  return attrs;
}

export function sanitizeRichHtml(input) {
  const raw = String(input ?? '').trim();
  if (!raw) return '';

  const stripped = raw
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(DANGEROUS_BLOCK_RE, '')
    .replace(DANGEROUS_SELF_RE, '');

  return stripped.replace(/<\s*(\/?)\s*([a-zA-Z0-9-]+)([^>]*)>/g, (_full, slash, rawTag, attrText) => {
    const tag = String(rawTag || '').toLowerCase();
    if (!ALLOWED_TAGS.has(tag)) return '';

    if (slash) {
      return SELF_CLOSING_TAGS.has(tag) ? '' : `</${tag}>`;
    }

    const attrs = parseAttributes(attrText);
    const outAttrs = [];

    // Class whitelist + safe alignment conversion from inline style
    const classes = new Set();
    if (attrs.class) {
      for (const cls of attrs.class.split(/\s+/)) {
        if (ALLOWED_CLASSES.has(cls)) classes.add(cls);
        // Allow language-* classes on <code> for syntax highlighting
        if (tag === 'code' && /^language-[\w-]+$/i.test(cls)) classes.add(cls);
      }
    }
    if (attrs.style) {
      const alignMatch = attrs.style.match(/text-align\s*:\s*(left|center|right|justify)/i);
      if (alignMatch) {
        classes.add(`rt-align-${alignMatch[1].toLowerCase()}`);
      }
    }
    if (classes.size > 0) {
      outAttrs.push(`class="${Array.from(classes).join(' ')}"`);
    }

    if (
      ((tag === 'div' && classes.has('rt-math-block')) ||
        (tag === 'span' && classes.has('rt-math-inline'))) &&
      attrs['data-latex'] !== undefined
    ) {
      const latex = unescapeAttr(attrs['data-latex']).slice(0, 1500);
      if (latex) {
        outAttrs.push(`data-latex="${escapeHtml(latex)}"`);
      }
    }

    if (tag === 'details' && 'open' in attrs) {
      outAttrs.push('open');
    }

    if (tag === 'a') {
      const href = attrs.href || '';
      if (isSafeHref(href)) {
        outAttrs.push(`href="${escapeHtml(unescapeAttr(href))}"`);
      } else {
        outAttrs.push('href="#"');
      }
      if (String(attrs.target || '').toLowerCase() === '_blank') {
        outAttrs.push('target="_blank"');
        outAttrs.push('rel="noopener noreferrer"');
      }
      return `<a ${outAttrs.join(' ')}>`;
    }

    if (tag === 'img') {
      const src = attrs.src || '';
      if (!isSafeImgSrc(src)) return '';
      outAttrs.push(`src="${escapeHtml(unescapeAttr(src))}"`);
      const alt = unescapeAttr(attrs.alt || '');
      outAttrs.push(`alt="${escapeHtml(alt)}"`);
      if (attrs.title) {
        outAttrs.push(`title="${escapeHtml(unescapeAttr(attrs.title))}"`);
      }
      outAttrs.push('loading="lazy"');
      return `<img ${outAttrs.join(' ')} />`;
    }

    if ((tag === 'th' || tag === 'td') && (attrs.colspan || attrs.rowspan)) {
      const col = Number(attrs.colspan);
      const row = Number(attrs.rowspan);
      if (Number.isInteger(col) && col > 1 && col <= 12) outAttrs.push(`colspan="${col}"`);
      if (Number.isInteger(row) && row > 1 && row <= 20) outAttrs.push(`rowspan="${row}"`);
    }

    const attrStr = outAttrs.length > 0 ? ` ${outAttrs.join(' ')}` : '';
    return SELF_CLOSING_TAGS.has(tag) ? `<${tag}${attrStr} />` : `<${tag}${attrStr}>`;
  });
}

export function looksLikeHtml(raw) {
  return /<\s*(?:p|h[1-6]|div|ul|ol|li|blockquote|pre|table|figure|img|strong|b|em|i|u|s|sup|sub|mark|details|summary|span|a|br|hr)\b/i.test(
    String(raw || ''),
  );
}

export function hasRichContent(raw) {
  const safe = looksLikeHtml(raw) ? sanitizeRichHtml(raw) : String(raw || '').trim();
  if (!safe) return false;
  if (/<\s*(img|table|hr)\b/i.test(safe)) return true;
  if (/data-latex="/i.test(safe)) return true;
  const plainText = safe.replace(/<[^>]+>/g, '').replace(/&nbsp;/gi, ' ').trim();
  return plainText.length > 0;
}

function renderInlineMarkdown(text) {
  let out = escapeHtml(text);

  // Images ![alt](url)
  out = out.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_m, alt, url) => {
    if (!isSafeImgSrc(url)) return '';
    return `<figure><img src="${escapeHtml(url.trim())}" alt="${escapeHtml(alt.trim())}" loading="lazy" /></figure>`;
  });

  // Links [label](url)
  out = out.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_m, label, url) => {
    if (!isSafeHref(url)) return escapeHtml(label);
    return `<a href="${escapeHtml(url.trim())}" target="_blank" rel="noopener noreferrer">${label}</a>`;
  });

  // Inline LaTeX math $...$ (boundary-safe to avoid currency like $50 or $50 y $80)
  out = out.replace(/(^|[\s(])\$([^\s$](?:[^$]*?[^\s$])?)\$(?=$|[\s.,;:!?)])/g, (_m, prefix, expr) => {
    const cleanExpr = unescapeAttr(expr);
    if (!cleanExpr) return _m;
    return `${prefix}<span class="rt-math-inline" data-latex="${escapeHtml(cleanExpr)}">${escapeHtml(cleanExpr)}</span>`;
  });

  out = out.replace(/`([^`]+)`/g, '<code>$1</code>');
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/\*([^*]+)\*/g, '<em>$1</em>');
  return out;
}

export function markdownOrPlainToSafeHtml(raw) {
  const str = String(raw ?? '').replace(/\r\n/g, '\n').trim();
  if (!str) return '';

  if (looksLikeHtml(str)) {
    return sanitizeRichHtml(str);
  }

  const lines = str.split('\n');
  const html = [];
  let inUl = false;
  let inOl = false;
  let inMathBlock = false;
  let mathBuf = [];
  let paraBuf = [];
  let inCodeBlock = false;
  let codeBuf = [];
  let codeLang = '';
  let tableBuf = [];

  const flushPara = () => {
    if (paraBuf.length === 0) return;
    html.push(`<p>${paraBuf.map((l) => renderInlineMarkdown(l)).join('<br />')}</p>`);
    paraBuf = [];
  };
  const closeLists = () => {
    if (inUl) {
      html.push('</ul>');
      inUl = false;
    }
    if (inOl) {
      html.push('</ol>');
      inOl = false;
    }
  };
  const closeCodeBlock = () => {
    if (!inCodeBlock) return;
    const code = codeBuf.join('\n');
    const langAttr = codeLang ? ` class="language-${escapeHtml(codeLang)}"` : '';
    html.push(`<pre><code${langAttr}>${escapeHtml(code)}</code></pre>`);
    inCodeBlock = false;
    codeBuf = [];
    codeLang = '';
  };
  const flushTable = () => {
    if (tableBuf.length < 2) {
      tableBuf.forEach((line) => paraBuf.push(line));
      tableBuf = [];
      return;
    }
    const headerCells = splitTableRow(tableBuf[0]);
    const rows = tableBuf.slice(2).map(splitTableRow);
    const theadCells = headerCells.map((c) => `<th>${renderInlineMarkdown(c)}</th>`).join('');
    const tbodyRows = rows.map((cells) => {
      const tds = cells.map((c) => `<td>${renderInlineMarkdown(c)}</td>`).join('');
      return `<tr>${tds}</tr>`;
    }).join('');
    html.push(`<table><thead><tr>${theadCells}</tr></thead><tbody>${tbodyRows}</tbody></table>`);
    tableBuf = [];
  };
  const splitTableRow = (line) => {
    const trimmed = line.trim();
    const inner = trimmed.startsWith('|') ? trimmed.slice(1) : trimmed;
    const withoutTrailing = inner.endsWith('|') ? inner.slice(0, -1) : inner;
    return withoutTrailing.split('|').map((c) => c.trim());
  };
  const isTableSeparator = (line) => /^\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/.test(line.trim());
  const isTableRow = (line) => /^\|.+/.test(line.trim());

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();

    if (inMathBlock) {
      if (trimmed === '$$') {
        const expr = mathBuf.join('\n').trim();
        if (expr) {
          html.push(`<div class="rt-math-block" data-latex="${escapeHtml(expr)}">${escapeHtml(expr)}</div>`);
        }
        inMathBlock = false;
        mathBuf = [];
      } else {
        mathBuf.push(rawLine);
      }
      continue;
    }

    if (inCodeBlock) {
      const fenceMatch = trimmed.match(/^```(\w*)$/);
      if (fenceMatch) {
        closeCodeBlock();
      } else {
        codeBuf.push(rawLine);
      }
      continue;
    }

    if (!trimmed) {
      flushPara();
      closeLists();
      flushTable();
      continue;
    }

    const singleMath = trimmed.match(/^\$\$(.+)\$\$$/);
    if (singleMath) {
      flushPara();
      closeLists();
      const expr = singleMath[1].trim();
      html.push(`<div class="rt-math-block" data-latex="${escapeHtml(expr)}">${escapeHtml(expr)}</div>`);
      continue;
    }

    if (trimmed === '$$') {
      flushPara();
      closeLists();
      inMathBlock = true;
      mathBuf = [];
      continue;
    }

    const codeFence = trimmed.match(/^```(\w*)$/);
    if (codeFence) {
      flushPara();
      closeLists();
      flushTable();
      inCodeBlock = true;
      codeLang = codeFence[1] || '';
      codeBuf = [];
      continue;
    }

    if (/^---+$/.test(trimmed)) {
      flushPara();
      closeLists();
      html.push('<hr />');
      continue;
    }
    const h4 = trimmed.match(/^####\s+(.+)$/);
    if (h4) {
      flushPara();
      closeLists();
      html.push(`<h4>${renderInlineMarkdown(h4[1])}</h4>`);
      continue;
    }
    const h3 = trimmed.match(/^###\s+(.+)$/);
    if (h3) {
      flushPara();
      closeLists();
      html.push(`<h3>${renderInlineMarkdown(h3[1])}</h3>`);
      continue;
    }
    const h2 = trimmed.match(/^##\s+(.+)$/);
    if (h2) {
      flushPara();
      closeLists();
      html.push(`<h2>${renderInlineMarkdown(h2[1])}</h2>`);
      continue;
    }
    const h1 = trimmed.match(/^#\s+(.+)$/);
    if (h1) {
      flushPara();
      closeLists();
      html.push(`<h1>${renderInlineMarkdown(h1[1])}</h1>`);
      continue;
    }
    const quote = trimmed.match(/^>\s+(.+)$/);
    if (quote) {
      flushPara();
      closeLists();
      html.push(`<blockquote><p>${renderInlineMarkdown(quote[1])}</p></blockquote>`);
      continue;
    }
    const ulItem = trimmed.match(/^[-*]\s+(.+)$/);
    if (ulItem) {
      flushPara();
      if (inOl) {
        html.push('</ol>');
        inOl = false;
      }
      if (!inUl) {
        html.push('<ul>');
        inUl = true;
      }
      html.push(`<li>${renderInlineMarkdown(ulItem[1])}</li>`);
      continue;
    }
    const olItem = trimmed.match(/^\d+\.\s+(.+)$/);
    if (olItem) {
      flushPara();
      if (inUl) {
        html.push('</ul>');
        inUl = false;
      }
      if (!inOl) {
        html.push('<ol>');
        inOl = true;
      }
      html.push(`<li>${renderInlineMarkdown(olItem[1])}</li>`);
      continue;
    }

    // Markdown table: buffer rows; confirm on separator or flush as paragraph
    if (isTableRow(trimmed)) {
      if (tableBuf.length === 1 && isTableSeparator(trimmed)) {
        tableBuf.push(trimmed);
      } else if (tableBuf.length === 0) {
        flushPara();
        closeLists();
        tableBuf.push(trimmed);
      } else {
        tableBuf.push(trimmed);
      }
      continue;
    }
    if (tableBuf.length > 0) {
      flushTable();
    }

    closeLists();
    paraBuf.push(trimmed);
  }

  flushPara();
  closeLists();
  flushTable();
  closeCodeBlock();
  return sanitizeRichHtml(html.join('\n'));
}

function replaceMathContainers(html) {
  let out = '';
  let cursor = 0;
  const openRe =
    /<(div|span)\b([^>]*\bclass="([^"]*)"[^>]*\bdata-latex="([^"]*)"|[^>]*\bdata-latex="([^"]*)"[^>]*\bclass="([^"]*)")[^>]*>/gi;
  let match;
  while ((match = openRe.exec(html)) !== null) {
    const tag = match[1].toLowerCase();
    const classStr = match[3] ?? match[6] ?? '';
    const rawLatex = match[4] ?? match[5] ?? '';
    const classes = classStr.split(/\s+/);
    const isBlock = tag === 'div' && classes.includes('rt-math-block');
    const isInline = tag === 'span' && classes.includes('rt-math-inline');
    if (!isBlock && !isInline) continue;

    let depth = 1;
    const stepRe = new RegExp(`<(\\/)?${tag}\\b[^>]*>`, 'gi');
    stepRe.lastIndex = openRe.lastIndex;
    let closeEnd = -1;
    let stepMatch;
    while ((stepMatch = stepRe.exec(html)) !== null) {
      if (stepMatch[1]) {
        depth -= 1;
        if (depth === 0) {
          closeEnd = stepRe.lastIndex;
          break;
        }
      } else {
        depth += 1;
      }
    }
    if (closeEnd === -1) continue;

    out += html.slice(cursor, match.index);
    const latex = unescapeAttr(rawLatex);
    const rendered = katex.renderToString(latex, {
      displayMode: isBlock,
      throwOnError: false,
      strict: false,
      trust: false,
    });
    const safeClasses = classes.filter((c) => ALLOWED_CLASSES.has(c)).join(' ');
    out += `<${tag} class="${safeClasses || (isBlock ? 'rt-math-block' : 'rt-math-inline')}">${rendered}</${tag}>`;
    cursor = closeEnd;
    openRe.lastIndex = closeEnd;
  }
  out += html.slice(cursor);
  return out;
}

export function renderRichHtmlForAula(raw) {
  const safe = markdownOrPlainToSafeHtml(raw);
  if (!safe || !safe.includes('data-latex="')) return safe;
  return replaceMathContainers(safe);
}
