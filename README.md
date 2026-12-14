# turbowarp-plus-editor-opfs-project

A library that keeps TurboWarp-Plus-Editor projects in the browser's Origin Private File System (OPFS), with one project per Git repository. It is at an early (experimental) stage.

- `createProjectRepository(root, {projectId, title, author})`: creates a project repository at `turbowarp-plus/projects/<projectId>/` in OPFS and makes the first commit.
- `acquireProjectLock(dir, {owner})`: a lock recorded in `.tw-plus-lock.json` in the project directory. A lock whose heartbeat is older than 30 seconds can be taken over.
- `importSb3Archive(root, {projectId, bytes, author, owner})`: expands an SB3 into a source-format v1 project folder in the working tree, and commits `Import SB3` if anything changed. Refused while another owner holds the lock.
- `exportSb3Archive(root, {projectId, buildArchive})`: collects the working-tree files and passes them to your `buildArchive` to produce an SB3. Converting source to SB3 is left to the editor side.
- `src/opfs-git-fs.js`: an adapter that uses an OPFS directory as the `fs` for isomorphic-git (symbolic links are not supported).
- `exportSb3WithHistory(root, {projectId, buildArchive, author, owner, includeUncommitted})`: like `exportSb3Archive`, but also puts the project's Git history in the archive as `tw-plus/history.bundle` (a v2 git bundle that `git bundle verify` and `git clone` can read; the working tree's `.git` is not included). With `includeUncommitted: true` it takes the lock and commits unsaved changes as `Save before export` first. It resolves with `{archive, commit, bundleRefs, commitCount, bundleBytes}`. `createHistoryBundle(fs, dir)` and `HISTORY_BUNDLE_PATH` make the bundle on its own; a project with no commits throws an error whose code is `ENOHISTORY`.
- `inspectProjectLock(dir)`: reads the lock without writing and resolves with `{locked, owner, heartbeatAt}`. `acquireProjectLock` throws `ProjectLockedError` (code `ELOCKED`, with `owner` and `heartbeatAt`) while another owner holds a fresh lock; `lock.refresh()` and `lock.release()` renew and drop it. `startLockHeartbeat(lock, {intervalMs, onError})` refreshes the lock on a timer during a long operation (every 10 seconds by default) and returns a function that stops it.
- `withProjectMutex(projectId, run)`: runs `run` under the Web Lock `turbowarp-plus-browser-project:<projectId>` (`navigator.locks`), so other tabs cannot read or write the same project at the same time; without Web Locks it just runs. Import and export already use it, and `locks` lets you pass your own lock manager. `projectMutexName(projectId)` gives the lock name.
- `commitChanges(fs, dir, message, author)`: stages every addition, change and deletion in the working tree (not the lock file) and commits them. It resolves with the commit id, or `null` when nothing changed. `assertProjectId(projectId)` throws unless the ID is 1 to 64 characters of lowercase letters, digits and `-`.

The design is in `docs/opfs-project-storage.ja.md` in turbowarp-plus-packages (in Japanese).

Not yet implemented: GitHub push and pull, and the editor settings. The editor must also wrap lock acquisition in Web Locks.

日本語版: [README.ja.md](README.ja.md)


## Upgrading from 0.3

Version 0.4.0 changes the storage directory, Web Locks name and accepted project IDs. It does not migrate existing data. Keep existing-data consumers on 0.3 until their migration is verified; see the [storage contract and migration acceptance criteria](docs/storage-contract-0.4.ja.md) (Japanese).

## Test

```sh
npm install
npm test
```

Tests use a fake directory implementation instead of OPFS. SB3 import and export are checked with the real SB3 files in `test/fixtures`. Verification in a real Chromium OPFS is still needed.

## License

MPL-2.0 (see `LICENSE`).
