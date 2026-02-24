# Quick Start Guide – Styleguide Tools

Get started with the MOSAIC styleguide tools in 5 minutes.

## Prerequisites

- Santa.ai running (`npm start`)
- Styleguide CSS file available
- An MCP client (Claude Desktop, VS Code Copilot, etc.)

## Scenario 1: Transform Existing HTML

You have an old HTML document you want to style with MOSAIC.

### Step 1: Prepare Your HTML

Make sure you have an HTML file with content. Example:
```html
<h1>My Document</h1>
<h2>Section One</h2>
<p>Some content here...</p>
```

### Step 2: Use the Tool

In your MCP client (Claude, etc.), call:

```
Tool: apply_styleguide_to_html
Parameters:
  - html_file_path: "c:/path/to/your/document.html"
  - auto_structure: true
  - add_nav: true
  - nav_items: [
      {"label": "Home", "link": "#home"},
      {"label": "About", "link": "#about"}
    ]
  - output_path: "c:/path/to/styled-document.html"
```

### Step 3: Get Your Styled Document

The tool returns:
```json
{
  "status": "success",
  "output_file": "c:/path/to/styled-document.html",
  "html": "<!DOCTYPE html>...",
  "has_sidebar": true,
  "has_main": true
}
```

Your new styled HTML is ready!

---

## Scenario 2: Create New Styled Document

You want to create a brand new technical documentation page from scratch.

### Step 1: Prepare Your Content

Have your content ready (or leave empty to start with):
```html
<h3>Overview</h3>
<p>This section introduces the topic...</p>
<h3>Key Points</h3>
<ul>
  <li>Point 1</li>
  <li>Point 2</li>
</ul>
```

### Step 2: Use the Tool

```
Tool: create_html_from_styleguide
Parameters:
  - page_title: "System Architecture"
  - document_title: "Architecture Documentation"
  - content_html: "[your HTML content from Step 1]"
  - include_nav: true
  - nav_items: [
      {"label": "Overview", "link": "#overview"},
      {"label": "Components", "link": "#components"},
      {"label": "Data Flow", "link": "#dataflow"}
    ]
  - output_path: "c:/my-docs/architecture.html"
```

### Step 3: Get Your Document

Returns:
```json
{
  "status": "success",
  "output_file": "c:/my-docs/architecture.html",
  "includes_nav": true,
  "nav_items_count": 3
}
```

Open the file in your browser – it's fully styled and ready!

---

## Common Tasks

### Add Sidebar Navigation to Existing Page

```
html_file_path: "my-page.html"
add_nav: true
nav_items: [
  {"label": "Intro", "link": "#intro"},
  {"label": "Details", "link": "#details"}
]
```

### Transform Without Changing Structure

```
html_content: "[your HTML]"
auto_structure: false
```

This will add CSS/fonts but preserve your existing markup. Good if you have custom HTML structure.

### Just Get the HTML (Don't Save to File)

Omit the `output_path` parameter. The tool will return the HTML in the response.

### Update CSS Path

If the CSS link doesn't work, edit the HTML:

Find:
```html
<link rel="stylesheet" href="/styleguide.css">
```

Change to:
```html
<link rel="stylesheet" href="./styleguide.css">
```

---

## What Gets Transformed?

When you use `apply_styleguide_to_html` with `auto_structure: true`:

| Original | Becomes | Classes Applied |
|----------|---------|-----------------|
| `<h1>` | Hero section | `.hero h1` |
| `<h2>` | Section header | `.section` + `.sec-head` |
| `<table>` | Wrapped in container | `.risk-wrap table` |
| `<blockquote>` | Callout box | `.callout` |
| Body content | Structured layout | `.sidebar`, `.main`, `.topbar`, `.content` |

---

## Tips & Best Practices

### 1. **Backup Original Files**
   Always keep a backup of your original HTML before transformation.

### 2. **Test in Browser**
   After transformation, open the HTML in a browser to verify styling looks correct.

### 3. **Copy CSS File**
   Make sure to copy `styleguide.css` to the same directory as your HTML file.

### 4. **Custom Navigation**
   Pass `nav_items` that match your document sections for better UX.

### 5. **Keep Content Clean**
   Well-structured HTML (proper h1→h2→h3 hierarchy) transforms best.

### 6. **Confluence Integration**
   After styling, you can upload to Confluence using:
   ```
   Tool: upload_html_file_to_confluence
   Parameters:
     html_file_path: "[your styled file]"
     confluence_space_key: "DOCS"
     page_title: "My Styled Page"
   ```

---

## Examples Folder

Check the `examples/` folder for sample HTML files:
- `sample-doc.html` – Example project documentation

You can use this as a starting point or to test the transformation tools.

---

## Troubleshooting

**Problem:** HTML looks unstyled  
**Solution:** Verify `styleguide.css` is in the correct location. Check the CSS link path in the `<head>`.

**Problem:** Navigation not showing  
**Solution:** Make sure `add_nav: true` or `include_nav: true` and `nav_items` is provided.

**Problem:** Content looks wrong  
**Solution:** Check your HTML structure. If needed, set `auto_structure: false` to preserve your custom markup.

**Problem:** File not found error  
**Solution:** Use absolute paths (e.g., `c:/Users/you/Documents/file.html`) instead of relative paths.

---

## More Help

See `STYLEGUIDE_TOOLS.md` for complete parameter documentation and advanced usage.

---

Happy documenting! 🚀
