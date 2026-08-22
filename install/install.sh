#!/bin/bash
#
# install.sh — install or upgrade allsky_ui on a Pi already running Allsky.
#
# Standalone by design: this script (and the release tarball it downloads)
# is everything you need — no git clone, no Node.js on the Pi. Typical use:
#
#   curl -fsSL https://raw.githubusercontent.com/ddompe/allsky_ui/main/install/install.sh -o install.sh
#   chmod +x install.sh
#   ./install.sh
#
# By default this deploys into $ALLSKY_HOME/html/allsky_ui, which is a
# subdirectory of the same lighttpd document root Allsky's own WebUI and
# local Website already use — so no lighttpd configuration changes are
# required. The new site ends up reachable at http://<pi>/allsky_ui/.
#
# Usage:
#   ./install.sh [options]
#
# Options:
#   --allsky-home PATH     Allsky install dir (default: ~/allsky, or $ALLSKY_HOME if set)
#   --install-dir PATH     Where to deploy allsky_ui (default: <allsky-home>/html/allsky_ui)
#   --website-base PATH    Public URL path of Allsky's local Website (default: /allsky)
#   --release TAG          Release to install, e.g. v1.2.0 (default: latest)
#   --source-dir PATH      Install from a local repo checkout (expects app/dist/,
#                           scripts/, allsky_ui.conf.sample under PATH) instead of
#                           downloading a release. Used by CI and local development.
#   --no-cron              Don't add/update the manifest-regeneration cron entry.
#   -h, --help              Show this help.

set -euo pipefail

REPO="ddompe/allsky_ui"
ALLSKY_HOME="${ALLSKY_HOME:-${HOME}/allsky}"
INSTALL_DIR=""
WEBSITE_BASE="/allsky"
RELEASE="latest"
SOURCE_DIR=""
DO_CRON="true"

usage() { sed -n '2,26p' "$0" | sed 's/^# \{0,1\}//'; }

while [[ $# -gt 0 ]]; do
	case "$1" in
		--allsky-home) ALLSKY_HOME="$2"; shift 2 ;;
		--install-dir) INSTALL_DIR="$2"; shift 2 ;;
		--website-base) WEBSITE_BASE="$2"; shift 2 ;;
		--release) RELEASE="$2"; shift 2 ;;
		--source-dir) SOURCE_DIR="$2"; shift 2 ;;
		--no-cron) DO_CRON="false"; shift ;;
		-h|--help) usage; exit 0 ;;
		*) echo "Unknown option: $1" >&2; usage; exit 1 ;;
	esac
done

INSTALL_DIR="${INSTALL_DIR:-${ALLSKY_HOME}/html/allsky_ui}"

echo "==> allsky_ui installer"
echo "    Allsky home:   ${ALLSKY_HOME}"
echo "    Install dir:   ${INSTALL_DIR}"
echo "    Website base:  ${WEBSITE_BASE}"

if [[ ! -f "${ALLSKY_HOME}/variables.sh" ]]; then
	echo "*** WARNING: ${ALLSKY_HOME}/variables.sh not found." >&2
	echo "    Is --allsky-home pointing at a real Allsky install? Continuing anyway." >&2
fi

mkdir -p "${INSTALL_DIR}"

# ---- Fetch or copy the built app + scripts ---------------------------------------
# Either way, INSTALL_DIR ends up self-contained: the built site at its root,
# plus scripts/ and allsky_ui.conf.sample. Nothing outside INSTALL_DIR is
# required to run allsky_ui or regenerate its manifest afterwards.

