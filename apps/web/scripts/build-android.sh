#!/bin/sh
# Offline static build (out/) for the Android app. The AI route needs a server, so it is
# moved into a private folder (ignored by the router) for the build and always restored.
# Stop `npm run dev` first: both use .next/.
set -e
cd "$(dirname "$0")/.."
mv app/api app/_api
trap 'mv app/_api app/api' EXIT
rm -rf .next out
STATIC_EXPORT=1 npx next build
