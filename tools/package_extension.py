"""Reproducible manifest-v3 extension ZIP. The manifest must be at archive root."""
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

root = Path(__file__).resolve().parents[1]
with ZipFile(root / 'docs' / 'CareerPilot-Fill.zip', 'w') as bundle:
    for name in ('manifest.json', 'form.mjs', 'popup.mjs', 'popup.html', 'popup.css', 'cleanup.js', 'README.md'):
        entry = ZipInfo(name)
        entry.external_attr = 0o100644 << 16
        bundle.writestr(entry, (root / 'extension' / name).read_bytes(), compress_type=ZIP_DEFLATED)
