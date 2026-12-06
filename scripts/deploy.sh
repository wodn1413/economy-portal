#!/usr/bin/env bash
# Netlify 로 배포합니다. 토큰은 저장소에 넣지 말고 환경변수로 넘기세요.
#   NETLIFY_AUTH_TOKEN=... bash scripts/deploy.sh
# 프록시 뒤(Claude 클라우드 세션 등)에서는 HTTPS_PROXY 가 자동으로 쓰입니다.
set -euo pipefail
: "${NETLIFY_AUTH_TOKEN:?NETLIFY_AUTH_TOKEN 환경변수가 필요합니다}"
SITE="${NETLIFY_SITE:-jusik-insight}"
EXTRA=()
if [ -n "${HTTPS_PROXY:-}" ]; then EXTRA+=(--httpProxy "$HTTPS_PROXY"); fi
if [ -n "${NODE_EXTRA_CA_CERTS:-}" ]; then EXTRA+=(--httpProxyCertificateFilename "$NODE_EXTRA_CA_CERTS"); fi
npx --yes netlify-cli@17 deploy --prod --dir public --functions netlify/functions --site "$SITE" --message "${1:-deploy}" "${EXTRA[@]}"
