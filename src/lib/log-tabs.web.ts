/**
 * Every browser tab opens the same log, so tabs tell each other what changed (BroadcastChannel
 * `scubago.log`) and take turns with sync (Web Locks). A message never reaches the tab that sent it.
 */
type Message = { type: 'changed' } | { type: 'account'; userId: string | null };

const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('scubago.log');
// Node (tests) would otherwise wait on the channel before exiting; browsers have no unref.
(channel as { unref?: () => void } | null)?.unref?.();

function listen(handle: (m: Message) => void): () => void {
  if (!channel) return () => undefined;
  const onMessage = (e: MessageEvent<Message>) => handle(e.data);
  channel.addEventListener('message', onMessage as EventListener);
  return () => channel.removeEventListener('message', onMessage as EventListener);
}

let pending: ReturnType<typeof setTimeout> | null = null;

/** This tab wrote to the log: other tabs hear once, 150 ms after a burst of writes ends. */
export function announceLogChanged(): void {
  if (!channel) return;
  if (pending) clearTimeout(pending);
  pending = setTimeout(() => {
    pending = null;
    channel.postMessage({ type: 'changed' } satisfies Message);
  }, 150);
}

export const onLogChanged = (cb: () => void) => listen((m) => m.type === 'changed' && cb());

/** Who is signed in on this tab now (null: nobody), after a sign-in, sign-out or account deletion. */
export function announceAccountChanged(userId: string | null): void {
  channel?.postMessage({ type: 'account', userId } satisfies Message);
}

export const onAccountChanged = (cb: (userId: string | null) => void) => listen((m) => m.type === 'account' && cb(m.userId));

/** Runs `task` unless another tab is running one under `name`; then returns `busy` at once. */
export function oneTabAtATime<T>(name: string, task: () => Promise<T>, { busy }: { busy: T }): Promise<T> {
  const locks = typeof navigator === 'undefined' ? undefined : navigator.locks;
  if (!locks) return task();
  return locks.request(name, { ifAvailable: true }, (lock) => (lock ? task() : busy));
}

/** Runs `task` once no other tab is running one under `name`, waiting its turn. */
export function inTurn<T>(name: string, task: () => Promise<T>): Promise<T> {
  const locks = typeof navigator === 'undefined' ? undefined : navigator.locks;
  return locks ? locks.request(name, task) : task();
}

export function reloadPage(): void {
  window.location.reload();
}
