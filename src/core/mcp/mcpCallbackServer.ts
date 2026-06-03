import * as http from 'http'

export class McpCallbackServer {
  private server: http.Server | null = null
  private port: number | null = null
  private pendingResolve: ((code: string) => void) | null = null
  private pendingReject: ((err: Error) => void) | null = null

  get callbackUrl(): string {
    if (!this.port) throw new Error('Callback server not started')
    return `http://localhost:${this.port}/`
  }

  async ensureStarted(): Promise<void> {
    if (this.server) return
    await new Promise<void>((resolve, reject) => {
      const server = http.createServer((req, res) => {
        const base = `http://localhost:${this.port}`
        const reqUrl = new URL(req.url ?? '/', base)
        const code = reqUrl.searchParams.get('code')
        const error = reqUrl.searchParams.get('error')

        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
        res.end(
          '<html><body><h2>Authentication complete. You can close this tab.</h2></body></html>',
        )

        if (code && this.pendingResolve) {
          const cb = this.pendingResolve
          this.pendingResolve = null
          this.pendingReject = null
          cb(code)
        } else if (error && this.pendingReject) {
          const cb = this.pendingReject
          this.pendingResolve = null
          this.pendingReject = null
          cb(new Error(`OAuth error: ${error}`))
        }
      })
      server.on('error', reject)
      // Port 0 = OS assigns a free port
      server.listen(0, '127.0.0.1', () => {
        const addr = server.address()
        this.port = typeof addr === 'object' && addr ? addr.port : null
        this.server = server
        resolve()
      })
    })
  }

  waitForCode(timeoutMs = 5 * 60 * 1000): Promise<string> {
    return new Promise<string>((resolve, reject) => {
      this.pendingResolve = resolve
      this.pendingReject = reject
      setTimeout(() => {
        if (this.pendingReject === reject) {
          this.pendingResolve = null
          this.pendingReject = null
          reject(new Error('OAuth callback timed out — browser redirect never received'))
        }
      }, timeoutMs)
    })
  }

  stop(): void {
    if (this.pendingReject) {
      const cb = this.pendingReject
      this.pendingResolve = null
      this.pendingReject = null
      cb(new Error('Callback server stopped'))
    }
    this.server?.close()
    this.server = null
    this.port = null
  }
}
