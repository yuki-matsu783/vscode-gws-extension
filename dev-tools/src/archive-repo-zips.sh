#!/usr/bin/env bash
# GitHubリポジトリのzipを取得し、origin/mainから作ったブランチへコミットしてpushする。
# 使い方・仕様: dev-tools/docs/spec/archive-repo-zips.md
set -euo pipefail

usage() {
  cat <<'USAGE'
Usage: archive-repo-zips.sh [options] <repo>...
  <repo>            リポジトリ名、または owner/name
  -b <branch>       コミット先ブランチ（既定: archive-repo-zips-YYYYmmdd-HHMMSS）
  -r <ref>          取得するref（既定: main）
  -d <dir>          ローカルのリポジトリを置いた親ディレクトリ（既定: このリポジトリの親）
  -n                dry run（取得と検査のみ。ブランチ作成もpushもしない）
  --allow-public    非公開リポジトリを公開リポジトリへpushすることを許可する
  --allow-findings  秘密情報らしき検出があっても続行する
USAGE
}

die() { echo "error: $*" >&2; exit 1; }

# macOSのunzipは日本語ファイル名の展開に失敗するためdittoを優先する
extract_zip() {
  if command -v ditto >/dev/null 2>&1; then
    ditto -x -k "$1" "$2" </dev/null
  else
    unzip -qq -o "$1" -d "$2" </dev/null
  fi
}

# 展開済みディレクトリ内の秘密情報らしきファイルのパスを出力する（値は出力しない）
scan_dir() {
  (
    cd "$1"
    find . -type f \( -name '.env' -o -name '.env.*' -o -name '*.pem' -o -name '*.key' \
      -o -name '*.p12' -o -name '*.pfx' -o -name 'id_rsa' -o -name 'id_ed25519' \
      -o -name 'credentials*.json' \
      -o -name 'client_secret*.json' \) ! -name '.env.example' ! -name '.env.sample' \
      | sed 's/^/filename: /'
    # .npmrc・.netrc は設定だけのものが多いので、ファイル名では検出せず、認証情報の行があるときだけ検出する
    # （${VAR} で環境変数を参照するだけの行は除く）
    { LC_ALL=C grep -rlaE --include='.npmrc' --include='.netrc' \
        -e '(_authToken|_auth|_password)[[:space:]]*=[[:space:]]*[^$[:space:]]' -e '(^|[[:space:]])password[[:space:]]+[^[:space:]]' . \
        || [ $? -eq 1 ]; } | sed 's/^/content: /'
    { LC_ALL=C grep -rlaE -e '-----BEGIN [A-Z ]*PRIVATE KEY-----|gh[pousr]_[A-Za-z0-9]{36}|github_pat_[A-Za-z0-9_]{40,}|AKIA[0-9A-Z]{16}|sk-ant-[A-Za-z0-9_-]{20,}|sk-(proj-)?[A-Za-z0-9]{32,}|AIza[0-9A-Za-z_-]{35}|xox[abprs]-[0-9A-Za-z-]{20,}' . || [ $? -eq 1 ]; } \
      | sed 's/^/content: /'
  )
}

# ローカルに同じリポジトリがあれば、そのmainをpushする（無ければ飛ばす。強制pushはしない）
push_local_main() {
  local full="$1" dir="$2" dry_run="$3" url ahead
  if [ ! -e "$dir/.git" ]; then
    echo "local: $full: なし（skip）"
    return 0
  fi
  url="$(git -C "$dir" remote get-url origin 2>/dev/null || true)"
  url="${url%.git}"
  case "$url" in
    *github.com/"$full"|*github.com:"$full") ;;
    *) echo "local: $full: $dir のoriginが一致しない（skip）"; return 0 ;;
  esac
  if ! git -C "$dir" show-ref --verify --quiet refs/heads/main; then
    echo "local: $full: mainブランチなし（skip）"
    return 0
  fi
  if [ "$dry_run" -eq 1 ]; then
    ahead="$(git -C "$dir" rev-list --count origin/main..main)"
    echo "local: $full: 未push ${ahead}件（dry runのためpushしない）"
    return 0
  fi
  echo "local: $full: mainをpush"
  git -C "$dir" push origin refs/heads/main:refs/heads/main \
    || die "$full: mainのpushに失敗（ローカルとリモートを確認してください）"
}

