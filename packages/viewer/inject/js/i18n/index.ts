import rosetta from 'rosetta'
import { enLocaleMessages } from './locales/en'
import { jaLocaleMessages } from './locales/ja'

type SupportedLocale = 'en' | 'ja'
type TranslateParams = Record<string, string | number>
type LocaleChangeListener = (locale: SupportedLocale) => void

const i18n = rosetta()
const localeListeners = new Set<LocaleChangeListener>()

i18n.set('en', enLocaleMessages)
i18n.set('ja', jaLocaleMessages)

let activeLocale: SupportedLocale = 'en'
i18n.locale(activeLocale)

export function t(key: string, params?: TranslateParams): string {
  const translated = i18n.t(key, params)
  if (typeof translated === 'string') {
    return translated
  }
  return String(translated ?? key)
}

export function setLocale(locale: string): SupportedLocale {
  const nextLocale = normalizeLocale(locale)
  i18n.locale(nextLocale)
  document.documentElement.setAttribute('lang', nextLocale)
  if (activeLocale === nextLocale) {
    return activeLocale
  }

  activeLocale = nextLocale
  localeListeners.forEach(listener => listener(nextLocale))
  return activeLocale
}

export function resolveLocaleFromBrowser(): SupportedLocale {
  const candidates = [...(navigator.languages ?? []), navigator.language]
  for (const candidate of candidates) {
    if (typeof candidate !== 'string') {
      continue
    }
    const normalized = normalizeLocale(candidate)
    if (normalized) {
      return normalized
    }
  }
  return 'en'
}

export function getLocale(): SupportedLocale {
  return activeLocale
}

export function onLocaleChange(listener: LocaleChangeListener): () => void {
  localeListeners.add(listener)
  return () => {
    localeListeners.delete(listener)
  }
}

export function normalizeLocale(locale: string): SupportedLocale {
  const normalized = locale.trim().toLowerCase()
  if (normalized.startsWith('ja')) {
    return 'ja'
  }
  return 'en'
}
