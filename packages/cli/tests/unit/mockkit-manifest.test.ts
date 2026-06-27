import { describe, expect, it } from 'vitest'
import type { MockkitJson } from '../../src/types/mockkit-json.js'
import { convertToManifest } from '../../src/utils/mockkit-manifest.js'

describe('convertToManifest', () => {
  it('converts to manifest format without build settings', () => {
    const mockkitJson: MockkitJson = {
      name: 'fixture-site',
      sitemap: [{ type: 'page', name: 'Top', path: '/' }],
      settings: { path: { normalizeTrailingSlash: 'preserve' } },
      build: {
        engine: 'manual',
        distDir: './dist',
        publicDir: './public',
        devPort: 3000,
        devCommand: 'npm run dev',
        generateCommand: 'npm run generate',
      },
    }

    expect(convertToManifest(mockkitJson)).toEqual({
      name: 'fixture-site',
      sitemap: [{ type: 'page', name: 'Top', path: '/' }],
      settings: { path: { normalizeTrailingSlash: 'preserve' } },
    })
  })
})
