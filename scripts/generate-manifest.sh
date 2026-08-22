#!/bin/bash
#
# generate-manifest.sh
#
# Builds data/manifest.json for allsky_ui by scanning the keograms/,
# startrails/, and videos/ directories that Allsky's own "local Website"
# (endOfNight.sh -> generateForDay.sh -> upload.sh --local-web) already
# populates. Also generates thumbnails for anything new, so allsky_ui
# never depends on the PHP thumbnailing the existing WebUI uses.
#
# Intended to run from cron every 15-30 minutes; it's cheap (just an ls
# plus thumbnailing for files it hasn't seen before) since archive files
# only change once a day.
#
# Usage: generate-manifest.sh [/path/to/allsky_ui.conf]

set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" &>/dev/null && pwd)"
CONF_FILE="${1:-${SCRIPT_DIR}/../allsky_ui.conf}"

if [[ ! -f "${CONF_FILE}" ]]; then
	echo "*** ERROR: config file not found: ${CONF_FILE}" >&2
	echo "    Copy allsky_ui.conf.sample to allsky_ui.conf and edit it first." >&2
	exit 1
fi
# shellcheck source=/dev/null
source "${CONF_FILE}"

: "${ALLSKY_HOME:?ALLSKY_HOME must be set in ${CONF_FILE}}"
: "${ALLSKY_UI_DIR:?ALLSKY_UI_DIR must be set in ${CONF_FILE}}"
: "${ALLSKY_UI_WEBSITE_BASE:=/allsky}"

# Where Allsky's own local Website physically lives on disk.
# Prefer sourcing variables.sh (authoritative), fall back to the
# well-known default layout if that's not available (e.g. Allsky was
# customized, or this is being run/tested off the Pi).
ALLSKY_WEBSITE_DIR=""
if [[ -f "${ALLSKY_HOME}/variables.sh" ]]; then
	# shellcheck source=/dev/null
	source "${ALLSKY_HOME}/variables.sh" 2>/dev/null || true
	ALLSKY_WEBSITE_DIR="${ALLSKY_WEBSITE:-}"
fi
if [[ -z "${ALLSKY_WEBSITE_DIR}" ]]; then
	ALLSKY_WEBSITE_DIR="${ALLSKY_HOME}/html/allsky"
fi

if [[ ! -d "${ALLSKY_WEBSITE_DIR}" ]]; then
	echo "*** ERROR: Allsky website directory not found: ${ALLSKY_WEBSITE_DIR}" >&2
	echo "    Is Allsky's 'Use Local Website' setting enabled?" >&2
	exit 1
fi

DATA_DIR="${ALLSKY_UI_DIR}/data"
THUMBS_DIR="${DATA_DIR}/thumbs"
MANIFEST_FILE="${DATA_DIR}/manifest.json"
THUMB_WIDTH="${ALLSKY_UI_THUMB_WIDTH:-320}"

mkdir -p "${THUMBS_DIR}/keograms" "${THUMBS_DIR}/startrails" "${THUMBS_DIR}/videos"

command -v jq >/dev/null || { echo "*** ERROR: jq is required." >&2; exit 1; }

# Build one archive section's JSON array.
#   $1 = subdirectory name under ALLSKY_WEBSITE_DIR (keograms|startrails|videos)
#   $2 = filename prefix (keogram|startrails|allsky)
#   $3 = "image" or "video"
build_section() {
	local subdir="$1" prefix="$2" mediatype="$3"
	local src_dir="${ALLSKY_WEBSITE_DIR}/${subdir}"
	local thumb_dir="${THUMBS_DIR}/${subdir}"
	local entries="[]"

	[[ -d "${src_dir}" ]] || { echo "${entries}"; return; }

	local ext_regex
	if [[ "${mediatype}" == "video" ]]; then
		ext_regex="(mp4|webm)"
	else
		ext_regex="(jpg|jpeg|png)"
	fi

	local files=()
	while IFS= read -r -d '' f; do
		files+=("${f}")
	done < <(find "${src_dir}" -maxdepth 1 -type f -regextype posix-extended \
		-iregex ".*/${prefix}-[0-9]{8}\\.${ext_regex}" -print0 2>/dev/null)

	for f in "${files[@]}"; do
		local base date thumb_file thumb_path
		base="$(basename -- "${f}")"
		# Extract YYYYMMDD out of "<prefix>-YYYYMMDD.<ext>".
		date="$(sed -nE "s/^${prefix}-([0-9]{8})\..*/\1/p" <<<"${base}")"
		[[ -z "${date}" ]] && continue

		thumb_file="${base%.*}.jpg"
		thumb_path="${thumb_dir}/${thumb_file}"

		if [[ ! -s "${thumb_path}" ]]; then
			if [[ "${mediatype}" == "video" ]]; then
				ffmpeg -y -loglevel error -ss 1 -i "${f}" -vframes 1 \
					-vf "scale=${THUMB_WIDTH}:-1" "${thumb_path}" \
					|| echo "*** WARNING: could not thumbnail ${f}" >&2
			else
				convert "${f}" -resize "${THUMB_WIDTH}x" "${thumb_path}" \
					|| echo "*** WARNING: could not thumbnail ${f}" >&2
			fi
		fi

		local full_url thumb_url
		full_url="${ALLSKY_UI_WEBSITE_BASE%/}/${subdir}/${base}"
		if [[ -s "${thumb_path}" ]]; then
			thumb_url="data/thumbs/${subdir}/${thumb_file}"
		else
			thumb_url="${full_url}"
		fi

		entries="$(jq -c \
			--arg date "${date}" \
			--arg file "${base}" \
			--arg fullUrl "${full_url}" \
			--arg thumbUrl "${thumb_url}" \
			'. + [{date: $date, file: $file, fullUrl: $fullUrl, thumbUrl: $thumbUrl}]' \
			<<<"${entries}")"
	done

	echo "${entries}"
}

keograms_json="$(build_section keograms keogram image)"
startrails_json="$(build_section startrails startrails image)"
videos_json="$(build_section videos allsky video)"

tmp_file="$(mktemp "${DATA_DIR}/.manifest.XXXXXX")"
jq -n \
	--arg generatedAt "$(date -u +%Y-%m-%dT%H:%M:%SZ)" \
	--argjson keograms "${keograms_json}" \
	--argjson startrails "${startrails_json}" \
	--argjson videos "${videos_json}" \
	'{generatedAt: $generatedAt, keograms: $keograms, startrails: $startrails, videos: $videos}' \
	> "${tmp_file}"
mv -f "${tmp_file}" "${MANIFEST_FILE}"

echo "allsky_ui: wrote ${MANIFEST_FILE} ($(jq '[.keograms,.startrails,.videos] | map(length) | add' "${MANIFEST_FILE}") entries)"
