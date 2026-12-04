#!/bin/bash
input=$(cat)
file=$(jq -r '.toolCall.args.TargetFile // empty' <<< "$input")
ws=$(jq -r '.workspacePaths[0]' <<< "$input")
err=$(jq -r '.error // empty' <<< "$input")

# Bỏ qua nếu tool lỗi hoặc file không tồn tại
if [ -z "$file" ] || [ -n "$err" ] || [ ! -f "$file" ]; then
  echo '{}'; exit 0
fi

report_dir="$ws/.agents/reports"
mkdir -p "$report_dir"
report="$report_dir/$(echo "$file" | cksum | cut -d' ' -f1).txt"

# 1) Prettier
case "$file" in
  *.cls|*.trigger|*.js|*.html|*.css)
    (cd "$ws" && npx --no-install prettier --write "$file") >&2
    ;;
esac

# 2) PMD: chỉ Apex, dùng ruleset mặc định
case "$file" in
  *.cls|*.trigger)
    pmd check -d "$file" -R rulesets/apex/quickstart.xml -f text > "$report" 2>/dev/null
    [ -s "$report" ] || rm -f "$report"   # sạch lỗi thì xóa report cũ
    ;;
  *)
    rm -f "$report"
    ;;
esac

echo '{}'