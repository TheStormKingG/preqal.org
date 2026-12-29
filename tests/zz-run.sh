P=$1; T="npx playwright test --reporter=list"
case $P in
 pages) $T tests/zz-buttons.spec.ts --workers=4 --retries=0;;
 look) $T tests/zz-look.spec.ts --workers=3 --retries=0;;
 services) $T tests/zz-pair.spec.ts tests/buttons.spec.ts --workers=4 --retries=0 -g 'after|risk-scan';;
 pair) $T tests/zz-pair.spec.ts --workers=4 --retries=0 -g after;;
 s*) rm tests/zz-*.spec.ts; unset VITE_RECAPTCHA_SITE_KEY VITE_SUPABASE_URL VITE_SUPABASE_ANON_KEY; $T $(ls tests/*.spec.ts | grep -v smoke) --shard=${P#s}/5 --retries=1;;
 build) set -e; export PUPPETEER_EXECUTABLE_PATH=$(which google-chrome); rm tests/zz-*.ts; npm run lint; npm run check:vocab; npm run test:unit; npm run build; ls -la dist | head -5; echo BUILD-ALL-OK;;
esac
