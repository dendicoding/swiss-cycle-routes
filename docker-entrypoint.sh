#!/bin/sh
set -eu

cat >/usr/share/nginx/html/env.js <<EOF
window.__ENV__ = {
  VITE_ORS_API_KEY: "${VITE_ORS_API_KEY:-}"
};
EOF

exec nginx -g 'daemon off;'