#!/bin/bash
# Fetches the photographs and scans the street is made from into ./src, and checks each against sources.tsv
set -e
mkdir -p src/sky
tail -n +2 sources.tsv | while IFS=$'\t' read -r path repo sha source; do
  [ -f "src/$path" ] || { mkdir -p "src/$(dirname "$path")"; curl -sfL -o "src/$path" "https://raw.githubusercontent.com/zuujis-cc0/$repo/HEAD/$path"; }
  echo "$sha  src/$path" | sha256sum -c --quiet -
done
curl -sfL -o src/sky/k2.hdr "https://raw.githubusercontent.com/zuujis-cc0/polyhaven-hdris-pure-skies/HEAD/kloofendal_48d_partly_cloudy_puresky/kloofendal_48d_partly_cloudy_puresky_2k.hdr"
