#!/bin/sh
set -eu

here=$(cd "$(dirname "$0")" && pwd)
work=$(mktemp -d "${TMPDIR:-/tmp}/osm-replay.XXXXXXXX")
trap 'rm -rf "$work"' EXIT
mkdir "$work/src" "$work/test" "$work/ds-value"
cp "$here/../../../src/osm.sol" "$work/src/"
cp "$here/value.sol" "$work/ds-value/"
cp "$here/OSM.t.sol" "$work/test/"

forge test --root "$work" --contracts src --offline --use "${SOLC:-0.5.12}" \
    --evm-version petersburg --match-contract OSMTest "$@"
