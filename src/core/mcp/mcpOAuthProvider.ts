import { Notice } from 'obsidian'

import { McpCallbackServer } from './mcpCallbackServer'

// Loosely typed to avoid importing from SDK deep paths (incompatible with moduleResolution: node).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type McpOAuthData = Record<string, any>

type OAuthClientMetadata = {
  client_name?: string
  redirect_uris: string[]
  grant_types?: string[]
  response_types?: string[]
  token_endpoint_auth_method?: string
}

export class McpOAuthProvider {
  private _codeVerifier?: string
  private _state?: string
  public pendingCode: Promise<string> | null = null

  constructor(
    private readonly serverId: string,
    private readonly callbackServer: McpCallbackServer,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    private data: McpOAuthData,
    private readonly onDataChange: (data: McpOAuthData) => Promise<void>,
  ) {}

  get redirectUrl(): string {
    return this.callbackServer.callbackUrl
  }

  state(): string {
    if (!this._state) {
      this._state = crypto.randomUUID().replace(/-/g, '')
    }
    return this._state
  }

  get clientMetadata(): OAuthClientMetadata {
    return {
      client_name: `Smart Composer - ${this.serverId}`,
      redirect_uris: [this.callbackServer.callbackUrl],
      grant_types: ['authorization_code', 'refresh_token'],
      response_types: ['code'],
      token_endpoint_auth_method: 'none',
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  clientInformation(): any {
    return this.data.clientInfo
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  async saveClientInformation(info: any): Promise<void> {
    this.data = { ...this.data, clientInfo: info }
    await this.onDataChange(this.data)
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  tokens(): any {
    return this.data.tokens
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  async saveTokens(tokens: any): Promise<void> {
    this.data = { ...this.data, tokens }
    await this.onDataChange(this.data)
  }

  async redirectToAuthorization(authorizationUrl: URL): Promise<void> {
    console.log('[MCP OAuth] opening authorization URL:', authorizationUrl.toString())
    console.log('[MCP OAuth] callback URL:', this.callbackServer.callbackUrl)
    this.pendingCode = this.callbackServer.waitForCode()
    new Notice(
      `MCP OAuth: Complete authentication for "${this.serverId}" in your browser (5 min timeout)`,
      8000,
    )
    try {
      const electron = (
        window as Window & {
          require?: (m: string) => {
            shell: { openExternal: (url: string) => void }
          }
        }
      ).require?.('electron')
      electron?.shell.openExternal(authorizationUrl.toString())
    } catch {
      window.open(authorizationUrl.toString())
    }
  }

  saveCodeVerifier(codeVerifier: string): void {
    this._codeVerifier = codeVerifier
  }

  codeVerifier(): string {
    if (!this._codeVerifier) throw new Error('No code verifier saved')
    return this._codeVerifier
  }

  async invalidateCredentials(
    scope: 'all' | 'client' | 'tokens' | 'verifier',
  ): Promise<void> {
    if (scope === 'verifier') {
      this._codeVerifier = undefined
      return
    }
    if (scope === 'all') {
      this.data = {}
    } else if (scope === 'client') {
      this.data = { ...this.data, clientInfo: undefined }
    } else if (scope === 'tokens') {
      this.data = { ...this.data, tokens: undefined }
    }
    await this.onDataChange(this.data)
  }
}
