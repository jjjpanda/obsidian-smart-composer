import { SettingMigration } from '../setting.types'

export const migrateFrom16To17: SettingMigration['migrate'] = (data) => {
  const mcp = data.mcp as Record<string, unknown> | undefined
  const servers = mcp?.servers

  if (!Array.isArray(servers)) {
    return { ...data, version: 17 }
  }

  return {
    ...data,
    version: 17,
    mcp: {
      ...mcp,
      servers: servers.map((server: Record<string, unknown>) => {
        const params = server.parameters as Record<string, unknown> | undefined
        if (params && !('type' in params)) {
          return { ...server, parameters: { type: 'stdio', ...params } }
        }
        return server
      }),
    },
  }
}
