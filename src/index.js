#!/usr/bin/env node
'use strict';

/**
 * santa.ai – MCP Server
 *
 * A Model Context Protocol server that exposes common developer actions as tools.
 * Connect it to any MCP-compatible client (e.g. Claude Desktop, VS Code Copilot Chat).
 *
 * Current tools:
 *   • upload_html_to_confluence        – Upload a raw HTML string to a Confluence page.
 *   • upload_html_file_to_confluence   – Read an HTML file from disk and upload it to Confluence.
 *   • apply_styleguide_to_html         – Apply MOSAIC styleguide to existing HTML documents.
 *   • create_html_from_styleguide      – Create new styled HTML documents.
 */

require('dotenv').config();

const { Server } = require('@modelcontextprotocol/sdk/server/index.js');
const { StdioServerTransport } = require('@modelcontextprotocol/sdk/server/stdio.js');
const {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  ErrorCode,
  McpError,
} = require('@modelcontextprotocol/sdk/types.js');

const { uploadHtmlToConfluence } = require('./tools/upload-html-to-confluence');
const { uploadHtmlFileToConfluence } = require('./tools/upload-html-file-to-confluence');
const { applyStylguideToHtml } = require('./tools/apply-styleguide-to-html');
const { createHtmlFromStyleguide } = require('./tools/create-html-from-styleguide');

// ---------------------------------------------------------------------------
// Tool definitions (JSON Schema)
// ---------------------------------------------------------------------------

const TOOLS = [
  {
    name: 'upload_html_to_confluence',
    description:
      'Upload (create or update) a Confluence page from raw HTML content. ' +
      'The HTML is automatically converted to Confluence Storage Format. ' +
      'The page is created if it does not exist, or updated if it already does.',
    inputSchema: {
      type: 'object',
      properties: {
        html_content: {
          type: 'string',
          description: 'The raw HTML string to publish as a Confluence page.',
        },
        page_title: {
          type: 'string',
          description: 'Title for the Confluence page.',
        },
        parent_page_id: {
          type: 'string',
          description:
            'ID of the parent Confluence page. Leave empty to create at the space root.',
        },
        confluence_base_url: {
          type: 'string',
          description:
            'Confluence instance base URL (e.g. https://your-org.atlassian.net). ' +
            'Defaults to the CONFLUENCE_BASE_URL environment variable.',
        },
        confluence_space_key: {
          type: 'string',
          description:
            'Confluence space key (e.g. DOCS). ' +
            'Defaults to the CONFLUENCE_SPACE_KEY environment variable.',
        },
        confluence_pat: {
          type: 'string',
          description:
            'Confluence Personal Access Token for authentication. ' +
            'Defaults to the CONFLUENCE_PAT environment variable.',
        },
      },
      required: ['html_content', 'page_title'],
    },
  },
  {
    name: 'upload_html_file_to_confluence',
    description:
      'Read an HTML file from disk and upload (create or update) a Confluence page from it. ' +
      'The HTML is automatically converted to Confluence Storage Format. ' +
      'Provide either confluence_space_key or parent_page_id (the space key will be derived automatically from the parent). ' +
      'The page title defaults to the file name if not provided.',
    inputSchema: {
      type: 'object',
      properties: {
        html_file_path: {
          type: 'string',
          description: 'Absolute or relative path to the HTML file on disk.',
        },
        confluence_space_key: {
          type: 'string',
          description:
            'Confluence space key to upload the page into (e.g. DOCS). ' +
            'Optional if parent_page_id is provided – the space key will be resolved automatically.',
        },
        page_title: {
          type: 'string',
          description: 'Title for the Confluence page. Defaults to the HTML file name (without extension).',
        },
        parent_page_id: {
          type: 'string',
          description:
            'ID of the Confluence page to create the new page under. ' +
            'When provided, the space key is derived automatically from this page, ' +
            'so confluence_space_key is not required.',
        },
        confluence_base_url: {
          type: 'string',
          description:
            'Confluence instance base URL (e.g. https://your-org.atlassian.net). ' +
            'Defaults to the CONFLUENCE_BASE_URL environment variable.',
        },
        confluence_pat: {
          type: 'string',
          description:
            'Confluence Personal Access Token for authentication. ' +
            'Defaults to the CONFLUENCE_PAT environment variable.',
        },
      },
      required: ['html_file_path'],
    },
  },
  {
    name: 'apply_styleguide_to_html',
    description:
      'Apply the MOSAIC documentation styleguide to an existing HTML document. ' +
      'Transforms markup structure, injects required CSS/fonts, and applies styleguide classes. ' +
      'Can restructure the document automatically or preserve existing structure.',
    inputSchema: {
      type: 'object',
      properties: {
        html_content: {
          type: 'string',
          description:
            'Raw HTML string to transform. Required if html_file_path is not provided.',
        },
        html_file_path: {
          type: 'string',
          description:
            'Path to HTML file on disk. Required if html_content is not provided.',
        },
        auto_structure: {
          type: 'boolean',
          description:
            'Whether to auto-restructure markup to match styleguide (sidebar, main, topbar). ' +
            'Default: true',
        },
        add_nav: {
          type: 'boolean',
          description:
            'Whether to add a sidebar navigation. Requires nav_items. Default: false',
        },
        nav_items: {
          type: 'array',
          description:
            'Navigation items for sidebar. Array of {label: string, link: string}.',
          items: {
            type: 'object',
            properties: {
              label: { type: 'string' },
              link: { type: 'string' },
            },
          },
        },
        output_path: {
          type: 'string',
          description:
            'Optional: Write transformed HTML to file at this path.',
        },
      },
      oneOf: [
        { required: ['html_content'] },
        { required: ['html_file_path'] },
      ],
    },
  },
  {
    name: 'create_html_from_styleguide',
    description:
      'Create a new HTML document using the MOSAIC documentation styleguide. ' +
      'Generates complete, properly-structured HTML with sidebar navigation and content sections.',
    inputSchema: {
      type: 'object',
      properties: {
        page_title: {
          type: 'string',
          description:
            'Title/heading of the page (displayed as main section header).',
        },
        document_title: {
          type: 'string',
          description:
            'Browser tab title. Defaults to page_title if not provided.',
        },
        content_html: {
          type: 'string',
          description:
            'HTML content for the main section. Optional - defaults to empty.',
        },
        include_nav: {
          type: 'boolean',
          description:
            'Whether to include sidebar navigation. Default: true',
        },
        nav_items: {
          type: 'array',
          description:
            'Navigation items for sidebar.',
          items: {
            type: 'object',
            properties: {
              label: { type: 'string' },
              link: { type: 'string' },
            },
          },
        },
        output_path: {
          type: 'string',
          description:
            'Optional: Write generated HTML to file at this path.',
        },
      },
      required: ['page_title'],
    },
  },
];

