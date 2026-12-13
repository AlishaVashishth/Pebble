#!/usr/bin/env bash
# Pebble smoke test — run after `docker compose up -d` (locally or on EC2).
# Usage: ./scripts/smoke.sh [BASE_URL] [WITH_VIDEO]
#   BASE_URL    default http://localhost
#   WITH_VIDEO  default auto: runs a real video job only if Azure vars are set
# Exits non-zero on the first failure.

set -u
BASE_URL="${1:-http://localhost}"
WITH_VIDEO="${2:-auto}"

pass=0
fail=0

ok()   { echo "PASS: $*"; pass=$((pass+1)); }
bad()  { echo "FAIL: $*"; fail=$((fail+1)); exit 1; }

need_python() { command -v python3 >/dev/null 2>&1 || bad "python3 is required for this smoke test"; }
need_python
command -v curl >/dev/null 2>&1 || { echo "FAIL: curl is required"; exit 1; }

jsonget() { python3 -c "import sys,json;d=json.load(sys.stdin);print(d$1)" 2>/dev/null; }

echo "== Smoke test against $BASE_URL =="

# ── 1. health ───────────────────────────────────────────────────────────────
health=$(curl -s -m 20 "$BASE_URL/api/health")
echo "health: $health"
echo "$health" | grep -q '"status":"ok"' && echo "$health" | grep -q '"db":true' \
    && ok "health via nginx" || bad "health endpoint returned: $health"

# ── 2. frontend serves the SPA ──────────────────────────────────────────────
index=$(curl -s -m 20 "$BASE_URL/")
echo "$index" | grep -qi "<div id" && echo "$index" | grep -qi "script" \
    && ok "frontend index.html served" || bad "frontend index.html not served"

# ── 3. SPA deep link ────────────────────────────────────────────────────────
code=$(curl -s -o /dev/null -w "%{http_code}" -m 20 "$BASE_URL/playground")
[ "$code" = "200" ] && ok "deep link /playground -> 200" || bad "/playground -> $code"

# ── 4. register + login ─────────────────────────────────────────────────────
email="smoke-$(date +%s)@example.com"
reg=$(curl -s -m 20 -X POST "$BASE_URL/api/auth/register" \
    -H "Content-Type: application/json" \
    -d "{\"name\":\"Smoke Test\",\"email\":\"$email\",\"password\":\"smoke-password-123\"}")
echo "$reg" | jsonget "['email']" >/dev/null && ok "register 201" || bad "register failed: $reg"

login=$(curl -s -m 20 -X POST "$BASE_URL/api/auth/login" \
    -H "Content-Type: application/json" \
    -d "{\"email\":\"$email\",\"password\":\"smoke-password-123\"}")
token=$(echo "$login" | jsonget "['access_token']")
[ -n "$token" ] && ok "login returns access_token" || bad "login failed: $login"

code=$(curl -s -o /dev/null -w "%{http_code}" -m 20 "$BASE_URL/api/users/me")
[ "$code" = "401" ] || [ "$code" = "403" ] && ok "users/me without token -> $code" || bad "users/me without token -> $code"

me=$(curl -s -m 20 "$BASE_URL/api/users/me" -H "Authorization: Bearer $token")
echo "$me" | jsonget "['id']" >/dev/null && ok "users/me with token" || bad "users/me failed: $me"

# ── 5. conversation + chat message ─────────────────────────────────────────
conv=$(curl -s -m 20 -X POST "$BASE_URL/api/conversations" -H "Authorization: Bearer $token")
cid=$(echo "$conv" | jsonget "['id']")
[ -n "$cid" ] && ok "conversation created ($cid)" || bad "conversation create failed: $conv"

msg=$(curl -s -m 90 -X POST "$BASE_URL/api/conversations/$cid/messages" \
    -H "Authorization: Bearer $token" -H "Content-Type: application/json" \
    -d '{"role":"user","content":"Two Sum"}')
echo "chat meta: $(echo "$msg" | jsonget ".get('meta')" 2>/dev/null | head -c 200)"
echo "$msg" | grep -qi "two sum" && ok "chat message 'Two Sum' resolves" || bad "chat message failed: $(echo "$msg" | head -c 300)"

# ── 6. playground: python, java, cpp ────────────────────────────────────────
py_code='def two_sum(nums, target):
    seen = {}
    for i, n in enumerate(nums):
        if target - n in seen:
            return [seen[target - n], i]
        seen[n] = i
