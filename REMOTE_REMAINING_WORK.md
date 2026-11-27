# OCX Remote remaining work

This is the honest post-RC list. None of these items is presented as complete in
the UI.

## Release blockers

1. **Physical Android validation**
   - Real camera QR scan.
   - Android Keystore key generation/signing on the target OEM.
   - Notification permission and delivery.
   - Background/process death, screen lock, battery saver.
   - Light theme, landscape, tablet/foldable, TalkBack and 200% font scaling.
2. **Genuine phone cross-network test**
   - Phone on mobile data to host on home Wi-Fi through OpenTunnel.
   - Wi-Fi ↔ cellular handoff during a live stream.
   - Tailscale private route on a second device.
3. **Independent security/architecture audit**
   - Cryptography and pairing protocol.
   - OpenTunnel trust boundary.
   - Android local storage/Keystore and release signing.
4. **Owner release decision**
   - Play App Signing, listing, privacy policy.
   - Authorization to publish APK/AAB.
   - Release-key custody.

## Functional follow-ups

- **Remote terminal**: requires a signed WebSocket ticket proxy, command policy,
  separate scope and explicit UI activation. Currently absent, not stubbed.
- **File/Git writes**: require a mutation policy, idempotency and audit; current
  surface is read-only.
- **Worktree create/remove**: upstream API exists; no mobile flow yet.
- **Attachments/mentions**: protocol currently rejects them.
- **Push notifications**: local-only by design; FCM would add a hosted metadata
  dependency and requires a privacy decision.
- **App lock/biometric confirmation**: especially for approvals and terminal.
- **Device scope editing and key rotation on Android**: re-pairing works;
  in-place rotation is not exposed.
- **Multiple active computers**: saved connections exist, one active at a time.
- **Persistent activity history**: current timeline is per app connection;
  session history is re-read from REST.
- **Pagination**: session/message cursor support is basic; large histories need
  a tested paging UX.
- **Response signing or certificate pinning** for private mode.
- **Fuzzing** of `/v1` parsing, SSE framing and QR handling.
- **Long-running tunnel/fault injection** and provider outage behavior.
- **Accessibility audit** on device.

## Engineering cleanup

- Add a full end-to-end test that runs the published host binary and the Android
  app on an emulator/device.
- Add a deterministic host-side test for SSE closure on revocation.
- Add a release check that rejects accidental secrets, keystore files, APK/AAB
  outputs and local SDK paths.
- Add protocol version negotiation tests against future upstream minors.
- Decide whether the Android UI should consume upstream `session.diff` or the
  working-tree diff as the primary review surface; both are currently exposed.
