#!/bin/bash
# usage: dl.sh list.tsv icons_dir tmp_dir
LIST="$1"; OUT="$2"; TMP="$3"; mkdir -p "$TMP"
declare -A done_url
ok=0; fail=0
while IFS=$'\t' read -r url id; do
  dest="$OUT/$id.png"
  [ -s "$dest" ] && { ok=$((ok+1)); continue; }
  if [ -n "${done_url[$url]}" ] && [ -s "${done_url[$url]}" ]; then cp "${done_url[$url]}" "$dest"; ok=$((ok+1)); continue; fi
  curl -s -m 60 --retry 2 -A "MarathonPersonalTracker/0.1 (personal non-commercial research)" -o "$TMP/dl.bin" "$url"
  if [ "$(head -c 8 "$TMP/dl.bin" | od -An -tx1 | tr -d ' \n')" = "89504e470d0a1a0a" ]; then
    mv "$TMP/dl.bin" "$dest"; done_url[$url]="$dest"; ok=$((ok+1))
  else echo "FAIL $id"; fail=$((fail+1)); rm -f "$TMP/dl.bin"; fi
  sleep 0.4
done < "$LIST"
echo "ok=$ok fail=$fail"
