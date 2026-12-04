아래 설계를 검증해 줘. 너는 안드로이드·Capacitor·WebView 전문가 리뷰어야.
1) 이 설계의 치명적 문제(안 되는 것) 2) 위험과 대안 3) 빠진 것 4) Capacitor 포장 vs TWA vs 네이티브 재개발 중 무엇을 권하는지와 이유
를 한국어로, 확인된 사실과 추측을 구분해서 답해 줘.

# 3-Minute Business English — Android app conversion design (draft v1)

## Context
- Owner: one non-developer user (Korean office worker), Android phone, personal use only. No Play Store needed.
- Current app: single-file vanilla JS PWA (index.html, 265 KB, ~2,500 lines) hosted on GitHub Pages, state in localStorage.
  - Assets: pre-generated Kokoro TTS audio as base64 JS files (≈7 MB).
  - On-device speech recognition already exists: transformers.js + onnxruntime-web (lib/, 22 MB) + Whisper tiny.en (models/, 44 MB), cached by a service worker.
  - Daily news: a scheduled cloud job commits 4 JSON files + MP3 audio per day to news/ (25 MB, growing ~1 MB/day); index.json lists them.
  - Push notifications: Cloudflare Worker (Web Push, VAPID, cron every minute) driven by user-set times/hourly/repeat config.
  - AI features (AI voice call tutor, AI review chat) run ONLY inside a claude.ai artifact version of the same file, using artifact runtime capabilities: `sample` (LLM covered by the user's Claude subscription — no API billing), `tts` (Claude voice), `dictation` (speech-to-text). Unavailable outside claude.ai. dictation.start() requires a user gesture each time; tts cannot speak while dictation is active.
- Pain points: needs internet / opens in browser; AI voice call needs a tap every turn.
- Hard requirement: no paid API usage.

## Proposal: wrap the existing web code with Capacitor (not a native rewrite)
1. Shell: Capacitor 6 Android project. www/ = built PWA (index.html + audio JS + lib/ + models/). APK ≈ 90 MB. Service worker disabled in the app.
2. Offline: everything except news/AI works offline. News: when online, download new news JSON/MP3 from GitHub Pages into app storage (@capacitor/filesystem), keep 14 days.
3. Notifications: @capacitor/local-notifications schedules the same settings (times, hourly window, weekdays, repeat-until-done) on-device; "done" cancels today's remaining repeats. Keep the Cloudflare Worker for the browser version only.
4. Speech: keep Whisper-tiny (offline) for pronunciation/recall scoring; add native Android SpeechRecognizer (community plugin: continuous listening, partial results, no per-turn gesture) and native Android TextToSpeech for hands-free practice.
5. AI voice call stays in the claude.ai artifact (only zero-billing LLM path). App has an "AI 통화 열기" button opening the Claude link in Chrome with today's review code in the URL hash.
6. Code: platform.js adapter (isNative = window.Capacitor?.isNativePlatform?.()) routes notify/speech/tts/storage/open-url to native plugins; one source file still builds GitHub Pages, the claude.ai artifact, and www/ for the APK.
7. Build/distribution: GitHub Actions (ubuntu-latest, setup-java 17, preinstalled Android SDK): npm ci && npx cap sync android && ./gradlew assembleRelease; release keystore in Actions secrets; APK published as a GitHub Release asset; app checks latest release on launch and offers an update download; user sideloads (allow unknown apps for Chrome once).
8. Data migration: PWA localStorage (GitHub Pages origin) can't be read by the app WebView; use the existing backup-code copy/paste once.

## Alternatives considered
- TWA (Bubblewrap/PWABuilder): quick installable APK but still loads from the web; offline only via service worker; no native speech/notification improvements.
- Full native rewrite (Kotlin/Flutter): best UX ceiling but months of work, two codebases for one user.

## Phases
- P1: Capacitor shell + bundled offline assets + local notifications + backup import + Actions build/release.
- P2: native SpeechRecognizer/TTS hands-free practice (offline), news download/cache.
- P3: in-app update checker, polish.

## Known risks / questions
- APK size ~90 MB OK for sideload?
- WebView mic permission for getUserMedia (Whisper path) in Capacitor — RECORD_AUDIO + WebChromeClient onPermissionRequest.
- onnxruntime-web threaded wasm in Android WebView needs cross-origin isolation (COOP/COEP) for SharedArrayBuffer; may need a non-threaded fallback.
- SpeechRecognizer offline availability/continuous behavior varies by device.
- Android 13+ POST_NOTIFICATIONS; exact alarms (SCHEDULE_EXACT_ALARM/USE_EXACT_ALARM) and Doze delays for hourly reminders.
- Keystore loss = cannot update in place.
- Is keeping AI only in claude.ai (opening Chrome) right given the no-billing constraint?
