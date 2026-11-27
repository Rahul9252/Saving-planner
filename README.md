# RetireReady: retirement goal planner (iPhone + Android)

One React Native (Expo SDK 58) codebase for both platforms. All data stays on the phone (SQLite).

## Run it on your phone (about 5 minutes)
1. Install **Node.js 20+** on your laptop.
2. Unzip this folder, open a terminal inside it and run:
   ```
   npm install
   npx expo start
   ```
3. Install **Expo Go** from the App Store or Play Store on your phone.
4. Scan the QR code in the terminal: on iPhone use the Camera app, on Android use Expo Go.
   Phone and laptop must be on the same Wi‑Fi (or run `npx expo start --tunnel`).

Local notifications work in Expo Go. To check one quickly, open the app after 7 AM;
tomorrow's 7 AM and today's 9 PM reminders are already scheduled.

## Project layout
| File | What it does |
|---|---|
| `App.js` | Onboarding (2 steps), tabs, saving, recalculation |
| `src/calc.js` | All maths: corpus, gap, lump sum, SIP, daily target, time-to-goal simulation |
| `src/notifications.js` | Schedules a rolling 7 days of 7 AM target and 9 PM "log it" notifications |
| `src/storage.js` | Saves/loads state from on-device SQLite |
| `src/format.js` | ₹ Indian formatting (12,50,000 / 6.17 Cr) |
| `src/screens/*` | Home, Invest, Log (+ history), Settings |

## How the numbers work
- Expense at retirement = monthly expense × (1 + inflation)^years left
- Corpus = money that pays that expense (rising with inflation) from retirement age to "plan till age", at the post-retirement return
- Gap = corpus − future value of PF/NPS/MF/FD (each at its own growth rate)
- Lump sum today = gap ÷ (1 + return)^years
- Monthly SIP = the SIP that grows to the gap by retirement
- Daily target = SIP ÷ days in this month, minus what you've logged today
- **Time to goal** = month-by-month simulation of current balances plus what you logged in the last 30 days,
  until the money covers the corpus needed at that age

Logging an amount adds it to that bucket's balance, so everything recalculates immediately.

## Get an installable Android APK (free)
```
npm install -g eas-cli
eas login                              # free account at expo.dev
eas build -p android --profile preview
```
After about 10–15 minutes you get a link and QR code. Open it on an Android phone, download the .apk, and allow "Install unknown apps".
(The first run asks to create an EAS project and an Android keystore. Answer **Yes** to both.)

## iPhone
- Free testing: use Expo Go (see above).
- Real install: Apple Developer account ($99/yr), then
  ```
  eas build -p ios --profile production
  eas submit -p ios
  ```
  and install it through TestFlight.

## Publishing to the stores
```
eas build -p android --profile production   # .aab for Google Play ($25 one-time account)
eas submit -p android
```
Change `bundleIdentifier` / `package` in `app.json` if you want a different app ID.

**Note:** on Android 12+ scheduled notifications can arrive a few minutes late unless the app has the
exact-alarm permission. That's fine for a daily reminder, so it isn't requested.
