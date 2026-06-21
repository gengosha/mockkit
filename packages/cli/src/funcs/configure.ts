import { confirm, input } from '@inquirer/prompts'
import { deleteApiKey, readCurrentApiKey, saveApiKey } from '../utils/api-key.js'

interface ConfigureOptions {
  clear?: boolean
}

export async function configure(options: ConfigureOptions): Promise<void> {
  if (options.clear) {
    const shouldDelete = await confirm({
      message: 'Do you want to delete the API Key?',
      default: false,
    })
    if (shouldDelete) {
      deleteApiKey()
    }
    return
  }

  const currentApiKey = readCurrentApiKey()
  const nextApiKey = await input({
    message: 'MockKit API Key:',
    default: currentApiKey ?? '',
    required: false,
    validate(value: string) {
      if (value.length === 0) {
        return true
      }
      if (value.startsWith('mk_apikey_')) {
        return true
      }
      return 'The API Key must start with mk_apikey_ (e.g. mk_apikey_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx)'
    },
  })

  saveApiKey(nextApiKey)
}
