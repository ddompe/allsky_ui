#!/bin/bash
# Put the page on the Pi that runs Allsky, or update it there. Run it from this checkout:
#
#   ./install.sh                 install or update, at http://<pi>/allsky_ui/
#   ./install.sh --front-page    the same, and make /allsky/ open this page too;
#                                Allsky's own page moves to /allsky/classic.php
#   ./install.sh --no-cron       install or update without the scheduled jobs
#   ./install.sh --uninstall     take the page, its data and the jobs away again
#
# It adds one folder to Allsky's web root and two lines to this user's crontab.
# Allsky itself, its settings and the web server are left alone. --front-page renames
# one file of Allsky's website, and --uninstall puts it back.
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ALLSKY="${ALLSKY_HOME:-${HOME}/allsky}"
SITE="${ALLSKY}/html/allsky_ui"
MARK="# allsky_ui"
CRON=true
FRONT=false
STOCK="${ALLSKY}/html/allsky"
OURS="allsky_ui front page"

without_jobs() { crontab -l 2>/dev/null | grep -vF "${MARK}" || true; }

case "${1:-}" in
	"") ;;
	--no-cron) CRON=false ;;
	--front-page) FRONT=true ;;
	--uninstall)
		without_jobs | crontab -
		if grep -qs "${OURS}" "${STOCK}/index.php" && [[ -f "${STOCK}/classic.php" ]]; then
			mv "${STOCK}/classic.php" "${STOCK}/index.php"
		fi
		rm -rf "${SITE}"
		echo "Removed ${SITE} and its scheduled jobs."
		exit 0 ;;
	*) sed -n '2,13p' "$0"; exit 1 ;;
esac

[[ -d "${ALLSKY}/html" ]] || { echo "Allsky is not in ${ALLSKY}. Set ALLSKY_HOME to its folder." >&2; exit 1; }
python3 -c 'import PIL' 2>/dev/null || { echo "Python's imaging library is missing: sudo apt install python3-pil" >&2; exit 1; }

mkdir -p "${SITE}/data"
rsync -rt --delete --exclude /data "${HERE}/site/" "${SITE}/"
# Allsky's web server lets browsers keep files for a year, so every version gets new addresses
sed -i "s/?v=dev/?v=$(date +%s)/g" "${SITE}/index.html"

echo "Preparing the last 24 hours and the saved nights. The first time takes a few minutes."
python3 "${HERE}/bin/update.py" --allsky "${ALLSKY}" --site "${SITE}"

if ${CRON}; then
	{
		without_jobs
		echo "* * * * * nice python3 ${HERE}/bin/update.py --allsky ${ALLSKY} --site ${SITE} >/dev/null 2>&1 ${MARK}"
		if "${ALLSKY}/venv/bin/python3" -c 'import cv2, numpy' 2>/dev/null; then
			echo "*/10 * * * * nice -n 19 ${ALLSKY}/venv/bin/python3 ${HERE}/bin/meteors.py --allsky ${ALLSKY} --site ${SITE} >/dev/null 2>&1 ${MARK}"
		else
			echo "Allsky's Python has no OpenCV, so the page will not look for meteors." >&2
		fi
	} | crontab -
fi
if ${FRONT} && ! grep -qs "${OURS}" "${STOCK}/index.php"; then
	mv "${STOCK}/index.php" "${STOCK}/classic.php"
	cat > "${STOCK}/index.php" <<-'EOF'
	<?php
	// allsky_ui front page: Allsky's own page is classic.php in this folder
	header('Cache-Control: no-store');
	header('Location: ../allsky_ui/', true, 302);
	EOF
	echo "/allsky/ now opens this page. Allsky's own page is at /allsky/classic.php"
fi
echo "Done: http://$(hostname -I 2>/dev/null | awk '{print $1}')/allsky_ui/"
