#!/bin/bash
# Сверка сайта со сборкой в web/dist: содержимое каждого файла, кэширование, адреса страниц.
# verify.sh [адрес]
set -uo pipefail
cd "$(dirname "$0")/../../../.."

site="${1:-https://launchtab-81b06.web.app}"
dist=web/dist
failed=0
fail() { echo "ОШИБКА: $1"; failed=1; }
hash_of() { shasum -a 256 | cut -d' ' -f1; }
cache_of() { curl -sI --compressed "$site$1" | tr -d '\r' | awk -F': ' 'tolower($1) == "cache-control" { print $2 }'; }

[ -f "$dist/index.html" ] || { echo "Нет сборки, нужен pnpm build" >&2; exit 2; }

count=0
while IFS= read -r file; do
  count=$((count + 1))
  [ "$(curl -s --compressed "$site/${file#"$dist"/}" | hash_of)" = "$(hash_of < "$file")" ] || fail "отличается ${file#"$dist"/}"
done < <(find "$dist" -type f ! -name '.*')

index=$(hash_of < "$dist/index.html")
for page in / /notes /notes/any-id; do
  [ "$(curl -s --compressed "$site$page" | hash_of)" = "$index" ] || fail "$page отдаёт не новую страницу"
  [ "$(cache_of "$page")" = "no-cache" ] || fail "$page кэшируется: $(cache_of "$page")"
done

asset=$(find "$dist/assets" -name '*.js' | head -1)
case "$(cache_of "/${asset#"$dist"/}")" in *immutable*) ;; *) fail "файлы сборки не кэшируются" ;; esac

# Иначе браузер получит страницу вместо скрипта и запомнит её на год
status=$(curl -s -o /dev/null -w '%{http_code}' "$site/assets/missing.js")
[ "$status" = 404 ] || fail "несуществующий файл сборки отвечает $status"

[ "$failed" = 0 ] && echo "$site совпадает со сборкой: $count файлов"
exit "$failed"
