---
title: 開発者向けドキュメント
type: guide
description: vscode-gws-extensionの開発に参加する人向けの動作環境・関連ドキュメントへの入り口をまとめたガイド
tags: [developers, guide]
keywords: [vscode拡張, typescript, ディレクトリ構成, 最新仕様, issue-mr-flow, ビルド, リリース手順]
---

# 開発者向けドキュメント

`vscode-gws-extension` の開発に参加する人向けのドキュメント。プロジェクト概要は
[AGENTS.md](AGENTS.md)、コーディング規約・ディレクトリ構成などの詳細ルールは
[.claude/rules/](.claude/rules/) 配下を参照。

## 動作環境

- Node.js / npm: `package.json` の `engines` は現時点で明示していないが、動作確認は
  Node.js v22.15.0 / npm 10.8.2 で行った（`yo code`実行時の`npm warn EBADENGINE`より、devDependency
  の一部（`which@7.0.0`）はNode 22.22.2以降を要求している。実害は確認されていないが、Nodeの
  バージョンを上げる場合はこの点に留意する）。
- VS Code本体のバージョン要件は `package.json` の `engines.vscode`（`^1.125.0`）を基準とする。

## ソースから実行する

1. `npm install` で依存関係をインストールする。
2. VS Codeでこのリポジトリを開き、`F5`（`Run Extension`）でExtension Development Hostを起動する
   （`.vscode/launch.json`の`preLaunchTask`により`npm run compile`が自動実行される）。
3. 起動したウィンドウで、次のサンプルの動作を確認する。
   - コマンドパレットから `Hello World` を実行すると、メッセージが表示される。
   - Activity Barの「GWS」を選ぶと、サイドバーにReact Webviewが表示される。
   - コマンドパレットから「GWS: メインエディタにReact Webviewを開く（サンプル）」を実行すると、
     メインエディタ領域にReact Webviewが表示される。
   - ワークスペース内のファイルを右クリックし、「GWS: 選択ファイルを外部APIに送信（サンプル）」を
     実行すると、ファイルの相対パスが外部APIへ送信される。送信先のPython APIは別途起動しておく。

## ディレクトリ構成

拡張ホスト側のコードは `src/extension.ts` と `src/apiRequest.ts`、React Webviewのコードは
`src/webview/` に置く。詳細は
[.claude/rules/directory-structure.md](.claude/rules/directory-structure.md) を参照。

主な機能とその最新仕様（`docs/spec/`）は [docs/README.md](docs/README.md) を参照。

## 実装フロー

新機能の追加や既存動作の変更を行う前に、必ずissueの起票→設計ドキュメント作成→ユーザの承認→
（必要に応じて）planモードでの合意→実装、という手順を踏む。詳細は
[.claude/skills/issue-mr-flow/SKILL.md](.claude/skills/issue-mr-flow/SKILL.md)（唯一の実装フロー定義）を参照。
拡張本体を実装する手順は
[.claude/skills/vscode-extension-implement/SKILL.md](.claude/skills/vscode-extension-implement/SKILL.md)
を参照。

## テスト

`tests/` 配下に、`dev-tools/`配下のbashスクリプトに対する単体テストがある。一覧・実行方法は
[tests/README.md](tests/README.md) を参照。

拡張本体のテストは `src/test/` に配置し、`npm test` で実行する。テストの実行には
`@vscode/test-cli` と `@vscode/test-electron` を使う。テスト中は `src/test/fixtures/workspace/` を
ワークスペースとして開く。初回の実行時には、VS Code本体が自動でダウンロードされる。

## ビルド

- `npm run compile`: 拡張ホスト側を `tsc` で `out/` へコンパイルし、Webview側の型チェックを行った後、
  `esbuild.js` でWebviewを `out/webview/` へバンドルする（1回限り）。
- `npm run watch`: 拡張ホスト側のファイル変更を監視しながらコンパイルする。
- `npm run watch:webview`: Webview側のファイル変更を監視しながらバンドルする。
- `npm run lint`: `eslint src` でLintを実行する。
- `npm test`: `vscode-test`（`@vscode/test-cli`）でテストを実行する（`pretest`で`compile`と`lint`が
  先に走る）。

esbuildでバンドルするのはWebview側だけであり、拡張ホスト側は `tsc` の出力をそのまま使う。
VSIXに含めないファイルは `.vscodeignore` で指定する。

**TODO**: `vsce package`によるパッケージング・Marketplace配布方針は未確定。

## リリース時の手順

**TODO**: 配布方法（Marketplace公開／内部配布等）は未確定。

## 未整備・今後整理する点

- パッケージングとリリースの手順は未確定である。
