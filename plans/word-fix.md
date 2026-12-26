---
title: 日本語修正（docs/word-fix）の計画
type: log
description: 日本語修正指示書に従い、用語表と繰り返しパターンを対象ファイルへ適用する作業計画
tags: [plan, japanese-wording]
keywords: [日本語修正, 用語の決まり, README, DEVELOPERS, HANDOFF, package.json]
---

# 日本語修正の計画

## 目的

指示書「日本語修正指示-vscode-gws-extension.md」の置き換え表と繰り返しパターンを、指示書の対象ファイルに適用する。挙動（コマンドID・設定キー・送信内容）は変えない。

## 変更するファイル

- README.md（置き換え表の項目。検討メモの構成は残す）
- DEVELOPERS.md（コマンド名の呼び名を現在のpackage.jsonに合わせる）
- docs/README.md（spec・ddrの説明文）
- HANDOFF.md（担当の呼称、見出し）
- package.json（コマンド名、設定の説明）
- src/extension.ts、src/webview/App.tsx、src/webview/EditorApp.tsx（画面の文とコメント）
- docs/spec/ の3件（画面に出る文言。ファイル名は変えない）

## 指示書が作られた後に変わっていた点

指示書は2026-12-26時点のソースで作られている。origin/main（8d25c9c）では、AGENTS.mdの「未実装」の記述、DEVELOPERS.mdの「未実装」「バンドル未実施」の記述、docs/README.mdのspec一覧は既に直っている。これらは現在のsrc/と照合し、直っているものは変えない。

## 変えないもの

- 指示書の用語表に無い語（「メインエディタ」を含むファイル名、コード内のクラス名・コメントの一部）。
- 指示書に無い改名・構成変更。`docs/spec/メインエディタにReact Webviewを表示する.md` は改名しない（報告して確認する）。
- README.md の検討メモ（9節以降の将来構想）の書き直し。表の項目だけを直す。
- 迷う箇所は変えず、報告の一覧に載せる。

## 検証

`npm run compile`、`npm run lint`、`npm test` を実行する。文言変更による失敗があれば切り分けて報告する。
