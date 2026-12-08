/**
 * formatQuestionStem
 * Cleans and structures dense single-paragraph exam question stems (NEET/JEE/CET)
 * into readable paragraphs/rows while protecting math expressions, code blocks,
 * markdown tables, and chemistry labels ("compound A", "vitamin B", etc.).
 */

const FALSE_POSITIVE_NOUNS =
  '(?:compound|product|reagent|intermediate|reactant|monomer|polymer|isomer|element|metal|non-metal|gas|liquid|solid|solution|acid|base|salt|ion|atom|molecule|species|substance|enzyme|hormone|vitamin|drug|group|class|type|grade|category|tier|level|part|point|vertex|vector|line|ray|segment|plane|circle|curve|set|matrix|determinant|function|block|body|mass|particle|charge|coil|wire|rod|ring|disc|sphere|cylinder|capacitor|resistor|cell|lamp|bulb|switch|box|object|train|car|boat|ship|person|man|woman|boy|girl|friend|student|team|player|sample|specimen|alloy|ore|mineral|option|choice|letter|row|column|step|stage|phase|wave|pulse|beam|state|region|zone|site|factor|gene|allele|chain|ring|orbit|shell|subshell|orbital|band)';

function hasFalseNounBefore(str, idx) {
  const prefix = str.slice(Math.max(0, idx - 32), idx);
  return new RegExp(`\\b${FALSE_POSITIVE_NOUNS}\\s+$`, 'i').test(prefix);
}

function splitTrailingPrompt(text) {
  // Split concluding instruction sentences onto their own paragraph without lookbehind (WebKit-safe)
  return text.replace(
    /([^\n])\s+((?:In\s+(?:the\s+)?light\s+of\s+(?:the\s+)?above\s+statements?\b)|(?:(?:Choose|Select|Pick|Find)\s+the\s+(?:most\s+)?(?:appropriate|correct|incorrect|true|false|right)?\s*(?:answer|option|statement|statements|match|matching|combination|sequence|order)\b)|(?:Which\s+of\s+the\s+(?:above|following)\s+statements?\s+(?:is|are)\b)|(?:How\s+many\s+of\s+the\s+(?:above|following)\s+statements?\b))/gi,
    (full, prev, phrase, offset) => {
      const before = text.slice(Math.max(0, offset - 25), offset + 1);
      if (/statements?,\s*$/i.test(before)) return full;
      return `${prev}\n\n${phrase}`;
    }
  );
}

function formatSequentialItems(line, markers, makeRegex) {
  // Verify first two markers exist in order and aren't nouns like "compound A."
  const firstRe = makeRegex(markers[0]);
  const secondRe = makeRegex(markers[1]);
  const m1 = firstRe.exec(line);
  if (!m1) return line;
  const idx1 = m1.index + m1[1].length;
  if (hasFalseNounBefore(line, idx1)) return line;

  const tailAfter1 = line.slice(idx1 + m1[2].length);
  const m2 = secondRe.exec(tailAfter1);
  if (!m2) return line;
  const idx2InTail = m2.index + m2[1].length;
  if (hasFalseNounBefore(tailAfter1, idx2InTail)) return line;

  // Walk sequential markers A -> B -> C -> D -> E -> F in strict order
  let out = '';
  let cursor = 0;
  for (let i = 0; i < markers.length; i++) {
    const marker = markers[i];
    const re = makeRegex(marker);
    const slice = line.slice(cursor);
    const match = re.exec(slice);
    if (!match) break;

    const absMarkerStart = cursor + match.index + match[1].length;
    if (hasFalseNounBefore(line, absMarkerStart)) break;

    const rawBefore = line.slice(cursor, absMarkerStart).replace(/[;\s]+$/, '');
    if (rawBefore) {
      out += rawBefore;
    }

    const label = marker.startsWith('(') ? marker : `${marker}.`;
    out += (out ? '\n\n' : '') + `**${label}** `;
    cursor = absMarkerStart + match[2].length;
  }

  if (cursor < line.length) {
    let rest = line.slice(cursor).trim();
    rest = splitTrailingPrompt(rest);
    out += rest;
  }

  return out || line;
}

