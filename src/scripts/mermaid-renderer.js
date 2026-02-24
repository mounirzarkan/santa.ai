'use strict';

const { execFile } = require('child_process');
const { promisify } = require('util');
const fs = require('fs');
const path = require('path');
const os = require('os');
const cheerio = require('cheerio');

const execFileAsync = promisify(execFile);

/**
 * Locate the mmdc (mermaid CLI) executable.
 * Checks the local node_modules/.bin first, then falls back to the system PATH.
 * @returns {string} Path to mmdc executable
 */
function findMmdcPath() {
  // Walk up from this file to find node_modules/.bin/mmdc
  const candidates = [
    path.resolve(__dirname, '../../node_modules/.bin/mmdc'),
    path.resolve(__dirname, '../../../node_modules/.bin/mmdc'),
  ];

  for (const candidate of candidates) {
    // On Windows the binary is a .cmd wrapper
    const winCandidate = candidate + '.cmd';
    if (process.platform === 'win32' && fs.existsSync(winCandidate)) return winCandidate;
    if (fs.existsSync(candidate)) return candidate;
  }

  // Fall back to PATH-resolving (works when mmdc is installed globally)
  return process.platform === 'win32' ? 'mmdc.cmd' : 'mmdc';
}

/**
 * Render a single Mermaid diagram string to a PNG file.
 * @param {string} mermaidCode - Mermaid source code
 * @param {string} outputPath  - Absolute path to write the PNG to
 * @returns {Promise<void>}
 */
async function renderSingleDiagram(mermaidCode, outputPath) {
  const tmpDir = os.tmpdir();
  const tmpInput = path.join(
    tmpDir,
    `mermaid-${Date.now()}-${Math.random().toString(36).slice(2)}.mmd`
  );

  try {
    fs.writeFileSync(tmpInput, mermaidCode, 'utf8');

    const mmdc = findMmdcPath();
    await execFileAsync(
      mmdc,
      ['-i', tmpInput, '-o', outputPath, '--backgroundColor', 'white'],
      { timeout: 60000 }
    );
  } finally {
    try { fs.unlinkSync(tmpInput); } catch { /* ignore cleanup errors */ }
  }
}

/**
 * Find all Mermaid diagram elements in the HTML, render each to PNG, and
 * replace the source elements with <img class="confluence-diagram"> tags.
 *
 * Recognised patterns:
 *   <pre class="mermaid">…</pre>
 *   <div class="mermaid">…</div>
 *   <pre><code class="language-mermaid">…</code></pre>
 *   <pre><code class="mermaid">…</code></pre>
 *
 * @param {string} html - Source HTML string
 * @returns {Promise<{
 *   html: string,
 *   diagrams: Array<{id: string, filename: string, buffer: Buffer}>
 * }>}
 */
async function renderMermaidDiagrams(html) {
  const $ = cheerio.load(html, { decodeEntities: false });

  /** @type {Array<{$el: cheerio.Cheerio, code: string}>} */
  const found = [];

  // Pattern 1: <pre class="mermaid"> or <div class="mermaid">
  $('pre.mermaid, div.mermaid').each((_, el) => {
    const $el = $(el);
    const code = $el.text().trim();
    if (code) found.push({ $el, code });
  });

  // Pattern 2: <pre><code class="language-mermaid"> or <code class="mermaid">
  $('pre > code.language-mermaid, pre > code.mermaid').each((_, el) => {
    const $code = $(el);
    const $pre = $code.parent('pre');
    const code = $code.text().trim();
    if (code && $pre.length) found.push({ $el: $pre, code });
  });

  if (found.length === 0) {
    return { html, diagrams: [] };
  }

  const tmpDir = os.tmpdir();
  const diagrams = [];

  for (let i = 0; i < found.length; i++) {
    const { $el, code } = found[i];
    const id = `mermaid-diagram-${i + 1}`;
    const filename = `${id}.png`;
    const outputPath = path.join(tmpDir, filename);

    try {
      await renderSingleDiagram(code, outputPath);

      const buffer = fs.readFileSync(outputPath);
      try { fs.unlinkSync(outputPath); } catch { /* ignore */ }

      diagrams.push({ id, filename, buffer });

      // Replace the original element with an <img> tag that the
      // HtmlToConfluenceConverter.transformImages() method will pick up.
      $el.replaceWith(
        `<img class="confluence-diagram" src="${filename}" alt="${id}" />`
      );

      console.log(`  🖼  Rendered Mermaid diagram: ${filename}`);
    } catch (err) {
      console.warn(`  ⚠  Could not render Mermaid diagram ${id}: ${err.message}`);
      // Leave the element untouched so the raw source is still visible
    }
  }

  return { html: $.html(), diagrams };
}

module.exports = { renderMermaidDiagrams };
