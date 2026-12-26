// 外部APIへのリクエストのうち、vscode APIに依存しない処理。
// 詳細: docs/spec/右クリックで外部APIへリクエストを送信する.md

const API_REQUEST_PATH = '/analyze';
const RESPONSE_PREVIEW_LENGTH = 200;

// apiBaseUrlから送信先URLを作る。URLとして解釈できない場合、http/https以外の場合、
// 認証情報（ユーザ名・パスワード）を含む場合はundefinedを返す。fetchは認証情報を含むURLを受け付けない。
export function buildAnalyzeEndpoint(apiBaseUrl: string): string | undefined {
	let url: URL;
	try {
		url = new URL(apiBaseUrl.trim());
	} catch {
		return undefined;
	}
	if (url.protocol !== 'http:' && url.protocol !== 'https:') {
		return undefined;
	}
	if (url.username || url.password) {
		return undefined;
	}

	url.pathname = `${url.pathname.replace(/\/+$/, '')}${API_REQUEST_PATH}`;
	url.search = '';
	url.hash = '';
	return url.href;
}

// レスポンス本文を通知用に整形する。JSONでない本文はそのまま使う。
export function formatResponsePreview(text: string): string {
	let preview = text;
	try {
		preview = JSON.stringify(JSON.parse(text));
	} catch {
		// JSONではない応答は正常系として扱い、元の本文を表示する。
	}
	return preview.length > RESPONSE_PREVIEW_LENGTH
		? `${preview.slice(0, RESPONSE_PREVIEW_LENGTH)}...`
		: preview;
}
