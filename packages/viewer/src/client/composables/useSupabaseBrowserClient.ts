import { createBrowserClient } from '@supabase/ssr'
import type { SupabaseClient } from '@supabase/supabase-js'

type SupabaseBrowserClientConfig = {
  url: string
  anonKey: string
}

let cachedConfig: SupabaseBrowserClientConfig | null = null
let cachedClient: SupabaseClient | null = null
let clientInitPromise: Promise<SupabaseClient | null> | null = null

export async function resolveSupabaseBrowserClientConfig(): Promise<SupabaseBrowserClientConfig | null> {
  if (cachedConfig) {
    return cachedConfig
  }

  const response = await fetch('/~supabase-browser-config')
  if (!response.ok) {
    return null
  }

  const json = (await response.json()) as { url?: unknown; anonKey?: unknown }
  if (typeof json.url !== 'string' || typeof json.anonKey !== 'string' || !json.url || !json.anonKey) {
    return null
  }

  cachedConfig = { url: json.url, anonKey: json.anonKey }
  return cachedConfig
}

export async function getSupabaseBrowserClient(): Promise<SupabaseClient | null> {
  if (cachedClient) {
    return cachedClient
  }
  if (clientInitPromise) {
    return clientInitPromise
  }

  clientInitPromise = (async () => {
    const config = await resolveSupabaseBrowserClientConfig()
    if (!config) {
      return null
    }

    const client = createBrowserClient(config.url, config.anonKey)
    cachedClient = client
    return client
  })()

  try {
    return await clientInitPromise
  } finally {
    if (!cachedClient) {
      clientInitPromise = null
    }
  }
}
