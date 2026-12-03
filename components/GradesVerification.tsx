import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';

import React, { useRef, useState } from 'react';

import { Button, Modal, View } from 'react-native';

import { randomUUID } from 'expo-crypto';

import { useTranslation } from '@/hooks/useTranslation';
import { GRADES_LOGIN_URL } from '@/services/gradesService';

const reportScript = (session: string) => `
(function () {
  if (window !== window.top || location.origin !== 'https://api.ceiti.md') return;
  const grades = document.getElementById('situatia-curenta');
  if (!grades || !document.querySelector('table')) return;
  const report = document.body.cloneNode(true);
  report.querySelectorAll('script,style,link,iframe,input,button,textarea').forEach(node => node.remove());
  window.ReactNativeWebView.postMessage(${JSON.stringify(session)} + report.innerHTML);
})(); true;
`;

export function GradesVerification({
  idnp,
  onReport,
  onClose,
}: {
  idnp: string;
  onReport: (html: string) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [session] = useState(() => randomUUID());
  const received = useRef(false);
  const [attempt, setAttempt] = useState(0);
  const trusted = (url: string) => {
    try {
      return new URL(url).origin === new URL(GRADES_LOGIN_URL).origin;
    } catch {
      return false;
    }
  };

  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Button title={t('common').cancel} onPress={onClose} />
          <Button title={t('common').retry} onPress={() => setAttempt((value) => value + 1)} />
        </View>
        <WebView
          key={attempt}
          source={{
            uri: GRADES_LOGIN_URL,
            method: 'POST',
            body: 'idnp=' + encodeURIComponent(idnp),
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          }}
          startInLoadingState
          allowFileAccess={false}
          originWhitelist={['*']}
          javaScriptCanOpenWindowsAutomatically={false}
          setSupportMultipleWindows={false}
          mixedContentMode="never"
          onShouldStartLoadWithRequest={(request) =>
            request.isTopFrame === false || trusted(request.url)
          }
          injectedJavaScript={reportScript(session)}
          onMessage={({ nativeEvent: { url, data } }) => {
            if (
              received.current ||
              !trusted(url) ||
              !data.startsWith(session) ||
              data.length > 2000000 ||
              !/<div\b[^>]*\bid="situatia-curenta"/i.test(data) ||
              !/<th>\s*Numele\s*<\/th>\s*<td>[^<]+<\/td>/i.test(data)
            )
              return;
            received.current = true;
            onReport(data.slice(session.length));
          }}
        />
      </SafeAreaView>
    </Modal>
  );
}
