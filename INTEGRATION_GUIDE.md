# MOSAIC Styleguide Integration Guide

Complete guide to using the MOSAIC documentation styleguide with santa.ai tools.

## What is MOSAIC?

MOSAIC is a professional, corporate design system for technical documentation. It includes:

- **Color Palette** – 15 carefully chosen colors for consistency
- **Typography** – 3 font families optimized for readability
- **Components** – Sidebar, navigation, hero sections, callouts, tables, diagrams
- **Responsive Design** – Works on desktop, tablet, and mobile
- **Diagram Support** – Built-in Mermaid integration with zoom/pan
- **User Journey Mapping** – Timeline and workflow visualization

## File Structure

```
mosaic-master/_docs/
├── styleguide.css           ← Main stylesheet (use this in your HTML)
├── STYLEGUIDE.md            ← CSS class reference
├── mosaic-architecture.html ← Example implementation
└── ...

santa-ai/
├── src/
│   ├── scripts/styleguide-transformer.js  ← Transformation engine
│   ├── tools/
│   │   ├── apply-styleguide-to-html.js
│   │   └── create-html-from-styleguide.js
│   └── index.js
├── STYLEGUIDE_TOOLS.md      ← Tool documentation
├── QUICKSTART.md            ← Quick start guide
└── examples/sample-doc.html ← Example HTML
```

## Workflow

### Workflow 1: Transform Existing HTML Document

```
Your Old HTML
     ↓
[apply_styleguide_to_html]  ← Tool
     ↓
Styled HTML with CSS
     ↓
(Optional) Upload to Confluence
```

**Steps:**

1. **Have an HTML document ready**
   ```html
   <h1>My Document</h1>
   <h2>Section</h2>
   <p>Content...</p>
   ```

2. **Call apply_styleguide_to_html**
   ```json
   {
     "html_file_path": "c:/docs/my-doc.html",
     "auto_structure": true,
     "add_nav": true,
     "nav_items": [
       {"label": "Intro", "link": "#intro"},
       {"label": "Details", "link": "#details"}
     ],
     "output_path": "c:/docs/my-doc-styled.html"
   }
   ```

3. **Get styled HTML with MOSAIC classes applied**
   - ✅ CSS and fonts injected
   - ✅ Sidebar navigation added
   - ✅ Content structured (main, topbar, content sections)
   - ✅ Headings, tables, blockquotes transformed

4. **Optional: Upload to Confluence**
   ```json
   {
     "html_file_path": "c:/docs/my-doc-styled.html",
     "confluence_space_key": "DOCS",
     "page_title": "My Document"
   }
   ```

### Workflow 2: Create New Document from Scratch

```
Concept/Content
     ↓
[create_html_from_styleguide]  ← Tool
     ↓
Complete Styled HTML with Nav
     ↓
Customize & Publish
```

**Steps:**

1. **Define your content**
   ```html
   <h3>Overview</h3>
   <p>This explains the system...</p>
   <h3>Architecture</h3>
   <p>Here's how it works...</p>
   ```

2. **Call create_html_from_styleguide**
   ```json
   {
     "page_title": "System Documentation",
     "document_title": "System Docs",
     "content_html": "[your HTML from step 1]",
     "include_nav": true,
     "nav_items": [
       {"label": "Overview", "link": "#overview"},
       {"label": "Architecture", "link": "#architecture"},
       {"label": "Deployment", "link": "#deployment"}
     ],
     "output_path": "c:/docs/system-docs.html"
   }
   ```

3. **Get production-ready HTML**
   - ✅ Full page structure with all sections
   - ✅ Sidebar navigation
   - ✅ CSS and fonts included
   - ✅ Responsive design
   - ✅ 115% zoom for readability

4. **Customize and publish**
   - Edit content in the HTML file
   - Adjust colors/fonts in the CSS if desired
   - Deploy or upload to Confluence

### Workflow 3: Batch Transform Multiple Docs

Transform multiple documents in sequence:

1. Transform first document
   → Get styled HTML
   → Upload to Confluence

2. Transform second document
   → Get styled HTML
   → Upload to Confluence

3. Repeat for all documents

## CSS Classes Reference

### Layout Classes

```html
<div class="sidebar">...</div>           <!-- Fixed navigation sidebar -->
<div class="main">...</div>              <!-- Main content area -->
<div class="topbar">...</div>            <!-- Sticky header bar -->
<div class="content">...</div>           <!-- Content container -->
```

### Typography Classes

```html
<div class="hero">                      <!-- Hero section -->
  <h1>Page Title</h1>
</div>
<div class="section">                    <!-- Content section -->
  <div class="sec-head">
    <span class="sec-num">01</span>
    <h2>Section Title</h2>
  </div>
</div>
<p>Body text uses default styles</p>
```

### Component Classes

```html
<div class="callout">                   <!-- Blue callout box -->
  <p>Important information</p>
</div>

<div class="callout warn">              <!-- Warning callout -->
  <p>Warning message</p>
</div>

<span class="pill high">Critical</span> <!-- Status pill (high/medium/low) -->

<table><tr><td>...</td></tr></table>     <!-- Styled table -->
<div class="risk-wrap">
  <table>...</table>
</div>

<div class="mermaid-card">              <!-- Diagram container -->
  <div class="mermaid">
    graph LR
      A --> B
  </div>
</div>
```

