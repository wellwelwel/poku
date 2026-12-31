#!/bin/bash

SHORT_SHA=$(git rev-parse --short HEAD)
MODE=${1:-all}

BIN_POKU="node ./node_modules/poku/lib/bin/index.js"
BIN_JEST="node --experimental-vm-modules ./node_modules/jest/bin/jest.js"
BIN_VITEST="node ./node_modules/vitest/vitest.mjs run"
BIN_NODE="node --test"
BIN_BUN="bun test --parallel --isolate"
BIN_POKU_BUN="bun --bun ./node_modules/poku/lib/bin/index.js"
BIN_DENO="deno test"
BIN_POKU_DENO="deno run --allow-all ./node_modules/poku/lib/bin/index.js"

BIN_POKU_NOISO="$BIN_POKU --isolation=none"
BIN_JEST_NOISO="$BIN_JEST --runInBand"
BIN_VITEST_NOISO="$BIN_VITEST --no-isolate"
BIN_NODE_NOISO="$BIN_NODE --test-isolation=none"
BIN_BUN_NOISO="bun test"
BIN_POKU_BUN_NOISO="$BIN_POKU_BUN --isolation=none"
BIN_POKU_DENO_NOISO="$BIN_POKU_DENO --isolation=none"

BIN_POKU_UPDATE="$BIN_POKU --updateSnapshot"
BIN_JEST_UPDATE="$BIN_JEST --updateSnapshot"
BIN_VITEST_UPDATE="$BIN_VITEST --update=all"
BIN_NODE_UPDATE="$BIN_NODE --test-update-snapshots"
BIN_BUN_UPDATE="$BIN_BUN --update-snapshots"
BIN_DENO_UPDATE="$BIN_DENO --update-snapshots"

if [ "$MODE" = "all" ]; then
  rm -rf results
fi

for category in execution no-isolation assertions snapshots nesting; do
  if [ "$MODE" = "$category" ]; then
    rm -rf "results/${category}"
  fi

  for scenario in success failure balanced; do
    mkdir -p "results/${category}/${scenario}"
  done
done

measure() {
  local result_file=$1
  local errors

  shift

  if ! { errors=$(hyperfine -i --warmup 3 --runs 10 --export-json "$result_file" "$@" 2>&1 >&3); } 3>&1; then
    printf '%s\n' "$errors" "No results for ${result_file}" >&2
    exit 1
  fi
}

execution() {
  local name=$1
  local bin=$2
  local dir=$3
  local path=$4
  local poku_bin=${5:-$BIN_POKU}
  local out=${6:-execution}
  local cmd_src="$bin \"./test/execution/${dir}/${path}\""
  local cmd_poku="$poku_bin ./test/execution/${dir}/poku"

  echo "${out}: ${dir}"
  measure "results/${out}/${dir}/${name}.json" \
    --command-name "$name" "$cmd_src" \
    --command-name "🐷 Poku ($SHORT_SHA)" "$cmd_poku"
}

assertion() {
  local name=$1
  local bin=$2
  local dir=$3
  local file=$4
  local poku_bin=${5:-$BIN_POKU}
  local cmd_src="$bin \"./test/assertion/${dir}/${file}\""
  local cmd_poku="$poku_bin \"./test/assertion/${dir}/poku.spec.js\""

  echo "assertions: ${dir}"
  measure "results/assertions/${dir}/${name}.json" \
    --command-name "$name" "$cmd_src" \
    --command-name "🐷 Poku ($SHORT_SHA)" "$cmd_poku"
}

snapshot() {
  local name=$1
  local bin=$2
  local bin_update=$3
  local dir=$4
  local file=$5
  local poku_bin=${6:-$BIN_POKU}
  local path_src="\"./test/snapshot/${dir}/${file}\""
  local path_poku="\"./test/snapshot/${dir}/poku.spec.js\""
  local cmd_src="$bin $path_src"
  local cmd_poku="$poku_bin $path_poku"

  echo "snapshots: ${dir}"
  measure "results/snapshots/${dir}/${name}.json" \
    --setup "$bin_update $path_src && $BIN_POKU_UPDATE $path_poku" \
    --command-name "$name" "$cmd_src" \
    --command-name "🐷 Poku ($SHORT_SHA)" "$cmd_poku"
}

