const cheerio = require('cheerio');
const path = require('path');

/**
 * HTML to Confluence Storage Format Converter
 * Converts HTML to Confluence Storage Format, transforms code blocks and diagram placeholders
 */

class HtmlToConfluenceConverter {
    constructor() {
        this.languageMap = {
            'javascript': 'javascript',
            'js': 'javascript',
            'typescript': 'typescript',
            'ts': 'typescript',
            'python': 'python',
            'py': 'python',
            'java': 'java',
            'json': 'json',
            'xml': 'xml',
            'html': 'html',
            'css': 'css',
            'scss': 'scss',
            'sql': 'sql',
            'bash': 'bash',
            'sh': 'bash',
            'shell': 'bash',
            'yaml': 'yaml',
            'yml': 'yaml',
            'markdown': 'markdown',
            'md': 'markdown',
            'text': 'text',
            'plaintext': 'text'
        };
    }

    /**
     * Convert HTML to Confluence Storage Format
     * @param {string} html - HTML content
     * @param {Array} diagrams - Array of diagram objects with buffers
     * @returns {string} Confluence Storage Format content
     */
    convertToConfluenceFormat(html, diagrams = []) {
        // Load HTML with XML mode enabled for proper XHTML serialization
        const $ = cheerio.load(html, {
            decodeEntities: false,
            xmlMode: false  // Keep HTML mode but we'll fix self-closing tags manually
        });

        // Remove style tags, scripts, and other elements that Confluence doesn't accept
        $('style, script, link[rel="stylesheet"]').remove();

        // Remove head tag completely - Confluence doesn't need it
        $('head').remove();

        // Fix self-closing tags for XHTML compliance (Confluence requires valid XHTML)
        this.fixSelfClosingTags($);

        // Transform code blocks (returns placeholder map)
        const codePlaceholders = this.transformCodeBlocks($);

        // Replace diagram placeholders
        this.replaceDiagramPlaceholders($, diagrams);

        // Transform img tags to Confluence image macros
        this.transformImages($, diagrams);

        // Clean up internal links (convert to Confluence format or absolute URLs)
        this.processLinks($);

        // Get only the body content for Confluence
        const $body = $('body');
        let confluenceHtml;

        if ($body.length > 0) {
            // Extract only body content using $.html() with xmlMode option
            confluenceHtml = $.html($body.contents());
        } else {
            // Fallback to full HTML if no body tag
            confluenceHtml = $.html();
        }

        // Fix self-closing tags in the HTML string (Cheerio doesn't always output them correctly)
        confluenceHtml = this.ensureXhtmlCompliance(confluenceHtml);

        // Replace code block placeholders with actual Confluence macros
        // This must be done AFTER extracting HTML to avoid Cheerio escaping CDATA
        for (const [placeholder, macro] of codePlaceholders.entries()) {
            confluenceHtml = confluenceHtml.replace(placeholder, macro);
        }

        return confluenceHtml;
    }

    /**
     * Transform HTML code blocks to Confluence code macros
     * Uses placeholders to avoid Cheerio escaping CDATA sections
     * @param {object} $ - Cheerio object
     * @returns {Map} Map of placeholder tokens to Confluence macros
     */
    transformCodeBlocks($) {
        const placeholders = new Map();
        let placeholderIndex = 0;

        // First, handle pre tags with data-confluence-code-block attribute (from optimized HTML)
        $('pre[data-confluence-code-block="true"]').each((i, element) => {
            const $pre = $(element);
            const language = $pre.attr('data-language') || 'text';
            const $code = $pre.find('code');
            const codeContent = $code.length > 0 ? $code.text() : $pre.text();

            // Create Confluence code macro
            const confluenceMacro = this.createCodeMacro(codeContent, language);

            // Create unique placeholder token
            const placeholder = `___CODE_BLOCK_PLACEHOLDER_${placeholderIndex++}___`;
            placeholders.set(placeholder, confluenceMacro);

            // Replace pre with placeholder (will be replaced after HTML extraction)
            $pre.replaceWith(placeholder);
        });

        // Handle traditional pre > code structure (fallback for non-optimized HTML)
        $('pre code, pre > code').each((i, element) => {
            const $code = $(element);
            const $pre = $code.parent('pre');

            // Skip if already processed or if it has the data attribute
            if ($pre.length === 0 || $pre.attr('data-confluence-code-block')) {
                return;
            }

            // Extract language from class attribute
            const className = $code.attr('class') || '';
            const preClassName = $pre.attr('class') || '';
            const allClasses = `${className} ${preClassName}`;

            let language = 'text';
            const languageMatch = allClasses.match(/language-(\w+)/);

            if (languageMatch && languageMatch[1]) {
                const lang = languageMatch[1].toLowerCase();
                language = this.languageMap[lang] || lang;
            }

            // Extract code content
            const codeContent = $code.text();

            // Create Confluence code macro
            const confluenceMacro = this.createCodeMacro(codeContent, language);

            // Create unique placeholder token
            const placeholder = `___CODE_BLOCK_PLACEHOLDER_${placeholderIndex++}___`;
            placeholders.set(placeholder, confluenceMacro);

            // Replace pre+code with placeholder
            $pre.replaceWith(placeholder);
        });

        // Handle inline code with data attribute
        $('code[data-confluence-inline-code="true"]').each((i, element) => {
            const $code = $(element);
            const text = $code.text();
            $code.replaceWith(`<code>${this.escapeHtml(text)}</code>`);
        });

        // Also handle standalone <code> blocks that might not be in <pre>
        $('code').each((i, element) => {
            const $code = $(element);

            // Skip if already processed
            const parent = $code.parent();
            if (parent.is('pre') || parent.is('ac\\:plain-text-body') || $code.attr('data-confluence-inline-code')) {
                return;
            }

            // This is inline code, wrap in <code> tag for Confluence
            const text = $code.text();
            $code.replaceWith(`<code>${this.escapeHtml(text)}</code>`);
        });

        return placeholders;
    }

