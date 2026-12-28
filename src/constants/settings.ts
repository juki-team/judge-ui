export const JUKI_INTERNAL_API_KEY = process.env.JUKI_INTERNAL_API_KEY || '';

// MCP server of JUKI (juki-service/apps/mcp, on Dokploy): Claude Desktop, Claude Code... connect to it
export const JUKI_MCP_BASE_URL = 'https://mcp.juki.app';

// one MCP server per organization: its users sign in (OAuth) on the platform of their organization
export const getJukiMcpUrl = (organizationKey: string) => `${JUKI_MCP_BASE_URL}/o/${encodeURIComponent(organizationKey)}/mcp`;
