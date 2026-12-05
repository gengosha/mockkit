import { describe, expect, it } from 'vitest'
import { buildObjectKeyCandidates } from '../../src/lib/object-key'

const prefix = 'organizations/org/sites/site/versions/1/'

describe('buildObjectKeyCandidates', () => {
  it('resolves the root path to index.html', () => {
    expect(buildObjectKeyCandidates(prefix, '/')).toEqual([`${prefix}index.html`])
  })

  it('resolves a path with a trailing slash to index.html in that directory', () => {
    expect(buildObjectKeyCandidates(prefix, '/about/')).toEqual([`${prefix}about/index.html`])
  })

  it('resolves a path with an extension to that file only', () => {
    expect(buildObjectKeyCandidates(prefix, '/build/assets/app.js')).toEqual([`${prefix}build/assets/app.js`])
  })

  it('falls back to index.html and .html for an extensionless path', () => {
    expect(buildObjectKeyCandidates(prefix, '/about')).toEqual([
      `${prefix}about`,
      `${prefix}about/index.html`,
      `${prefix}about.html`,
    ])
  })

  it('falls back for nested extensionless paths', () => {
    expect(buildObjectKeyCandidates(prefix, '/users/1')).toEqual([
      `${prefix}users/1`,
      `${prefix}users/1/index.html`,
      `${prefix}users/1.html`,
    ])
  })

  it('only looks at the last segment for an extension', () => {
    expect(buildObjectKeyCandidates(prefix, '/v1.2/about')).toEqual([
      `${prefix}v1.2/about`,
      `${prefix}v1.2/about/index.html`,
      `${prefix}v1.2/about.html`,
    ])
  })

  it('treats a leading dot as part of the name', () => {
    expect(buildObjectKeyCandidates(prefix, '/.well-known')).toEqual([
      `${prefix}.well-known`,
      `${prefix}.well-known/index.html`,
      `${prefix}.well-known.html`,
    ])
  })

  it('strips repeated leading slashes', () => {
    expect(buildObjectKeyCandidates(prefix, '//about')).toEqual([
      `${prefix}about`,
      `${prefix}about/index.html`,
      `${prefix}about.html`,
    ])
  })
})
