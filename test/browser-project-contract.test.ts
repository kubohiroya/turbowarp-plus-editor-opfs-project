import {test} from 'node:test';
import assert from 'node:assert/strict';
import {openBrowserProjects} from '@kubohiroya/turbowarp-plus-editor-project-folder';
import {openProjectDirectory} from '../src/project-repository.ts';
import {withProjectMutex} from '../src/project-mutex.ts';
import {FakeDirectory} from './fake-opfs.ts';

function browser(root: FakeDirectory, locks?: unknown) {
  const view = {crypto: {randomUUID: () => 'project-a'}, navigator: {storage: {getDirectory: async () => root}, locks}};
  const projects = openBrowserProjects(view as unknown as Window);
  assert.ok(projects);
  return projects;
}

test('project-folder and OPFS use the very same directories for matching IDs', async () => {
  const root = new FakeDirectory();
  const projects = browser(root);
  const a = await openProjectDirectory(root, 'project-a', {create: true});
  const b = await openProjectDirectory(root, 'project-b', {create: true});
  assert.notEqual(a, b);
  assert.equal(await projects.root('project-a'), a);
  assert.equal(await projects.root('project-b'), b);
  assert.equal(await projects.root('project-c'), null);
});

test('cross-package locking serializes matching projects without blocking other IDs', async () => {
  const tails = new Map<string, Promise<unknown>>();
  const requests: string[] = [];
  function request<T>(name: string, options: {mode: 'exclusive'} | (() => Promise<T> | T), run?: () => Promise<T> | T) {
    const callback = typeof options === 'function' ? options : run;
    assert.ok(callback);
    if (typeof options !== 'function') assert.equal(options.mode, 'exclusive');
    requests.push(name);
    const next = (tails.get(name) ?? Promise.resolve()).then(() => callback());
    tails.set(name, next);
    return next;
  }
  const locks = {request};
  const projects = browser(new FakeDirectory(), locks);
  let release!: () => void;
  const held = new Promise<void>(resolve => {release = resolve;});
  const first = projects.exclusive('project-a', () => held);
  let entered = false;
  const waiting = withProjectMutex('project-a', () => {entered = true;}, {locks});
  await withProjectMutex('project-b', () => {}, {locks});
  assert.equal(entered, false);
  assert.equal(requests[0], requests[1]);
  assert.notEqual(requests[0], requests[2]);
  release();
  await Promise.all([first, waiting]);
  assert.equal(entered, true);
});

test('project-folder runs the operation directly without Web Locks', async () => {
  const projects = browser(new FakeDirectory());
  assert.equal(await projects.exclusive('project-a', async () => 42), 42);
});