    /**
     * Create Confluence code macro
     * @param {string} code - Code content
     * @param {string} language - Programming language
     * @returns {string} Confluence code macro XML
     */
    createCodeMacro(code, language) {
        // Don't escape the code - CDATA will handle it
        // Just escape the ]]> sequence which would break CDATA
        const cdataEscapedCode = code.replace(/\]\]>/g, ']]]]><![CDATA[>');

        return `<ac:structured-macro ac:name="code">
  <ac:parameter ac:name="language">${language}</ac:parameter>
  <ac:parameter ac:name="collapse">true</ac:parameter>
  <ac:plain-text-body><![CDATA[${cdataEscapedCode}]]></ac:plain-text-body>
</ac:structured-macro>`;
    }

    /**
     * Replace diagram placeholders with Confluence image macros
     * @param {object} $ - Cheerio object
     * @param {Array} diagrams - Array of diagram objects
     */
    replaceDiagramPlaceholders($, diagrams) {
        $('.diagram-placeholder').each((i, element) => {
            const $elem = $(element);
            const text = $elem.text();

            // Extract diagram ID from placeholder {{DIAGRAM:diagram-id}}
            const match = text.match(/\{\{DIAGRAM:(.+?)\}\}/);
            if (!match) {
                return;
            }

            const diagramId = match[1];

            // Find corresponding diagram
            const diagram = diagrams.find(d => d.id === diagramId);
            if (!diagram) {
                console.warn(`Warning: Diagram ${diagramId} not found in diagrams array`);
                return;
            }

            // Create Confluence image macro
            const imageMacro = this.createImageMacro(diagram.filename);

            // Replace placeholder with image macro
            $elem.replaceWith(imageMacro);
        });
    }

    /**
     * Transform img tags to Confluence image macros
     * @param {object} $ - Cheerio object
     * @param {Array} diagrams - Array of diagram objects
     */
    transformImages($, diagrams) {
        $('img').each((i, element) => {
            const $img = $(element);
            const src = $img.attr('src');

            if (!src) {
                return;
            }

            // For diagram images (class="confluence-diagram" or src ends with .png)
            if ($img.hasClass('confluence-diagram') || src.endsWith('.png')) {
                // Extract filename from src
                const filename = src.split('/').pop();

                // Create Confluence image macro
                const imageMacro = this.createImageMacro(filename);

                // Replace img tag with macro
                $img.replaceWith(imageMacro);
            } else {
                // For external images, keep as-is or convert to Confluence format
                // External images in Confluence need to be handled differently
                // For now, we'll leave them as regular img tags
            }
        });
    }

    /**
     * Create Confluence image macro for attachment
     * @param {string} filename - Attachment filename
     * @returns {string} Confluence image macro XML
     */
    createImageMacro(filename) {
        return `<ac:image>
  <ri:attachment ri:filename="${this.escapeXml(filename)}" />
</ac:image>`;
    }

    /**
     * Process links in the content
     * @param {object} $ - Cheerio object
     */
    processLinks($) {
        $('a').each((i, element) => {
            const $link = $(element);
            const href = $link.attr('href');

            if (!href) {
                return;
            }

            // Handle JSON file links - convert to Confluence attachment links
            // Check for .json extension (even if full path not in mapping)
            if (href.endsWith('.json') || $link.attr('data-json-file') === 'true') {
                // Extract filename from href, handling relative paths like ../payloads/file.json
                // Remove query parameters and fragments first
                let cleanHref = href.split('?')[0].split('#')[0];
                const filename = path.basename(cleanHref);
                const linkText = $link.text() || filename;
                
                // Always replace JSON file links with attachment links, even if file wasn't found
                // The attachment will be available if it was uploaded, otherwise Confluence will show a broken link
                const attachmentLink = this.createAttachmentLink(filename, linkText);
                $link.replaceWith(attachmentLink);
                return;
            }

            // If it's a relative link to another HTML file, we might want to convert it
            // to a Confluence page link, but that requires knowing the page IDs
            // For now, we'll leave absolute links as-is and remove relative links to .html files
            if (href.startsWith('http://') || href.startsWith('https://')) {
                // External link - leave as-is
                return;
            }

            if (href.endsWith('.html')) {
                // Internal link to another doc page
                // We'll convert this to just the text for now
                // TODO: Could be enhanced to create Confluence page links if page mapping is available
                const linkText = $link.text();
                $link.replaceWith(linkText);
            }

            // Handle anchor links (same page)
            if (href.startsWith('#')) {
                // Keep anchor links as-is
                return;
            }
        });
    }

    /**
     * Create Confluence attachment link macro
     * @param {string} filename - Attachment filename
     * @param {string} linkText - Link text to display
     * @returns {string} Confluence attachment link macro XML
     */
    createAttachmentLink(filename, linkText) {
        const escapedText = this.escapeHtml(linkText);
        const escapedFilename = this.escapeXml(filename);
        
        return `<ac:link>
  <ri:attachment ri:filename="${escapedFilename}" />
  <ac:plain-text-link-body><![CDATA[${escapedText}]]></ac:plain-text-link-body>
</ac:link>`;
    }

    /**
     * Escape HTML special characters
     * @param {string} text - Text to escape
     * @returns {string} Escaped text
     */
    escapeHtml(text) {
        return text
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

    /**
     * Fix self-closing tags to be XHTML compliant
     * Confluence requires valid XHTML, so tags like <input>, <br>, <hr>, <img> must be self-closing
     * @param {object} $ - Cheerio object
     */
    fixSelfClosingTags($) {
        // Remove void elements that shouldn't be in Confluence content
        // These elements are often from navigation/UI that should have been removed earlier
        $('input, textarea, select, button').remove();

        // For remaining void elements, ensure they're properly formatted
        // Cheerio will handle this automatically when we extract HTML
        $('br, hr').each((i, elem) => {
            // Cheerio handles these correctly as self-closing
            // This is just to ensure they exist
        });
    }

    /**
     * Ensure HTML is XHTML compliant by converting void elements to self-closing format
     * Converts HTML5 style <br> to XHTML style <br />
     * @param {string} html - HTML string
     * @returns {string} XHTML compliant HTML
     */
    ensureXhtmlCompliance(html) {
        // List of void elements that must be self-closing in XHTML
        // https://www.w3.org/TR/html5/syntax.html#void-elements
        const voidElements = [
            'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input',
            'link', 'meta', 'param', 'source', 'track', 'wbr'
        ];

        // Convert HTML5 style void elements to XHTML self-closing format
        // Match patterns like <br> or <br > (with optional whitespace before >)
        // Replace with <br /> (self-closing format)
        voidElements.forEach(tag => {
            // Match opening tag with optional attributes and optional whitespace before >
            // Examples: <br>, <br/>, <br />, <br class="foo">, <br class="foo" />
            const regex = new RegExp(`<${tag}([^>]*?)\\s*/?>`, 'gi');
            html = html.replace(regex, (match, attributes) => {
                // Trim any trailing whitespace from attributes
                const trimmedAttrs = attributes.trim();
                // Return self-closing format with space before />
                return trimmedAttrs
                    ? `<${tag} ${trimmedAttrs} />`
                    : `<${tag} />`;
            });
        });

        return html;
    }

    /**
     * Escape XML special characters for CDATA sections
     * @param {string} text - Text to escape
     * @returns {string} Escaped text
     */
    escapeXml(text) {
        // For CDATA sections, we need to escape ]]> sequences
        return text.replace(/\]\]>/g, ']]]]><![CDATA[>');
    }

    /**
     * Create a simple text-only version (useful for dry-run)
     * @param {string} html - HTML content
     * @returns {string} Plain text version
     */
    convertToPlainText(html) {
        const $ = cheerio.load(html);

        // Remove scripts and styles
        $('script, style').remove();

        // Get text content
        return $('body').text().trim();
    }
}

module.exports = HtmlToConfluenceConverter;