main() {
  local branch ref=main dry_run=0 allow_public=0 allow_findings=0 local_base=""
  branch="archive-repo-zips-$(date +%Y%m%d-%H%M%S)"
  local repos=()
  while [ $# -gt 0 ]; do
    case "$1" in
      -b) [ $# -ge 2 ] || die "-b needs a value"; branch="$2"; shift ;;
      -r) [ $# -ge 2 ] || die "-r needs a value"; ref="$2"; shift ;;
      -d) [ $# -ge 2 ] || die "-d needs a value"; local_base="$2"; shift ;;
      -n) dry_run=1 ;;
      --allow-public) allow_public=1 ;;
      --allow-findings) allow_findings=1 ;;
      -h|--help) usage; return 0 ;;
      -*) die "unknown option: $1" ;;
      *) repos+=("$1") ;;
    esac
    shift
  done
  [ ${#repos[@]} -gt 0 ] || { usage >&2; return 1; }

  local root owner dest_visibility
  root="$(git rev-parse --show-toplevel)"
  [ -n "$local_base" ] || local_base="$(dirname "$root")"
  [ -d "$local_base" ] || die "not a directory: $local_base"
  local_base="$(cd "$local_base" && pwd)"
  cd "$root"
  owner="$(gh repo view --json owner --jq .owner.login)"
  dest_visibility="$(gh repo view --json visibility --jq .visibility)"
  git check-ref-format --branch "$branch" >/dev/null || die "invalid branch: $branch"
  if git show-ref --verify --quiet "refs/heads/$branch" \
    || [ -n "$(git ls-remote --heads origin "$branch")" ]; then
    die "branch already exists: $branch"
  fi

  # EXIT trapから参照するためlocalにしない
  work="$(mktemp -d)"
  trap 'git worktree remove --force "$work/tree" >/dev/null 2>&1 || true; rm -rf "$work"' EXIT
  mkdir "$work/zips" "$work/extract"

  local repo full name zip visibility result size findings=""
  for repo in "${repos[@]}"; do
    case "$repo" in */*) full="$repo" ;; *) full="$owner/$repo" ;; esac
    visibility="$(gh repo view "$full" --json visibility --jq .visibility)"
    if [ "$dest_visibility" = PUBLIC ] && [ "$visibility" != PUBLIC ] \
      && [ "$allow_public" -eq 0 ] && [ "$dry_run" -eq 0 ]; then
      die "$full is $visibility but the destination is PUBLIC (use --allow-public)"
    fi
  done
  for repo in "${repos[@]}"; do
    case "$repo" in */*) full="$repo" ;; *) full="$owner/$repo" ;; esac
    push_local_main "$full" "$local_base/${full##*/}" "$dry_run"
  done

  for repo in "${repos[@]}"; do
    case "$repo" in */*) full="$repo" ;; *) full="$owner/$repo" ;; esac
    name="${full##*/}"
    zip="$work/zips/$name-${ref//\//-}.zip"
    [ ! -e "$zip" ] || die "duplicate repository name: $name"

    echo "download: $full@$ref "
    gh api "repos/$full/zipball/$ref" > "$zip"
    unzip -tqq "$zip" >/dev/null || die "broken zip: $full"
    size="$(wc -c < "$zip" | tr -d ' ')"
    echo "  size: $size bytes"
    [ "$size" -lt 104857600 ] || die "$name: over GitHub's 100MB file limit"

    mkdir "$work/extract/$name"
    extract_zip "$zip" "$work/extract/$name"
    result="$(scan_dir "$work/extract/$name")"
    if [ -n "$result" ]; then
      findings="$findings$(printf '%s\n' "$result" | sed "s|^|  $name |")"$'\n'
    fi
  done

  if [ -n "$findings" ]; then
    echo "possible secrets:"
    printf '%s' "$findings"
    if [ "$allow_findings" -eq 0 ] && [ "$dry_run" -eq 0 ]; then
      die "aborted before commit (review the files, then use --allow-findings)"
    fi
  else
    echo "possible secrets: none"
  fi
  [ "$dry_run" -eq 0 ] || { echo "dry run: nothing committed"; return 0; }

  git fetch -q origin main
  git worktree add -q -b "$branch" "$work/tree" origin/main
  mkdir -p "$work/tree/archives"
  cp "$work"/zips/*.zip "$work/tree/archives/"
  git -C "$work/tree" add -f archives
  git -C "$work/tree" commit -q -m "chore: リポジトリのzipを一時保存" \
    -m "$(printf '%s\n' "${repos[@]}")"
  git -C "$work/tree" push -u origin "$branch"
  echo "pushed: $branch"
}

main "$@"
