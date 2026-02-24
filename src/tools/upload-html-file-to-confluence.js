'use strict';

const fs = require('fs');
const path = require('path');
const ConfluenceClient = require('../scripts/confluence-client');
const HtmlToConfluenceConverter = require('../scripts/html-to-confluence');
const { renderMermaidDiagrams } = require('../scripts/mermaid-renderer');

/**
 * Build a ConfluenceClient config object from explicit params or environment fallbacks.
 */
function buildConfig({ baseUrl, spaceKey, pat }) {
  return {
    confluence: {
      baseUrl: baseUrl || process.env.CONFLUENCE_BASE_URL || '',
      spaceKey: spaceKey || process.env.CONFLUENCE_SPACE_KEY || '',
      personalAccessToken: pat || process.env.CONFLUENCE_PAT || '',
    },
    upload: {
      retryAttempts: 3,
      retryDelay: 2000,
    },
  };
}

/**
 * Resolve the Confluence space key. If not explicitly provided, derive it from the
 * parent page ID by making a lightweight API call.
 */
async function resolveSpaceKey({ spaceKey, parentPageId, baseUrl, pat }) {
  const resolved = spaceKey || process.env.CONFLUENCE_SPACE_KEY || '';
  if (resolved) return resolved;

  if (!parentPageId) {
    throw new Error(
      'Either confluence_space_key (or CONFLUENCE_SPACE_KEY env var) or parent_page_id must be provided.'
    );
  }

  const { spaceKey: derived } = await ConfluenceClient.resolvePageSpaceKey(baseUrl, pat, parentPageId);
  return derived;
}

/**
 * Read an HTML file from disk and upload (create or update) it as a Confluence page.
 *
 * @param {object} args
 * @param {string}  args.html_file_path         - Absolute or relative path to the HTML file.
 * @param {string}  args.confluence_space_key   - Confluence space key (e.g. "DOCS").
 * @param {string}  [args.page_title]           - Title for the Confluence page. Defaults to the file name (without extension).
 * @param {string}  [args.parent_page_id]       - ID of the parent page (optional).
 * @param {string}  [args.confluence_base_url]  - Confluence base URL (falls back to CONFLUENCE_BASE_URL env).
 * @param {string}  [args.confluence_pat]       - Personal Access Token (falls back to CONFLUENCE_PAT env).
 * @returns {Promise<object>} Result with page id, url, and status.
 */
async function uploadHtmlFileToConfluence(args) {
  const {
    html_file_path,
    confluence_space_key,
    page_title,
    parent_page_id = null,
    confluence_base_url,
    confluence_pat,
  } = args;

  if (!html_file_path || !html_file_path.trim()) {
    throw new Error('html_file_path is required and must not be empty.');
  }

  // Resolve the file path and read it
  const resolvedPath = path.resolve(html_file_path.trim());
  if (!fs.existsSync(resolvedPath)) {
    throw new Error(`HTML file not found: ${resolvedPath}`);
  }

  const html_content = fs.readFileSync(resolvedPath, 'utf8');
  if (!html_content.trim()) {
    throw new Error(`HTML file is empty: ${resolvedPath}`);
  }

  // Derive a page title from the filename if not provided
  const effectiveTitle = (page_title && page_title.trim())
    ? page_title.trim()
    : path.basename(resolvedPath, path.extname(resolvedPath));

  const baseUrl = confluence_base_url || process.env.CONFLUENCE_BASE_URL || '';
  const pat = confluence_pat || process.env.CONFLUENCE_PAT || '';

  if (!baseUrl) {
    throw new Error('Confluence base URL is required. Pass confluence_base_url or set CONFLUENCE_BASE_URL env variable.');
  }
  if (!pat) {
    throw new Error('Confluence Personal Access Token is required. Pass confluence_pat or set CONFLUENCE_PAT env variable.');
  }

  // Resolve space key – derive from parent page if not explicitly supplied
  const resolvedSpaceKey = await resolveSpaceKey({
    spaceKey: confluence_space_key,
    parentPageId: parent_page_id,
    baseUrl,
    pat,
  });

  const config = buildConfig({
    baseUrl,
    spaceKey: resolvedSpaceKey,
    pat,
  });

  const converter = new HtmlToConfluenceConverter();
  const client = new ConfluenceClient(config);

  // Render Mermaid diagrams to PNG images before converting to Confluence format
  const { html: processedHtml, diagrams } = await renderMermaidDiagrams(html_content);
  if (diagrams.length > 0) {
    console.log(`  🎨 Rendered ${diagrams.length} Mermaid diagram(s) to PNG`);
  }

  // Convert HTML → Confluence Storage Format
  const storageContent = converter.convertToConfluenceFormat(processedHtml, diagrams);

  // Check if a page with this title already exists
  const existingPage = await client.findPageByTitle(effectiveTitle, parent_page_id);

  let page;
  let action;

  if (existingPage) {
    const currentVersion = existingPage.version?.number ?? 1;
    page = await client.updatePage(existingPage.id, effectiveTitle, storageContent, currentVersion);
    action = 'updated';
  } else {
    page = await client.createPage(effectiveTitle, storageContent, parent_page_id);
    action = 'created';
  }

  // Upload Mermaid diagram PNGs as page attachments
  if (diagrams.length > 0) {
    console.log(`  📎 Uploading ${diagrams.length} diagram attachment(s) to page ${page.id}…`);
    for (const diagram of diagrams) {
      try {
        await client.uploadAttachment(page.id, diagram.filename, diagram.buffer);
        console.log(`  ✓ Attached ${diagram.filename}`);
      } catch (err) {
        console.warn(`  ⚠  Failed to attach ${diagram.filename}: ${err.message}`);
      }
    }
  }

  const pageUrl = `${config.confluence.baseUrl}/pages/viewpage.action?pageId=${page.id}`;

  return {
    action,
    page_id: page.id,
    page_title: page.title,
    source_file: resolvedPath,
    url: pageUrl,
    message: `Page "${page.title}" ${action} successfully from "${resolvedPath}". View it at: ${pageUrl}`,
  };
}

module.exports = { uploadHtmlFileToConfluence };
