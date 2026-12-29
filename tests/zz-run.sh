npm run lint; npx vitest run 2>&1 | tail -8; npm run check:vocab
npx playwright test tests/zz-buttons.spec.ts tests/zz-look.spec.ts tests/buttons.spec.ts --workers=4 --retries=0 --reporter=list
