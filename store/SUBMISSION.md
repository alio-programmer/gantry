# Publishing Gantry to the Microsoft Store

Everything that can be prepared in the repository is done. What is left needs your Microsoft account, your identity and your decisions, so it cannot be done for you. This page is the whole path, in order.

## What is already done

| Item | Where |
| --- | --- |
| Name and mark (squared split-flap G, amber lamp) | `DESIGN.md`, `src/shared/glyph.json` |
| App icon, status-coloured tray icons, every Store tile (44/71/150/310/wide/splash, all scales, taskbar and light-theme variants) | `npm run icons` writes `build/` and `resources/` |
| Store listing art (300x300 icon, 1080x1080 box art) and screenshots | `store/listing/`, `store/screenshots/` |
| `.appx` packaging, with the manifest checked by a real build | `npm run dist:store` |
| Store-safe runtime: local-file storage by default (no MongoDB needed), startup handled by Windows, notification identity left to the package | `src/main/db.ts`, `src/main/index.ts` |
| Listing copy (Node.js requirement first), `runFullTrust` justification, certification notes, privacy policy, a demo project for testers | `store/LISTING.md`, `store/PRIVACY.md`, `store/demo-project/` |
| A plain "npm was not found" message on the row, in the log and when adding a project, for PCs without Node.js | `src/main/toolchain.ts` |
| Licence texts that ship next to `Gantry.exe`: the fonts and React in `THIRD-PARTY-NOTICES.txt`, and Gantry's own `LICENSE.gantry.txt` (checked inside a built package) | `scripts/generate-notices.mjs`, `LICENSE`, `extraFiles` in `electron-builder.yml` |

`npm run dist:store:smoke` builds the real package pipeline with a throwaway identity and deletes the result; it proves the toolchain works on this machine. A package built that way can never be uploaded.

## What only you can do

1. **Create a free Partner Center developer account** at https://storedeveloper.microsoft.com: choose "Get started for free", then Individual developer, and sign in with your Microsoft account. Start there. Other entry points (partner.microsoft.com, Visual Studio, Xbox) still show the older flow, which charges a one-time registration fee. You verify your identity with a government-issued ID and a selfie, then land in Partner Center. (Microsoft Learn, checked 24 Nov 2026.) An Individual account is enough. Partner Center cannot convert it to a Company account later, so choose Company only if you are publishing for a registered business.
2. **Reserve the name "Gantry".** Partner Center > Apps and games > New product > MSIX or PWA app > enter the name > check availability > Reserve. (Menu wording changes now and then.) The Microsoft Store search showed no app named exactly "Gantry" when this was checked, but only the reservation secures it. If it is taken, reserve a variant such as "Gantry: Dev Server Launcher"; the in-app name does not have to match the Store name.
3. **Copy three values into `store/identity.json`.** Partner Center > your app > Product management > Product identity:

   | Partner Center field | `identity.json` key |
   | --- | --- |
   | Package/Identity/Name | `identityName` |
   | Package/Identity/Publisher (starts with `CN=`) | `publisher` |
   | Package/Properties/PublisherDisplayName | `publisherDisplayName` |

   These must match exactly or the upload is rejected. The build script refuses to run while any placeholder is left.
4. **Host the privacy policy** at any public URL, for example GitHub Pages, and paste that URL into the submission. First fill the three placeholders in `store/PRIVACY.md`: the effective date, your name exactly as Partner Center shows it, and a contact. The contact becomes public, so a support page such as the repository's Issues URL works as well as an email address.
5. **Build and upload.**

   ```powershell
   npm install
   npm run dist:store
   ```

   The package appears as `dist/Gantry-<version>-store-x64.appx`. The Store signs it for you, so no certificate is needed. If you ran the app from `dist/win-unpacked`, quit it from the tray first: Windows locks that folder and the build stops with `EBUSY`.
