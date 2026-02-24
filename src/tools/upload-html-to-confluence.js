'use strict';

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
 * Upload (create or update) an HTML page on Confluence.
 *
 * @param {object} args
 * @param {string}  args.html_content       - Raw HTML string to upload.
 * @param {string}  args.page_title         - Title for the Confluence page.
 * @param {string}  [args.parent_page_id]   - ID of the parent page (optional).
 * @param {string}  [args.confluence_base_url] - Confluence base URL (falls back to CONFLUENCE_BASE_URL env).
 * @param {string}  [args.confluence_space_key] - Space key (falls back to CONFLUENCE_SPACE_KEY env).
 * @param {string}  [args.confluence_pat]   - Personal Access Token (falls back to CONFLUENCE_PAT env).
 * @returns {Promise<object>} Result with page id, url, and status.
 */
async function uploadHtmlToConfluence(args) {
  const {
    html_content,
    page_title,
    parent_page_id = null,
    confluence_base_url,
    confluence_space_key,
    confluence_pat,
  } = args;

  if (!html_content || !html_content.trim()) {
    throw new Error('html_content is required and must not be empty.');
  }
  if (!page_title || !page_title.trim()) {
    throw new Error('page_title is required and must not be empty.');
  }

  const config = buildConfig({
    baseUrl: confluence_base_url,
    spaceKey: confluence_space_key,
    pat: confluence_pat,
  });

  // Validate required config fields
  if (!config.confluence.baseUrl) {
    throw new Error('Confluence base URL is required. Pass confluence_base_url or set CONFLUENCE_BASE_URL env variable.');
  }
  if (!config.confluence.spaceKey) {
    throw new Error('Confluence space key is required. Pass confluence_space_key or set CONFLUENCE_SPACE_KEY env variable.');
  }
  if (!config.confluence.personalAccessToken) {
    throw new Error('Confluence Personal Access Token is required. Pass confluence_pat or set CONFLUENCE_PAT env variable.');
  }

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
  const existingPage = await client.findPageByTitle(page_title, parent_page_id);

  let page;
  let action;

  if (existingPage) {
    // Update existing page
    const currentVersion = existingPage.version?.number ?? 1;
    page = await client.updatePage(existingPage.id, page_title, storageContent, currentVersion);
    action = 'updated';
  } else {
    // Create new page
    page = await client.createPage(page_title, storageContent, parent_page_id);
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
    url: pageUrl,
    message: `Page "${page.title}" ${action} successfully. View it at: ${pageUrl}`,
  };
}

module.exports = { uploadHtmlToConfluence };