if [[ -n "${SOURCE_DIR}" ]]; then
	echo "==> Installing from local checkout: ${SOURCE_DIR}"
	[[ -d "${SOURCE_DIR}/app/dist" ]] || { echo "*** ERROR: ${SOURCE_DIR}/app/dist not found — run 'npm run build' in app/ first." >&2; exit 1; }
	# app/public/allsky and app/public/data are dev-only fixtures (fake
	# configuration.json, sample images) that end up in app/dist/ too —
	# never let them overwrite a real Allsky site or an already-generated
	# manifest.
	for entry in "${SOURCE_DIR}"/app/dist/*; do
		name="$(basename -- "${entry}")"
		[[ "${name}" == "data" || "${name}" == "allsky" ]] && continue
		cp -r "${entry}" "${INSTALL_DIR}/"
	done
	mkdir -p "${INSTALL_DIR}/scripts"
	cp -r "${SOURCE_DIR}"/scripts/. "${INSTALL_DIR}/scripts/"
	[[ -f "${INSTALL_DIR}/allsky_ui.conf.sample" ]] || cp "${SOURCE_DIR}/allsky_ui.conf.sample" "${INSTALL_DIR}/allsky_ui.conf.sample"
else
	if [[ "${RELEASE}" == "latest" ]]; then
		ASSET_URL="https://github.com/${REPO}/releases/latest/download/allsky_ui.tar.gz"
	else
		ASSET_URL="https://github.com/${REPO}/releases/download/${RELEASE}/allsky_ui.tar.gz"
	fi
	echo "==> Downloading ${ASSET_URL}"
	TMP_TARBALL="$(mktemp)"
	trap 'rm -f "${TMP_TARBALL}"' EXIT
	curl -fsSL "${ASSET_URL}" -o "${TMP_TARBALL}"
	tar -xzf "${TMP_TARBALL}" -C "${INSTALL_DIR}"
fi

chmod +x "${INSTALL_DIR}/scripts/"*.sh 2>/dev/null || true

# ---- Site-specific config, never overwritten by future installs -----------------

CONF_FILE="${INSTALL_DIR}/allsky_ui.conf"
if [[ ! -f "${CONF_FILE}" ]]; then
	echo "==> Writing ${CONF_FILE}"
	cat > "${CONF_FILE}" <<-EOF
	ALLSKY_HOME="${ALLSKY_HOME}"
	ALLSKY_UI_DIR="${INSTALL_DIR}"
	ALLSKY_UI_WEBSITE_BASE="${WEBSITE_BASE}"
	ALLSKY_UI_THUMB_WIDTH=320
	EOF
else
	echo "==> ${CONF_FILE} already exists, leaving it as-is"
fi

RUNTIME_CONFIG="${INSTALL_DIR}/runtime-config.json"
if command -v jq >/dev/null && [[ -f "${RUNTIME_CONFIG}" ]]; then
	jq --arg base "${WEBSITE_BASE}" '.allskyWebsiteBase = $base' \
		"${RUNTIME_CONFIG}" > "${RUNTIME_CONFIG}.tmp" && mv "${RUNTIME_CONFIG}.tmp" "${RUNTIME_CONFIG}"
fi

# ---- Generate the manifest once so the site isn't empty on first load -----------

echo "==> Generating initial manifest"
bash "${INSTALL_DIR}/scripts/generate-manifest.sh" "${CONF_FILE}" || \
	echo "*** WARNING: manifest generation failed — check ALLSKY_HOME and that Allsky's local Website is enabled." >&2

# ---- Cron entry to keep the manifest fresh ---------------------------------------

if [[ "${DO_CRON}" == "true" ]]; then
	CRON_MARKER="# allsky_ui manifest"
	CRON_LINE="*/15 * * * * /bin/bash ${INSTALL_DIR}/scripts/generate-manifest.sh ${CONF_FILE} >> ${INSTALL_DIR}/data/generate-manifest.log 2>&1 ${CRON_MARKER}"
	echo "==> Installing cron entry (every 15 minutes)"
	( crontab -l 2>/dev/null | grep -vF "${CRON_MARKER}"; echo "${CRON_LINE}" ) | crontab -
else
	echo "==> Skipping cron setup (--no-cron); run ${INSTALL_DIR}/scripts/generate-manifest.sh yourself to refresh the manifest."
fi

REL_PATH="${INSTALL_DIR#"${ALLSKY_HOME}/html"}"
echo
echo "==> Done. allsky_ui should be reachable at: http://<your-pi>${REL_PATH}/"
echo
echo "    Note: this Pi's existing lighttpd.conf (from Allsky's own install) caches"
echo "    static files aggressively. See install/99-allsky-ui-nocache.conf.sample if"
echo "    you want index.html to stay fresh across allsky_ui updates without a"
echo "    manual browser refresh."
