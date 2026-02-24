# santa.ai

**santa.ai** is a [Model Context Protocol (MCP)](https://modelcontextprotocol.io) server that exposes common developer actions as tools for AI assistants (Claude Desktop, VS Code Copilot Chat, etc.).

## Tools

### `upload_html_to_confluence`

Upload a raw HTML string to a Confluence page. The HTML is automatically converted to Confluence Storage Format. If a page with the given title already exists it will be updated; otherwise a new page is created.

| Parameter | Required | Description |
|---|---|---|
| `html_content` | ✅ | Raw HTML string to publish. |
| `page_title` | ✅ | Title for the Confluence page. |
| `parent_page_id` | — | Confluence page ID to nest under. |
| `confluence_base_url` | — | Override `CONFLUENCE_BASE_URL` env var. |
| `confluence_space_key` | — | Override `CONFLUENCE_SPACE_KEY` env var. |
| `confluence_pat` | — | Override `CONFLUENCE_PAT` env var. |

**Returns**

```json
{
  "action": "created",
  "page_id": "123456",
  "page_title": "My Page",
  "url": "https://your-org.atlassian.net/pages/viewpage.action?pageId=123456",
  "message": "Page \"My Page\" created successfully. View it at: ..."
}
```

---

### `upload_html_file_to_confluence`

Read an HTML file from disk and upload (create or update) a Confluence page from it. The HTML is automatically converted to Confluence Storage Format. Provide either `confluence_space_key` or `parent_page_id` — when a parent page ID is given the space key is resolved automatically.

| Parameter | Required | Description |
|---|---|---|
| `html_file_path` | ✅ | Absolute or relative path to the HTML file on disk. |
| `confluence_space_key` | — | Confluence space key (e.g. `DOCS`). Optional when `parent_page_id` is provided. |
| `parent_page_id` | — | ID of the Confluence page to create the new page **under**. Space key is derived automatically from this page. |
| `page_title` | — | Title for the Confluence page. Defaults to the file name. |
| `confluence_base_url` | — | Override `CONFLUENCE_BASE_URL` env var. |
| `confluence_pat` | — | Override `CONFLUENCE_PAT` env var. |

**Returns**

```json
{
  "action": "created",
  "page_id": "123456",
  "page_title": "my-report",
  "source_file": "/absolute/path/to/my-report.html",
  "url": "https://your-org.atlassian.net/pages/viewpage.action?pageId=123456",
  "message": "Page \"my-report\" created successfully from \"/absolute/path/to/my-report.html\". View it at: ..."
}
```

---

### `apply_styleguide_to_html`

Apply the MOSAIC documentation styleguide to an existing HTML document. Transforms markup structure, injects required CSS/fonts, and applies styleguide classes. Perfect for converting old or unstyled HTML documents.

| Parameter | Required | Description |
|---|---|---|
| `html_content` | if no file | Raw HTML string to transform. |
| `html_file_path` | if no content | Path to HTML file on disk. |
| `auto_structure` | — | Auto-restructure markup (default: `true`). |
| `add_nav` | — | Add sidebar navigation (default: `false`). |
| `nav_items` | — | Navigation items: `[{"label": "...", "link": "..."}, ...]` |
| `output_path` | — | Write transformed HTML to file. |

**Returns**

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

**Example**

```bash
# Transform an existing HTML file and add navigation
apply_styleguide_to_html({
  "html_file_path": "c:/docs/my-page.html",
  "auto_structure": true,
  "add_nav": true,
  "nav_items": [
    {"label": "Home", "link": "#home"},
    {"label": "API Reference", "link": "#api"}
  ],
  "output_path": "c:/docs/my-page-styled.html"
})
```

---

### `create_html_from_styleguide`

Create a brand new HTML document from scratch using the MOSAIC styleguide. Generates complete, properly-structured HTML with sidebar navigation and styling applied.

| Parameter | Required | Description |
|---|---|---|
| `page_title` | ✅ | Title/heading for the page. |
| `document_title` | — | Browser tab title (defaults to `page_title`). |
| `content_html` | — | HTML content for the main section. |
| `include_nav` | — | Include sidebar navigation (default: `true`). |
| `nav_items` | — | Navigation items: `[{"label": "...", "link": "..."}, ...]` |
| `output_path` | — | Write generated HTML to file. |

**Returns**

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

**Example**

```bash
# Create a new styled API documentation page
create_html_from_styleguide({
  "page_title": "REST API v2.0",
  "document_title": "API Documentation",
  "content_html": "<h3>Endpoints</h3><p>...</p>",
  "include_nav": true,
  "nav_items": [
    {"label": "GET Endpoints", "link": "#get"},
    {"label": "POST Endpoints", "link": "#post"},
    {"label": "Authentication", "link": "#auth"}
  ],
  "output_path": "c:/docs/api-docs.html"
})
```

---

## Styleguide

The styleguide tools use the **MOSAIC documentation system** – a professional design system for technical documentation.

**Features:**
- 15 color variables for consistent theming
- Professional typography (Playfair Display, Source Sans 3, JetBrains Mono)
- Responsive sidebar navigation
- Built-in diagram support with Mermaid integration
- User journey visualization
- Tables, callouts, and status indicators
- 115% default zoom for readability

**Quick Start:**
1. **Transform existing HTML**: `apply_styleguide_to_html`
2. **Create new documents**: `create_html_from_styleguide`
3. **Upload to Confluence**: `upload_html_file_to_confluence`

See [QUICKSTART.md](QUICKSTART.md) and [STYLEGUIDE_TOOLS.md](STYLEGUIDE_TOOLS.md) for complete documentation.

---

## Setup

### 1. Install dependencies

```bash
cd tools/santa-ai
npm install
```

### 2. Configure credentials

Copy `.env.example` to `.env` and fill in your Confluence credentials:

```bash
cp .env.example .env
```

```env
CONFLUENCE_BASE_URL=https://your-org.atlassian.net
CONFLUENCE_SPACE_KEY=DOCS
CONFLUENCE_PAT=your-personal-access-token
```

> Credentials can also be passed directly as tool arguments on each call, which overrides any environment variable.

### 3. Register with Claude Desktop

Add this block to your `claude_desktop_config.json` (usually at `%APPDATA%\Claude\claude_desktop_config.json` on Windows):

```json
{
  "mcpServers": {
    "santa-ai": {
      "command": "node",
      "args": ["C:/Users/mzarkan/Repo/github-skills/tools/santa-ai/src/index.js"],
      "env": {
        "CONFLUENCE_BASE_URL": "https://your-org.atlassian.net",
        "CONFLUENCE_SPACE_KEY": "DOCS",
        "CONFLUENCE_PAT": "your-personal-access-token"
      }
    }
  }
}
```

### 4. Start manually (for testing)

```bash
npm start
```

The server communicates over **stdio** so you won't see output in normal use – connect it via an MCP client.

---

## Development

```bash
# Run with auto-reload on file changes (Node 18+)
npm run dev
```

---

## Adding More Tools

1. Create a new file in `src/tools/my-new-tool.js` and export an async function.
2. Add its JSON Schema definition to the `TOOLS` array in `src/index.js`.
3. Add a `case` for it in the `CallToolRequestSchema` handler in `src/index.js`.
