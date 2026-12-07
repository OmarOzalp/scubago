/**
 * Accounts on the web: every link Supabase emails (a new account's confirmation, a password reset)
 * comes back to the app's own address, which on the web is the page's own origin (expo-linking's
 * createURL), so scuba-go.com and a Vercel preview each get their own links back. And the
 * confirmation link, opened, signs the diver in.
 */
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import React, { act } from 'react';
import { create } from 'react-test-renderer';
import { router } from 'expo-router';
import AuthScreen from '@/app/auth';

jest.mock('@/global.css', () => ({}));
jest.mock('expo-router', () => ({ router: { push: jest.fn(), back: jest.fn(), canGoBack: () => false, replace: jest.fn() }, Stack: { Screen: () => null } }));
// The page's own origin, as createURL gives it on the web (here a preview deployment's).
const ORIGIN = 'https://scubago-git-preview-owner.vercel.app';
let mockUrl = null;
jest.mock('expo-linking', () => ({ useLinkingURL: () => mockUrl, createURL: (path) => `${ORIGIN}${path}` }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('react-native-reanimated', () => ({ __esModule: true, useReducedMotion: () => true, default: { View: require('react-native').View } }));

let calls = [];
let mockClient;
const mockOnSignedIn = jest.fn(async () => undefined);
jest.mock('@/lib/supabase', () => ({ getSupabase: () => mockClient }));
jest.mock('@/lib/store', () => ({
  useAppStore: (select) => select({ user: null, demo: false, signOutUser: jest.fn(), deleteAccount: jest.fn(), onSignedIn: mockOnSignedIn }),
  usePendingChanges: () => ({ count: 0, failing: 0 }),
  useDivesBefore: () => 0,
}));

function fakeClient({ signUpSession = null, setSessionError = null } = {}) {
  const record = (name) => (args) => { calls.push({ name, args }); };
  return {
    auth: {
      signUp: async (args) => { record('signUp')(args); return { data: { user: { id: 'uid-new' }, session: signUpSession }, error: null }; },
      resend: async (args) => { record('resend')(args); return { data: {}, error: null }; },
      resetPasswordForEmail: async (email, options) => { record('reset')({ email, options }); return { data: {}, error: null }; },
      setSession: async (args) => { record('setSession')(args); return setSessionError ? { data: { user: null }, error: setSessionError } : { data: { user: { id: 'uid-linked' } }, error: null }; },
    },
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { username: 'diver-linked' }, error: null }) }) }) }),
  };
}

let root;
beforeEach(() => { global.IS_REACT_ACT_ENVIRONMENT = true; calls = []; mockUrl = null; mockClient = fakeClient(); mockOnSignedIn.mockClear(); router.replace.mockClear(); });
afterEach(async () => { if (root) await act(async () => root.unmount()); root = null; });

const render = async () => { await act(async () => { root = create(<AuthScreen />); }); };
const texts = () => root.root.findAll((n) => n.type === 'Text' && typeof n.children?.[0] === 'string').map((n) => n.children.join(''));
const inputs = () => root.root.findAll((n) => n.type === 'TextInput');
const type = async (input, text) => { await act(async () => input.props.onChangeText(text)); };
const byTitle = (title) => root.root.findAll((n) => typeof n.props.onPress === 'function' && n.findAll((c) => c.type === 'Text' && c.children.join('') === title).length > 0)[0];
const lastByTitle = (title) => root.root.findAll((n) => typeof n.props.onPress === 'function' && n.findAll((c) => c.type === 'Text' && c.children.join('') === title).length > 0).at(-1);
const press = async (node) => { await act(async () => { await node.props.onPress(); }); };

describe('links in the emails come back to the page’s own address', () => {
  test('a new account’s confirmation: sent with the link back to <origin>/auth, and sent again the same way', async () => {
    await render();
    // The switch at the top of the form, then (once the form has changed) the button at its foot.
    await press(byTitle('Create account'));
    const [email, password, again] = inputs();
    await type(email, 'New@Example.com ');
    await type(password, 'secret123');
    await type(again, 'secret123');
    await press(lastByTitle('Create account'));
    expect(calls[0]).toEqual({ name: 'signUp', args: { email: 'new@example.com', password: 'secret123', options: { emailRedirectTo: `${ORIGIN}/auth` } } });
    // The project asks for confirmation: nobody is half signed in, and the page says where the link went.
    expect(mockOnSignedIn).not.toHaveBeenCalled();
    expect(texts()).toContain('Check your email');
    expect(texts().join(' ')).toMatch(/emailed a link to new@example\.com/);
    await press(byTitle('Send the link again'));
    expect(calls[1]).toEqual({ name: 'resend', args: { type: 'signup', email: 'new@example.com', options: { emailRedirectTo: `${ORIGIN}/auth` } } });
  });

  test('a password reset: the link comes back to <origin>/auth', async () => {
    await render();
    await press(byTitle('Forgot your password?'));
    await type(inputs()[0], 'a@b.co');
    await press(byTitle('Email me a reset link'));
    expect(calls).toEqual([{ name: 'reset', args: { email: 'a@b.co', options: { redirectTo: `${ORIGIN}/auth` } } }]);
  });
});

describe('opening the confirmation link', () => {
  test('signs the diver in with the session it carries', async () => {
    mockUrl = `${ORIGIN}/auth#access_token=at.b.c&expires_in=3600&refresh_token=rt1&token_type=bearer&type=signup`;
    await render();
    expect(calls[0]).toEqual({ name: 'setSession', args: { access_token: 'at.b.c', refresh_token: 'rt1' } });
    expect(mockOnSignedIn).toHaveBeenCalledWith({ id: 'uid-linked', username: 'diver-linked' });
    expect(router.replace).toHaveBeenCalledWith('/logbook');
  });

  test('an expired one says so, and signs nobody in', async () => {
    mockUrl = `${ORIGIN}/auth#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired`;
    await render();
    expect(calls).toEqual([]);
    expect(mockOnSignedIn).not.toHaveBeenCalled();
    expect(texts()).toContain('That link has expired or was already used. Ask for a new one.');
  });

  test('a used one (the server refuses its session) says so too', async () => {
    mockClient = fakeClient({ setSessionError: { message: 'Invalid Refresh Token' } });
    mockUrl = `${ORIGIN}/auth#access_token=x&refresh_token=y&type=signup`;
    await render();
    expect(mockOnSignedIn).not.toHaveBeenCalled();
    expect(texts()).toContain('That link has expired or was already used. Ask for a new one.');
  });
});