nesting() {
  local name=$1
  local bin=$2
  local dir=$3
  local file=$4
  local poku_bin=${5:-$BIN_POKU}
  local cmd_src="$bin \"./test/nesting/${dir}/${file}\""
  local cmd_poku="$poku_bin \"./test/nesting/${dir}/poku.spec.js\""

  echo "nesting: ${dir}"
  measure "results/nesting/${dir}/${name}.json" \
    --command-name "$name" "$cmd_src" \
    --command-name "🐷 Poku ($SHORT_SHA)" "$cmd_poku"
}

if [ "$MODE" = "all" ] || [ "$MODE" = "execution" ]; then

execution "jest" "$BIN_JEST" "success" "jest"
execution "jest" "$BIN_JEST" "failure" "jest"
execution "jest" "$BIN_JEST" "balanced" "jest"

execution "vitest" "$BIN_VITEST" "success" "vitest"
execution "vitest" "$BIN_VITEST" "failure" "vitest"
execution "vitest" "$BIN_VITEST" "balanced" "vitest"

execution "node" "$BIN_NODE" "success" "node/**/**.spec.js"
execution "node" "$BIN_NODE" "failure" "node/**/**.spec.js"
execution "node" "$BIN_NODE" "balanced" "node/**/**.spec.js"

execution "bun" "$BIN_BUN" "success" "bun" "$BIN_POKU_BUN"
execution "bun" "$BIN_BUN" "failure" "bun" "$BIN_POKU_BUN"
execution "bun" "$BIN_BUN" "balanced" "bun" "$BIN_POKU_BUN"

execution "deno" "$BIN_DENO" "success" "deno" "$BIN_POKU_DENO"
execution "deno" "$BIN_DENO" "failure" "deno" "$BIN_POKU_DENO"
execution "deno" "$BIN_DENO" "balanced" "deno" "$BIN_POKU_DENO"

fi

if [ "$MODE" = "all" ] || [ "$MODE" = "no-isolation" ]; then

execution "jest" "$BIN_JEST_NOISO" "success" "jest" "$BIN_POKU_NOISO" "no-isolation"
execution "jest" "$BIN_JEST_NOISO" "failure" "jest" "$BIN_POKU_NOISO" "no-isolation"
execution "jest" "$BIN_JEST_NOISO" "balanced" "jest" "$BIN_POKU_NOISO" "no-isolation"

execution "vitest" "$BIN_VITEST_NOISO" "success" "vitest" "$BIN_POKU_NOISO" "no-isolation"
execution "vitest" "$BIN_VITEST_NOISO" "failure" "vitest" "$BIN_POKU_NOISO" "no-isolation"
execution "vitest" "$BIN_VITEST_NOISO" "balanced" "vitest" "$BIN_POKU_NOISO" "no-isolation"

execution "node" "$BIN_NODE_NOISO" "success" "node/**/**.spec.js" "$BIN_POKU_NOISO" "no-isolation"
execution "node" "$BIN_NODE_NOISO" "failure" "node/**/**.spec.js" "$BIN_POKU_NOISO" "no-isolation"
execution "node" "$BIN_NODE_NOISO" "balanced" "node/**/**.spec.js" "$BIN_POKU_NOISO" "no-isolation"

execution "bun" "$BIN_BUN_NOISO" "success" "bun" "$BIN_POKU_BUN_NOISO" "no-isolation"
execution "bun" "$BIN_BUN_NOISO" "failure" "bun" "$BIN_POKU_BUN_NOISO" "no-isolation"
execution "bun" "$BIN_BUN_NOISO" "balanced" "bun" "$BIN_POKU_BUN_NOISO" "no-isolation"

execution "deno" "$BIN_DENO" "success" "deno" "$BIN_POKU_DENO_NOISO" "no-isolation"
execution "deno" "$BIN_DENO" "failure" "deno" "$BIN_POKU_DENO_NOISO" "no-isolation"
execution "deno" "$BIN_DENO" "balanced" "deno" "$BIN_POKU_DENO_NOISO" "no-isolation"

fi

if [ "$MODE" = "all" ] || [ "$MODE" = "assertions" ]; then

assertion "jest" "$BIN_JEST" "success" "jest.spec.js"
assertion "jest" "$BIN_JEST" "failure" "jest.spec.js"
assertion "jest" "$BIN_JEST" "balanced" "jest.spec.js"

assertion "vitest" "$BIN_VITEST" "success" "vitest.spec.js"
assertion "vitest" "$BIN_VITEST" "failure" "vitest.spec.js"
assertion "vitest" "$BIN_VITEST" "balanced" "vitest.spec.js"

