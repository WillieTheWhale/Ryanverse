#!/bin/bash
# usage: wb.sh <outfile> <timestamp> <url> [flag=id_]
out=$1; ts=$2; url=$3; fl=${4:-id_}
for i in 1 2 3 4; do
  curl -s -L -m 90 -o "$out" -w "%{http_code} %{size_download}\n" "https://web.archive.org/web/${ts}${fl}/${url}" | tee /tmp/wbcode
  grep -q '^200' /tmp/wbcode && break; sleep 6
done
