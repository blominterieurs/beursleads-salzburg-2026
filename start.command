#!/bin/bash
cd "$(dirname "$0")"
PORT=8642
python3 serve.py $PORT >/dev/null 2>&1 &
PID=$!
trap "kill $PID 2>/dev/null" EXIT
sleep 1
open "http://localhost:$PORT/"
echo "Beursleads app draait op http://localhost:$PORT"
echo "Sluit dit venster om de app te stoppen."
wait $PID
