#!/bin/zsh
cd "$(dirname $0)/../../.."
source scripts/env.sh
node notes/period/_scripts/wbshot.mjs lj-whitaker-2004 20040609123102 "http://www.livejournal.com:80/users/whitaker/"
node notes/period/_scripts/wbshot.mjs ubb-central-2001 20011216182509 "http://www.ubbcentral.com:80/cgi-bin/ultimatebb.cgi"
node notes/period/_scripts/wbshot.mjs myspace-tom-2006 20060311153235 "http://www.myspace.com:80/Tom"
node notes/period/_scripts/wbshot.mjs vh1-2000 20001018143638 "http://www.vh1.com:80/"
node notes/period/_scripts/wbshot.mjs pepsi-1996 19961219003038 "http://www.pepsi.com:80/"
node notes/period/_scripts/wbshot.mjs nin-2000 20000229171543 "http://www.nin.com:80/"
echo QUEUE DONE
