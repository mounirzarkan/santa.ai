'use strict';

const cheerio = require('cheerio');
const fs = require('fs');
const path = require('path');

/**
 * Styleguide Transformer
 * Transforms HTML documents to use the MOSAIC documentation styleguide.
 * Can apply to existing documents or create new ones from templates.
 */

const GOOGLE_FONTS =
  'https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;600;700&family=Source+Sans+3:wght@300;400;600&family=JetBrains+Mono:wght@400;500&display=swap';

const STYLEGUIDE_CSS_URL = '/styleguide.css'; // Or path to the CSS file

/**
 * Get the styleguide CSS content (embedded or linked)
 */
function getStyleguideCss() {
  // You can either embed the CSS here or return a link
  // For now, we'll return a link instruction
  return `<!-- Styleguide CSS (link this to your styleguide.css file) -->
<link rel="stylesheet" href="${STYLEGUIDE_CSS_URL}">`;
}

/**
 * Inject required fonts and styleguide into HTML head
 */
function injectStyleguideIntoHead($) {
  const head = $('head');

  // Add Google Fonts if not already present
  const hasFonts = head.html().includes('fonts.googleapis.com');
  if (!hasFonts) {
    head.append(`<link href="${GOOGLE_FONTS}" rel="stylesheet">`);
  }

  // Add viewport meta if not present
  const hasViewport = head.html().includes('viewport');
  if (!hasViewport) {
    head.prepend('<meta name="viewport" content="width=device-width, initial-scale=1.0">');
  }

  // Add styleguide CSS
  const hasStyleguide = head.html().includes('styleguide');
  if (!hasStyleguide) {
    head.append(`<link rel="stylesheet" href="${STYLEGUIDE_CSS_URL}">`);
  }

  // Add zoom meta
  const zoomStyle = `<style>html { zoom: 115%; }</style>`;
  head.append(zoomStyle);
}

/**
 * Analyze document structure and apply appropriate classes
 */
function analyzeAndTransform($) {
  // Auto-detect sections and headers
  const body = $('body');

  // If body doesn't have main structure, create it
  if (!body.find('> .main').length) {
    // Check if there's a sidebar or nav
    const hasNav = body.find('nav').length > 0;

    if (!hasNav) {
      // Create basic structure if missing
      const originalContent = body.html();
      body.empty();
      body.html(`
        <div class="main">
          <div class="topbar">
            <div class="crumb"><span>Documentation</span></div>
          </div>
          <div class="content">
            ${originalContent}
          </div>
        </div>
      `);
    }
  }

  // Transform headings
  $('h1').each((i, el) => {
    const $el = $(el);
    if (!$el.closest('.hero').length) {
      // Check if it's a page title
      if (i === 0 && $el.parent().is('body, .main, .content')) {
        $el.wrap('<div class="hero"></div>');
        $el.addClass('hero-h1').removeClass('h1');
      } else {
        const $section = $('<div class="section"></div>');
        const $secHead = $('<div class="sec-head"></div>');
        $secHead.append(`<span class="sec-num">${i}</span>`);
        $secHead.append($el);
        $section.append($secHead);
        $el.replaceWith($section);
      }
    }
  });

  // Transform h2 to section headers
  $('h2').each((i, el) => {
    const $el = $(el);
    if (!$el.closest('.sec-head').length) {
      $el.wrap('<div class="sec-head"></div>');
      $el.parent().prepend(`<span class="sec-num">${String.fromCharCode(65 + i)}</span>`);
      $el.parent().parent().addClass('section');
    }
  });

  // Transform tables
  $('table').each((i, el) => {
    $(el).wrap('<div class="risk-wrap"></div>');
  });

  // Transform blockquotes to callouts
  $('blockquote').each((i, el) => {
    const $el = $(el);
    const isWarning = $el.text().toLowerCase().includes('warning');
    $el.removeClass('blockquote').addClass('callout');
    if (isWarning) {
      $el.addClass('warn');
    }
  });

  // Enhance code blocks
  $('pre').each((i, el) => {
    const $el = $(el);
    if (!$el.parent('.code-block').length) {
      $el.wrap('<div class="code-block"></div>');
    }
  });

  return $;
}

