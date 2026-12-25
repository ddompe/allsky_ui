<?php
// The addresses in the page are absolute, so /allsky/ can show it too (install.sh --front-page).
// Allsky's web server tells browsers to keep pages for a year. This one has to stay fresh.
header('Cache-Control: no-store');
readfile(__DIR__ . '/index.html');
