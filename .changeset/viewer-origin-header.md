---
'@mockkit/viewer': patch
---

When proxying to the development server, send the viewer's own origin in the `X-MockKit-Origin` header, and pass the Referer of pages of the site (moved to the upstream origin) instead of always the requested URL. This lets frameworks that build absolute URLs from the request, such as Laravel with `mockkit/laravel`, keep links and redirects inside the viewer.
