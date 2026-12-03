import { MaterialIcons } from '@react-native-vector-icons/material-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';

import React, { useEffect, useRef, useState } from 'react';

import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { randomUUID } from 'expo-crypto';

import { Colors } from '@/constants/Colors';
import { useTranslation } from '@/hooks/useTranslation';
import { GRADES_LOGIN_URL } from '@/services/gradesService';

const reportScript = (session: string) => `
(function () {
  if (window !== window.top || location.origin !== 'https://api.ceiti.md') return;
  const theme = document.createElement('style');
  theme.textContent = 'html, body { color-scheme: dark; background-color: ${Colors.dark.backgroundSecondary} !important; color: ${Colors.dark.offWhite} !important; }';
  document.head.appendChild(theme);
  const grades = document.getElementById('situatia-curenta');
  if (!grades || !document.querySelector('table')) {
    if (window._cf_chl_opt || document.querySelector('script[src*="/cdn-cgi/challenge-platform/"], iframe[src^="https://challenges.cloudflare.com/"]')) {
      setTimeout(() => window.ReactNativeWebView.postMessage(${JSON.stringify(session + ':challenge')}), 650);
    } else {
      window.ReactNativeWebView.postMessage(${JSON.stringify(session + ':unknown')});
    }
    return;
  }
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
  const [visible, setVisible] = useState(false);
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);
  useEffect(() => {
    if (visible) return;
    const timeout = setTimeout(() => closeRef.current(), 20000);
    return () => clearTimeout(timeout);
  }, [visible, attempt]);
  const trusted = (url: string) => {
    try {
      return new URL(url).origin === new URL(GRADES_LOGIN_URL).origin;
    } catch {
      return false;
    }
  };

  return (
    <SafeAreaView
      style={[styles.surface, !visible && styles.hidden]}
      pointerEvents={visible ? 'auto' : 'none'}
      accessibilityElementsHidden={!visible}
      importantForAccessibility={visible ? 'auto' : 'no-hide-descendants'}
    >
      {visible && (
        <View style={styles.toolbar}>
          <Pressable accessibilityRole="button" style={styles.action} onPress={onClose}>
            <MaterialIcons name="close" size={20} color={Colors.dark.offWhite} />
            <Text style={styles.label}>{t('common').cancel}</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            style={[styles.action, styles.primary]}
            onPress={() => {
              setVisible(false);
              setAttempt((value) => value + 1);
            }}
          >
            <MaterialIcons name="refresh" size={20} color={Colors.dark.white} />
            <Text style={styles.label}>{t('common').retry}</Text>
          </Pressable>
        </View>
      )}
      <View key="page" style={{ flex: 1 }}>
        <WebView
          key={attempt}
          source={{
            uri: GRADES_LOGIN_URL,
            method: 'POST',
            body: 'idnp=' + encodeURIComponent(idnp),
            ...(Platform.OS === 'ios' && {
              headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            }),
          }}
          style={{ backgroundColor: Colors.dark.backgroundSecondary }}
          onError={onClose}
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
            if (received.current || !trusted(url)) return;
            if (data === session + ':challenge') {
              setVisible(true);
              return;
            }
            if (data === session + ':unknown') {
              onClose();
              return;
            }
            if (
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
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  surface: {
    ...StyleSheet.absoluteFill,
    zIndex: 10,
    backgroundColor: Colors.dark.backgroundSecondary,
  },
  hidden: { opacity: 0 },
  toolbar: { flexDirection: 'row', justifyContent: 'space-between', padding: 12, gap: 12 },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: 14,
    backgroundColor: Colors.dark.backgroundTertiary,
  },
  primary: { backgroundColor: Colors.dark.primaryStrong },
  label: { color: Colors.dark.offWhite, fontWeight: '600' },
});
