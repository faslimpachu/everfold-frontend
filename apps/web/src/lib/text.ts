/** Fallback meta description: the page's own first paragraph as plain text, cut at a word near 155 characters. */
export function excerpt(markdown: string, max = 155): string | undefined {
  const para = markdown
    .split(/\n\s*\n/)
    .map((b) => b.trim())
    .find((b) => b && !/^(#|>|[-*+] |\d+\.|\||---)/.test(b));
  if (!para) return undefined;
  const text = para.replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/[*_`~]/g, '').replace(/\s+/g, ' ').trim();
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  return `${cut.slice(0, cut.lastIndexOf(' ')).replace(/[,;:.]$/, '')}…`;
}
