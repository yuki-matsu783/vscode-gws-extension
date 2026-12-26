import * as assert from 'assert';
import * as http from 'http';
import { AddressInfo } from 'net';
import * as path from 'path';

// You can import and use all API from the 'vscode' module
// as well as import your extension to test it
import * as vscode from 'vscode';
import { getWebviewHtml } from '../webview/getWebviewHtml';

suite('Extension Test Suite', () => {
	vscode.window.showInformationMessage('Start all tests.');

	test('WebviewのnonceはHTML生成ごとに変わり、CSPとscriptで一致する', () => {
		const webview = { asWebviewUri: (uri: vscode.Uri) => uri } as vscode.Webview;
		const nonces = [0, 1].map(() => {
			const html = getWebviewHtml(webview, vscode.Uri.file('/ext'), ['main.js']);
			const cspNonce = /'nonce-([^']+)'/.exec(html)?.[1];
			assert.ok(cspNonce);
			assert.strictEqual(/<script nonce="([^"]+)"/.exec(html)?.[1], cspNonce);
			return cspNonce;
		});
		assert.notStrictEqual(nonces[0], nonces[1]);
	});

	test('コマンドが登録されている', async () => {
		// activationEvents が空のため、コマンド未実行の状態では拡張が未activateのままになり
		// getCommands() にも自身のコマンドが現れない。明示的にactivateしてから確認する。
		const ext = vscode.extensions.all.find((e) => e.packageJSON.name === 'vscode-gws-extension');
		await ext?.activate();

		const commands = await vscode.commands.getCommands(true);
		assert.ok(commands.includes('vscode-gws-extension.helloWorld'));
		assert.ok(commands.includes('vscode-gws-extension.sendFileToApi'));
		assert.ok(commands.includes('vscode-gws-extension.openEditorPanel'));
	});

	test('サイドバーwebview viewが定義されている', () => {
		// webview自体の描画（React部分）はCIでは検証しない（F5での目視確認に委ねる。
		// 詳細: .claude/rules/vscode-extension-style.md「テスト」）。
		// ここではpackage.jsonのmanifest定義のtypo等を防ぐ静的チェックのみ行う。
		const ext = vscode.extensions.all.find((e) => e.packageJSON.name === 'vscode-gws-extension');
		const views = ext?.packageJSON.contributes?.views?.['vscode-gws-extension-sidebar'];
		assert.ok(
			Array.isArray(views) && views.some((v: { id: string }) => v.id === 'vscode-gws-extension.sidebarView')
		);
	});
});

suite('sendFileToApi', () => {
	const config = () => vscode.workspace.getConfiguration('vscode-gws-extension');
	const originalWindow = {
		showInformationMessage: vscode.window.showInformationMessage,
		showWarningMessage: vscode.window.showWarningMessage,
		showErrorMessage: vscode.window.showErrorMessage,
	};
	let server: http.Server;
	let baseUrl: string;
	let requests: { url?: string; body: string }[];
	let messages: { info: string[]; warning: string[]; error: string[] };

	setup(async () => {
		requests = [];
		messages = { info: [], warning: [], error: [] };
		const record = (list: string[]) => async (message: string) => {
			list.push(message);
			return undefined;
		};
		Object.assign(vscode.window, {
			showInformationMessage: record(messages.info),
			showWarningMessage: record(messages.warning),
			showErrorMessage: record(messages.error),
		});

		// HTTP 200で非JSONの本文を返すモックサーバ。
		server = http.createServer((req, res) => {
			let body = '';
			req.on('data', (chunk) => { body += chunk; });
			req.on('end', () => {
				requests.push({ url: req.url, body });
				res.writeHead(200, { 'Content-Type': 'text/plain' });
				res.end('accepted');
			});
		});
		await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
		baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;
		await config().update('apiBaseUrl', baseUrl, vscode.ConfigurationTarget.Global);
	});

	teardown(async () => {
		Object.assign(vscode.window, originalWindow);
		await config().update('apiBaseUrl', undefined, vscode.ConfigurationTarget.Global);
		server.closeAllConnections();
		await new Promise((resolve) => server.close(resolve));
	});

	function workspaceFile(): vscode.Uri {
		const folder = vscode.workspace.workspaceFolders?.[0];
		assert.ok(folder, 'テスト用ワークスペースが開かれていない');
		return vscode.Uri.joinPath(folder.uri, 'sample.txt');
	}

	test('HTTP 200の非JSON応答を成功として表示する', async () => {
		await vscode.commands.executeCommand('vscode-gws-extension.sendFileToApi', workspaceFile());

		assert.deepStrictEqual(requests, [{ url: '/analyze', body: '{"path":"sample.txt"}' }]);
		assert.deepStrictEqual(messages.error, []);
		assert.deepStrictEqual(messages.info, ['外部APIへ送信しました: sample.txt → accepted']);
	});

	test('ワークスペース外のファイルは送信せず警告する', async () => {
		const outside = vscode.Uri.file(path.join(path.parse(__dirname).root, 'outside', 'secret.txt'));
		await vscode.commands.executeCommand('vscode-gws-extension.sendFileToApi', outside);

		assert.deepStrictEqual(requests, []);
		assert.strictEqual(messages.warning.length, 1);
		assert.match(messages.warning[0], /ワークスペース外/);
	});

	test('http/https以外のapiBaseUrlでは送信せずエラーを表示する', async () => {
		await config().update('apiBaseUrl', 'file:///tmp', vscode.ConfigurationTarget.Global);
		await vscode.commands.executeCommand('vscode-gws-extension.sendFileToApi', workspaceFile());

		assert.deepStrictEqual(requests, []);
		assert.strictEqual(messages.error.length, 1);
		assert.match(messages.error[0], /apiBaseUrl/);
	});

	test('認証情報を含むapiBaseUrlでは送信せず、認証情報を含まないエラーを表示する', async () => {
		const baseUrl = config().get<string>('apiBaseUrl', '');
		await config().update('apiBaseUrl', baseUrl.replace('://', '://testuser:testpass@'), vscode.ConfigurationTarget.Global);
		await vscode.commands.executeCommand('vscode-gws-extension.sendFileToApi', workspaceFile());

		assert.deepStrictEqual(requests, []);
		assert.strictEqual(messages.error.length, 1);
		assert.match(messages.error[0], /URLが正しくありません.*apiBaseUrl/);
		assert.doesNotMatch(messages.error[0], /testuser|testpass/);
	});
});
