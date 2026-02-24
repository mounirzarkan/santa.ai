'use strict';

const fs = require('fs');
const path = require('path');
const { createNewDocument } = require('../scripts/styleguide-transformer');

/**
 * Create a new HTML document using the MOSAIC styleguide.
 * Generates complete HTML structure with proper styling.
 *
 * @param {object} args
 * @param {string} args.page_title - Title/heading of the page (required)
 * @param {string} [args.document_title] - Browser title (defaults to page_title)
 * @param {string} [args.content_html] - HTML content for the main section
 * @param {boolean} [args.include_nav] - Include sidebar navigation (default: true)
 * @param {Array} [args.nav_items] - Navigation items [{label, link}, ...]
 * @param {string} [args.output_path] - Write to file (optional)
 * @returns {Promise<object>} Result with generated HTML
 */
async function createHtmlFromStyleguide(args) {
  const {
    page_title = 'Documentation',
    document_title = null,
    content_html = '',
    include_nav = true,
    nav_items = [
      { label: 'Section 01', link: '#section-01' },
      { label: 'Section 02', link: '#section-02' },
    ],
    output_path = null,
  } = args;

  if (!page_title || typeof page_title !== 'string') {
    throw new Error('page_title is required and must be a string');
  }

  const config = {
    title: document_title || page_title,
    pageTitle: page_title,
    content: content_html,
    hasNav: include_nav,
    navItems: nav_items,
  };

  const html = createNewDocument(config);

  // Write to file if specified
  let outputFile = null;
  if (output_path) {
    const absolutePath = path.resolve(output_path);
    const outputDir = path.dirname(absolutePath);

    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    fs.writeFileSync(absolutePath, html, 'utf-8');
    outputFile = absolutePath;
  }

  return {
    status: 'success',
    message: 'Styled HTML document created successfully',
    html: html,
    output_file: outputFile,
    file_size_bytes: html.length,
    includes_nav: include_nav,
    nav_items_count: nav_items.length,
  };
}

module.exports = {
  createHtmlFromStyleguide,
};
