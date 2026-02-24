# Styleguide Tools – MOSAIC Documentation System

Two new tools for santa.ai that enable you to apply the MOSAIC documentation styleguide to HTML documents.

## Tools

### 1. `apply_styleguide_to_html`

Apply the MOSAIC styleguide to an existing HTML document.

**What it does:**
- Injects Google Fonts and styleguide CSS imports
- Auto-restructures markup to match styleguide (sidebar, main, topbar, content)
- Transforms common elements (headings, tables, blockquotes) to use styleguide classes
- Optionally adds sidebar navigation
- Returns transformed HTML and can write to file

**Input Parameters:**

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `html_content` | string | if no file | Raw HTML string to transform |
| `html_file_path` | string | if no content | Path to HTML file on disk |
| `auto_structure` | boolean | No | Auto-restructure markup (default: true) |
| `add_nav` | boolean | No | Add sidebar navigation (default: false) |
| `nav_items` | array | No | [{label: string, link: string}, ...] |
| `output_path` | string | No | Write result to file at this path |

**Example Usage:**

```json
{
  "html_content": "<h1>My Page</h1><p>Some content</p>",
  "auto_structure": true,
  "add_nav": true,
  "nav_items": [
    {"label": "Home", "link": "#home"},
    {"label": "About", "link": "#about"}
  ],
  "output_path": "/path/to/output.html"
}
```

**Output:**
```json
{
  "status": "success",
  "message": "Styleguide applied successfully",
  "html": "<!DOCTYPE html>...",
  "output_file": "/path/to/output.html",
  "file_size_bytes": 2451,
  "has_sidebar": true,
  "has_main": true
}
```

---

### 2. `create_html_from_styleguide`

Create a new HTML document from scratch using the MOSAIC styleguide.

**What it does:**
- Generates complete, production-ready HTML
- Includes sidebar navigation
- Properly structured with hero, topbar, content sections
- Ready to customize with your content
- Optionally writes to file

**Input Parameters:**

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `page_title` | string | Yes | Main page title/heading |
| `document_title` | string | No | Browser tab title (defaults to page_title) |
| `content_html` | string | No | HTML content for main section |
| `include_nav` | boolean | No | Include sidebar navigation (default: true) |
| `nav_items` | array | No | [{label: string, link: string}, ...] |
| `output_path` | string | No | Write result to file at this path |

**Example Usage:**

```json
{
  "page_title": "System Architecture",
  "document_title": "My Project - System Architecture",
  "content_html": "<h3>Overview</h3><p>This document describes the system architecture.</p>",
  "include_nav": true,
  "nav_items": [
    {"label": "Overview", "link": "#overview"},
    {"label": "Components", "link": "#components"},
    {"label": "Data Flow", "link": "#dataflow"}
  ],
  "output_path": "/path/to/new-doc.html"
}
```

**Output:**
```json
{
  "status": "success",
  "message": "Styled HTML document created successfully",
  "html": "<!DOCTYPE html>...",
  "output_file": "/path/to/new-doc.html",
  "file_size_bytes": 2834,
  "includes_nav": true,
  "nav_items_count": 3
}
```

---

## Workflow Examples

### Transform Existing HTML

You have an HTML file `old-doc.html` you want to style with the MOSAIC guideline:

```json
{
  "html_file_path": "c:/Users/you/Documents/old-doc.html",
  "auto_structure": true,
  "add_nav": true,
  "nav_items": [
    {"label": "Introduction", "link": "#intro"},
    {"label": "Implementation", "link": "#impl"},
    {"label": "Going Live", "link": "#live"}
  ],
  "output_path": "c:/Users/you/Documents/old-doc-styled.html"
}
```

### Create New Document

You want to create a new technical specification document:

```json
{
  "page_title": "API Specification v2.0",
  "document_title": "API Spec v2",
  "content_html": "<h3>Endpoints</h3><p>...</p><table>...</table>",
  "include_nav": true,
  "nav_items": [
    {"label": "REST API", "link": "#rest"},
    {"label": "GraphQL", "link": "#graphql"},
    {"label": "WebSockets", "link": "#ws"}
  ],
  "output_path": "c:/work/specs/api-v2.html"
}
```

---

## Styleguide CSS Location

Both tools assume `styleguide.css` is available at:
```
/styleguide.css
```

When you use the tool output, make sure to copy the `styleguide.css` file to the same directory as your HTML file, or update the HTML to point to the correct CSS path.

**To update the CSS path in generated HTML:**

Find this line in the HTML:
```html
<link rel="stylesheet" href="/styleguide.css">
```

And change it to:
```html
<link rel="stylesheet" href="./styleguide.css">
<!-- or -->
<link rel="stylesheet" href="path/to/styleguide.css">
```

---

## Features

✅ **Auto-Structuring** – Automatically wraps content in sidebar → main → topbar → content structure  
✅ **Element Transformation** – Converts H1→hero, H2→sections, blockquotes→callouts  
✅ **Navigation Ready** – Built-in sidebar with customizable nav items  
✅ **File I/O** – Read from and write to files  
✅ **Responsive Design** – All generated HTML is mobile-friendly  
✅ **115% Default Zoom** – Better readability out of the box  

---

## Integration with Confluence

These tools work great before uploading to Confluence:

1. **Create** or **Transform** HTML with styleguide
2. **Upload** to Confluence using `upload_html_to_confluence` or `upload_html_file_to_confluence`

Example workflow:

```
1. apply_styleguide_to_html (transform your doc)
   ↓
2. upload_html_file_to_confluence (upload the result)
   ↓
3. Your Confluence page is styled and usable!
```

---

## Troubleshooting

### HTML looks unstyled
- Make sure `styleguide.css` is in the correct location
- Check the CSS link path in the generated HTML head
- Verify the file is accessible (relative or absolute path)

### Navigation not appearing
- Make sure `include_nav: true` or `add_nav: true`
- Verify `nav_items` array is provided
- Check that nav labels are not empty strings

### Content not transforming correctly
- Set `auto_structure: false` if you have custom HTML structure
- Check for malformed HTML before transformation
- Review the generated HTML to see what classes were applied

---

## Files Created

```
santa-ai/src/
  ├── scripts/
  │   └── styleguide-transformer.js     (Core transformation logic)
  ├── tools/
  │   ├── apply-styleguide-to-html.js   (Tool for existing HTML)
  │   └── create-html-from-styleguide.js (Tool for new documents)
  └── index.js                            (Updated with new tools)
```

---

## Notes

- Both tools use `cheerio` for HTML parsing (already a dependency)
- No external API calls required
- Works entirely locally
- Preserves existing HTML content while applying styles
- Generated files are production-ready

---

Version: 1.0  
Created: February 2026
