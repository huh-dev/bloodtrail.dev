#!/bin/sh
# Builds ../trail.wasm from src/trail.blood. Needs Blood (https://blood-lang.org) and wasm-ld on the PATH.
set -e
cd "$(dirname "$0")"
blood check
blood build trail --target wasm32-unknown-unknown --emit cdylib -o ../trail.wasm
