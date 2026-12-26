---
title: mainレビュー指摘の修正計画
type: plan
description: mainレビューの指摘6件（API送信・配布物・文書・nonce・テスト）を修正する計画
tags: [plan, review, vscode-extension]
keywords: [sendFileToApi, apiBaseUrl, vscodeignore, nonce, レビュー指摘, ワークスペース外, テスト]
---

# mainレビュー指摘の修正計画

2026-12-26にユーザが承認した。issueは作成せず、`claude/adoring-cannon-dnmojw`で作業する。

追記: 当初は「PRの作成」を対象外としていたが、実際には
[PR #10](https://github.com/yuki-matsu783/vscode-gws-extension/pull/10)を作成し、2026-12-26にmainへマージした。

## 実施内容

1. 応答は`res.text()`で読み、JSONとして解析できる場合だけ整形する。処理は`src/apiRequest.ts`に分ける。
2. ワークスペース外のファイルは送信せず警告する。`apiBaseUrl`は末尾スラッシュを正規化し、
   http/https以外のスキームを拒否する。
3. zip 3件をリポジトリから外し、`.gitignore`に`*.zip`を追加する。`.vscodeignore`に開発用ファイルを
   追加する。`index.jsonl`はgit管理下の生成物であるため、VSIXからだけ除外する。
4. `AGENTS.md`と`DEVELOPERS.md`を現在の実装に合わせる。
5. `AGENTS.md`の表記を「ユーザ」に統一し、「観点」の但し書きを追加する。
6. nonceを`crypto.randomBytes`で生成する。`package.json`の`description`を記入し、`Sample test`を
   実際の動作を確認するテストに置き換える。

## 対象外

- 他の文書に残る用語の一括置換
- 既存DDRの変更
- git履歴の書き換え

## 検証方法

- `npm run compile`、`npm run lint`、`npm test`を実行する。
- `vsce ls`でVSIXに入るファイルを確認する。
