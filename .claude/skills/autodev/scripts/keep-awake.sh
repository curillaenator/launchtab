#!/bin/bash
# Запрет сна macOS на время автосессии.
# Использование: keep-awake.sh start <2|4|6> | status | stop
set -u

STATE="$(cd "$(dirname "$0")/../../.." && pwd)/.keep-awake"

# Возвращает 0, только если записанный PID всё ещё принадлежит нашему caffeinate.
is_running() {
  [ -f "$STATE" ] || return 1
  read -r PID DEADLINE < "$STATE" || return 1
  [ "$(ps -p "$PID" -o args= 2>/dev/null | sed 's/ *$//' | cut -d' ' -f1,2)" = "caffeinate -ims" ]
}

print_status() {
  local left=$(( (DEADLINE - $(date +%s)) / 60 ))
  echo "Запрет сна включён до $(date -r "$DEADLINE" '+%Y-%m-%d %H:%M'), осталось $left мин (PID $PID)"
}

case "${1:-}" in
  start)
    case "${2:-}" in
      2|4|6) ;;
      *) echo "Укажите длительность в часах: 2, 4 или 6" >&2; exit 2 ;;
    esac
    if is_running; then
      echo "Запрет сна уже включён, сначала выполните stop" >&2
      print_status >&2
      exit 1
    fi
    SECONDS_TOTAL=$(( $2 * 3600 ))
    nohup caffeinate -ims -t "$SECONDS_TOTAL" >/dev/null 2>&1 &
    echo "$! $(( $(date +%s) + SECONDS_TOTAL ))" > "$STATE"
    sleep 1
    if ! is_running; then
      rm -f "$STATE"
      echo "caffeinate не запустился" >&2
      exit 1
    fi
    print_status
    pmset -g batt | grep -q "AC Power" || echo "ВНИМАНИЕ: питание от батареи, флаг -s не действует. Подключите зарядку."
    echo "Не закрывайте крышку: caffeinate не отменяет сон при закрытии."
    ;;
  status)
    if is_running; then print_status; else echo "Запрет сна выключен"; exit 1; fi
    ;;
  stop)
    if ! is_running; then
      rm -f "$STATE"
      echo "Запрет сна уже выключен"
      exit 0
    fi
    kill "$PID"
    for _ in 1 2 3 4 5 6 7 8 9 10; do
      is_running || break
      sleep 0.5
    done
    # Файл состояния остаётся: по нему можно повторить stop
    if is_running; then
      echo "caffeinate не остановился (PID $PID), Mac не уснёт до $(date -r "$DEADLINE" '+%H:%M')" >&2
      exit 1
    fi
    rm -f "$STATE"
    echo "Запрет сна снят, процесс $PID завершён"
    ;;
  *)
    echo "Использование: keep-awake.sh start <2|4|6> | status | stop" >&2
    exit 2
    ;;
esac
