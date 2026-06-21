#!/usr/bin/env sh
set -eu

cd ./sandbox

for path in ./* ./.[!.]* ./..?*; do
  [ -e "$path" ] || continue
  [ "$(basename "$path")" = ".keep" ] || rm -rf -- "$path"
done
