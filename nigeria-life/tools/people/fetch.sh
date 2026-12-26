#!/bin/bash
# Fetches the source models named in sources.txt from Microsoft's Rocketbox library (MIT licence) into ./src
mkdir -p src && cd src
BASE=https://raw.githubusercontent.com/microsoft/Microsoft-Rocketbox/0943055db6ec570bcef9f2c8b41c9e5467c808f9
xargs -P 8 -I{} sh -c '[ -s "$(basename "{}")" ] || curl -sfL -o "$(basename "{}")" "'$BASE'/{}" || echo "failed {}"' < ../sources.txt
