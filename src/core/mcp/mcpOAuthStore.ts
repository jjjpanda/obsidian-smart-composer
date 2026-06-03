import { App, normalizePath } from 'obsidian'

import { McpOAuthData } from './mcpOAuthProvider'

/**
 * Persists MCP OAuth credentials (client info + tokens) in a hidden file
 * alongside the plugin's data.json, keeping secrets out of the main settings.
 */
export class McpOAuthStore {
  private readonly path: string

  constructor(
    private readonly app: App,
    pluginDir: string,
  ) {
    this.path = normalizePath(`${pluginDir}/.mcp-oauth.json`)
  }

  private async loadAll(): Promise<Record<string, McpOAuthData>> {
    try {
      if (!(await this.app.vault.adapter.exists(this.path))) return {}
      return JSON.parse(await this.app.vault.adapter.read(this.path))
    } catch {
      return {}
    }
  }

  async get(serverId: string): Promise<McpOAuthData> {
    return (await this.loadAll())[serverId] ?? {}
  }

  async set(serverId: string, data: McpOAuthData): Promise<void> {
    const all = await this.loadAll()
    all[serverId] = data
    await this.app.vault.adapter.write(
      this.path,
      JSON.stringify(all, null, 2),
    )
  }
}
