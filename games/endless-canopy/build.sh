#!/bin/sh
# Rebuilds assets/games/endless-canopy.wasm, the game's WebAssembly engine, after a change to src/.
# Needs Rust with the wasm32-unknown-unknown target. wasm-opt (binaryen) is optional.
set -eu
cd "$(dirname "$0")"
OUT=../../assets/games/endless-canopy.wasm
${RUSTC:-rustc} --edition 2021 --target wasm32-unknown-unknown --crate-type cdylib -C opt-level=3 -C lto=fat \
  -C codegen-units=1 -C panic=abort -C strip=symbols -C target-feature=+simd128 -o "$OUT" src/lib.rs
if command -v wasm-opt >/dev/null; then
  wasm-opt -O3 --enable-simd --enable-bulk-memory --enable-nontrapping-float-to-int --enable-sign-ext \
    --enable-mutable-globals --enable-reference-types --enable-multivalue -o "$OUT" "$OUT"
fi
