import * as http from 'http'
import * as https from 'https'

type FetchLike = (url: string | URL, init?: RequestInit) => Promise<Response>

/**
 * fetch() backed by Node's http/https modules to bypass Chromium's CORS
 * enforcement in Obsidian's renderer. Supports streaming response bodies,
 * which the MCP SSE / StreamableHTTP transports require.
 */
export const nodeFetch: FetchLike = (url, init) => {
  return new Promise<Response>((resolve, reject) => {
    const target = new URL(url.toString())
    const mod = target.protocol === 'https:' ? https : http

    const headers: Record<string, string> = {}
    new Headers(init?.headers).forEach((value, key) => {
      headers[key] = value
    })

    let bodyBuffer: Buffer | null = null
    const body = init?.body
    if (body != null) {
      bodyBuffer =
        typeof body === 'string'
          ? Buffer.from(body)
          : body instanceof Uint8Array
            ? Buffer.from(body)
            : Buffer.from(String(body))
      headers['content-length'] = String(bodyBuffer.byteLength)
    }

    const req = mod.request(
      target,
      { method: init?.method ?? 'GET', headers },
      (res) => {
        const responseHeaders = new Headers()
        for (const [key, value] of Object.entries(res.headers)) {
          if (Array.isArray(value)) {
            value.forEach((v) => responseHeaders.append(key, v))
          } else if (value != null) {
            responseHeaders.set(key, value)
          }
        }
        const status = res.statusCode ?? 200
        const nullBody = status === 204 || status === 205 || status === 304
        const responseBody = nullBody
          ? null
          : new ReadableStream<Uint8Array>({
              start(controller) {
                res.on('data', (chunk: Buffer) =>
                  controller.enqueue(new Uint8Array(chunk)),
                )
                res.on('end', () => controller.close())
                res.on('error', (err) => controller.error(err))
              },
              cancel() {
                res.destroy()
              },
            })
        resolve(
          new Response(responseBody, {
            status,
            statusText: res.statusMessage,
            headers: responseHeaders,
          }),
        )
      },
    )

    req.on('error', reject)

    if (init?.signal) {
      const signal = init.signal
      if (signal.aborted) {
        req.destroy()
      } else {
        signal.addEventListener('abort', () => req.destroy())
      }
    }

    if (bodyBuffer) req.write(bodyBuffer)
    req.end()
  })
}
