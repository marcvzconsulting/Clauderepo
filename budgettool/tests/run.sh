#!/bin/bash
# Draait alle tests van het budgettool-prototype; per test de laatste 8 regels. Gebruik: bash run.sh [test ...]
cd "$(dirname "$0")"
TESTS=${*:-"ic-check src-test dep53-test snap54-test v6-smoke v6-interact v6-snapov v6-dkgap v6-pres v6-overflow flow invoer-flow an-interact toggle proces6-test rap6-test xls6-test pe-test bal-engine-test bal-ui-test bal-snap-test bal-rap-test bal-xls-pres-test tab-test ovf-all"}
for t in $TESTS; do
  echo "=== $t"; timeout 600 node $t.js 2>&1 | tail -8
done
echo klaar
