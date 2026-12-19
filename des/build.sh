set -e
../node_modules/.bin/esbuild ui/index.tsx --bundle --alias:@=./ui --alias:@tanstack/react-router=./ui/router.tsx --jsx=automatic --minify --outfile=app/ui.js
cd ui
../../node_modules/.bin/tailwindcss -i styles.css -o ../app/style.css --minify
