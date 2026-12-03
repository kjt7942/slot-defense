export const REPO = 'kjt7942/slot-defense';
export const RELEASES_URL = `https://github.com/${REPO}/releases`;
export const RELEASE_API = `https://api.github.com/repos/${REPO}/releases`;
export const APK_URL = `${RELEASES_URL}/latest/download/slot-defense.apk`;
export const MANIFEST_FILE = 'web-update.json';
export const BUNDLE_FILE = 'slot-defense-web.zip';

const versionPattern = '(?:0|[1-9][0-9]{0,8})(?:\\.(?:0|[1-9][0-9]{0,8})){2}';
const versionRegex = new RegExp(`^${versionPattern}$`);
const tagRegex = new RegExp(`^v(${versionPattern})(-web)?$`);

export function isVersion(version) {
  return typeof version === 'string' && versionRegex.test(version);
}

export function compareVersions(left, right) {
  if (!isVersion(left) || !isVersion(right)) throw new Error('Invalid version');
  const a = left.split('.').map(Number);
  const b = right.split('.').map(Number);
  return a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
}

export function releaseTag(tag) {
  const match = tagRegex.exec(tag);
  return match ? { tag, version: match[1], webOnly: Boolean(match[2]) } : null;
}

export function assetUrl(tag, file) {
  return `${RELEASES_URL}/download/${tag}/${file}`;
}

export function latestWebRelease(releases) {
  if (!Array.isArray(releases)) throw new Error('Invalid release response');

  let latest = null;
  for (const release of releases) {
    const candidate = releaseTag(release.tag_name);
    if (!candidate || release.draft || release.prerelease) continue;
    const assets = new Set(release.assets?.map(asset => asset.name));
    if (!assets.has(MANIFEST_FILE) || !assets.has(BUNDLE_FILE)) continue;
    if (!latest || compareVersions(candidate.version, latest.version) > 0) {
      latest = candidate;
    }
  }
  return latest;
}

export function updateDecision(manifest, release, installed, failedVersions = []) {
  if (manifest?.version !== release.version ||
      manifest.url !== assetUrl(release.tag, BUNDLE_FILE) ||
      typeof manifest.sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(manifest.sha256) ||
      !isVersion(manifest.minNativeVersion) ||
      compareVersions(manifest.minNativeVersion, manifest.version) > 0) {
    throw new Error('Invalid update manifest');
  }

  if (compareVersions(manifest.minNativeVersion, installed.native) > 0) return 'apk';
  if (compareVersions(manifest.version, installed.web) <= 0) return 'current';
  if (failedVersions.includes(manifest.version)) return 'failed';
  return 'download';
}