See [STYLEGUIDE.md](../mosaic-master/_docs/STYLEGUIDE.md) for complete class reference.

## Color Palette

The MOSAIC styleguide includes 15 colors as CSS variables:

| Variable | Hex | Usage |
|----------|-----|-------|
| `--navy` | `#0f1e35` | Dark backgrounds |
| `--blue` | `#1d5fa6` | Primary brand color |
| `--accent` | `#c8992a` | Gold accents |
| `--green` | `#1a7f5a` | Success/positive |
| `--warn` | `#b45309` | Warnings |
| `--red` | `#9b1c1c` | Errors/dangers |

Use in CSS: `color: var(--blue);`

All colors are WCAG AA accessible.

## Font Families

The styleguide uses three font families from Google Fonts:

| Font | Use Cases |
|------|-----------|
| **Playfair Display** (serif) | Page titles, section headers |
| **Source Sans 3** (sans-serif) | Body text, paragraphs, UI |
| **JetBrains Mono** (monospace) | Code, technical labels, breadcrumbs |

Google Fonts are auto-injected by the tools.

## Customization

### Change Default Zoom

Edit the HTML:
```html
<style>
  html { zoom: 115%; }  <!-- Change to 100%, 125%, etc -->
</style>
```

### Change Colors

Edit `styleguide.css`:
```css
:root {
  --blue: #new-color;
  --accent: #new-gold;
  /* ... */
}
```

### Change Fonts

Edit the Google Fonts link in the HTML head:
```html
<link href="https://fonts.googleapis.com/css2?family=Your+Font:wght@400;600" rel="stylesheet">
```

## Deployment

### Option 1: Standalone HTML

1. Generate styled HTML using the tool
2. Copy `styleguide.css` to same directory
3. Open in browser or share as file

### Option 2: Upload to Confluence

1. Generate styled HTML using the tool
2. Upload using `upload_html_file_to_confluence`
3. Confluence hosts the page with auto-converted storage format

### Option 3: Static Site

1. Generate multiple styled HTMLs
2. Create an index page with links
3. Deploy to GitHub Pages, Netlify, AWS S3, etc.

## Examples

### Example 1: Simple API Documentation

```json
{
  "page_title": "REST API Reference",
  "document_title": "API Docs v1.0",
  "content_html": "<h3>Endpoints</h3><table>...</table>",
  "nav_items": [
    {"label": "Authentication", "link": "#auth"},
    {"label": "Endpoints", "link": "#endpoints"},
    {"label": "Errors", "link": "#errors"}
  ]
}
```

### Example 2: Technical Specification

```json
{
  "page_title": "System Architecture",
  "document_title": "Arch Spec",
  "content_html": "<h3>Overview</h3>...<h3>Components</h3>...",
  "nav_items": [
    {"label": "Overview", "link": "#overview"},
    {"label": "Components", "link": "#components"},
    {"label": "Data Flow", "link": "#dataflow"},
    {"label": "Security", "link": "#security"}
  ]
}
```

### Example 3: User Guide

```json
{
  "page_title": "Getting Started",
  "document_title": "User Guide",
  "content_html": "<h3>Installation</h3>...<h3>First Steps</h3>...",
  "nav_items": [
    {"label": "Installation", "link": "#install"},
    {"label": "Configuration", "link": "#config"},
    {"label": "First Run", "link": "#first"},
    {"label": "Troubleshooting", "link": "#trouble"}
  ]
}
```

## Best Practices

✅ **DO:**
- Use semantic HTML (proper heading hierarchy h1→h2→h3)
- Provide meaningful navigation labels
- Keep content well-organized in sections
- Use tables for structured data
- Add padding/margins by using `.callout` for emphasis

❌ **DON'T:**
- Use inline styles (utilize CSS classes instead)
- Skip the viewport meta tag
- Mix h2 and h3 without h1
- Use table-based layouts
- Ignore the navigation structure

## Troubleshooting

**Problem:** CSS not loading  
**Solution:** Ensure `styleguide.css` is in the correct location. Update the CSS link path in the HTML.

**Problem:** Navigation sidebar missing  
**Solution:** Make sure to pass `add_nav: true` or `include_nav: true` with `nav_items` array.

**Problem:** Layout looks broken  
**Solution:** Check that `auto_structure: true` is set, OR that your HTML has the proper structure (sidebar, main, topbar, content divs).

**Problem:** Text seems small  
**Solution:** The default zoom is 115%. You can adjust with the HTML style: `<style>html { zoom: 125%; }</style>`

## Support

- See [QUICKSTART.md](QUICKSTART.md) for getting started
- See [STYLEGUIDE_TOOLS.md](STYLEGUIDE_TOOLS.md) for complete tool reference
- Check [mosaic-master/_docs/STYLEGUIDE.md](../mosaic-master/_docs/STYLEGUIDE.md) for CSS class reference
- Review [examples/](examples/) for sample implementations

---

**Happy documenting!** 📚✨
