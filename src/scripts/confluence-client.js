const axios = require('axios');
const FormData = require('form-data');

/**
 * Confluence REST API Client
 * Handles authentication and all API operations
 */

class ConfluenceClient {
    constructor(config) {
        // Validate configuration
        if (!config?.confluence?.baseUrl || !config.confluence.baseUrl.trim()) {
            throw new Error('Confluence baseUrl is not configured. Please set CONFLUENCE_BASE_URL environment variable or add baseUrl to .confluencerc.json');
        }
        if (!config?.confluence?.spaceKey || !config.confluence.spaceKey.trim()) {
            throw new Error('Confluence spaceKey is not configured. Please set CONFLUENCE_SPACE_KEY environment variable or add spaceKey to .confluencerc.json');
        }
        if (!config?.confluence?.personalAccessToken || config.confluence.personalAccessToken.trim() === '' || config.confluence.personalAccessToken.startsWith('${')) {
            throw new Error('Confluence Personal Access Token is not configured. Please set CONFLUENCE_PAT environment variable.');
        }

        this.baseUrl = config.confluence.baseUrl.replace(/\/+$/, ''); // Remove trailing slashes
        this.spaceKey = config.confluence.spaceKey;
        this.pat = config.confluence.personalAccessToken;

        // Setup axios instance with auth headers
        this.client = axios.create({
            baseURL: this.baseUrl,
            headers: {
                'Authorization': `Bearer ${this.pat}`,
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            },
            timeout: 30000 // 30 seconds
        });

        this.retryAttempts = config.upload?.retryAttempts || 3;
        this.retryDelay = config.upload?.retryDelay || 2000;
    }

    /**
     * Test API connectivity
     * @returns {Promise<boolean>} True if connection successful
     */
    async testConnection() {
        try {
            const response = await this.client.get('/rest/api/space/' + this.spaceKey);
            return response.status === 200;
        } catch (error) {
            if (error.response?.status === 401) {
                throw new Error('Authentication failed. Please check your Personal Access Token.');
            }
            if (error.response?.status === 404) {
                throw new Error(`Space "${this.spaceKey}" not found. Please check your space key.`);
            }
            throw new Error(`Connection test failed: ${error.message}`);
        }
    }

    /**
     * Find page by title in space, optionally scoped to a parent
     * @param {string} title - Page title
     * @param {string|null} parentId - Optional parent page ID to scope the search
     * @returns {Promise<object|null>} Page object or null if not found
     */
    async findPageByTitle(title, parentId = null) {
        console.log(`  🔍 Searching for page: "${title}"${parentId ? ` (under parent ${parentId})` : ''}`);
        try {
            const response = await this.client.get('/rest/api/content', {
                params: {
                    spaceKey: this.spaceKey,
                    title: title,
                    expand: 'version,ancestors'
                }
            });

            if (response.data.results && response.data.results.length > 0) {
                // If parentId is specified, filter results to only pages under that parent
                if (parentId) {
                    const filteredResults = response.data.results.filter(page => {
                        // Check if the page is a direct child of the specified parent
                        const ancestors = page.ancestors || [];
                        // The last ancestor (most immediate parent) should match parentId
                        if (ancestors.length > 0) {
                            const immediateParent = ancestors[ancestors.length - 1];
                            return immediateParent.id === parentId;
                        }
                        // If no ancestors, the page is at root level, so parentId should be root
                        return false;
                    });

                    if (filteredResults.length > 0) {
                        console.log(`  ✓ Found existing page under parent (ID: ${filteredResults[0].id})`);
                        return filteredResults[0];
                    } else {
                        // Page exists but not under the specified parent
                        // Return it with a flag indicating it needs to be moved
                        if (response.data.results.length > 0) {
                            const existingPage = response.data.results[0];
                            existingPage._needsMove = true;
                            existingPage._targetParentId = parentId;
                            console.log(`  ℹ Page "${title}" exists but in wrong location (ID: ${existingPage.id}) - will move`);
                            return existingPage;
                        }
                        return null;
                    }
                } else {
                    // No parent filter - return first result (original behavior)
                console.log(`  ✓ Found existing page (ID: ${response.data.results[0].id})`);
                return response.data.results[0];
                }
            }

            console.log(`  ℹ Page not found - will create new`);
            return null;
        } catch (error) {
            console.error(`  ✗ Error finding page "${title}":`, error.message);
            return null;
        }
    }

