import * as assert from 'assert';
import { buildAnalyzeEndpoint, formatResponsePreview } from '../apiRequest';

suite('apiRequest', () => {
	test('末尾スラッシュの有無によらず送信先URLを正規化する', () => {
		const expected = 'http://localhost:8000/analyze';
		for (const base of ['http://localhost:8000', 'http://localhost:8000/', 'http://localhost:8000//', ' http://localhost:8000 ']) {
			assert.strictEqual(buildAnalyzeEndpoint(base), expected);
		}
		assert.strictEqual(buildAnalyzeEndpoint('https://example.com/api/'), 'https://example.com/api/analyze');
	});

	test('http/https以外のスキームと不正なURLを拒否する', () => {
		for (const base of ['file:///tmp', 'ftp://example.com', 'data:text/plain,x', 'localhost:8000', 'not a url', '']) {
			assert.strictEqual(buildAnalyzeEndpoint(base), undefined, base);
		}
	});

	test('認証情報を含むURLを拒否する', () => {
		for (const base of ['http://user:pass@localhost:8000', 'http://user@localhost:8000', 'http://:pass@localhost:8000', 'https://user:pass@example.com/api/']) {
			assert.strictEqual(buildAnalyzeEndpoint(base), undefined, base);
		}
	});

	test('JSON応答は空白を除いて整形する', () => {
		assert.strictEqual(formatResponsePreview('{\n  "ok": true\n}'), '{"ok":true}');
	});

	test('非JSON応答と空の応答は本文をそのまま使う', () => {
		assert.strictEqual(formatResponsePreview('<p>OK</p>'), '<p>OK</p>');
		assert.strictEqual(formatResponsePreview(''), '');
	});

	test('200文字を超える応答を切り詰める', () => {
		assert.strictEqual(formatResponsePreview('a'.repeat(200)), 'a'.repeat(200));
		assert.strictEqual(formatResponsePreview('a'.repeat(201)), `${'a'.repeat(200)}...`);
	});
});
