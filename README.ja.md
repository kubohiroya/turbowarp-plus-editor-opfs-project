# turbowarp-plus-editor-opfs-project

TurboWarp-Plus-Editor の作品を、ブラウザーの OPFS 上に「1作品1リポジトリ」として置くための
ライブラリです。現在は試作段階です。

English: [README.md](README.md)TypeScript で書かれており、`npm run build` で `dist/` に JS と型定義を出力します。

関数が受け取るディレクトリは、ブラウザーの `FileSystemDirectoryHandle` をそのまま渡せます（型は `src/opfs-types.ts` の最小限の `DirectoryHandle`）。

- `createProjectRepository(root, {projectId, title, author})`：OPFS の `turbowarp-plus/projects/<projectId>/` に作品リポジトリを作り、初回コミットを作る。
- `acquireProjectLock(dir, {owner})`：作品ディレクトリ直下の `.tw-plus-lock.json` によるロック。heartbeat が 30 秒より古ければ取り直せる。
- `importSb3Archive(root, {projectId, bytes, author, owner})`：SB3 を形式 v1 の作品フォルダに展開して作業ツリーへ入れ、変更があれば `Import SB3` をコミットする。ロック中は拒否。
- `exportSb3Archive(root, {projectId, buildArchive})`：作業ツリーのファイルを集め、呼び出し側の `buildArchive` で SB3 にする。SB3 への変換は編集側の処理に任せる。
- `createGitFs(dir)`（`src/opfs-git-fs.ts`）：OPFS のディレクトリを isomorphic-git の fs として使うアダプター（シンボリックリンク非対応）。
- `exportSb3WithHistory(root, {projectId, buildArchive, author, owner, includeUncommitted})`：`exportSb3Archive` と同じ書き出しに加えて、作品の Git 履歴を `tw-plus/history.bundle`（v2 形式の git bundle。`git bundle verify` と `git clone` で読める。作業ツリーの `.git` は含めない）として SB3 に入れる。`includeUncommitted: true` のときは、ロックを取ってから未コミットの変更を `Save before export` としてコミットする。結果は `{archive, commit, bundleRefs, commitCount, bundleBytes}`。`createHistoryBundle(fs, dir)` と `HISTORY_BUNDLE_PATH` で bundle だけを作ることもできる。コミットが一つもない作品は、コードが `ENOHISTORY` のエラーになる。
- `inspectProjectLock(dir)`：ロックを書き換えずに読み、`{locked, owner, heartbeatAt}` を返す。他の owner が有効なロックを持つ間、`acquireProjectLock` は `ProjectLockedError`（コードは `ELOCKED`、`owner` と `heartbeatAt` を持つ）を投げる。`lock.refresh()` で更新、`lock.release()` で手放す。`startLockHeartbeat(lock, {intervalMs, onError})` は長い処理の間、ロックの heartbeat を定期的に更新し（既定は 10 秒ごと）、止めるための関数を返す。
- `withProjectMutex(projectId, run)`：Web Locks（`navigator.locks`）の `turbowarp-plus-browser-project:<projectId>` の下で `run` を実行し、同じ作品を別のタブが同時に読み書きしないようにする。Web Locks がなければそのまま実行する。インポートとエクスポートは既にこれを使っており、`locks` に自前のロック管理を渡せる。`projectMutexName(projectId)` はロック名を返す。
- `commitChanges(fs, dir, message, author)`：作業ツリーの追加・変更・削除（ロックファイルは除く）を一度にステージしてコミットし、コミット ID を返す。変更がなければ `null`。`assertProjectId(projectId)` は、小文字・数字・`-` の 1〜64 文字でない ID を拒否する。

設計は turbowarp-plus-packages の `docs/opfs-project-storage.ja.md` を参照してください。

未実装: GitHub の push と pull、Editor 側の設定と Web Locks による取得の囲み。


## 0.3系からの更新

0.4.0は保存先・排他名・許可IDを変更します。自動移行は行いません。既存データがある利用側は0.3系を維持し、[保存契約と移行の受け入れ基準](docs/storage-contract-0.4.ja.md)を確認してから明示的に更新してください。

## テスト

```sh
npm install
npm run typecheck
npm test
npm run build
```

テストは Node の型除去機能で `.ts` を直接実行します（Node 22.18 以上）。

テストは OPFS の代わりにフェイクのディレクトリ実装を使います。SB3 の入出力は `test/fixtures` の実際の SB3 で確かめています。実際の Chromium の OPFS での確認は別途必要です。

## ライセンス

MPL-2.0（`LICENSE`）。