    /**
     * Create new page
     * @param {string} title - Page title
     * @param {string} content - Page content in Storage Format
     * @param {string|null} parentId - Parent page ID (optional)
     * @returns {Promise<object>} Created page object
     */
    async createPage(title, content, parentId = null) {
        const pageData = {
            type: 'page',
            title: title,
            space: { key: this.spaceKey },
            body: {
                storage: {
                    value: content,
                    representation: 'storage'
                }
            }
        };

        // Add parent if specified
        if (parentId) {
            pageData.ancestors = [{ id: parentId }];
        }

        console.log(`  📝 Creating page: "${title}" (parent: ${parentId || 'root'})`);

        try {
            const response = await this.retryRequest(() =>
                this.client.post('/rest/api/content', pageData)
            );

            console.log(`  ✓ Created page ID: ${response.data.id}`);
            return response.data;
        } catch (error) {
            this.logDetailedError('create page', title, error);
            throw new Error(`Failed to create page "${title}": ${error.message}`);
        }
    }

    /**
     * Move page to a new parent
     * @param {string} pageId - Page ID to move
     * @param {string} newParentId - New parent page ID
     * @param {number} currentVersion - Current version number
     * @returns {Promise<object>} Updated page object
     */
    async movePage(pageId, newParentId, currentVersion) {
        // Get current page to preserve title and content
        const currentPage = await this.getPage(pageId);
        
        const pageData = {
            version: { number: currentVersion + 1 },
            title: currentPage.title,
            type: 'page',
            ancestors: [{ id: newParentId }],
            body: currentPage.body
        };

        console.log(`  🔄 Moving page "${currentPage.title}" (ID: ${pageId}) to new parent ${newParentId}`);

        try {
            const response = await this.retryRequest(() =>
                this.client.put(`/rest/api/content/${pageId}`, pageData)
            );

            console.log(`  ✓ Moved page successfully (v${currentVersion} → v${currentVersion + 1})`);
            return response.data;
        } catch (error) {
            this.logDetailedError('move page', currentPage.title, error);
            throw new Error(`Failed to move page "${currentPage.title}": ${error.message}`);
        }
    }

    /**
     * Get page by ID
     * @param {string} pageId - Page ID
     * @returns {Promise<object>} Page object
     */
    async getPage(pageId) {
        try {
            const response = await this.retryRequest(() =>
                this.client.get(`/rest/api/content/${pageId}`, {
                    params: {
                        expand: 'body.storage,version,ancestors'
                    }
                })
            );
            return response.data;
        } catch (error) {
            this.logDetailedError('get page', pageId, error);
            throw new Error(`Failed to get page ${pageId}: ${error.message}`);
        }
    }

    /**
     * Update existing page
     * @param {string} pageId - Page ID
     * @param {string} title - Page title
     * @param {string} content - Page content in Storage Format
     * @param {number} currentVersion - Current version number
     * @returns {Promise<object>} Updated page object
     */
    async updatePage(pageId, title, content, currentVersion) {
        const pageData = {
            version: { number: currentVersion + 1 },
            title: title,
            type: 'page',
            body: {
                storage: {
                    value: content,
                    representation: 'storage'
                }
            }
        };

        console.log(`  📝 Updating page: "${title}" (ID: ${pageId}, v${currentVersion} → v${currentVersion + 1})`);

        try {
            const response = await this.retryRequest(() =>
                this.client.put(`/rest/api/content/${pageId}`, pageData)
            );

            console.log(`  ✓ Updated successfully`);
            return response.data;
        } catch (error) {
            this.logDetailedError('update page', title, error);
            throw new Error(`Failed to update page "${title}": ${error.message}`);
        }
    }

    /**
     * Upload attachment to page
     * @param {string} pageId - Page ID
     * @param {string} filename - Attachment filename
     * @param {Buffer} buffer - File buffer
     * @returns {Promise<object>} Attachment object
     */
    async uploadAttachment(pageId, filename, buffer) {
        try {
            // Check if attachment already exists
            const existing = await this.findExistingAttachment(pageId, filename);

            const formData = new FormData();
            formData.append('file', buffer, filename);

            if (existing) {
                formData.append('minorEdit', 'true');
            }

            const endpoint = existing
                ? `/rest/api/content/${pageId}/child/attachment/${existing.id}/data`
                : `/rest/api/content/${pageId}/child/attachment`;

            const response = await this.retryRequest(() =>
                this.client({
                    method: existing ? 'post' : 'post',
                    url: endpoint,
                    data: formData,
                    headers: {
                        ...formData.getHeaders(),
                        'X-Atlassian-Token': 'nocheck',
                        'Authorization': `Bearer ${this.pat}`
                    }
                })
            );

            return response.data;
        } catch (error) {
            throw new Error(`Failed to upload attachment "${filename}": ${error.message}`);
        }
    }

