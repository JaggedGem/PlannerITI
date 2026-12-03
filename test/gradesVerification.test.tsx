import { WebView } from 'react-native-webview';
import TestRenderer, { act } from 'react-test-renderer';

import React from 'react';

import { GradesVerification } from '@/components/GradesVerification';

jest.mock('@react-native-vector-icons/material-icons', () => ({ MaterialIcons: 'MaterialIcons' }));
jest.mock('expo-crypto', () => ({ randomUUID: () => 'session-' }));
jest.mock('react-native', () => ({
  Platform: { OS: 'android' },
  Pressable: 'Pressable',
  Text: 'Text',
  View: 'View',
  StyleSheet: { create: (styles: unknown) => styles },
}));
jest.mock('react-native-safe-area-context', () => ({ SafeAreaView: 'SafeAreaView' }));
jest.mock('react-native-webview', () => ({ WebView: 'WebView' }));
jest.mock('@/hooks/useTranslation', () => ({ useTranslation: () => ({ t: () => ({}) }) }));
jest.mock('@/services/gradesService', () => ({
  GRADES_LOGIN_URL: 'https://api.ceiti.md/date/login',
}));

it('submits the IDNP in the browser and accepts one report from its active CEITI session', async () => {
  const onReport = jest.fn();
  let renderer!: TestRenderer.ReactTestRenderer;
  await act(async () => {
    renderer = TestRenderer.create(
      <GradesVerification idnp="1234567890123" onReport={onReport} onClose={() => {}} />,
    );
  });
  expect(
    renderer.root.findByType(WebView).parent?.findAllByProps({ accessibilityRole: 'button' }),
  ).toHaveLength(0);
  const { source, onMessage } = renderer.root.findByType(WebView).props;
  const url = 'https://api.ceiti.md/date/login';
  expect(source).not.toHaveProperty('headers');
  expect(source).toMatchObject({ uri: url, method: 'POST', body: 'idnp=1234567890123' });
  const html =
    '<div id="situatia-curenta"><table><tr><th>Numele</th><td>Demo</td></tr></table></div>';
  for (const [origin, data] of [
    ['https://example.org/', 'session-' + html],
    [url, html],
    [url, 'session-Just a moment'],
  ]) {
    onMessage({ nativeEvent: { url: origin, data } });
  }
  expect(onReport).not.toHaveBeenCalled();
  for (let i = 0; i < 2; i++) onMessage({ nativeEvent: { url, data: 'session-' + html } });
  expect(onReport).toHaveBeenCalledTimes(1);
  expect(onReport).toHaveBeenCalledWith(html);
  await act(async () => renderer.unmount());
});

it('reveals controls only after the current CEITI session reports a challenge', async () => {
  let renderer!: TestRenderer.ReactTestRenderer;
  await act(async () => {
    renderer = TestRenderer.create(
      <GradesVerification idnp="1234567890123" onReport={jest.fn()} onClose={jest.fn()} />,
    );
  });
  const page = renderer.root.findByType(WebView);
  expect(renderer.root.findAllByProps({ accessibilityRole: 'button' })).toHaveLength(0);
  await act(async () =>
    page.props.onMessage({
      nativeEvent: { url: 'https://api.ceiti.md/date/login', data: 'session-:challenge' },
    }),
  );
  expect(renderer.root.findAllByProps({ accessibilityRole: 'button' })).toHaveLength(2);
  expect(renderer.root.findByType(WebView)).toBe(page);
  await act(async () => renderer.unmount());
});
