// The module 'vscode' contains the VS Code extensibility API
// Import the module and reference it with the alias vscode in your code below
import * as vscode from 'vscode';
import { buildAnalyzeEndpoint, formatResponsePreview } from './apiRequest';
import { SidebarViewProvider } from './webview/SidebarViewProvider';
import { EditorPanelProvider } from './webview/EditorPanelProvider';

const API_REQUEST_TIMEOUT_MS = 5000;

// This method is called when your extension is activated
// Your extension is activated the very first time the command is executed
export function activate(context: vscode.ExtensionContext) {

	// Use the console to output diagnostic information (console.log) and errors (console.error)
	// This line of code will only be executed once when your extension is activated
	console.log('Congratulations, your extension "vscode-gws-extension" is now active!');

	// The command has been defined in the package.json file
	// Now provide the implementation of the command with registerCommand
	// The commandId parameter must match the command field in package.json
	const helloWorldDisposable = vscode.commands.registerCommand('vscode-gws-extension.helloWorld', () => {
		// The code you place here will be executed every time your command is executed
		// Display a message box to the user
		vscode.window.showInformationMessage('Hello World from vscode-gws-extension!');
	});

	const sendFileToApiDisposable = vscode.commands.registerCommand(
		'vscode-gws-extension.sendFileToApi',
		(uri?: vscode.Uri, uris?: vscode.Uri[]) => sendFileToApi(uri, uris)
	);

	const sidebarViewProvider = vscode.window.registerWebviewViewProvider(
		'vscode-gws-extension.sidebarView',
		new SidebarViewProvider(context.extensionUri)
	);

	const openEditorPanelDisposable = vscode.commands.registerCommand(
		'vscode-gws-extension.openEditorPanel',
		() => EditorPanelProvider.createOrShow(context.extensionUri)
	);

	context.subscriptions.push(
		helloWorldDisposable,
		sendFileToApiDisposable,
		sidebarViewProvider,
		openEditorPanelDisposable
	);
}

// エディタ/エクスプローラの右クリックメニューから呼ばれるサンプルコマンド。選択ファイルのパスを
// ローカルPython API（README想定のFastAPI）へPOST送信する。詳細・未決定事項:
// docs/spec/右クリックで外部APIへリクエストを送信する.md
async function sendFileToApi(uri?: vscode.Uri, uris?: vscode.Uri[]): Promise<void> {
	if (uris && uris.length > 1) {
		vscode.window.showInformationMessage(
			'複数選択した場合は、先頭のファイルだけを送信します（サンプル実装の制約です）。'
		);
	}

	const targetUri = uri ?? uris?.[0] ?? vscode.window.activeTextEditor?.document.uri;
	if (!targetUri) {
		vscode.window.showWarningMessage('送信対象のファイルを特定できませんでした。');
		return;
	}

	// ワークスペース外のファイルではasRelativePathが絶対パスを返すため、送信前に中止する。
	if (!vscode.workspace.getWorkspaceFolder(targetUri)) {
		vscode.window.showWarningMessage(
			'ワークスペース外のファイルは送信できません。ファイルを含むフォルダをワークスペースで開いてください。'
		);
		return;
	}

	const relativePath = vscode.workspace.asRelativePath(targetUri);
	const apiBaseUrl = vscode.workspace
		.getConfiguration('vscode-gws-extension')
		.get<string>('apiBaseUrl', 'http://localhost:8000');
	const endpoint = buildAnalyzeEndpoint(apiBaseUrl);
	if (!endpoint) {
		vscode.window.showErrorMessage(
			'外部APIのURLが正しくありません。設定「vscode-gws-extension.apiBaseUrl」にhttpまたはhttpsのURLを指定してください。URLにユーザ名とパスワードは含められません。'
		);
		return;
	}

	const controller = new AbortController();
	const timeout = setTimeout(() => controller.abort(), API_REQUEST_TIMEOUT_MS);

	try {
		const res = await fetch(endpoint, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ path: relativePath }),
			signal: controller.signal,
		});

		if (!res.ok) {
			vscode.window.showErrorMessage(
				`外部APIへの送信に失敗しました（HTTP ${res.status}）。ローカルでPython APIが起動しているか確認してください。`
			);
			return;
		}

		const bodyPreview = formatResponsePreview(await res.text());
		vscode.window.showInformationMessage(`外部APIへ送信しました: ${relativePath} → ${bodyPreview}`);
	} catch (err) {
		const reason = err instanceof Error && err.name === 'AbortError'
			? 'タイムアウトしました'
			: err instanceof Error ? err.message : String(err);
		vscode.window.showErrorMessage(
			`外部APIへの接続に失敗しました（${reason}）。ローカルでPython APIが起動しているか確認してください。`
		);
	} finally {
		clearTimeout(timeout);
	}
}

// This method is called when your extension is deactivated
export function deactivate() {}