// ---------------------------------------------------------------------------
// Server setup
// ---------------------------------------------------------------------------

const server = new Server(
  {
    name: 'santa.ai',
    version: '1.0.0',
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

// List tools handler
server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: TOOLS,
}));

// Call tool handler
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    switch (name) {
      case 'upload_html_to_confluence': {
        const result = await uploadHtmlToConfluence(args);
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(result, null, 2),
            },
          ],
        };
      }

      case 'upload_html_file_to_confluence': {
        const result = await uploadHtmlFileToConfluence(args);
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(result, null, 2),
            },
          ],
        };
      }

      case 'apply_styleguide_to_html': {
        const result = await applyStylguideToHtml(args);
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(result, null, 2),
            },
          ],
        };
      }

      case 'create_html_from_styleguide': {
        const result = await createHtmlFromStyleguide(args);
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(result, null, 2),
            },
          ],
        };
      }

      default:
        throw new McpError(ErrorCode.MethodNotFound, `Unknown tool: ${name}`);
    }
  } catch (error) {
    // Surface errors as MCP tool errors so the client can display them
    if (error instanceof McpError) throw error;

    return {
      content: [
        {
          type: 'text',
          text: `Error: ${error.message}`,
        },
      ],
      isError: true,
    };
  }
});

// ---------------------------------------------------------------------------
// Start the server over stdio
// ---------------------------------------------------------------------------

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  // MCP servers communicate over stdio – do NOT log to stdout after connecting
  process.stderr.write('santa.ai MCP server running on stdio\n');
}

main().catch((error) => {
  process.stderr.write(`Fatal error: ${error.message}\n`);
  process.exit(1);
});
