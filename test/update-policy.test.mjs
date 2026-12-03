import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BUNDLE_FILE, MANIFEST_FILE, assetUrl, compareVersions,
  latestWebRelease, releaseTag, updateDecision,
} from '../web/update-policy.mjs';

const release = releaseTag('v1.10.0-web');
const manifest = {
  version: release.version,
  url: assetUrl(release.tag, BUNDLE_FILE),
  sha256: 'a'.repeat(64),
  minNativeVersion: '1.2.0',
};

test('숫자로 버전을 비교하고 태그 형식을 검증한다', () => {
  assert.ok(compareVersions('1.10.0', '1.9.9') > 0);
  assert.equal(compareVersions('1.10.0', '1.10.0'), 0);
  assert.equal(releaseTag('v1.10.0').webOnly, false);
  assert.equal(releaseTag('v1.10.0-web').webOnly, true);
  assert.equal(releaseTag('v1.01.0-web'), null);
  assert.equal(releaseTag('v1.10.0-rc.1'), null);
});

test('APK 및 웹 전용 릴리스에서 완성된 최신 번들을 선택한다', () => {
  const assets = [MANIFEST_FILE, BUNDLE_FILE].map(name => ({ name }));
  assert.deepEqual(latestWebRelease([
    { tag_name: 'v1.11.0', assets: [{ name: MANIFEST_FILE }] },
    { tag_name: 'v2.0.0-web', draft: true, assets },
    { tag_name: 'v3.0.0-web', prerelease: true, assets },
    { tag_name: 'v1.9.9', assets },
    { tag_name: 'v1.10.0-web', assets },
  ]), release);
  assert.equal(latestWebRelease([]), null);
});

test('호환되는 새 번들만 다운로드한다', () => {
  assert.equal(updateDecision(manifest, release, { native: '1.2.0', web: '1.9.9' }), 'download');
  assert.equal(updateDecision(manifest, release, { native: '1.1.0', web: '1.9.9' }), 'apk');
  assert.equal(updateDecision(manifest, release, { native: '1.2.0', web: '1.10.0' }), 'current');
  assert.equal(updateDecision(manifest, release, { native: '1.2.0', web: '1.11.0' }), 'current');
});

test('롤백한 버전은 건너뛰고 다음 버전은 설치할 수 있다', () => {
  const installed = { native: '1.2.0', web: '1.9.9' };
  assert.equal(updateDecision(manifest, release, installed, ['1.10.0']), 'failed');
  assert.equal(updateDecision(manifest, release, installed, ['1.9.8']), 'download');
});

test('태그, SHA-256, 호환성 정보 또는 다운로드 경로가 잘못된 매니페스트는 거부한다', () => {
  const installed = { native: '1.2.0', web: '1.9.9' };
  for (const invalid of [
    { version: '1.10.1' },
    { sha256: 'bad' },
    { sha256: undefined },
    { minNativeVersion: 'latest' },
    { minNativeVersion: '2.0.0' },
    { url: 'https://example.com/slot-defense-web.zip' },
    { url: assetUrl('v1.9.9', BUNDLE_FILE) },
  ]) {
    assert.throws(() => updateDecision({ ...manifest, ...invalid }, release, installed), /Invalid update manifest/);
  }
});