assertion "node" "$BIN_NODE" "success" "node.spec.js"
assertion "node" "$BIN_NODE" "failure" "node.spec.js"
assertion "node" "$BIN_NODE" "balanced" "node.spec.js"

assertion "bun" "$BIN_BUN" "success" "bun.spec.js" "$BIN_POKU_BUN"
assertion "bun" "$BIN_BUN" "failure" "bun.spec.js" "$BIN_POKU_BUN"
assertion "bun" "$BIN_BUN" "balanced" "bun.spec.js" "$BIN_POKU_BUN"

assertion "deno" "$BIN_DENO" "success" "deno.test.js" "$BIN_POKU_DENO"
assertion "deno" "$BIN_DENO" "failure" "deno.test.js" "$BIN_POKU_DENO"
assertion "deno" "$BIN_DENO" "balanced" "deno.test.js" "$BIN_POKU_DENO"

fi

if [ "$MODE" = "all" ] || [ "$MODE" = "snapshots" ]; then

snapshot "jest" "$BIN_JEST" "$BIN_JEST_UPDATE" "success" "jest.spec.js"
snapshot "jest" "$BIN_JEST" "$BIN_JEST_UPDATE" "failure" "jest.spec.js"
snapshot "jest" "$BIN_JEST" "$BIN_JEST_UPDATE" "balanced" "jest.spec.js"

snapshot "vitest" "$BIN_VITEST" "$BIN_VITEST_UPDATE" "success" "vitest.spec.js"
snapshot "vitest" "$BIN_VITEST" "$BIN_VITEST_UPDATE" "failure" "vitest.spec.js"
snapshot "vitest" "$BIN_VITEST" "$BIN_VITEST_UPDATE" "balanced" "vitest.spec.js"

snapshot "node" "$BIN_NODE" "$BIN_NODE_UPDATE" "success" "node.spec.js"
snapshot "node" "$BIN_NODE" "$BIN_NODE_UPDATE" "failure" "node.spec.js"
snapshot "node" "$BIN_NODE" "$BIN_NODE_UPDATE" "balanced" "node.spec.js"

snapshot "bun" "$BIN_BUN" "$BIN_BUN_UPDATE" "success" "bun.spec.js" "$BIN_POKU_BUN"
snapshot "bun" "$BIN_BUN" "$BIN_BUN_UPDATE" "failure" "bun.spec.js" "$BIN_POKU_BUN"
snapshot "bun" "$BIN_BUN" "$BIN_BUN_UPDATE" "balanced" "bun.spec.js" "$BIN_POKU_BUN"

snapshot "deno" "$BIN_DENO" "$BIN_DENO_UPDATE" "success" "deno.test.js" "$BIN_POKU_DENO"
snapshot "deno" "$BIN_DENO" "$BIN_DENO_UPDATE" "failure" "deno.test.js" "$BIN_POKU_DENO"
snapshot "deno" "$BIN_DENO" "$BIN_DENO_UPDATE" "balanced" "deno.test.js" "$BIN_POKU_DENO"

fi

if [ "$MODE" = "all" ] || [ "$MODE" = "nesting" ]; then

nesting "jest" "$BIN_JEST" "success" "jest.spec.js"
nesting "jest" "$BIN_JEST" "failure" "jest.spec.js"
nesting "jest" "$BIN_JEST" "balanced" "jest.spec.js"

nesting "vitest" "$BIN_VITEST" "success" "vitest.spec.js"
nesting "vitest" "$BIN_VITEST" "failure" "vitest.spec.js"
nesting "vitest" "$BIN_VITEST" "balanced" "vitest.spec.js"

nesting "node" "$BIN_NODE" "success" "node.spec.js"
nesting "node" "$BIN_NODE" "failure" "node.spec.js"
nesting "node" "$BIN_NODE" "balanced" "node.spec.js"

nesting "bun" "$BIN_BUN" "success" "bun.spec.js" "$BIN_POKU_BUN"
nesting "bun" "$BIN_BUN" "failure" "bun.spec.js" "$BIN_POKU_BUN"
nesting "bun" "$BIN_BUN" "balanced" "bun.spec.js" "$BIN_POKU_BUN"

nesting "deno" "$BIN_DENO" "success" "deno.test.js" "$BIN_POKU_DENO"
nesting "deno" "$BIN_DENO" "failure" "deno.test.js" "$BIN_POKU_DENO"
nesting "deno" "$BIN_DENO" "balanced" "deno.test.js" "$BIN_POKU_DENO"

fi
