import { createI18n } from 'vue-i18n'
import { en, ja } from './locales/index'

type Locale = 'ja' | 'en'

const messages = {
  ja,
  en,
} as const

function resolveLocale(): Locale {
  if (typeof navigator === 'undefined') {
    return 'ja'
  }
  return navigator.language.toLowerCase().startsWith('ja') ? 'ja' : 'en'
}

export const i18n = createI18n({
  legacy: false,
  locale: resolveLocale(),
  fallbackLocale: 'en',
  messages,
})
