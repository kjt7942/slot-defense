# 슬롯디펜스

슬롯디펜스의 Android 앱 셸입니다. 앱 ID는 `com.kjt7942.slotdefense`입니다. 화면에 네이티브·웹 번들 버전과 업데이트 상태가 표시됩니다.

## 설치

1. Android 8(API 26) 이상의 기기에서 [최신 서명 APK](https://github.com/kjt7942/slot-defense/releases/latest/download/slot-defense.apk)를 받습니다.
2. 다운로드한 APK를 엽니다. Android가 설치 권한을 요청하면 파일을 연 앱에 권한을 허용합니다.
3. 슬롯디펜스를 실행합니다. 기기를 가로로 돌려 양쪽 방향에서 화면을 확인할 수 있습니다. 화면 끝에서 밀면 시스템 바가 잠시 나타납니다.

새 APK가 필요한 경우 기존 앱 위에 설치하면 저장값을 유지할 수 있습니다. 이때 앱 ID와 서명 키가 같고 새 APK의 `versionCode`가 더 높아야 합니다.

## 개발

Node.js 24 이상을 사용합니다. Android 빌드는 JDK 21, Android SDK 플랫폼 37.0·37.2와 Build Tools 37.0.0이 필요합니다. Capacitor 9.0.0, Capgo 9.0.1, Android Gradle Plugin 9.5.3, Gradle Wrapper 9.9.3을 고정했습니다.

```sh
npm ci
npm test
npm run build
CAP_TELEMETRY_DISABLED=1 npm run sync:android
(cd android && ./gradlew assembleDebug)
```

생성된 웹 파일은 `dist/`에 있습니다. Android 프로젝트는 저장소에 포함되어 있으므로 복제한 뒤에는 `cap sync android`로 웹 파일과 플러그인 설정을 복사합니다. GitHub Actions는 `main` 푸시에서 디버그 APK 빌드를 검증하고 결과물을 첨부합니다.

## 릴리스

`release.json`에서 아래 값을 관리합니다. 웹 번들 버전은 배포할 때마다 `X.Y.Z` 형식으로 올립니다.

| 필드 | 용도 |
| --- | --- |
| `webVersion` | 앱 화면과 웹 업데이트 매니페스트에 표시할 웹 번들 버전 |
| `nativeVersion` | APK의 `versionName` |
| `nativeVersionCode` | Android가 APK 업데이트 순서를 판단하는 정수 |
| `minNativeVersion` | 웹 번들이 실행에 요구하는 최소 APK의 `versionName` |

- **첫 배포 또는 Android 변경**은 `vX.Y.Z` 태그를 푸시합니다. `nativeVersion`, `webVersion`, `minNativeVersion`을 태그의 버전에 맞추고 `nativeVersionCode`를 올립니다. Actions는 서명 APK를 빌드하고 `apksigner`로 검증한 뒤 APK와 웹 파일을 최신 GitHub Release에 올립니다.
- **웹 전용 변경**은 마지막 APK의 `nativeVersion`과 `nativeVersionCode`를 유지한 채 `webVersion`을 올리고 `vX.Y.Z-web` 태그를 푸시합니다. `minNativeVersion`에는 실제로 호환되는 가장 낮은 APK 버전을 지정합니다. Actions가 ZIP과 매니페스트를 발행하며 APK 다운로드 링크는 이전 APK 릴리스를 계속 가리킵니다.

예를 들어 첫 배포 태그는 `v0.1.0`, 다음 웹 전용 배포는 `v0.1.1-web`입니다. 이전 웹 번들과 같은 코드로 되돌려야 하면 해당 코드를 더 높은 버전으로 다시 배포합니다.

### 서명 키 보관

APK 릴리스는 GitHub 저장소의 Actions secrets에 아래 값을 등록한 뒤 실행합니다.

| Secret | 값 |
| --- | --- |
| `ANDROID_KEYSTORE_BASE64` | PKCS12 키스토어 파일의 Base64 인코딩 |
| `ANDROID_KEYSTORE_PASSWORD` | 키스토어 비밀번호 |
| `ANDROID_KEY_ALIAS` | APK 서명에 사용하는 키 별칭 |
| `ANDROID_KEY_PASSWORD` | 서명 키 비밀번호 |

키스토어 원본, Base64 값, 비밀번호는 저장소에 두지 않습니다. 기존 설치에 새 APK를 덮어쓰려면 릴리스마다 같은 키가 필요하므로, 키스토어와 비밀번호를 복구 가능한 안전한 장소에 보관합니다.

## 웹 업데이트

앱을 열면 내장 또는 마지막으로 정상 기동한 번들이 로컬에서 먼저 실행됩니다. 화면 기동을 확인한 뒤 공개 GitHub Releases에서 업데이트를 조회합니다. 실행 화면에서 확인을 마치면(최대 8초, 내려받는 중에는 계속 대기) 진행 중인 캠페인의 정비 화면으로 바로 들어갑니다. 설정의 **업데이트 확인** 버튼으로 다시 조회할 수 있습니다.

- 현재보다 새 버전이고 설치된 APK와 호환되면 Capgo 수동 모드가 ZIP을 받아 매니페스트의 SHA-256과 대조한 후 적용합니다.
- 새 웹 번들이 10초 안에 기동 완료 신호를 보내지 않으면 Capgo가 이전 번들로 복구합니다. 앱은 기동에 실패한 버전을 기억하고 이후에 발행된 새 버전을 확인합니다.
- 오프라인이거나 조회가 실패하면 현재 번들을 계속 사용합니다. 최소 APK 버전이 더 높으면 **APK 받기** 링크가 표시됩니다.

ZIP 루트에 `index.html`이 들어갑니다. `web-update.json`에는 `version`, `url`, `sha256`, `minNativeVersion`이 들어갑니다. 내장·다운로드 번들은 같은 WebView 주소 `https://localhost`에서 실행되므로 교체와 롤백 후에도 같은 `localStorage`를 사용합니다. 업데이트 목록과 파일은 GitHub Releases에서 제공하며 Capgo의 서버 통신과 통계 전송은 꺼져 있습니다.
