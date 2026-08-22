#!/bin/bash
#
# update.sh — upgrade an existing allsky_ui install to a new release.
#
# This is install.sh under the hood: re-running install.sh is always safe
# because it never overwrites allsky_ui.conf or your data/ directory, only
# the built app (index.html + assets) and, if missing, runtime-config.json.
#
# Usage: ./update.sh [--release TAG] [same options as install.sh]

set -euo pipefail
SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" &>/dev/null && pwd)"
exec "${SCRIPT_DIR}/install.sh" "$@"
