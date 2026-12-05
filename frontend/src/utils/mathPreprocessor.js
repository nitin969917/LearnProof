/**
 * Math and LaTeX Preprocessor for KaTeX and React-Markdown
 * Delivers crisp, textbook-grade mathematical typography across LearnProof.
 * 
 * Key capabilities:
 * 1. Sanitizes legacy control characters (\x0c, \x08, \0) and fixes broken \frac / \beta.
 * 2. Protects fenced code blocks (```...```) so source code syntax is NEVER touched.
 * 3. Normalizes over-escaped backslashes (e.g. \\frac -> \frac, \\to -> \to, \\text -> \text).
 * 4. Normalizes bracket delimiters \[...\] -> $$ and \(...\) -> $ while preserving \left[ and \right].
 * 5. Strips unintended 4-space indentation outside code blocks to prevent accidental CommonMark code blocks.
 * 6. Formats display math ($$...$$) on clean block boundaries for proper KaTeX display rendering.
 * 7. Tokenizes strictly to preserve valid math expressions while auto-wrapping unwrapped symbols/fractions in plain text.
 */

/**
 * Math and LaTeX Preprocessor for KaTeX and React-Markdown
 * Delivers crisp, textbook-grade mathematical typography across LearnProof.
 * 
 * Key capabilities:
 * 1. Sanitizes legacy control characters (\x0c, \x08, \0) and fixes broken \frac / \beta.
 * 2. Protects fenced code blocks (```...```) and inline code (`...`) so programming code is NEVER touched.
 * 3. Broad universal LaTeX backslash normalization: converts \\cmd to \cmd for ANY LaTeX command or symbol.
 * 4. Normalizes bracket delimiters \[...\] -> $$ and \(...\) -> $ while preserving \left[ and \right].
 * 5. Strips unintended leading indentation outside code blocks to prevent CommonMark from creating indented code blocks.
 * 6. Formats display math ($$...$$) on clean block boundaries for proper KaTeX display rendering.
 * 7. Automatically wraps unwrapped LaTeX environments (cases, align, matrix, pmatrix, etc.) in display math.
 * 8. Tokenizes strictly to preserve valid math expressions while auto-wrapping unwrapped symbols/fractions in plain text.
 */

/**
 * Shared repair helper for corrupted LaTeX control characters and accidental over-escaping.
 * Handles JSON-unescaped \f (\x0c), \b (\x08), \t (\x09), \r (\x0d) attached to LaTeX commands.
 */
