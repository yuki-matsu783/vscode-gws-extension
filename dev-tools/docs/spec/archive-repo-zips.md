---
title: リポジトリzipの取得・push
type: spec
description: 複数のGitHubリポジトリのzipを取得し、専用ブランチへコミットしてpushするスクリプトの仕様
tags: [dev-tools, spec, github, archive]
keywords: [zip, zipball, ローカルmain, 秘密情報検査, 公開リポジトリ, worktree, dry run]
---

# archive-repo-zips.sh

## 目的

複数のGitHubリポジトリの内容を、zipとしてこのリポジトリのブランチにまとめて保存する。

## 使い方

```bash
# 取得と検査のみ（何もpushしない）
bash dev-tools/src/archive-repo-zips.sh -n <repo>...
# 実行
bash dev-tools/src/archive-repo-zips.sh [-b <branch>] [-r <ref>] [-d <dir>] <repo>...
```

| オプション | 内容 |
|---|---|
| `-b` | コミット先ブランチ（既定 `archive-repo-zips-日時`。既存ブランチは指定不可） |
| `-r` | 取得するref（既定 `main`） |
| `-d` | ローカルのリポジトリを置いた親ディレクトリ（既定: このリポジトリの親） |
| `-n` | dry run |
| `--allow-public` | 非公開リポジトリを公開リポジトリへpushすることを許可 |
| `--allow-findings` | 秘密情報らしき検出があっても続行 |

## 動作

1. 公開可否を確認する。
2. `<dir>/<repo>` があり、originが一致すれば、そのローカル`main`をpushする。無ければ飛ばす。
   強制pushはせず、失敗したら停止する（手動で統合してから再実行する）。
3. zipを取得し、100MB未満であることと、秘密情報らしきファイル名・文字列が無いことを確認する。
4. `origin/main`から作ったブランチの`archives/`へzipをコミットしてpushする。一時worktreeを使うため、
   作業中のブランチ・ファイルは変わらない。

## 注意

- `--allow-findings`は全検出を許可する。先に`-n`で一覧を出し、中身を確認してから付ける。
- 検査は簡易なもので、zip内のzipやGit履歴は対象外。
- 手順2はzipの検査より前に行う。
- 前提: `git`, `gh`（認証済み）, `unzip`。展開はmacOSでは`ditto`を使う。macOSで動作確認済み、
  git bashでは未確認。
