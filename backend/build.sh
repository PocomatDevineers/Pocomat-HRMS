#!/usr/bin/env bash
set -o errexit

if ! command -v uv >/dev/null 2>&1; then
  pip install --upgrade uv
fi

uv sync --frozen --no-dev
uv run python manage.py collectstatic --no-input
uv run python manage.py migrate --no-input
