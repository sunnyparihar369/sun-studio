#!/usr/bin/env sh
set -eu
cd "$(dirname "$0")/.."
node nine-lives/build.mjs
node nine-lives/desk.mjs
node nine-lives/reveal.mjs
python nine-lives/finish.py
