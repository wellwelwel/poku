#!/bin/bash

set -e

echo '◯ prebuild'
rm -rf lib ci coverage .temp test-tests
echo '◉ prebuild'

echo '◯ build'
concurrently \
  -n "types,ci,lib" \
  "tsc --noEmit" \
  "cd test && tsc" \
  "node --import=tsx tools/build.ts"
echo '◉ build'

echo '◯ postbuild'
printf '{\n  "type": "module"\n}\n' > ci/package.json
mkdir -p ci/lib/modules
cp lib/modules/*.cjs ci/lib/modules/
sed -i.bak 's#\./snapshot-assertion\.ts#../../lib/modules/snapshot-assertion.cjs#' ci/src/services/snapshot-loader.js
rm ci/src/services/snapshot-loader.js.bak
(cd test && find __fixtures__ -name package.json -print0 | while IFS= read -r -d '' f; do mkdir -p "../ci/test/$(dirname "$f")" && cp "$f" "../ci/test/$f"; done)
chmod +x lib/bin/index.js
echo '◉ postbuild'