    /**
     * Find existing attachment by filename
     * @param {string} pageId - Page ID
     * @param {string} filename - Attachment filename
     * @returns {Promise<object|null>} Attachment object or null
     */
    async findExistingAttachment(pageId, filename) {
        try {
            const response = await this.client.get(`/rest/api/content/${pageId}/child/attachment`, {
                params: {
                    filename: filename
                }
            });

            if (response.data.results && response.data.results.length > 0) {
                return response.data.results[0];
            }

            return null;
        } catch (error) {
            // Not found is not an error
            return null;
        }
    }

    /**
     * Retry request with exponential backoff
     * @param {Function} requestFn - Function that returns a promise
     * @returns {Promise} Request result
     */
    async retryRequest(requestFn) {
        let lastError;

        for (let attempt = 1; attempt <= this.retryAttempts; attempt++) {
            try {
                return await requestFn();
            } catch (error) {
                lastError = error;

                // Don't retry on auth errors
                if (error.response?.status === 401 || error.response?.status === 403) {
                    throw error;
                }

                // Retry on rate limit (429) and server errors (5xx)
                if (error.response?.status === 429 || error.response?.status >= 500) {
                    if (attempt < this.retryAttempts) {
                        const delay = this.retryDelay * Math.pow(2, attempt - 1);
                        console.log(`  ⏳ Rate limited or server error, retrying in ${delay}ms... (attempt ${attempt}/${this.retryAttempts})`);
                        await this.sleep(delay);
                        continue;
                    }
                }

                // For other errors, don't retry
                throw error;
            }
        }

        throw lastError;
    }

    /**
     * Sleep for specified milliseconds
     * @param {number} ms - Milliseconds to sleep
     * @returns {Promise}
     */
    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    /**
     * Get page by ID
     * @param {string} pageId - Page ID
     * @returns {Promise<object>} Page object
     */
    async getPage(pageId) {
        try {
            const response = await this.client.get(`/rest/api/content/${pageId}`, {
                params: {
                    expand: 'version,ancestors'
                }
            });
            return response.data;
        } catch (error) {
            throw new Error(`Failed to get page ${pageId}: ${error.message}`);
        }
    }

    /**
     * Get space information
     * @returns {Promise<object>} Space object
     */
    async getSpace() {
        try {
            const response = await this.client.get(`/rest/api/space/${this.spaceKey}`);
            return response.data;
        } catch (error) {
            throw new Error(`Failed to get space ${this.spaceKey}: ${error.message}`);
        }
    }

    /**
     * Log detailed error information for debugging
     * @param {string} operation - Operation being performed
     * @param {string} identifier - Page title or ID
     * @param {Error} error - Error object
     */
    /**
     * Resolve the space key and title for a page by its ID, without requiring a full config.
     * Useful for deriving the space key from a parent page ID.
     * @param {string} baseUrl - Confluence base URL
     * @param {string} pat - Personal Access Token
     * @param {string} pageId - Confluence page ID
     * @returns {Promise<{spaceKey: string, title: string}>}
     */
    static async resolvePageSpaceKey(baseUrl, pat, pageId) {
        const cleanBase = baseUrl.replace(/\/+$/, '');
        const response = await axios.get(`${cleanBase}/rest/api/content/${pageId}`, {
            headers: {
                'Authorization': `Bearer ${pat}`,
                'Accept': 'application/json',
            },
            params: { expand: 'space' },
            timeout: 15000,
        });
        const spaceKey = response.data?.space?.key;
        if (!spaceKey) {
            throw new Error(`Could not determine space key from parent page ID "${pageId}".`);
        }
        return { spaceKey, title: response.data.title };
    }

    logDetailedError(operation, identifier, error) {
        console.error(`\n❌ Error during ${operation} for "${identifier}":`);
        console.error(`   Status: ${error.response?.status || 'N/A'}`);
        console.error(`   Message: ${error.message}`);

        if (error.response?.data) {
            console.error(`   Response data:`, JSON.stringify(error.response.data, null, 2));
        }

        if (error.response?.status === 400) {
            console.error(`\n   💡 400 Bad Request - Common causes:`);
            console.error(`      - Invalid HTML/Storage Format in content`);
            console.error(`      - Malformed XML in content`);
            console.error(`      - Invalid macro syntax`);
            console.error(`      - Content contains <style>, <script>, or <head> tags`);
            console.error(`      - Content size too large`);
        }
    }
}

module.exports = ConfluenceClient;
