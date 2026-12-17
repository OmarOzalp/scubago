/**
 * iPhone and Android run one copy of the app, so there are no other tabs to keep in step
 * (see log-tabs.web.ts).
 */
const none = () => () => undefined;

export const announceLogChanged = (): void => undefined;
export const onLogChanged: (cb: () => void) => () => void = none;
export const announceAccountChanged = (_userId: string | null): void => undefined;
export const onAccountChanged: (cb: (userId: string | null) => void) => () => void = none;
export const oneTabAtATime = <T>(_name: string, task: () => Promise<T>, _opts: { busy: T }): Promise<T> => task();
export const reloadPage = (): void => undefined;
export const inTurn = <T>(_name: string, task: () => Promise<T>): Promise<T> => task();