/**
 * Create a new HTML document from scratch using the styleguide
 */
function createNewDocument(config = {}) {
  const {
    title = 'Documentation',
    pageTitle = 'Documentation',
    description = '',
    content = '',
    hasNav = true,
    navItems = [{ label: 'Home', link: '#' }],
  } = config;

  let navHtml = '';
  if (hasNav) {
    navHtml = `
      <div class="sidebar">
        <div class="sidebar-logo">
          <div class="logo-tag">Documentation</div>
          <h2>${title}</h2>
        </div>
        <nav class="sidebar-nav">
          <div class="nav-label">Navigation</div>
          ${navItems.map((item, i) => `
            <a href="${item.link}" class="${i === 0 ? 'active' : ''}">
              <span class="nav-num">${String.fromCharCode(65 + i)}</span>
              ${item.label}
            </a>
          `).join('')}
        </nav>
        <div class="sidebar-foot">
          <strong>Version</strong><br>1.0<br><br>
          <strong>Updated</strong><br>${new Date().toLocaleDateString()}
        </div>
      </div>
    `;
  }

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title}</title>
  <link href="${GOOGLE_FONTS}" rel="stylesheet">
  <link rel="stylesheet" href="${STYLEGUIDE_CSS_URL}">
  <style>
    html { zoom: 115%; }
  </style>
</head>
<body>
  ${navHtml}
  <div class="main">
    <div class="topbar">
      <div class="crumb"><span>${pageTitle}</span></div>
    </div>
    <div class="content">
      <div class="section">
        <div class="sec-head">
          <span class="sec-num">01</span>
          <h2>${pageTitle}</h2>
        </div>
        ${content}
      </div>
    </div>
    <div class="foot">
      <div class="foot-l">
        <strong>Documentation</strong><br>
        Created on ${new Date().toLocaleDateString()}
      </div>
      <div class="foot-r">v1.0</div>
    </div>
  </div>
</body>
</html>`;

  return html;
}

/**
 * Apply styleguide to existing HTML document
 */
function applyStyleguideToHtml(htmlContent, options = {}) {
  const {
    preserveClasses = true,
    autoStructure = true,
    addNav = false,
    navItems = [],
  } = options;

  const $ = cheerio.load(htmlContent, {
    decodeEntities: false,
  });

  // Inject fonts and CSS
  injectStyleguideIntoHead($);

  // Wrap body content in main structure if needed
  if (autoStructure && !$('.main').length) {
    const navHtml = addNav
      ? `<div class="sidebar">
          <div class="sidebar-logo">
            <h2>Documentation</h2>
          </div>
          <nav class="sidebar-nav">
            ${navItems.map((item, i) => `<a href="${item.link}" class="${i === 0 ? 'active' : ''}">${item.label}</a>`).join('')}
          </nav>
        </div>`
      : '';

    const bodyContent = $('body').html();
    $('body').empty().html(`
      ${navHtml}
      <div class="main">
        <div class="topbar">
          <div class="crumb"><span>Documentation</span></div>
        </div>
        <div class="content">
          ${bodyContent}
        </div>
      </div>
    `);
  }

  // Transform content
  analyzeAndTransform($);

  return $.html();
}

/**
 * Apply styleguide to HTML file and return transformed content
 */
function applyStyleguideToFile(filePath, options = {}) {
  if (!fs.existsSync(filePath)) {
    throw new Error(`File not found: ${filePath}`);
  }

  const content = fs.readFileSync(filePath, 'utf-8');
  return applyStyleguideToHtml(content, options);
}

/**
 * Create a new HTML document with styleguide applied
 */
function createStyledDocument(config = {}) {
  return createNewDocument(config);
}

module.exports = {
  applyStyleguideToHtml,
  applyStyleguideToFile,
  createStyledDocument,
  createNewDocument,
  injectStyleguideIntoHead,
  analyzeAndTransform,
  GOOGLE_FONTS,
  STYLEGUIDE_CSS_URL,
};
