#!/bin/zsh
# usage: ia.sh search "<lucene query>" [rows]   | ia.sh files <identifier>
UA="Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36"
case $1 in
 search) sleep 0.3; curl -s -A "$UA" -G "https://archive.org/advancedsearch.php" --data-urlencode "q=$2" --data-urlencode "fl[]=identifier" --data-urlencode "fl[]=title" --data-urlencode "rows=${3:-30}" --data-urlencode "output=json" | python3 -I -c 'import sys,json
for d in json.load(sys.stdin)["response"]["docs"]: print(d["identifier"],"|",str(d.get("title"))[:70])';;
 files) sleep 0.3; curl -s -A "$UA" "https://archive.org/metadata/$2" | python3 -I -c 'import sys,json
m=json.load(sys.stdin); md=m.get("metadata",{}); print("LIC",md.get("licenseurl"),"|",md.get("creator"),"|",md.get("date"))
for f in m.get("files",[]): print(f["name"],f.get("size"),f.get("format"))';;
esac