print(two_sum([2,7,11,15], 9))'
py=$(curl -s -m 60 -X POST "$BASE_URL/api/playground/execute" \
    -H "Authorization: Bearer $token" -H "Content-Type: application/json" \
    -d "$(python3 -c 'import json,sys;print(json.dumps({"language":"python","code":sys.argv[1],"custom_input":""}))' "$py_code")")
echo "$py" | jsonget "['status']" >/dev/null && [ "$(echo "$py" | jsonget "['status']")" = "ok" ] \
    && ok "playground python" || bad "playground python: $(echo "$py" | head -c 300)"

java_code='public class Main {
    public static void main(String[] args) {
        int[] nums = {2, 7, 11, 15};
        int target = 9;
        for (int i = 0; i < nums.length; i++)
            for (int j = i + 1; j < nums.length; j++)
                if (nums[i] + nums[j] == target)
                    System.out.println(i + " " + j);
    }
}'
java=$(curl -s -m 60 -X POST "$BASE_URL/api/playground/execute" \
    -H "Authorization: Bearer $token" -H "Content-Type: application/json" \
    -d "$(python3 -c 'import json,sys;print(json.dumps({"language":"java","code":sys.argv[1],"custom_input":""}))' "$java_code")")
[ "$(echo "$java" | jsonget "['status']")" = "ok" ] \
    && ok "playground java" || bad "playground java: $(echo "$java" | head -c 300)"

cpp_code='#include <bits/stdc++.h>
using namespace std;
int main() {
    vector<int> nums = {2, 7, 11, 15};
    int target = 9;
    unordered_map<int,int> seen;
    for (int i = 0; i < (int)nums.size(); i++) {
        if (seen.count(target - nums[i])) { cout << seen[target - nums[i]] << " " << i << endl; }
        seen[nums[i]] = i;
    }
    return 0;
}'
cpp=$(curl -s -m 60 -X POST "$BASE_URL/api/playground/execute" \
    -H "Authorization: Bearer $token" -H "Content-Type: application/json" \
    -d "$(python3 -c 'import json,sys;print(json.dumps({"language":"cpp","code":sys.argv[1],"custom_input":""}))' "$cpp_code")")
[ "$(echo "$cpp" | jsonget "['status']")" = "ok" ] \
    && ok "playground cpp" || bad "playground cpp: $(echo "$cpp" | head -c 300)"

# ── 7. optional real video job ──────────────────────────────────────────────
video_run=0
if [ "$WITH_VIDEO" = "1" ]; then video_run=1; fi
if [ "$WITH_VIDEO" = "auto" ]; then
    if docker compose version >/dev/null 2>&1 && [ -f .env ]; then
        if grep -q "^AZURE_SPEECH_KEY=..*" .env && grep -q "^AZURE_STORAGE_CONNECTION_STRING=..*" .env; then
            video_run=1
        fi
    fi
fi
if [ "$video_run" = "1" ]; then
    echo "== video job (real credentials detected) =="
    job=$(curl -s -m 30 -X POST "$BASE_URL/api/video-jobs" \
        -H "Authorization: Bearer $token" -H "Content-Type: application/json" \
        -d '{"problem_id":1,"programming_language":"python"}')
    jid=$(echo "$job" | jsonget "['id']")
    [ -n "$jid" ] && ok "video job created ($jid)" || bad "video job create failed: $(echo "$job" | head -c 300)"
    for i in $(seq 1 60); do
        sleep 5
        st=$(curl -s -m 20 "$BASE_URL/api/video-jobs/$jid" -H "Authorization: Bearer $token")
        status=$(echo "$st" | jsonget "['status']")
        echo "  poll $i: status=$status"
        case "$status" in
            completed|completed_with_errors) break ;;
            failed|error) bad "video job failed: $(echo "$st" | head -c 300)" ;;
        esac
    done
    [ "$status" = "completed" ] || [ "$status" = "completed_with_errors" ] \
        && ok "video job completed" || bad "video job did not complete in time"
    url=$(curl -s -m 20 "$BASE_URL/api/video-jobs/$jid/result" -H "Authorization: Bearer $token" | jsonget "['video_url']")
    [ -n "$url" ] && ok "video_url: ${url:0:80}..." || bad "no video_url"
    ct=$(curl -s -o /dev/null -w "%{http_code} %{content_type}" -m 60 -I "$url")
    echo "$ct" | grep -q "200" && echo "$ct" | grep -qi "video/mp4" \
        && ok "video_url serves video/mp4" || bad "video_url check: $ct"
else
    echo "SKIP: video job (set WITH_VIDEO=1 or configure Azure vars in .env to force it)"
fi

echo "== Smoke: $pass passed, 0 failed =="
exit 0
