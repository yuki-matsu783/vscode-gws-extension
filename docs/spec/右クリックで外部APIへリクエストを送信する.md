---
title: 右クリックで外部APIへリクエストを送信する（サンプル）
type: spec
description: エディタ/エクスプローラの右クリックメニューから、選択ファイルのパスをローカルPython API(FastAPI)へPOST送信するサンプルコマンドの仕様
resource: https://github.com/yuki-matsu783/vscode-gws-extension/issues/4
tags: [vscode-extension, context-menu, http-client, sample]
keywords: [sendFileToApi, editor/context, explorer/context, apiBaseUrl, fetch, POST, analyze, タイムアウト]
---

# 右クリックで外部APIへリクエストを送信する（サンプル）

## 背景・目的

[README.md](../../README.md) が想定する全体構成（VS Code拡張 ↔ HTTP ↔ ローカルPython API(FastAPI) ↔
Playwright ↔ Chrome ↔ NotebookLM）のうち、「拡張側からローカルPython APIへHTTPリクエストを送る」
という最小限の通信経路を、右クリックコンテキストメニューを起点としたサンプルとして実装する
（issue #4）。Python API本体の実装・起動連携・NotebookLM連携は別リポジトリ／別issueのスコープであり、
本仕様は拡張側の「送信する」部分のみを対象とする。

## 仕様

### コマンド・メニュー

- コマンドID: `vscode-gws-extension.sendFileToApi`
- タイトル: 「GWS: 選択ファイルを外部APIに送信（サンプル）」
- 表示箇所: エディタの右クリックメニュー（`editor/context`）およびエクスプローラの右クリック
  メニュー（`explorer/context`）の両方。いずれも `resourceScheme == file` の場合のみ表示する。
- 実装: [src/extension.ts](../../src/extension.ts) の `sendFileToApi` 関数。`activate()` 内で
  `vscode.commands.registerCommand` により登録する。

### 対象ファイルの決定

- エクスプローラからの呼び出しでは、選択ファイルのURI（`uri`引数）を使う。
- エディタからの呼び出しでは、対象ドキュメントのURI（`uri`引数）を使う。`uri`が渡らない場合
  （コマンドパレット経由等）は `vscode.window.activeTextEditor` のドキュメントURIにフォールバックし、
  それも無ければ警告メッセージを表示して終了する。
- エクスプローラで複数ファイルを選択した場合（`uris`引数が2件以上）、**サンプル実装の制約として
  先頭の1件のみ送信**し、情報メッセージでその旨を通知する。
- 対象ファイルがワークスペースに含まれない場合（`vscode.workspace.getWorkspaceFolder()` が
  `undefined` を返す場合）は、警告メッセージを表示し、**送信しない**。`asRelativePath()` は
  ワークスペース外のファイルに対して絶対パスを返すため、ユーザ名などを含むパスの送信を防ぐ。

### リクエスト内容

- 対象ファイルは `vscode.workspace.asRelativePath()` でワークスペース相対パスに変換する。
- 送信先: `${apiBaseUrl}/analyze`（`apiBaseUrl`は下記「設定項目」参照）。末尾のスラッシュは、有無や
  個数によらず正規化する。クエリとフラグメントは取り除く。
- `apiBaseUrl` をURLとして解釈できない場合、スキームがhttp/https以外の場合、認証情報（ユーザ名・
  パスワード）を含む場合は、エラーメッセージを表示し、送信しない。エラーメッセージには設定値を表示しない。
- メソッド: `POST`、ヘッダ `Content-Type: application/json`
- ボディ: `{ "path": "<相対パス>" }`
- HTTPクライアント: 追加ライブラリは導入せず、Node.js/TypeScript標準のグローバル `fetch` を使用する
  （`tsconfig.json` の `lib: ES2022` + `@types/node@24.x` で型定義込みで利用可能なため、
  axios等の新規依存は不要と判断）。
- タイムアウト: `AbortController` により5秒でリクエストを中断する。

### レスポンス・エラー処理

- 成功時（`res.ok`）: レスポンスボディを `res.text()` で読み取る。JSONとして解析できる場合は
  空白を除いて整形し、解析できない場合は本文をそのまま使う。200文字を超える部分は切り詰めて
  `vscode.window.showInformationMessage` で表示する。
- 非2xxレスポンス時: `vscode.window.showErrorMessage` でHTTPステータスと、Python APIが
  起動しているか確認するよう促す文言を表示する。
- タイムアウト・接続エラー時: 同様に `vscode.window.showErrorMessage` でエラー内容（タイムアウト or
  エラーメッセージ）を表示する。

## 影響範囲

- [package.json](../../package.json): `contributes.commands` / `contributes.menus`
  （`editor/context`, `explorer/context`） / `contributes.configuration`
  （`vscode-gws-extension.apiBaseUrl`）を追加。
- [src/extension.ts](../../src/extension.ts): `sendFileToApi` コマンドの実装を追加。既存の
  `helloWorld` コマンドはそのまま維持。
- [src/apiRequest.ts](../../src/apiRequest.ts): 送信先URLの作成と応答の整形を行う。vscode APIには
  依存しない。
- [src/test/apiRequest.test.ts](../../src/test/apiRequest.test.ts): `src/apiRequest.ts` の単体テスト。
- [src/test/extension.test.ts](../../src/test/extension.test.ts): コマンドの登録と、モックサーバを使った
  送信処理のテスト。

## 設定項目

| 設定キー | 型 | 既定値 | 説明 |
|---|---|---|---|
| `vscode-gws-extension.apiBaseUrl` | string | `http://localhost:8000` | ローカルPython API(FastAPI)のベースURL。httpまたはhttpsのURLを指定する。ユーザ名とパスワードは含められない。将来的にAPI起動時の動的ポート通知（README.md想定）と連携する場合は、この設定値を実行時に上書きする形が候補になる。 |

## 未決定事項・懸念点

- **Python API側のエンドポイント契約は仮決め**: `POST /analyze`, body `{ "path": string }` という
  形式は本リポジトリ側で暫定的に定めたものであり、Python API実装リポジトリ側との正式なすり合わせは
  未実施（issue #4時点）。エンドポイント名・レスポンス形式は今後変わる可能性がある。
- **Python API起動連携は対象外**: README.mdが想定する「拡張activate時にPython APIを自動起動し、
  動的ポートを通知する」仕組みは本サンプルには含まれない。ユーザが事前にPython APIを起動しておく必要がある。
  この点は別issueで対応する。
- **複数ファイル選択時の一括送信は未対応**: 現状は先頭の1件のみを送信するサンプル実装に留まる。
  NotebookLM連携（README.md 13節）で必要になる複数ファイルの一括送信は今後の拡張課題。
- **Python API実体との疎通は自動テストの対象外**: 送信処理はモックサーバで検証する。CI環境に
  Python APIが存在しないため、実体との疎通はF5でExtension Development Hostを起動して目視で確認する。
