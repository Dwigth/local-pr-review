import hljs from 'highlight.js/lib/common';
import type { DiffLine, FileDiff, HighlightedLines } from '../../types';

const LANGUAGES: Record<string, string> = {
  ts: 'typescript', tsx: 'typescript', mts: 'typescript', cts: 'typescript',
  js: 'javascript', jsx: 'javascript', mjs: 'javascript', cjs: 'javascript',
  json: 'json', css: 'css', scss: 'scss', less: 'less',
  html: 'xml', htm: 'xml', xml: 'xml', svg: 'xml', vue: 'xml',
  md: 'markdown', py: 'python', rb: 'ruby', go: 'go', rs: 'rust',
  java: 'java', kt: 'kotlin', swift: 'swift', c: 'c', h: 'c',
  cpp: 'cpp', cc: 'cpp', hpp: 'cpp', cs: 'csharp', php: 'php', lua: 'lua',
  sh: 'bash', bash: 'bash', zsh: 'bash', yml: 'yaml', yaml: 'yaml',
  sql: 'sql', graphql: 'graphql', gql: 'graphql', ini: 'ini', toml: 'ini',
  makefile: 'makefile', dockerfile: 'bash',
};

/** Per-line highlighting; multi-line constructs (block comments) may be colored partially. */
export class SyntaxHighlighter {
  static languageFor(path: string): string | null {
    const name = path.split('/').pop()?.toLowerCase() ?? '';
    const language = LANGUAGES[name] ?? LANGUAGES[name.split('.').pop() ?? ''];
    return language && hljs.getLanguage(language) ? language : null;
  }

  static highlightFile(file: FileDiff): HighlightedLines {
    const language = SyntaxHighlighter.languageFor(file.path);
    const result = new Map<DiffLine, string>();
    for (const hunk of file.hunks) {
      for (const line of hunk.lines) result.set(line, SyntaxHighlighter.highlight(line.content, language));
    }
    return result;
  }

  static highlight(code: string, language: string | null): string {
    if (!language) return SyntaxHighlighter.escape(code);
    try {
      return hljs.highlight(code, { language, ignoreIllegals: true }).value;
    } catch {
      return SyntaxHighlighter.escape(code);
    }
  }

  private static escape(text: string): string {
    return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
}