export const sanitizeBrokenLatex = (src) => {
  if (!src || typeof src !== 'string') return '';
  return src
    // Repair corrupted \frac where \f became form-feed (\x0c), or literal backslash+space before rac{
    .replace(/\\*\s*\x0crac(?=\{|\b)/g, '\\frac')
    .replace(/\\+\s+rac(?=\{)/g, '\\frac')
    .replace(/(^|[^a-zA-Z\\])rac\{/g, '$1\\frac{')
    .replace(/\x0c/g, '')
    // Repair corrupted \beta, \bar, \binom, \begin where \b became backspace (\x08)
    .replace(/\\*\s*\x08(eta|ar|inom|egin|ig|matrix|old)\b/g, '\\b$1')
    .replace(/\x08/g, '')
    // Repair corrupted \tan, \times, \theta, \tau, \text, \triangle where \t became tab (\x09)
    .replace(/\\*\x09(an\b|an\^|an\(|imes|heta|au\b|ext\{|riangle|ilde)/g, '\\t$1')
    // Repair corrupted \right, \rho, \rightarrow where \r became CR (\x0d)
    .replace(/\\*\x0d(ight|ho\b|angle|ightarrow)/g, '\\r$1')
    .replace(/\0/g, '');
};

export const preprocessMath = (text) => {
  if (!text || typeof text !== 'string') return '';

  let processed = text;

  // If text contains literal escaped newlines (\\n) that weren't converted, normalize them
  if (processed.includes('\\n')) {
    // Protect LaTeX commands starting with \n (nabla, nu, neq, not) before converting \\n
    processed = processed.replace(/\\n(abla|u|eq|ot)\b/g, '___LATEX_N_$1');
    processed = processed.replace(/\\n/g, '\n');
    processed = processed.replace(/___LATEX_N_(\w+)/g, '\\n$1');
  }

  // 1. Remove control characters and restore corrupted \frac / \beta / \tan / \right
  processed = sanitizeBrokenLatex(processed);

  // 1b. Normalize code fences BEFORE protecting code blocks:
  // Strip leading whitespace before code fences so CommonMark never treats closing fence as indented code
  processed = processed.replace(/^[ \t]+(```[a-zA-Z0-9_+#-]*)/gm, '$1');
  // Ensure code fences touching preceding text on the same line are cleanly separated
  processed = processed.replace(/([^\n`])\s*(```[a-zA-Z0-9_+#-]*)/g, '$1\n\n$2');
  // If ``` is immediately followed by non-code markdown text on the same line, separate it
  processed = processed.replace(/(```(?:[a-zA-Z0-9_+#-]+)?)[ \t]+([^\n\r])/g, '$1\n\n$2');

  // Auto-close dangling fences if count of ``` is odd
  const fenceMatches = processed.match(/^```/gm);
  if (fenceMatches && fenceMatches.length % 2 !== 0) {
    processed += '\n```\n';
  }

  // 2. Protect markdown images, fenced code blocks (```...```) and inline code (`...`)
  const codeBlocks = [];
  processed = processed.replace(/!\[[^\]]*\]\([^)]+\)/g, (match) => {
    codeBlocks.push(match);
    return `__CODE_BLOCK_${codeBlocks.length - 1}__`;
  });
  processed = processed.replace(/(```[\s\S]*?```|`[^`\n]+`)/g, (match) => {
    // Ensure the code block itself has no leading spaces before the closing fence
    const cleanMatch = match.replace(/^[ \t]+(```)/gm, '$1');
    codeBlocks.push(cleanMatch);
    return `__CODE_BLOCK_${codeBlocks.length - 1}__`;
  });

  // 3. Broad universal LaTeX backslash normalization:
  // Normalize \\ followed by any letters (e.g. \\frac -> \frac, \\mathbb -> \mathbb, \\lim -> \lim, \\le -> \le)
  // or common math symbols (e.g. \\{ -> \{, \\} -> \})
  // Note: we do not match \\ followed by whitespace or newline which indicates matrix/table row breaks.
  processed = processed.replace(/\\{2,}(?=[a-zA-Z])/g, '\\');
  processed = processed.replace(/\\{2,}(?=[{}_^,;!|~])/g, '\\');

  // 4. Normalize LaTeX bracket delimiters \[...\] -> $$ and \(...\) -> $
  // while preserving \left[ and \right] (WebKit-safe skip-and-replace, avoiding variable-length lookbehind)
  processed = processed.replace(/(\\left\\\[|\\right\\\[|[a-zA-Z]\\\[)|\\\[([\s\S]*?)\\\]/g, (match, skip, content) => {
    if (skip) return skip;
    return `\n\n$$\n${(content || '').trim()}\n$$\n\n`;
  });
  processed = processed.replace(/(\\left\\\(|\\right\\\(|[a-zA-Z]\\\(|\\\(begin|\\\(end)|\\\(([\s\S]*?)\\\)/g, (match, skip, content) => {
    if (skip) return skip;
    return `$${(content || '').trim()}$`;
  });

  // 5. CRITICAL FIX FOR UNINTENDED INDENTED CODE BLOCKS:
  // In CommonMark, 4 or more leading spaces converts text into an indented code block (<pre><code>).
  // AI-generated notes often have 4, 8, or 12 leading spaces due to nested JSON prompts or markdown lists.
  // We preserve 0 or 2 spaces for actual markdown list items (*, -, +, 1.),
  // and strip all leading whitespace from regular text lines so derivations never become code blocks.
  processed = processed.split('\n').map(line => {
    const listMatch = line.match(/^(\s*)([-*+]|\d+\.)\s/);
    if (listMatch) {
      const indent = listMatch[1].length;
      return (indent >= 2 ? '  ' : '') + line.trimStart();
    }
    return line.trimStart();
  }).join('\n');

  // 6. Normalize display math $$...$$ so it always sits cleanly on block boundaries
  // Standalone single-line $$ formula $$
  processed = processed.replace(/^[ \t]*\$\$\s*([^\n]+?)\s*\$\$[ \t]*$/gm, (match, content) => {
    return `\n\n$$\n${content.trim()}\n$$\n\n`;
  });

  // Multiline or inline display math $$ ... $$
  processed = processed.replace(/([^\n])\s*\$\$([\s\S]*?)\$\$/g, (match, prefix, content) => {
    return `${prefix}\n\n$$\n${content.trim()}\n$$\n\n`;
  });
  processed = processed.replace(/\$\$([\s\S]*?)\$\$\s*([^\n])/g, (match, content, suffix) => {
    return `\n\n$$\n${content.trim()}\n$$\n\n${suffix}`;
  });

  // Fix nested dollar signs inside \boxed{...} or display math
  processed = processed.replace(/\\boxed\{([^{}]*)\}/g, (match, content) => {
    return `\\boxed{${content.replace(/\$/g, '')}}`;
  });

  // 7. Auto-wrap unwrapped LaTeX math environments outside $ or $$
  const environments = [
    'bmatrix', 'matrix', 'pmatrix', 'vmatrix', 'Vmatrix',
    'array', 'align', 'align\\*', 'aligned', 'equation', 'equation\\*',
    'gather', 'gather\\*', 'gathered', 'cases', 'split'
  ].join('|');
  const envRegex = new RegExp(`(^|[^$])\\\\begin\\{(${environments})\\}([\\s\\S]*?)\\\\end\\{\\2\\}(?!\\$)`, 'g');
  processed = processed.replace(envRegex, (match, prefix, env, content) => {
    const inner = `\\begin{${env}}${content}\\end{${env}}`;
    const cleanMatch = inner.replace(/\$\s*\\(\w+)\s*\$/g, '\\$1');
    return `${prefix}\n\n$$\n${cleanMatch.trim()}\n$$\n\n`;
  });

  // 8. Split text into segments: math blocks ($$...$$ and $...$) and plain text blocks
  const tokens = processed.split(/(\$\$[\s\S]*?\$\$|\$(?!\$)[^$\n]+?\$)/g);

  const processedTokens = tokens.map((token, index) => {
    if (index % 2 === 0) {
      // Plain text block outside math delimiters:
      let t = token;

      // Auto-wrap unwrapped \frac{...}{...} outside math delimiters
      t = t.replace(/(^|[^$])\\frac\{([^{}]+)\}\{([^{}]+)\}(?!\$)/g, (m, prefix, g1, g2) => `${prefix}$\\frac{${g1}}{${g2}}$`);

      // Auto-wrap unwrapped standalone Greek letters and math symbols
      const symbolsToWrap = [
        'vee', 'wedge', 'neg', 'in', 'notin', 'forall', 'exists',
        'cup', 'cap', 'subset', 'subseteq', 'supset', 'supseteq', 'varnothing', 'emptyset',
        'to', 'gets', 'iff', 'implies', 'impliedby', 'oplus', 'otimes', 'pm', 'mp',
        'alpha', 'beta', 'gamma', 'delta', 'epsilon', 'varepsilon', 'zeta', 'eta',
        'theta', 'vartheta', 'iota', 'kappa', 'lambda', 'mu', 'nu', 'xi', 'pi', 'varpi',
        'rho', 'varrho', 'sigma', 'varsigma', 'tau', 'upsilon', 'phi', 'varphi', 'chi', 'psi', 'omega',
        'Gamma', 'Delta', 'Theta', 'Lambda', 'Xi', 'Pi', 'Sigma', 'Upsilon', 'Phi', 'Psi', 'Omega',
        'infty', 'partial', 'nabla'
      ];
      symbolsToWrap.forEach(sym => {
        const regex = new RegExp(`(^|[^{^_\\\\])\\\\${sym}\\b(?![a-zA-Z0-9$])`, 'g');
        t = t.replace(regex, (match, prefix) => `${prefix}$\\${sym}$`);
      });

      return t;
    } else {
      // Inside math block: trim any accidental spaces right next to the $ delimiters
      if (token.startsWith('$') && !token.startsWith('$$') && token.endsWith('$') && !token.endsWith('$$')) {
        const inner = token.slice(1, -1).trim();
        return `$${inner}$`;
      }
      return token;
    }
  });

  processed = processedTokens.join('');

  // 9. Restore code blocks and inline code
  codeBlocks.forEach((cb, i) => {
    processed = processed.replace(`__CODE_BLOCK_${i}__`, cb);
  });

  // Clean excessive blank lines (> 2 newlines -> 2 newlines)
  processed = processed.replace(/\n{3,}/g, '\n\n');

  return processed.trim();
};

/**
 * Quiz Math & LaTeX Formatter
 * Specifically formats multiple-choice questions, options, and explanations
 * so that mathematical notation renders in textbook-grade KaTeX typography.
 */
// 0^i_1^j_0^k and 0^i1^j0^k are several exponents glued into one invalid script.
const GLUED_POWERS = /[0-9]\^[A-Za-z]+(?:_[0-9]\^[A-Za-z]+)+|(?:[0-9]\^[A-Za-z]+){2,}/g;
const BRACED_POWERS = /(?:[0-9]\^\{[A-Za-z]+\}){2,}/g;

const braceGluedPowers = (src) => src.replace(GLUED_POWERS, (run) =>
  run.replace(/_/g, '').replace(/([0-9])\^([A-Za-z]+)/g, '$1^{$2}')
);

export const formatQuizMath = (text) => {
  if (!text || typeof text !== 'string') return '';

  let processed = text.trim();

  // 0a. Clean any polluted LaTeX inside code backticks from previous cached responses:
  // e.g. `5 $\le$ 2 * 2` -> `5 <= 2 * 2`, `$largest_element$` -> `largest_element`
  processed = processed.replace(/`([^`\n]+)`/g, (m, code) => {
    let cleanCode = code
      .replace(/\$\\le\s*\$/g, '<=')
      .replace(/\\le\b/g, '<=')
      .replace(/\$\\ge\s*\$/g, '>=')
      .replace(/\\ge\b/g, '>=')
      .replace(/\$\\neq\s*\$/g, '!=')
      .replace(/\\neq\b/g, '!=')
      .replace(/\$([a-zA-Z0-9_]+)\$/g, '$1');
    return `\`${cleanCode}\``;
  });

  // 0b. Normalize false math snake_case variables outside code: e.g. $largest_element$ -> `largest_element`
  processed = processed.replace(/\$([a-zA-Z]{3,}_[a-zA-Z]{2,})\$/g, '`$1`');

  // 0c. Protect multiline code blocks (```...```) and inline code spans (`...`)
  // so that code syntax (<=, >=, !=, snake_case_identifiers, *, etc.) is NEVER corrupted into broken LaTeX
  const codeBlocks = [];
  const protectCode = (match) => {
    codeBlocks.push(match);
    return `___QUIZ_CODE_${codeBlocks.length - 1}___`;
  };

  // Protect markdown images from math tokenization
  processed = processed.replace(/!\[[^\]]*\]\([^)]+\)/g, protectCode);
  processed = processed.replace(/```[\s\S]*?```/g, protectCode);
  processed = processed.replace(/`[^`\n]+`/g, protectCode);

  // 0d. Repair control characters (\x0c, \x08, \x09, \x0d) and broken \frac / \tan / \beta / \right runs
  processed = sanitizeBrokenLatex(processed);

  // Repair HTML-scraped math fragments like "10$^{$-$3}$", "A$_{2}$", "AB$_{(g)}$", "527$^{o}$C", "$\rightleftharpoons$"
  processed = processed.replace(/\$([_^]\{)([^}\n]+)\}\$/g, (m, p, inner) => `${p}${inner.replace(/\$/g, '')}}`);
  processed = processed.replace(/\$(\\rightleftharpoons|\\leftrightharpoons|\\times|\\cdot)\$/g, '$1');
  processed = processed.replace(/([0-9]+(?:\.[0-9]+)?)\s*\^\{?o\}?\s*([CF])\b/g, '$1^{\\circ}\\text{$2}');
  processed = processed.replace(/\b([0-9]+(?:\.[0-9]+)?)\s*\\times\s*10\^(\{?-?[0-9]+\}?)/g, (m, n, exp) => {
    const cleanExp = exp.replace(/^\{|\}$/g, '');
    return `$${n} \\times 10^{${cleanExp}}$`;
  });

  // Repair formulas that were glued together and clean inner backslashes / whitespace inside pre-wrapped $...$
  processed = processed.replace(/\$\$([\s\S]*?)\$\$|\$(?!\$)([^$\n]+?)\$(?!\$)/g, (full, display, inline) => {
    const rawInner = (display ?? inline)
      .replace(/\\{2,}(?=[a-zA-Z])/g, '\\')
      .replace(/\\{2,}(?=[{}_^,;!|~])/g, '\\');
    const inner = braceGluedPowers(sanitizeBrokenLatex(rawInner)).trim();
    const hasProse = /\b(?:when|where|for|the|and|with|can|what|which|rule|becomes|allows|removed|introduced|optional|entirely|occurrences|zero|more|primary|difference)\b/i.test(inner);
    if (!hasProse) {
      return display !== undefined ? `$$${inner}$$` : `$${inner}$`;
    }
    return inner.replace(BRACED_POWERS, (run) => `$${run}$`);
  });
  processed = processed.replace(GLUED_POWERS, (run) => `$${braceGluedPowers(run)}$`);

  // 1. Unicode Greek, math operators, superscripts, and subscripts
  processed = processed
    .replace(/π/g, '\\pi ')
    .replace(/∫/g, '\\int ')
    .replace(/∑/g, '\\sum ')
    .replace(/∏/g, '\\prod ')
    .replace(/∞/g, '\\infty ')
    .replace(/≠/g, '\\neq ')
    .replace(/≤/g, '\\le ')
    .replace(/≥/g, '\\ge ')
    .replace(/±/g, '\\pm ')
    .replace(/×/g, '\\times ')
    .replace(/÷/g, '\\div ')
    .replace(/·|•/g, '\\cdot ')
    .replace(/∂/g, '\\partial ')
    .replace(/θ/g, '\\theta ')
    .replace(/α/g, '\\alpha ')
    .replace(/β/g, '\\beta ')
    .replace(/λ/g, '\\lambda ')
    .replace(/σ/g, '\\sigma ')
    .replace(/ω/g, '\\omega ')
    .replace(/Δ/g, '\\Delta ')
    .replace(/ε/g, '\\epsilon ');

  // Convert √(...) cleanly to \sqrt{...} before parenthesized exponents are processed
  processed = processed.replace(/√\s*\(([^()]+(?:\([^()]*\)[^()]*)*)\)/g, '\\sqrt{$1}');
  processed = processed.replace(/√([0-9a-zA-Z]+)/g, '\\sqrt{$1}');
  processed = processed.replace(/√/g, '\\sqrt ');

  // Normalize multi-digit positive and negative unicode superscript runs EVERYWHERE (with or without leading base)
  // Fixes "⁴⁷C_4" -> "^{47}C_4" instead of "^4^7C_4"
  const supMap = {
    '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4',
    '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9',
    'ⁿ': 'n', 'ʳ': 'r', 'ⁱ': 'i', '⁺': '+',
  };
  const toAsciiSup = (s) => s.split('').map(c => supMap[c] ?? c).join('');
  processed = processed.replace(/([0-9a-zA-Z_})\]]*)⁻([⁰¹²³⁴⁵⁶⁷⁸⁹ⁿʳⁱ⁺]+|[0-9]+)/g, (m, b, exp) => `${b}^{-${toAsciiSup(exp)}}`);
  processed = processed.replace(/([⁰¹²³⁴⁵⁶⁷⁸⁹ⁿʳⁱ⁺]{2,})/g, (m, exp) => `^{${toAsciiSup(exp)}}`);
  processed = processed
    .replace(/⁰/g, '^{0}')
    .replace(/¹/g, '^{1}')
    .replace(/²/g, '^{2}')
    .replace(/³/g, '^{3}')
    .replace(/⁴/g, '^{4}')
    .replace(/⁵/g, '^{5}')
    .replace(/⁶/g, '^{6}')
    .replace(/⁷/g, '^{7}')
    .replace(/⁸/g, '^{8}')
    .replace(/⁹/g, '^{9}')
    .replace(/ⁿ/g, '^{n}')
    .replace(/ʳ/g, '^{r}')
    .replace(/ⁱ/g, '^{i}')
    .replace(/⁺/g, '^{+}')
    .replace(/⁻/g, '^{-}')
    .replace(/([₀₁₂₃₄₅₆₇₈₉ₙ]{2,})/g, (m, sub) => `_{${sub.replace(/₀/g,'0').replace(/₁/g,'1').replace(/₂/g,'2').replace(/₃/g,'3').replace(/₄/g,'4').replace(/₅/g,'5').replace(/₆/g,'6').replace(/₇/g,'7').replace(/₈/g,'8').replace(/₉/g,'9').replace(/ₙ/g,'n')}}`)
    .replace(/₀/g, '_0')
    .replace(/₁/g, '_1')
    .replace(/₂/g, '_2')
    .replace(/₃/g, '_3')
    .replace(/₄/g, '_4')
    .replace(/₅/g, '_5')
    .replace(/₆/g, '_6')
    .replace(/₇/g, '_7')
    .replace(/₈/g, '_8')
    .replace(/₉/g, '_9')
    .replace(/ₙ/g, '_n');

  // Summation / Product parenthesized lower limits: Σ_(j = 1)^{5} -> \sum_{j = 1}^{5}
  processed = processed.replace(/(?:\\Sigma|Σ|\\sum\s*)_\(\s*([^)]+)\s*\)/g, '\\sum_{$1}');
  processed = processed.replace(/(?:\\Pi|Π|\\prod\s*)_\(\s*([^)]+)\s*\)/g, '\\prod_{$1}');

  // Parenthesized exponents: e^(2x) -> e^{2x}, A^(n) -> A^{n}
  processed = processed.replace(/([a-zA-Z0-9})\]])\^\(([^()]+)\)/g, '$1^{$2}');

  // Combination & permutation notations:
  // 1) ^{47}C_4, ^{n}C_r, ^{(52 - j)}C_3, and accidental ^{n}C_r16 -> {}^{n}C_{r} 16
  processed = processed.replace(/(^|[\s([+=*\-/])(\^\{[0-9a-zA-Z+\-\s]+\})\s*([CP])_(\{[^}]+\}|[a-zA-Z])([0-9]+)?/g, (m, p, nExp, op, rSub, trailingNum) => {
    const cleanR = rSub.replace(/[{}]/g, '');
    const cleanN = nExp.slice(1); // "{47}"
    return `${p}{}^${cleanN}${op}_{${cleanR}}${trailingNum ? ` ${trailingNum}` : ''}`;
  });
  processed = processed.replace(/(^|[\s([+=*\-/])(\^\{[0-9a-zA-Z+\-\s]+\})\s*([CP])_([0-9]+)/g, (m, p, nExp, op, rNum) => {
    return `${p}{}^${nExp.slice(1)}${op}_{${rNum}}`;
  });
  // Parenthesized prescripts after sum/ops: (52 - j)C_3 -> {}^{52 - j}C_{3}
  processed = processed.replace(/(\^\{[^}]+\})\s*\(\s*([^()]+?)\s*\)\s*([CP])_(\{[^}]+\}|[0-9a-zA-Z]+)/g, (m, prevExp, nExpr, op, rSub) => {
    return `${prevExp}\\,{}^{${nExpr.trim()}}${op}_{${rSub.replace(/[{}]/g, '')}}`;
  });
  // Spaced combinations in equations: "15 C 4 + 15 C 5 = 19 C r" -> "{}^{15}C_{4} + ..."
  processed = processed.replace(/\b([0-9]{1,3}|n)\s+([CP])\s+([0-9]{1,3}|[rk])(?=\s*(?:[+\-=,.;)]|\s|$))/g, '{}^{$1}$2_{$3}');

  // Integral bounds [a, b] -> _{a}^{b}
  processed = processed.replace(/\\int\s*\[\s*([^,\s\]]+)\s*,\s*([^\]\s]+)\s*\]/g, '\\int_{$1}^{$2} ');
  processed = processed.replace(/\\int\s*_([0-9a-zA-Z\\]+)\^([0-9a-zA-Z\\]+)/g, '\\int_{$1}^{$2} ');

  // Normalize fractions with pi or constants: 1/\pi, 2/\pi, 1/(2\pi), 1/2\pi
  processed = processed.replace(/\b([0-9]+)\s*\/\s*\\pi\b/g, '\\frac{$1}{\\pi}');
  processed = processed.replace(/\b([0-9]+)\s*\/\s*\(\s*([0-9]*)\\pi\s*\)/g, '\\frac{$1}{$2\\pi}');
  processed = processed.replace(/\b([0-9]+)\s*\/\s*([0-9]*)\\pi\b/g, '\\frac{$1}{$2\\pi}');

  // Trig and log functions
  processed = processed.replace(/(?:\\)?\b(sin|cos|tan|cot|sec|csc|log|ln)\^(\{[^}]+\}|[0-9]+)\s*([0-9]*[a-zA-Z])/g, '\\$1^$2 $3');
  processed = processed.replace(/(?:\\)?\b(sin|cos|tan|cot|sec|csc|log|ln)\s*\(\s*([^)]+)\s*\)/g, '\\$1($2)');

  // Differentials at ends of integrals: dx, dy, dt, etc.
  processed = processed.replace(/\s+(d[xytzruvw]|d\\theta|d\\phi)\b/g, '\\,$1');

  // Summations: sum(an cos(nx)) -> \sum a_n \cos(nx)
  processed = processed.replace(/\bsum\s*\(\s*([^)]+)\s*\)/g, '\\sum $1');
  processed = processed.replace(/\bsum\b(?!\s*[_^])/g, '\\sum ');

  // Subscripts for variable identifiers with numbers: a0 -> a_0, b1 -> b_1, x0 -> x_0
  processed = processed.replace(/\b([a-zA-Z])([0-9]+)\b/g, '$1_$2');

  // Ensure \pi followed by letters has space: e.g. \pi x -> \pi x
  processed = processed.replace(/\\pi(?=[a-zA-Z])/g, '\\pi ');

  // 1. Normalize escaped backslashes (\\sum -> \sum, \\frac -> \frac, etc.)
  processed = processed.replace(/\\{2,}(?=[a-zA-Z])/g, '\\');
  processed = processed.replace(/\\{2,}(?=[{}_^,;!|~])/g, '\\');

  // 1b. Unwrap single operator dollar signs so surrounding arithmetic can be cleanly formatted as a unified formula:
  // e.g. 5 $\le$ 2 * 2 -> 5 \le 2 * 2 -> $5 \le 2 \cdot 2$
  processed = processed.replace(/\$(\\le|\\ge|\\neq|\\to|\\iff|\\implies|\\approx)\$/g, '$1');

  // 2. Normalize arrows and inequality symbols (WebKit-safe regexes without lookbehind)
  processed = processed.replace(/<->|<=>|\\leftrightarrow/g, '\\iff ');
  processed = processed.replace(/->|-->|\\rightarrow/g, '\\to ');
  processed = processed.replace(/=>|==>|\\Rightarrow/g, '\\implies ');
  processed = processed.replace(/(^|[^a-zA-Z0-9])<=/g, '$1\\le ');
  processed = processed.replace(/(^|[^a-zA-Z0-9])>=/g, '$1\\ge ');
  processed = processed.replace(/(^|[^a-zA-Z0-9])!=/g, '$1\\neq ');

  // 3. Normalize Unicode Greek and Summation/Product operators
  processed = processed.replace(/(?:\\Sigma|Σ)(?=\s*[_^])/g, '\\sum');
  processed = processed.replace(/(?:\\Pi|Π)(?=\s*[_^])/g, '\\prod');
  processed = processed.replace(/(?<![a-zA-Z\\])Φ_([0-9a-zA-Z{}]+)/g, '\\Phi_{$1}');
  processed = processed.replace(/(?<![a-zA-Z\\])Φ(?=[0-9\s,\-\+\*\/\)]|$)/g, '\\Phi ');
  processed = processed.replace(/([0-9a-zA-Z])\s*Ω(?![a-zA-Z0-9])/g, '$1\\,\\Omega ');
  processed = processed.replace(/(?<![a-zA-Z\\])Ω(?![a-zA-Z0-9])/g, '\\,\\Omega ');

  // 4. Normalize LaTeX bracket delimiters \[...\] -> $$ and \(...\) -> $
  // while preserving \left[ and \right] (WebKit-safe skip-and-replace)
  processed = processed.replace(/(\\left\\\[|\\right\\\[|[a-zA-Z]\\\[)|\\\[([\s\S]*?)\\\]/g, (m, skip, c) => skip || `$$${(c || '').trim()}$$`);
  processed = processed.replace(/(\\left\\\(|\\right\\\(|[a-zA-Z]\\\(|\\\(begin|\\\(end)|\\\(([\s\S]*?)\\\)/g, (m, skip, c) => skip || `$${(c || '').trim()}$`);

  // Math block protection table so subsequent regex passes NEVER touch inside already-wrapped math
  const mathBlocks = [];
  const protect = (mathStr) => {
    mathBlocks.push(mathStr);
    return `___MATH_BLOCK_${mathBlocks.length - 1}___`;
  };

  // Protect any pre-existing $...$ or $$...$$
  processed = processed.replace(/(\$\$[\s\S]*?\$\$|\$(?!\$)[^$\n]+?\$)/g, (match) => protect(match));

  // Helper to replace ASCII fractions like R_1/R_2, a/b, (n(Φ_1 - Φ_2))/3Rt with \frac{...}{...}
  const fracTerm = '(?:[a-zA-Z0-9|]+(?:_[0-9a-zA-Z{}]+)?(?:\\^[0-9a-zA-Z+\\-{}\\.]+)?|\\((?:[^()]|\\([^()]*\\))*\\))';
  const fractionRegex = new RegExp('(' + fracTerm + ')\\s*\\/\\s*(' + fracTerm + '|[0-9]+[a-zA-Z]+|[a-zA-Z0-9+-]+)', 'g');
  const replaceFraction = (s) => s.replace(fractionRegex, (f, num, den) => {
    let cleanNum = num.trim();
    let cleanDen = den.trim();
    if (cleanNum.startsWith('(') && cleanNum.endsWith(')') && !cleanNum.slice(1, -1).includes(')(')) {
      cleanNum = cleanNum.slice(1, -1).trim();
    }
    if (cleanDen.startsWith('(') && cleanDen.endsWith(')') && !cleanDen.endsWith(')!')) {
      cleanDen = cleanDen.slice(1, -1).trim();
    }
    return `\\frac{${cleanNum}}{${cleanDen}}`;
  });

  // 5. Test for natural language words (to distinguish pure math from sentences/explanations)
  const mathFuncs = new Set([
    'sin', 'cos', 'tan', 'cot', 'sec', 'csc', 'arcsin', 'arccos', 'arctan', 'log', 'ln', 'exp', 'det', 'lim', 'max', 'min',
    'deg', 'dim', 'to', 'in', 'mod', 'frac', 'sum', 'prod', 'int', 'infty', 'dots', 'left', 'right',
    'alpha', 'beta', 'gamma', 'delta', 'theta', 'lambda', 'sigma', 'omega', 'pi', 'phi', 'rho', 'tau',
    'dx', 'dy', 'dz', 'dt', 'dr', 'du', 'dv', 'dw', 'dtheta', 'dphi',
    'rms', 'avg', 'eff', 'net', 'eq', 'tot', 'rad', 'ohm', 'hz',
    'nx', 'mx', 'kx', 'ax', 'bx', 'cx', 'an', 'bn', 'cn', 'xn', 'yn', 'zn', 'a0', 'b0', 'c0',
    'true', 'false', 'none'
  ]);
  const cleanForCheck = processed
    .replace(/___MATH_BLOCK_\d+___/g, ' ')
    .replace(/___QUIZ_CODE_\d+___/g, ' ')
    .replace(/\\(?:text|mathrm|mathbf|mathit|operatorname)\{[^}]*\}/g, ' ')
    .replace(/_\{[^}]+\}|_[a-zA-Z0-9]+/g, ' ')
    .replace(/\^\{[^}]+\}|\^[a-zA-Z0-9]+/g, ' ')
    .replace(/\\[a-zA-Z]+/g, ' ');
  const wordMatches = cleanForCheck.match(/\b[a-zA-Z]{2,}\b/g) || [];
  const normalEnglishWords = wordMatches.filter(w => !mathFuncs.has(w.toLowerCase()));
  const hasProtectedMath = /___MATH_BLOCK_\d+___/.test(processed);
  // If pre-wrapped math already exists alongside any English word (e.g. "$3^{rd}$ Week", "$2\pi$ rad", "$5$ days"),
  // keep sentence mode so the outer wrapper never produces broken nested "$$...$ Week$".
  const hasNaturalLanguage = hasProtectedMath
    ? normalEnglishWords.length >= 1
    : normalEnglishWords.length >= 2;

  const unwrappedForIndicators = processed
    .replace(/___MATH_BLOCK_\d+___/g, ' ')
    .replace(/___QUIZ_CODE_\d+___/g, ' ');
  const hasMathIndicators = 
    /\\[a-zA-Z]+/.test(unwrappedForIndicators) || // has LaTeX command like \sum, \frac, \int, \infty, \pi, \cos, \Phi
    /[a-zA-Z0-9_()]+\^[a-zA-Z0-9_{}()+-]+/.test(unwrappedForIndicators) || // powers like e^x, x^2, 10^-3, 10^{-3}
    /[a-zA-Z0-9_()]+\_[a-zA-Z0-9_{}()]+/.test(unwrappedForIndicators) || // subscripts like a_n, R_1
    /^[a-zA-Z]\([a-zA-Z]\)\s*=/.test(unwrappedForIndicators) || // f(x)=
    /^[a-zA-Z]\^[a-zA-Z0-9]\s*=/.test(unwrappedForIndicators) || // e^x =
    (/=/.test(unwrappedForIndicators) && /[+\-*/^]/.test(unwrappedForIndicators)) || // equations
    /\b[0-9]+\^[-+]?[0-9{}-]+\b/.test(unwrappedForIndicators) || // 10^-3, 10^2, 10^{-3}
    /\//.test(unwrappedForIndicators) || // fractions
    /\\int|\\sum|\\frac|\\prod|\\sqrt|\\Phi|\\Omega/.test(unwrappedForIndicators);

  // If it is predominantly a pure math formula or equation (and NOT already wrapped with trailing text/units):
  if (hasMathIndicators && !hasNaturalLanguage && !hasProtectedMath) {
    let formula = processed;
    // Subscripts for an, bn in pure math options
    formula = formula.replace(/\b([abc])n\b/g, '$1_n');
    formula = formula.replace(/\.\.\./g, '\\dots');
    formula = formula.replace(/\((f\^\{[^}]+\}\([^)]+\))\/([a-zA-Z0-9{}!]+)\)/g, '\\frac{$1}{$2}');
    formula = replaceFraction(formula);
    formula = formula.replace(/\b([0-9a-zA-Z]+)\^(-?[0-9a-zA-Z]+)\b/g, '$1^{$2}');
    
    const needsDisplayStyle = /\\[(sum|int|lim|prod|frac)]/.test(formula);
    const wrapped = needsDisplayStyle ? `$\\displaystyle ${formula}$` : `$${formula}$`;
    let res = wrapped.replace(/___MATH_BLOCK_(\d+)___/g, (m, i) => mathBlocks[parseInt(i, 10)]);
    return res.replace(/___QUIZ_CODE_(\d+)___/g, (m, i) => codeBlocks[parseInt(i, 10)]);
  }

  // 6. Sentence mode with embedded math:
  let sentence = processed;

  // Rule 1: Equations at start of option (e.g. L = |x|/ (2n+2) -> 0, so... or b_n = 0 for all...)
  sentence = sentence.replace(/^([a-zA-Z](?:_[0-9a-zA-Z{}]+)?\s*=\s*[^,;]+?)(?=\s*,\s*|\s*;\s*|\s+(?:so|implying|where|when|if|for|which|because)\b|$)/g, (m, eq) => {
    let cleanEq = eq.trim();
    cleanEq = replaceFraction(cleanEq);
    cleanEq = cleanEq.replace(/\|([a-zA-Z0-9]+)\|\s*([<>=]+)\s*([0-9a-zA-Z]+)/g, '|$1| $2 $3');
    return protect(`$${cleanEq}$`);
  });

  // Rule 2: Integrals & Summations / series with limits and terms
  // Note: avoid swallowing trailing prose words ("is", "are", "then", "where", "and")
  sentence = sentence.replace(/\\int(?:\s*_\{[^}]+\}|\s*_[0-9a-zA-Z]+)?(?:\s*\^\{[^}]+\}|\s*\^[0-9a-zA-Z]+)?[^,\n;]*?\\?,?d[xytzruv]\b(?:\s*=\s*[^,\n;(]+?(?=\s*,\s*|\s*;\s*|\s*\((?:where|if|when)\b|\s+(?:then|where|when|is|are)\b|$))?/gi, (match) => {
    let m = replaceFraction(match.trim());
    m = m.replace(/(^|[^\\])\b(log|cot|sin|cos|tan|sec|csc)\b/g, '$1\\$2');
    return protect(`$\\displaystyle ${m}$`);
  });

  const seriesRegex = /(?:\\sum|\\prod|\\lim)\s*(?:_\{[^}]+\}|_[0-9a-zA-Z]+)?\s*(?:\^\{[^}]+\}|\^[0-9a-zA-Z]+)?(?:\s*(?:\\,|\{\}\^\{[^}]+\}[CP]_\{[^}]+\}|(?!\b(?:is|are|was|the|of|to|in|at|by|for|and|or|then|where)\b)[-0-9a-zA-Z_+()^/!|{}\\.]+))+/g;
  sentence = sentence.replace(seriesRegex, (match) => {
    let m = match.trim();
    m = replaceFraction(m);
    return protect(`$\\displaystyle ${m}$`);
  });

  // Rule 2b: Prescript combination / permutation terms ({}^{47}C_{4}, {}^{n}C_{r})
  sentence = sentence.replace(/\{\}\^\{[^}]+\}[CP]_\{[^}]+\}/g, (m) => protect(`$${m}$`));

  // Rule 3: Powers (including braced expressions: e^{2x}, 10^{-3}, x^{6})
  sentence = sentence.replace(/\b([a-zA-Z0-9]+)\^(\{[^}]+\}|-?[0-9a-zA-Z]+)(?![0-9a-zA-Z_])/g, (m, g1, g2) => {
    const exp = g2.replace(/^\{|\}$/g, '');
    return protect(`$${g1}^{${exp}}$`);
  });

  // Single-quoted variables like ' n ' turns, time 't' second
  sentence = sentence.replace(/'\s*([a-zA-Z])\s*'/g, (m, v) => protect(`$${v}$`));

  // Simple numeric / identifier fractions like R/2, R/4, L/2
  sentence = sentence.replace(/\b([A-Za-z])\/([0-9]+)\b/g, (m, num, den) => protect(`$\\frac{${num}}{${den}}$`));

  // Functions and derivatives
  sentence = sentence.replace(/(f\^\{[^}]+\}\([^)]+\))/g, (m, g1) => protect(`$${g1}$`));
  sentence = sentence.replace(/\(([a-zA-Z0-9]+-[a-zA-Z0-9]+)\)\^([a-zA-Z0-9{}]+)/g, (m, g1, g2) => protect(`$(${g1})^${g2}$`));

  // Chemical ions & multi-atom subscripts (e.g. H_3O^{+}, NH_4^+, SO_4^{2-}, a_n, K_{c}, A_{2}(g), B_{2(g)}, SO_{3(g)})
  sentence = sentence.replace(/\b([A-Za-z]+_[0-9]+(?:[A-Za-z]+(?:_[0-9]+)?)*\^\{?[+-0-9]+\}?)/g, (m) => protect(`$${m}$`));
  sentence = sentence.replace(/\b([0-9]*[a-zA-Z]{1,3})_(\{(?:[0-9a-zA-Z]+(?:\((?:g|l|s|aq)\))?|\((?:g|l|s|aq)\))\}|[0-9]+[a-zA-Z]*|[a-zA-Z])(?:\((g|l|s|aq)\))?/g, (m, base, sub, state) => {
    const suffix = state ? `(${state})` : '';
    return protect(`$${base}_${sub}${suffix}$`);
  });
  sentence = sentence.replace(/([0-9]+(?:\.[0-9]+)?\^\{\\circ\}\\text\{[CF]\})/g, (m) => protect(`$${m}$`));
  sentence = sentence.replace(/\b([fg]\([a-zA-Z]\))/g, (m, g1) => protect(`$${g1}$`));
  sentence = sentence.replace(/\b([fg]'\([a-zA-Z]\))/g, (m, g1) => protect(`$${g1}$`));
  sentence = sentence.replace(/(?:\\)?\b(sin|cos|tan|cot|sec|csc|log|ln)(?:\(([a-zA-Z0-9.]+)\)|\s+([a-zA-Z0-9]+))/g, (m, g1, g2, g3) => protect(`$\\${g1}(${g2 || g3})$`));
  sentence = sentence.replace(/\b([a-zA-Z])\s*=\s*([0-9]+(?:\.[0-9]+)?)(?![0-9.])/g, (m, g1, g2) => protect(`$${g1} = ${g2}$`));
  sentence = sentence.replace(/\(([a-zA-Z0-9]+\s*-\s*[a-zA-Z0-9]+)\)/g, (m, g1) => protect(`$(${g1})$`));

  // Greek Phi symbols with subscripts or standalone
  sentence = sentence.replace(/\\Phi(?:_\{?[0-9a-zA-Z]+\}?)?/g, (m) => protect(`$${m}$`));

  // Resistance with Omega: e.g. R\,\Omega or 50\,\Omega
  sentence = sentence.replace(/\b([a-zA-Z0-9]+)\s*\\,\\Omega/g, (m, v) => protect(`$${v}\\,\\Omega$`));

  // Merge adjacent protected math blocks connected by +, -, =, >, <, \ge, \le, or chemical reaction arrows
  let prevMerge;
  do {
    prevMerge = sentence;
    sentence = sentence.replace(/___MATH_BLOCK_(\d+)___\s*([+\-=><]|\\ge|\\le|\\gg|\\ll|\\rightleftharpoons|\\leftrightharpoons|\\to|\\rightarrow)\s*___MATH_BLOCK_(\d+)___/g, (m, id1, op, id2) => {
      const a = mathBlocks[parseInt(id1, 10)];
      const b = mathBlocks[parseInt(id2, 10)];
      if (a.startsWith('$$') || b.startsWith('$$')) return m;
      const m1 = a.slice(1, -1).trim();
      const m2 = b.slice(1, -1).trim();
      return protect(`$${m1} ${op} ${m2}$`);
    });
  } while (sentence !== prevMerge);

  // Rule 4: Parenthesized arithmetic/inequality expressions: e.g. (4 \le 2 * 2) or (x >= 5) or (a + b = c)
  sentence = sentence.replace(/\(([0-9a-zA-Z\s+\-*/^.]+?)\s*(\\le|\\ge|\\neq|\\to|\\iff|\\implies|[<>=])\s*([0-9a-zA-Z\s+\-*/^.]+?)\)/g, (m, left, op, right) => {
    const cleanLeft = left.trim().replace(/\*/g, '\\cdot ');
    const cleanRight = right.trim().replace(/\*/g, '\\cdot ');
    return protect(`$(${cleanLeft} ${op.trim()} ${cleanRight})$`);
  });

  // Rule 5: Standalone arithmetic inequality: e.g. 5 \le 2 * 2 or largest \le k * smallest
  sentence = sentence.replace(/\b([0-9a-zA-Z]+)\s*(\\le|\\ge|\\neq)\s*([0-9a-zA-Z\s+\-*/^.]+?)(?=[.,;!?)]|\s+(?:and|or|then|where|when|if|is|holds|with)\b|$)/g, (m, left, op, right) => {
    const cleanRight = right.trim().replace(/\*/g, '\\cdot ');
    return protect(`$${left.trim()} ${op.trim()} ${cleanRight}$`);
  });

  // Rule 6: Absolute value conditions (e.g. |x|<1)
  sentence = sentence.replace(/\|([a-zA-Z0-9]+)\|\s*(\\le|\\ge|[<>=]+)\s*([0-9a-zA-Z]+)/g, (m, v, op, val) => protect(`$|${v}| ${op.trim()} ${val}$`));

  // Rule 7: Standalone variable identifiers in phrases (e.g. "limit L", "for all real x", "for all x", "formula for a_n")
  sentence = sentence.replace(/\b(formula for|value of|coefficient|integral of|constant|term|variable)\s+([a-zA-Z](?:_[0-9a-zA-Z{}]+)?)\b/g, (m, word, v) => `${word} ${protect(`$${v}$`)}`);
  sentence = sentence.replace(/\b(limit|point|radius of convergence)\s+([A-Za-z])\b/g, (m, word, v) => `${word} ${protect(`$${v}$`)}`);
  sentence = sentence.replace(/\b(for all real|for all)\s+([a-zA-Z])([.,;]|\s|$)/g, (m, prefix, v, punct) => `${prefix} ${protect(`$${v}$`)}${punct}`);
  sentence = sentence.replace(/\b(when|where|for)\s+([b-hj-z])\b/gi, (m, word, v) => `${word} ${protect(`$${v}$`)}`);
  sentence = sentence.replace(/\bfrom\s+(-?\\pi|-?[0-9a-zA-Z]+)\s+to\s+(-?\\pi|-?[0-9a-zA-Z]+)\b/g, (m, from, to) => `from ${protect(`$${from.trim()}$`)} to ${protect(`$${to.trim()}$`)}`);

  // Rule 8: Any remaining LaTeX commands outside math blocks
  sentence = sentence.replace(/\\[a-zA-Z]+(?:\{[^}]*\})*(?:_\{?[^}\s]*\}?)?(?:\^\{?[^}\s]*\}?)?/g, (m) => protect(`$${m}$`));

  // Collapse touching inline math blocks (___MATH_BLOCK_a______MATH_BLOCK_b___) into one inline block
  // so restoring "$A$$B$" never triggers remark-math display-math "$$" delimiters
  sentence = sentence.replace(/___MATH_BLOCK_(\d+)______MATH_BLOCK_(\d+)___/g, (m, i, j) => {
    const a = mathBlocks[parseInt(i, 10)];
    const b = mathBlocks[parseInt(j, 10)];
    if (!a.startsWith('$$') && !b.startsWith('$$') && a.startsWith('$') && b.startsWith('$')) {
      return protect(`$${a.slice(1, -1)} ${b.slice(1, -1)}$`);
    }
    return `${a} ${b}`;
  });

  // Restore all protected math blocks
  sentence = sentence.replace(/___MATH_BLOCK_(\d+)___/g, (m, i) => mathBlocks[parseInt(i, 10)]);
  // Guard against touching single-$ blocks created across adjacent replacements (WebKit-safe, no lookbehind):
  let prevSent;
  do {
    prevSent = sentence;
    sentence = sentence.replace(/(^|[^$])\$([^$\n]+)\$\$([^$\n]+)\$([^$]|$)/g, '$1$$2$ $$3$$4');
  } while (sentence !== prevSent);

  // Restore all protected code blocks and inline code spans
  sentence = sentence.replace(/___QUIZ_CODE_(\d+)___/g, (m, i) => codeBlocks[parseInt(i, 10)]);

  return sentence;
};

export default preprocessMath;
