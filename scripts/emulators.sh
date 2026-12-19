#!/bin/bash
# Эмуляторы Firebase. Проект demo-* не может обратиться к рабочей базе.
#   emulators.sh dev    вход и Firestore для разработки, данные сохраняются в .emulator
#   emulators.sh test   отдельный Firestore для тестов packages/firebase
set -euo pipefail
cd "$(dirname "$0")/.."

# Homebrew не добавляет openjdk в PATH, а /usr/bin/java в macOS только заглушка
if ! java -version >/dev/null 2>&1; then
  export PATH="/opt/homebrew/opt/openjdk/bin:$PATH"
fi

firebase=(npx -y firebase-tools@latest)

case "${1:-}" in
  dev)
    import=()
    [ -d .emulator ] && import=(--import=.emulator)
    exec "${firebase[@]}" emulators:start --only auth,firestore --project demo-launchtab ${import[@]+"${import[@]}"} --export-on-exit=.emulator
    ;;
  test)
    exec "${firebase[@]}" emulators:exec --config firebase.test.json --project demo-launchtab-test \
      'pnpm --filter @launchtab/firebase exec vitest run'
    ;;
  *)
    echo "Использование: $0 dev|test" >&2
    exit 2
    ;;
esac
