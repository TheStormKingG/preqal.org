T="npx playwright test --reporter=list --retries=0"
case $1 in b) $T tests/buttons.spec.ts --workers=4;; *) $T tests/zz-pair.spec.ts --workers=2 -g "after (phone|computer) $1";; esac
