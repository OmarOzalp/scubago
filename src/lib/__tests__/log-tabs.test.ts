/** Web tabs keep in step over a BroadcastChannel and take turns through Web Locks (log-tabs.web.ts). */
/* eslint-disable @typescript-eslint/no-require-imports -- each tab is its own module copy */
import { describe, expect, it, jest } from '@jest/globals';

type Tabs = typeof import('@/lib/log-tabs.web');

function openTab(): Tabs {
  let tabs!: Tabs;
  jest.isolateModules(() => {
    tabs = require('@/lib/log-tabs.web');
  });
  return tabs;
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe('web tabs', () => {
  it('a change in one tab reaches the others once per burst, and never the tab itself', async () => {
    const a = openTab();
    const b = openTab();
    const seenByA = jest.fn();
    const seenByB = jest.fn();
    a.onLogChanged(seenByA);
    b.onLogChanged(seenByB);
    a.announceLogChanged();
    a.announceLogChanged();
    await wait(50);
    a.announceLogChanged();
    await wait(400);
    expect(seenByB).toHaveBeenCalledTimes(1);
    expect(seenByA).not.toHaveBeenCalled();
  });

  it('an account change carries who is signed in now', async () => {
    const a = openTab();
    const b = openTab();
    const seen = jest.fn();
    b.onAccountChanged(seen);
    a.announceAccountChanged('uid-a');
    a.announceAccountChanged(null);
    await wait(50);
    expect(seen.mock.calls).toEqual([['uid-a'], [null]]);
  });

  it('one tab at a time: another is turned away while it runs, and can run once it is done', async () => {
    const a = openTab();
    const b = openTab();
    let finish!: () => void;
    const running = a.oneTabAtATime('test.sync', () => new Promise<string>((r) => (finish = () => r('a ran'))), { busy: 'a busy' });
    await wait(10);
    await expect(b.oneTabAtATime('test.sync', async () => 'b ran', { busy: 'b busy' })).resolves.toBe('b busy');
    finish();
    await expect(running).resolves.toBe('a ran');
    await expect(b.oneTabAtATime('test.sync', async () => 'b ran', { busy: 'b busy' })).resolves.toBe('b ran');
  });
});
