import { Capacitor, CapacitorHttp } from '@capacitor/core';
import { CapacitorUpdater } from '@capgo/capacitor-updater';
import { enterLast } from './game/game.mjs';
import {
  APK_URL, MANIFEST_FILE, RELEASE_API, assetUrl, compareVersions,
  isVersion, latestWebRelease, updateDecision,
} from './update-policy.mjs';

const byId = id => document.getElementById(id);
const status = byId('update-status');
const check = byId('check');
const installApk = byId('install-apk');
const countOutput = byId('count');
const saveStatus = byId('save-status');
const counterKey = 'slot-defense.counter';
const failedKey = 'slot-defense.failed-bundles';

// 실행 화면: 업데이트 확인이 끝나면 닫고 마지막 캠페인으로 들어간다.
const boot = byId('boot');
let booted = false;
let downloading = false;
function finishBoot() {
  if (booted) return;
  booted = true;
  enterLast();
  boot.hidden = true;
}
function bootMessage(text) {
  byId('boot-status').textContent = text;
}
byId('boot-skip').addEventListener('click', finishBoot);
setTimeout(() => { byId('boot-skip').hidden = false; }, 5000);
// 확인이 오래 걸리면 기다리지 않는다. 내려받는 중일 때는 계속 보여 준다.
setTimeout(() => { if (!downloading) finishBoot(); }, 8000);

installApk.href = APK_URL;
byId('web-version').textContent = WEB_VERSION;

let count = 0;
try {
  const stored = Number(localStorage.getItem(counterKey));
  if (Number.isSafeInteger(stored) && stored >= 0) count = stored;
} catch {
  reportStorageError();
}
countOutput.value = count;

function reportStorageError() {
  saveStatus.textContent = '이 기기에서 값을 저장할 수 없습니다.';
  saveStatus.hidden = false;
}

byId('increment').addEventListener('click', () => {
  if (count === Number.MAX_SAFE_INTEGER) return;
  count += 1;
  countOutput.value = count;
  try {
    localStorage.setItem(counterKey, String(count));
  } catch {
    reportStorageError();
  }
});

async function requestJson(url) {
  const response = await CapacitorHttp.get({
    url,
    headers: { Accept: 'application/json' },
    responseType: 'json',
    connectTimeout: 5000,
    readTimeout: 5000,
  });
  if (response.status !== 200) throw new Error(`GitHub returned ${response.status}`);
  return response;
}

async function findRelease() {
  let latest = null;
  for (let page = 1; ; page += 1) {
    const response = await requestJson(`${RELEASE_API}?per_page=100&page=${page}`);
    const candidate = latestWebRelease(response.data);
    if (candidate && (!latest || compareVersions(candidate.version, latest.version) > 0)) {
      latest = candidate;
    }
    const link = Object.entries(response.headers).find(([key]) => key.toLowerCase() === 'link');
    if (!link?.[1].includes('rel="next"')) return latest;
  }
}

async function start() {
  if (!Capacitor.isNativePlatform()) {
    status.textContent = '업데이트는 Android 앱에서 확인할 수 있습니다.';
    finishBoot();
    return;
  }

  const { version: native } = await CapacitorUpdater.getBuiltinVersion();
  if (!isVersion(native)) throw new Error('Invalid native version');
  byId('native-version').textContent = native;

  // The counter and version UI are ready. Acknowledge the bundle before any network request.
  await CapacitorUpdater.notifyAppReady();

  const failedVersions = new Set();
  try {
    const saved = JSON.parse(localStorage.getItem(failedKey) ?? '[]');
    if (Array.isArray(saved)) saved.filter(isVersion).forEach(version => failedVersions.add(version));
  } catch {
    // A failed-bundle record from the native updater is still available for this launch.
  }
  let failedVersion;
  try {
    const failed = await CapacitorUpdater.getFailedUpdate();
    failedVersion = failed?.bundle?.version;
  } catch (error) {
    console.warn('Failed to read the native update history', error);
  }
  if (isVersion(failedVersion)) {
    failedVersions.add(failedVersion);
    try {
      localStorage.setItem(failedKey, JSON.stringify([...failedVersions]));
    } catch {
      reportStorageError();
    }
  }

  const installed = { native, web: WEB_VERSION };

  async function checkForUpdate() {
    check.disabled = true;
    installApk.hidden = true;
    let phase = 'check';
    let applying = false;
    status.textContent = '업데이트 확인 중…';

    try {
      const release = await findRelease();
      if (!release || compareVersions(release.version, WEB_VERSION) < 0) {
        status.textContent = '현재 웹 번들을 사용 중입니다.';
        return;
      }

      const { data: manifest } = await requestJson(assetUrl(release.tag, MANIFEST_FILE));
      switch (updateDecision(manifest, release, installed, [...failedVersions])) {
        case 'current':
          status.textContent = '현재 웹 번들이 최신입니다.';
          return;
        case 'apk':
          status.textContent = `앱 버전 ${manifest.minNativeVersion} 이상이 필요합니다.`;
          installApk.hidden = false;
          return;
        case 'failed':
          status.textContent = `웹 번들 ${release.version}의 기동에 실패했습니다. 이전 버전을 사용 중입니다.`;
          return;
        case 'download':
          phase = 'download';
          downloading = true;
          bootMessage('새 버전을 내려받는 중…');
          status.textContent = `웹 번들 ${release.version} 다운로드 및 검증 중…`;
          const bundle = await CapacitorUpdater.download({
            url: manifest.url,
            version: manifest.version,
            checksum: manifest.sha256,
          });
          phase = 'apply';
          status.textContent = `웹 번들 ${release.version} 적용 중…`;
          await CapacitorUpdater.set({ id: bundle.id });
          applying = true;
          break;
      }
    } catch (error) {
      console.warn('Update failed', error);
      const message = {
        check: '업데이트를 확인할 수 없습니다.',
        download: '웹 번들을 다운로드하거나 검증할 수 없습니다.',
        apply: '웹 번들을 적용할 수 없습니다.',
      };
      status.textContent = `${message[phase]} 현재 버전을 사용합니다.`;
    } finally {
      check.disabled = applying;
      downloading = applying;
    }
    return applying;
  }

  check.addEventListener('click', () => void checkForUpdate());
  // 적용에 성공하면 앱이 새 번들로 다시 열리므로 실행 화면을 그대로 둔다.
  if (!await checkForUpdate()) finishBoot();
}

start().catch(error => {
  console.warn('Updater initialization failed', error);
  status.textContent = '업데이트를 시작할 수 없습니다. 현재 버전을 사용합니다.';
  finishBoot();
});
