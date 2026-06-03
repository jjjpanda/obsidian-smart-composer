import { migrateFrom16To17 } from './16_to_17'

describe('Migration from v16 to v17', () => {
  it('should increment version to 17', () => {
    const oldSettings = { version: 16 }
    const result = migrateFrom16To17(oldSettings)
    expect(result.version).toBe(17)
  })

  it('should preserve existing settings', () => {
    const oldSettings = {
      version: 16,
      chatOptions: { includeCurrentFileContent: true, enableTools: false },
    }
    const result = migrateFrom16To17(oldSettings)
    expect(result.chatOptions).toEqual(oldSettings.chatOptions)
  })

  it('should add type: stdio to existing MCP server params', () => {
    const oldSettings = {
      version: 16,
      mcp: {
        servers: [
          {
            id: 'github',
            parameters: { command: 'npx', args: ['-y', '@modelcontextprotocol/server-github'] },
            enabled: true,
            toolOptions: {},
          },
        ],
      },
    }
    const result = migrateFrom16To17(oldSettings) as { mcp: { servers: { parameters: unknown }[] } }
    expect(result.mcp.servers[0].parameters).toEqual({
      type: 'stdio',
      command: 'npx',
      args: ['-y', '@modelcontextprotocol/server-github'],
    })
  })

  it('should not modify MCP server params that already have a type field', () => {
    const oldSettings = {
      version: 16,
      mcp: {
        servers: [
          {
            id: 'theta',
            parameters: { type: 'sse', url: 'http://127.0.0.1:25503/mcp/sse' },
            enabled: true,
            toolOptions: {},
          },
        ],
      },
    }
    const result = migrateFrom16To17(oldSettings) as { mcp: { servers: { parameters: unknown }[] } }
    expect(result.mcp.servers[0].parameters).toEqual({
      type: 'sse',
      url: 'http://127.0.0.1:25503/mcp/sse',
    })
  })
})
