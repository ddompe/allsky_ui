#!/bin/bash
#
# uninstall.sh — remove allsky_ui and its cron entry.
#
# Usage: ./uninstall.sh [--install-dir PATH] [--yes]

set -euo pipefail

ALLSKY_HOME="${ALLSKY_HOME:-${HOME}/allsky}"
INSTALL_DIR="${ALLSKY_HOME}/html/allsky_ui"
ASSUME_YES="false"

while [[ $# -gt 0 ]]; do
	case "$1" in
		--install-dir) INSTALL_DIR="$2"; shift 2 ;;
		--yes) ASSUME_YES="true"; shift ;;
		-h|--help) echo "Usage: $0 [--install-dir PATH] [--yes]"; exit 0 ;;
		*) echo "Unknown option: $1" >&2; exit 1 ;;
	esac
done

CRON_MARKER="# allsky_ui manifest"

echo "This will remove:"
echo "  - ${INSTALL_DIR}"
echo "  - the allsky_ui cron entry (marker: '${CRON_MARKER}')"

if [[ "${ASSUME_YES}" != "true" ]]; then
	read -r -p "Continue? [y/N] " reply
	[[ "${reply}" =~ ^[Yy]$ ]] || { echo "Aborted."; exit 1; }
fi

rm -rf -- "${INSTALL_DIR}"
( crontab -l 2>/dev/null | grep -vF "${CRON_MARKER}" ) | crontab - 2>/dev/null || true

echo "==> Removed."
