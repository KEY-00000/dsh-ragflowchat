/**
 * dsh-ragflowchat — host half.
 *
 * Owns the RAGFlow REST client, the direct Ollama client, cloud model calls
 * through the DSH model layer, the prompt assembly, and the conversation
 * history document. The browser half only renders and calls these routes.
 */
import { Config, current } from './lib/config.js'
import { createHandlers } from './lib/routes.js'

export const name = 'dsh-ragflowchat'
export const inject = ['webServer', 'credentials', 'settings']

export { Config }

export function apply(ctx, config) {
  // The plugin ships its own settings page, so DSH must not generate one.
  ctx.effect(
    () => ctx.settings.configure({ auto: false }, ctx.fiber),
    'ragflowchat: settings page policy',
  )

  const route = createHandlers(ctx, config)
  ctx.effect(
    () => ctx.webServer.register({
      kind: 'prefix',
      path: '/ragflowchat',
      handler: (req, res) => { void route(req, res) },
    }),
    'ragflowchat: routes',
  )

  // One startup line makes a broken configuration obvious in the host log.
  ctx.effect(() => {
    const cfg = current(config)
    ctx.logger?.info?.('ragflowchat ready: %s datasets, model %s', cfg.datasetIds.length, cfg.modelRoute || 'auto')
  }, 'ragflowchat: startup note')
}
