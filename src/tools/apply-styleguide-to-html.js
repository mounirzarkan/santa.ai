'use strict';

const fs = require('fs');
const path = require('path');
const { applyStyleguideToHtml, applyStyleguideToFile } = require('../scripts/styleguide-transformer');

/**
 * Apply MOSAIC styleguide to an existing HTML document.
 * Transforms markup structure and injects required CSS/fonts.
 *
 * @param {object} args
 * @param {string} args.html_content - Raw HTML string (required if html_file_path not provided)
 * @param {string} args.html_file_path - Path to HTML file (required if html_content not provided)
 * @param {boolean} [args.auto_structure] - Auto-restructure markup (default: true)
 * @param {boolean} [args.add_nav] - Add sidebar navigation (default: false)
 * @param {Array} [args.nav_items] - Navigation items [{label, link}, ...]
 * @param {string} [args.output_path] - Write result to file (optional)
 * @returns {Promise<object>} Result with transformed HTML and status
 */
async function applyStylguideToHtml(args) {
  const {
    html_content = null,
    html_file_path = null,
    auto_structure = true,
    add_nav = false,
    nav_items = [],
    output_path = null,
  } = args;

  let htmlContent;

  // Get HTML from either content or file
  if (html_content) {
    if (typeof html_content !== 'string' || !html_content.trim()) {
      throw new Error('html_content must be a non-empty string');
    }
    htmlContent = html_content;
  } else if (html_file_path) {
    const absolutePath = path.resolve(html_file_path);
    if (!fs.existsSync(absolutePath)) {
      throw new Error(`HTML file not found: ${absolutePath}`);
    }
    htmlContent = fs.readFileSync(absolutePath, 'utf-8');
  } else {
    throw new Error('Either html_content or html_file_path must be provided');
  }

  // Apply styleguide
  const options = {
    preserveClasses: true,
    autoStructure: auto_structure,
    addNav: add_nav,
    navItems: nav_items,
  };

  const transformedHtml = applyStyleguideToHtml(htmlContent, options);

  // Write to file if specified
  let outputFile = null;
  if (output_path) {
    const absoluteOutputPath = path.resolve(output_path);
    const outputDir = path.dirname(absoluteOutputPath);

    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    fs.writeFileSync(absoluteOutputPath, transformedHtml, 'utf-8');
    outputFile = absoluteOutputPath;
  }

  return {
    status: 'success',
    message: 'Styleguide applied successfully',
    html: transformedHtml,
    output_file: outputFile,
    file_size_bytes: transformedHtml.length,
    has_sidebar: transformedHtml.includes('class="sidebar"'),
    has_main: transformedHtml.includes('class="main"'),
  };
}

module.exports = {
  applyStylguideToHtml,
};
