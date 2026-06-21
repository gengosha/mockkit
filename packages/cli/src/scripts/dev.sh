#!/usr/bin/env sh
set -eu

pnpm build

mkdir -p ./sandbox
cd ./sandbox

node ../dist/index.js "$@"
