# リポジトリzipの取得・pushスクリプト

- 目的: 複数リポジトリのmainのzipを専用ブランチへpushする作業を再利用可能にする。
- 変更: `dev-tools/src/archive-repo-zips.sh`、`dev-tools/docs/spec/archive-repo-zips.md`と目次・ツリー。
- ユーザー確認事項: 公開リポジトリへのpushを承認済み。ダウンロード前にローカルmainをpushする。
- 対象外: PR作成、mainへのマージ。
- 検証: `bash -n`、dry run、実行。
