#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "$0")/.."

if [[ ${1:-} == --github ]]; then
  if [[ ! ${2:-} =~ ^[A-Za-z0-9-]+/[A-Za-z0-9_.-]+$ ]]; then
    echo 'Usage: bash evidence/capture.sh --github OWNER/REPOSITORY' >&2
    exit 2
  fi

  api="https://api.github.com/repos/$2"
  info=$(curl -fsS --max-time 30 "$api" | jq '{full_name, fork, parent: .parent.full_name, default_branch}')
  jq -e '.fork and (.parent == "ibm-developer-skills-network/expressBookReviews")' \
    <<<"$info" >/dev/null
  {
    printf '$ curl -fsS --max-time 30 %q | jq %q\n' "$api" \
      '{full_name, fork, parent: .parent.full_name, default_branch}'
    printf '%s\n' "$info"
  } > evidence/githubrepo.txt
  jq -r '"https://github.com/\(.full_name)/blob/\(.default_branch)/final_project/router/general.js"' \
    <<<"$info" > evidence/general-url.txt
  exit
fi

temp=$(mktemp -d)
server_pid=
cleanup() {
  if [[ -n $server_pid ]]; then
    kill "$server_pid" 2>/dev/null || true
    wait "$server_pid" 2>/dev/null || true
  fi
  rm -rf -- "$temp"
}
trap cleanup EXIT

PORT=0 node index.js > "$temp/server.log" 2>&1 &
server_pid=$!
port=
for ((attempt=0; attempt<100; attempt++)); do
  port=$(sed -n 's/^Bookshop listening on port //p' "$temp/server.log")
  if [[ -n $port ]]; then break; fi
  if ! kill -0 "$server_pid" 2>/dev/null; then break; fi
  sleep 0.05
done
if [[ -z $port ]]; then
  cat "$temp/server.log" >&2
  exit 1
fi

base="http://127.0.0.1:$port"
cd -- "$temp"

record() {
  local name=$1 filter=$2
  shift 2
  local -a command=(curl -fsS --max-time 10 "$@")
  local output
  output=$("${command[@]}")
  if ! jq -e "$filter" <<<"$output" >/dev/null; then
    printf '%s failed its check. Response: %s\n' "$name" "$output" >&2
    return 1
  fi
  {
    if [[ -s $name.txt ]]; then printf '\n'; fi
    printf '$'
    printf ' %q' "${command[@]}"
    printf ' | jq .\n'
    jq . <<<"$output"
  } >> "$name.txt"
}

record getallbooks 'type == "object" and length == 10' "$base/"
record getbooksbyISBN '.title == "Things Fall Apart"' "$base/isbn/1"
record getbooksbyauthor 'keys == ["4", "5", "6", "7"] and all(.[]; .author == "Unknown")' \
  "$base/author/Unknown"
record getbooksbytitle '."8".author == "Jane Austen" and length == 1' \
  "$base/title/Pride%20and%20Prejudice"
record getbookreview '. == {}' "$base/review/1"

credentials='{"username":"reviewer","password":"bookshop-demo-password"}'
json=(-H 'Content-Type: application/json')
record register '.message == "User successfully registered."' \
  "${json[@]}" -d "$credentials" "$base/register"
record login '.message == "Login successful."' \
  -c reviewer.cookies "${json[@]}" -d "$credentials" "$base/customer/login"

update=(-b reviewer.cookies -X PUT "${json[@]}")
record reviewadded '.message == "Review added." and .reviews.reviewer == "A memorable novel."' \
  "${update[@]}" -d '{"review":"A memorable novel."}' "$base/customer/auth/review/1"
record reviewadded '.message == "Review updated." and .reviews.reviewer == "An enduring novel."' \
  "${update[@]}" -d '{"review":"An enduring novel."}' "$base/customer/auth/review/1"
record reviewadded '.reviewer == "An enduring novel."' "$base/review/1"
record deletereview '.message == "Review deleted." and .reviews == {}' \
  -b reviewer.cookies -X DELETE "$base/customer/auth/review/1"
record deletereview '. == {}' "$base/review/1"

cd -- "$OLDPWD"
BOOKSHOP_URL="$base" node <<'NODE'
const assert = require('node:assert/strict');
const {
  getAllBooks, getBookByISBN, getBooksByAuthor, getBooksByTitle
} = require('./router/general.js');

async function check() {
  const [all, isbn, author, title] = await Promise.all([
    getAllBooks(),
    getBookByISBN(1),
    getBooksByAuthor('Honoré de Balzac'),
    getBooksByTitle('Pride and Prejudice')
  ]);
  assert.equal(Object.keys(all).length, 10);
  assert.deepEqual(isbn, all[1]);
  assert.deepEqual(author, { 9: all[9] });
  assert.deepEqual(title, { 8: all[8] });
}

check().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
NODE

if [[ ${1:-} != --check ]]; then
  cp -- "$temp/"*.txt evidence/
fi
