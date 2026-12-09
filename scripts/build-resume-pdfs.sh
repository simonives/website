#!/usr/bin/env bash
# Build tagged, WCAG 2.2 AA print PDFs from the locked resume print HTML shells.
# Serves repo locally over 127.0.0.1 during rendering so local woff2 fonts and
# SVG/PNG logos load identically to production without file:// CORS restrictions.
# Requires Google Chrome (headless=new) and poppler (pdfinfo).
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CHROME_BIN="${CHROME_BIN:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
OUT_DIR="$ROOT_DIR/resume"

if [[ ! -x "$CHROME_BIN" ]]; then
  echo "Error: Google Chrome not found at $CHROME_BIN" >&2
  exit 1
fi

# Ensure print HTML shells are freshly built without modifying locked data
python3 -I "$ROOT_DIR/scripts/build-resume.py"

# Pick an available ephemeral localhost port
PORT="$(python3 -I -c 'import socket; s=socket.socket(); s.bind(("127.0.0.1",0)); print(s.getsockname()[1]); s.close()')"
python3 -I -m http.server "$PORT" --bind 127.0.0.1 --directory "$ROOT_DIR" >/dev/null 2>&1 &
SERVER_PID=$!
trap 'kill "$SERVER_PID" 2>/dev/null || true' EXIT

# Wait briefly for HTTP server readiness
python3 -I -c "
import time, urllib.request
url = 'http://127.0.0.1:${PORT}/fonts.css'
for _ in range(30):
    try:
        with urllib.request.urlopen(url, timeout=1) as r:
            if r.status == 200:
                break
    except Exception:
        time.sleep(0.1)
"

render_pdf() {
  local rel_url="$1"
  local pdf_file="$2"
  echo "Rendering $(basename "$pdf_file")..."
  "$CHROME_BIN" \
    --headless=new \
    --disable-gpu \
    --no-sandbox \
    --no-pdf-header-footer \
    --generate-pdf-document-outline \
    --virtual-time-budget=3000 \
    --print-to-pdf="$pdf_file" \
    "http://127.0.0.1:${PORT}/${rel_url}"
}

render_pdf "docs/superpowers/artifacts/resume-print/resume-print.html" "$OUT_DIR/simon-ives-resume.pdf"
render_pdf "docs/superpowers/artifacts/resume-print/skills-matrix-print.html" "$OUT_DIR/simon-ives-skills-matrix.pdf"
render_pdf "docs/superpowers/artifacts/resume-print/combined-print.html" "$OUT_DIR/simon-ives-resume-and-skills.pdf"

if command -v pdfinfo >/dev/null 2>&1; then
  for pdf in \
    "$OUT_DIR/simon-ives-resume.pdf" \
    "$OUT_DIR/simon-ives-skills-matrix.pdf" \
    "$OUT_DIR/simon-ives-resume-and-skills.pdf"; do
    echo "=== $(basename "$pdf") ==="
    pdfinfo "$pdf" | grep -E "^(Title|Tagged|Pages|Page size|File size):" || true
  done
fi