export function formatQuestionStem(rawText) {
  if (!rawText || typeof rawText !== 'string') return '';

  // Protect code blocks, markdown images, markdown tables, and math spans before touching structure
  const protectedTokens = [];
  const hold = (str) => {
    protectedTokens.push(str);
    return `__QSTEM_HOLD_${protectedTokens.length - 1}__`;
  };

  let text = rawText
    .replace(/```[\s\S]*?```/g, hold)
    .replace(/`[^`\n]+`/g, hold)
    .replace(/!\[[^\]]*\]\([^)]+\)/g, hold)
    .replace(/\$\$[\s\S]*?\$\$/g, hold)
    .replace(/(^|[^$])\$(?!\s)([^$\n]+?)\$/g, (m, pre, body) => `${pre}${hold(`$${body}$`)}`);

  // Fix common imported concatenation typos in match stems
  text = text
    .replace(/Match\s*List\s*I\s*with\s*List\s*II/gi, 'Match List I with List II')
    .replace(/thecorrectanswer/gi, 'the correct answer');

  // Protect existing multi-line markdown tables so formatting won't disturb them
  text = text.replace(/(?:^|\n)((?:\|[^\n]*\|\s*\n){2,}(?:\|[^\n]*\|)?)/g, (m, tbl) => `\n${hold(tbl)}`);

  // Process paragraph by paragraph (preserve existing intentional newlines)
  const paragraphs = text.split(/\n{2,}/);
  const formattedParagraphs = paragraphs.map((para) => {
    const trimmed = para.trim();
    if (!trimmed) return '';

    // 1. Statement I / Statement II blocks (e.g. "Statement I - ... Statement II - ...")
    if (/\bStatement\s*[-–]?\s*I\b/i.test(trimmed) && /\bStatement\s*[-–]?\s*II\b/i.test(trimmed)) {
      let s = trimmed
        .replace(/([^\n])\s*\b(Statement\s*[-–]?\s*(?:III|II|I))\s*[:\-–.]?\s*/gi, (_, prev, label) => {
          const cleanLabel = label.replace(/\s*[-–]\s*/, ' ');
          return `${prev.replace(/[:.\s]+$/, (p) => (p.includes(':') ? ':' : p))}\n\n**${cleanLabel}:** `;
        })
        .replace(/^\s*(Statement\s*[-–]?\s*I)\s*[:\-–.]?\s*/i, '**Statement I:** ');
      s = splitTrailingPrompt(s);
      return s;
    }

    // 2. Assertion (A) / Reason (R) blocks
    if (/\bAssertion\s*\(A\)/i.test(trimmed) && /\bReason\s*\(R\)/i.test(trimmed)) {
      let s = trimmed
        .replace(/([^\n])\s*\b(Assertion\s*\(A\))\s*[:\-–.]?\s*/gi, '$1\n\n**Assertion (A):** ')
        .replace(/([^\n])\s*\b(Reason\s*\(R\))\s*[:\-–.]?\s*/gi, '$1\n\n**Reason (R):** ')
        .replace(/^\s*Assertion\s*\(A\)\s*[:\-–.]?\s*/i, '**Assertion (A):** ');
      s = splitTrailingPrompt(s);
      return s;
    }

    // 3. Column I / Column II or List I / List II section blocks (require ":" or "(" after Column/List so intro prose like "Match Column I with Column II" stays intact)
    if (/\b(?:Column|List)\s*[-–]?\s*(?:I|1)(?:\s*\([^)]+\))?\s*:/i.test(trimmed) && /\b(?:Column|List)\s*[-–]?\s*(?:II|2)(?:\s*\([^)]+\))?\s*:/i.test(trimmed)) {
      let s = trimmed.replace(
        /([^\n])\s+((?:Column|List)\s*[-–]?\s*(?:III|II|I|1|2|3)(?:\s*\([^)]+\))?\s*:)/gi,
        '$1\n\n**$2** '
      );
      s = s.replace(/;\s*((?:iv|iii|ii|i|[a-e]|[A-E]|[P-S]|[1-5])[.)])\s+/gi, '\n  - **$1** ');
      s = s.replace(/(:\*\*)\s*((?:iv|iii|ii|i|[a-e]|[A-E]|[P-S]|[1-5])[.)])\s+/gi, '$1\n  - **$2** ');
      s = splitTrailingPrompt(s);
      return s;
    }

    // Skip single lines that already look deliberately multiline
    if (trimmed.includes('\n')) {
      return splitTrailingPrompt(trimmed);
    }

    // 4. Uppercase sequential statement markers: "A. ... B. ... C. ..."
    const upperDot = formatSequentialItems(
      trimmed,
      ['A', 'B', 'C', 'D', 'E', 'F'],
      (ltr) => new RegExp(`(^|[\\s:;?\\]])(${ltr}\\.\\s+)`)
    );
    if (upperDot !== trimmed) return upperDot;

    // 5. Lowercase sequential markers: "a. ... b. ... c. ..."
    const lowerDot = formatSequentialItems(
      trimmed,
      ['a', 'b', 'c', 'd', 'e', 'f'],
      (ltr) => new RegExp(`(^|[\\s:;?\\]])(${ltr}\\.\\s+)`)
    );
    if (lowerDot !== trimmed) return lowerDot;

    // 6. Parenthesized markers: "(A) ... (B) ..." or "(a) ... (b) ..." or "(1) ... (2) ..."
    const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const parenUpper = formatSequentialItems(
      trimmed,
      ['(A)', '(B)', '(C)', '(D)', '(E)'],
      (tok) => new RegExp(`(^|[\\s:;?])(${escapeRe(tok)}\\s+)`)
    );
    if (parenUpper !== trimmed) return parenUpper;

    const romanDot = formatSequentialItems(
      trimmed,
      ['i', 'ii', 'iii', 'iv', 'v'],
      (r) => new RegExp(`(^|[\\s:;?\\]])(${r}\\.\\s+)`, 'i')
    );
    if (romanDot !== trimmed) return romanDot;

    const parenNum = formatSequentialItems(
      trimmed,
      ['(1)', '(2)', '(3)', '(4)', '(5)'],
      (tok) => new RegExp(`(^|[\\s:?\\]])(${escapeRe(tok)}\\s+)`)
    );
    if (parenNum !== trimmed) return parenNum;

    return splitTrailingPrompt(trimmed);
  });

  let result = formattedParagraphs.filter(Boolean).join('\n\n');

  // Restore protected tokens cleanly
  for (let pass = 0; pass < 3; pass++) {
    result = result.replace(/__QSTEM_HOLD_(\d+)__/g, (_, i) => protectedTokens[parseInt(i, 10)] || '');
  }

  return result;
}
