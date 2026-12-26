---
title: mainレビュー指摘の修正計画（2回目）
type: plan
description: main（c6560b3）の定期レビューの指摘4件（認証情報入りURL・README・HANDOFF・旧文言）を修正する計画
tags: [plan, review, vscode-extension]
keywords: [apiBaseUrl, 認証情報, README, HANDOFF, エディタ領域, 仕様書, index.jsonl, レビュー指摘]
---

# mainレビュー指摘の修正計画（2回目）

ユーザがチャットで承認した。issueは作成せず、worktreeで作業して`claude/clever-euler-5cnu0f`へ取り込む。

## 実施内容

1. 認証情報を含む`apiBaseUrl`を不正なURLとしてエラーにし、テストを追加する。エラー文とspecも更新する。
   `plans/main-review-fixes.md`は、PR #10を作成してマージした事実に合わせる。
2. README.mdで断定形になっていた将来構想を、提案の表現に戻す。決定の記録が無いためDDRは作らない。
   対象は冒頭、7節、8節、10節、14節、19節とする。
3. HANDOFF.mdの定義に、AI同士の引き継ぎを戻す。
4. 「メインエディタ領域」「メインエディタサンプル」を「エディタ領域」に、「正史仕様」を「仕様書」にそろえる。
   `docs/`配下の`index.jsonl`は`dev-tools/src/extract-frontmatter.sh`で再生成する。

## 対象外

- 既存DDRの変更
- specのファイル名と題名（「メインエディタに…」）の変更
- `.claude/rules/`内の「メインエディタ領域」
- 上記以外の新たな言い換え

## 検証方法

- `npm run compile`、`npm run lint`、`npm test`、`tests/`のbashテストを実行する。
- `vscode-extension-code-reviewer`で差分をレビューする。
- 結果を報告し、マージとpushの前にユーザの承認を待つ。
