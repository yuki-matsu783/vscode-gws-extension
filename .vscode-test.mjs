import { defineConfig } from '@vscode/test-cli';

export default defineConfig({
	files: 'out/test/**/*.test.js',
	// sendFileToApiはワークスペース内のファイルだけを送信するため、テスト用フォルダを開く。
	workspaceFolder: 'src/test/fixtures/workspace',
});
