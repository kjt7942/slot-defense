import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import {
  BUNDLE_FILE, MANIFEST_FILE, assetUrl, compareVersions, isVersion,
  latestWebRelease, releaseTag,
} from '../web/update-policy.mjs';

const [, , command, tag] = process.argv;
const release = releaseTag(tag);
const { nativeVersion, nativeVersionCode, webVersion, minNativeVersion } =
  JSON.parse(readFileSync('release.json', 'utf8'));

if (!release || release.version !== webVersion || !isVersion(nativeVersion) ||
    !isVersion(minNativeVersion) || compareVersions(minNativeVersion, nativeVersion) > 0 ||
    !Number.isInteger(nativeVersionCode) || nativeVersionCode < 1 || nativeVersionCode > 2_100_000_000 ||
    (release.webOnly ? compareVersions(webVersion, nativeVersion) <= 0 :
      nativeVersion !== webVersion || minNativeVersion !== nativeVersion)) {
  throw new Error('태그와 release.json의 버전 설정을 확인하세요.');
}

if (command === 'validate') {
  const releases = JSON.parse(readFileSync(0, 'utf8')).flat();
  const latest = latestWebRelease(releases);
  if (latest && compareVersions(webVersion, latest.version) <= 0) {
    throw new Error(`웹 번들 버전은 이미 발행한 ${latest.version}보다 높아야 합니다.`);
  }

  const previousApk = latestWebRelease(releases.filter(item =>
    item.assets?.some(asset => asset.name === 'slot-defense.apk')));
  if (previousApk) {
    const previous = JSON.parse(execFileSync('git', [
      'show', `${previousApk.tag}:release.json`,
    ], { encoding: 'utf8' }));
    if (release.webOnly) {
      if (nativeVersion !== previous.nativeVersion || nativeVersionCode !== previous.nativeVersionCode) {
        throw new Error('웹 전용 릴리스는 마지막 APK의 네이티브 버전 설정을 유지해야 합니다.');
      }
      execFileSync('git', [
        'diff', '--exit-code', previousApk.tag, 'HEAD', '--',
        'android', 'capacitor.config.json', 'package.json', 'package-lock.json',
      ], { stdio: 'inherit' });
    } else if (compareVersions(nativeVersion, previous.nativeVersion) <= 0 ||
               nativeVersionCode <= previous.nativeVersionCode) {
      throw new Error('APK 릴리스는 네이티브 버전과 versionCode를 모두 올려야 합니다.');
    }
  } else if (release.webOnly) {
    throw new Error('첫 릴리스에는 APK가 필요합니다.');
  }

  writeFileSync(process.env.GITHUB_OUTPUT, `web_only=${release.webOnly}\n`, { flag: 'a' });
} else if (command === 'manifest') {
  const sha256 = createHash('sha256').update(readFileSync(`release-assets/${BUNDLE_FILE}`)).digest('hex');
  const manifest = { version: webVersion, url: assetUrl(tag, BUNDLE_FILE), sha256, minNativeVersion };
  writeFileSync(`release-assets/${MANIFEST_FILE}`, `${JSON.stringify(manifest, null, 2)}\n`);
} else {
  throw new Error('릴리스 작업을 지정하세요.');
}