6. **Fill in the submission** in Partner Center using `store/LISTING.md` (every field has ready text): pricing and availability, properties (category: Developer tools; privacy policy URL), age rating questionnaire (the app has no content; answer "no" throughout), package upload, listing text, screenshots, the `runFullTrust` justification (Submission options) and the certification notes. Keep the Node.js requirement as the first line of the description: Store policy 10.2.4 requires a dependency on other software to be disclosed at the beginning.
7. **Submit for certification.** Review usually takes from a few hours to a few business days. If a tester reports a problem, the feedback comes in Partner Center; fix, bump the version, rebuild and resubmit.

## Versions

The Store needs each upload to have a higher version than the last, in the form `Major.Minor.Build.0`. `package.json` `version: "0.1.0"` becomes `0.1.0.0`. Bump the version before every rebuild. You may want `1.0.0` for the first public release.

## Test the package before you submit (recommended)

The Store pre-validates uploads, but installing the package yourself is the real test. A package can only be installed if it is signed, so sign a test copy with a throwaway certificate whose subject equals your `publisher`:

```powershell
# 1. Certificate with the same subject as the package Publisher (replace the CN with yours)
$cert = New-SelfSignedCertificate -Type Custom -Subject "CN=YOUR-PUBLISHER-ID" `
  -KeyUsage DigitalSignature -FriendlyName "Gantry test" -CertStoreLocation "Cert:\CurrentUser\My" `
  -TextExtension @("2.5.29.37={text}1.3.6.1.5.5.7.3.3", "2.5.29.19={text}")

# 2. Trust it (run PowerShell as Administrator)
Export-Certificate -Cert $cert -FilePath "$env:TEMP\gantry-test.cer"
Import-Certificate -FilePath "$env:TEMP\gantry-test.cer" -CertStoreLocation Cert:\LocalMachine\TrustedPeople

# 3. Sign a COPY of the package (signtool ships with the Windows SDK)
Copy-Item dist\Gantry-0.1.0-store-x64.appx dist\Gantry-test.appx
signtool sign /fd SHA256 /sha1 $cert.Thumbprint dist\Gantry-test.appx

# 4. Install, try it, then remove it
Add-AppxPackage dist\Gantry-test.appx
Get-AppxPackage *Gantry* | Remove-AppxPackage
```

Never upload the signed test copy; upload the unsigned build. On a clean machine or in Windows Sandbox, install Node.js first and walk through the tester steps in `store/LISTING.md`.

## Things to verify during that test (and why)

These code paths only run inside an installed package, so the portable and dev builds cannot exercise them:

- **Storage** starts as local file storage with no MongoDB installed. Settings > Storage should read "Local storage ready" and show the data file path. (The portable build does this too, through a different check, so test it there as well.)
- **Settings > Start with Windows** shows an "Open" button (not a toggle) and opens Windows Settings > Startup. Gantry should be listed there, switched off.
- **Toast notifications** appear when a server becomes ready while the panel is in the background (the package identity supplies the notification identity).
- **Dev servers** start and stop normally. A packaged app's child processes share the package's virtualised AppData; a project whose tooling writes caches into `%APPDATA%` still works, but those writes land in the package's private store.
- **Tray icon** appears and its lamp changes colour as servers start, run and fail.
- **Missing Node.js**: on a PC or in Windows Sandbox without Node.js, add the demo project (a warning appears under the detected details) and press play. The row should say "npm was not found. Install Node.js, then restart Gantry." and the log view should explain it.

## Known limits

- **Node.js must be installed on the user's PC.** Gantry runs the project's own scripts. The listing description and certification notes say so; testers need Node.js too. If it is missing, Gantry says so on the project row and when the project is added.
- **x64 only.** On Windows on Arm the package runs under emulation. An Arm64 package can be added later (`--arm64` in `scripts/build-store.mjs`).
- **The portable and Store builds save to a local file; development runs and unpacked builds use MongoDB.** Existing MongoDB data is not migrated into either downloadable build.
- **The Store build has no in-app updater**; the Store delivers updates.
