import json
from pathlib import Path

from django import template
from django.conf import settings

register = template.Library()


def _manifest_path() -> Path:
    react_root = Path(settings.BASE_DIR) / 'static' / 'react'
    candidates = [
        react_root / 'manifest.json',
        react_root / '.vite' / 'manifest.json',
    ]
    for p in candidates:
        if p.exists():
            return p
    return candidates[0]


@register.simple_tag
def vite_asset(entry: str) -> str:
    manifest_file = _manifest_path()
    if not manifest_file.exists():
        return ''

    manifest = json.loads(manifest_file.read_text(encoding='utf-8'))
    chunk = manifest.get(entry)
    if not chunk:
        return ''

    file_path = chunk.get('file')
    if not file_path:
        return ''

    return settings.STATIC_URL.rstrip('/') + '/react/' + file_path


@register.simple_tag
def vite_css(entry: str) -> str:
    manifest_file = _manifest_path()
    if not manifest_file.exists():
        return []

    manifest = json.loads(manifest_file.read_text(encoding='utf-8'))
    chunk = manifest.get(entry)
    if not chunk:
        return []

    css_files = chunk.get('css') or []
    return [settings.STATIC_URL.rstrip('/') + '/react/' + css for css in css_files]
