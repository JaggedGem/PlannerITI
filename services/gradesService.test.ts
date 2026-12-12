import AsyncStorage from '@react-native-async-storage/async-storage';

import { DeviceEventEmitter } from 'react-native';

import { translations } from '@/constants/Translations';

import {
  GRADES_LOGIN_URL,
  GRADES_REFRESH_END_EVENT,
  GradesVerificationRequired,
  gradesDataService,
  loginWithIdnp,
  parseStudentGradesData,
} from './gradesService';

jest.mock('./secureStorageService', () => ({
  secureStorageService: { getIdnp: async () => '1234567890123' },
}));

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
}));

it.each(['en', 'ro', 'ru'] as const)(
  'translates demo data parsed from the same cached response in %s',
  (language) => {
    const data = parseStudentGradesData('<planneriti-placeholder-grades />', language);
    const text = translations[language].demoGrades;
    expect(data.studentInfo.status).toBe(text.status);
    expect(data.studentInfo.specialization).toBe(text.specialization);
    expect(data.currentGrades[0].subjects.map((subject) => subject.name)).toEqual([
      text.mathematics,
      text.programming,
      text.english,
      text.databases,
    ]);
  },
);

it('uses empty subject collections for missing semester data rather than English messages as subject names', () => {
  const data = parseStudentGradesData('<html></html>', 'ro');
  expect(data.currentGrades).toHaveLength(2);
  expect(data.currentGrades.every((semester) => semester.subjects.length === 0)).toBe(true);
});

it.each([
  [403, 'challenge', 'Verification required'],
  [200, null, '<script>window._cf_chl_opt = {};</script>'],
  [503, null, '<script src="/cdn-cgi/challenge-platform/script"></script>'],
] as const)('recognizes a verification page with status %i', async (status, header, html) => {
  const request = jest
    .spyOn(globalThis, 'fetch')
    .mockResolvedValue(
      new Response(html, { status, headers: header ? { 'cf-mitigated': header } : {} }),
    );
  try {
    await expect(loginWithIdnp('1234567890123')).rejects.toBeInstanceOf(GradesVerificationRequired);
  } finally {
    request.mockRestore();
  }
});

const report =
  '<div id="situatia-curenta"><table></table></div><script src="/cdn-cgi/challenge-platform/scripts/jsd/main.js"></script>';
const idnp = '1234567890123';

it('returns the report directly even when Cloudflare injects a script', async () => {
  const request = jest.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(report));
  try {
    await expect(loginWithIdnp(idnp)).resolves.toBe(report);
    expect(request).toHaveBeenCalledWith(
      GRADES_LOGIN_URL,
      expect.objectContaining({ method: 'POST', body: 'idnp=' + idnp }),
    );
  } finally {
    request.mockRestore();
  }
});

it.each([
  [200, report, true, false],
  [403, '<script>window._cf_chl_opt = {};</script>', false, true],
  [503, 'Service unavailable', false, false],
  [200, '<html>Maintenance</html>', false, false],
] as const)(
  'handles startup status %i before the Grades tab mounts',
  async (status, html, updated, challenged) => {
    const request = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(html, { status }));
    jest.mocked(AsyncStorage.setItem).mockClear();
    let subscription: ReturnType<typeof DeviceEventEmitter.addListener> | undefined;
    const finished = new Promise((resolve) => {
      subscription = DeviceEventEmitter.addListener(GRADES_REFRESH_END_EVENT, resolve);
    });
    try {
      await gradesDataService.silentRefresh(idnp);
      await expect(finished).resolves.toMatchObject({ idnp, updated });
      expect(request).toHaveBeenCalledTimes(1);
      expect(gradesDataService.takePendingVerification('9999999999999')).toBe(false);
      expect(gradesDataService.takePendingVerification(idnp)).toBe(challenged);
      expect(gradesDataService.takePendingVerification(idnp)).toBe(false);
      if (updated) expect(AsyncStorage.setItem).toHaveBeenCalledWith(expect.any(String), report);
      else expect(AsyncStorage.setItem).not.toHaveBeenCalled();
    } finally {
      subscription?.remove();
      request.mockRestore();
    }
  },
);

it('keeps cached grades when a foreground retry cancels startup', async () => {
  const request = jest.spyOn(globalThis, 'fetch').mockImplementation(async () => {
    gradesDataService.cancelRefresh(idnp);
    return new Response(report);
  });
  let subscription: ReturnType<typeof DeviceEventEmitter.addListener> | undefined;
  const finished = new Promise((resolve) => {
    subscription = DeviceEventEmitter.addListener(GRADES_REFRESH_END_EVENT, resolve);
  });
  try {
    await gradesDataService.silentRefresh(idnp);
    await expect(finished).resolves.toMatchObject({ idnp, aborted: true, updated: false });
    expect(AsyncStorage.removeItem).not.toHaveBeenCalled();
  } finally {
    subscription?.remove();
    request.mockRestore();
  }
});
