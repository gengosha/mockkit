---
'@mockkit/viewer': patch
---

Serve `path/index.html` or `path.html` for extensionless paths of published sites when `path` itself does not exist, so that multi-page sites (such as Laravel exports) work without trailing slashes in links.
