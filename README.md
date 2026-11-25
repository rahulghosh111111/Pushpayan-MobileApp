# CactusMart Mobile 🌵

The CactusMart shop as a phone app for **Android and iPhone**, built from one codebase.
It uses the same backend, database and accounts as the CactusMart website
(repo `rahulghosh111111/MyWebsite.com`). A cart, order or bid made in the app shows
up on the website too.

## Features

- **Browse:** search, category filter and an endless grid of cacti.
- **Plant page:** photo gallery, rating, care guide, video link, add to cart / buy now.
- **Live auctions:** ticking countdowns, quick bid choices, bid history.
- **Cart and checkout:** a 3-step checkout (address → payment → review). Prices are in
  **₹ (INR)**; shipping and tax rules come from the server.
- **Pay online with Razorpay:** UPI / Google Pay, cards, netbanking and wallets, all in
  Razorpay's own secure window. A closed window leaves the order saved with a **Pay now**
  button.
- **Pay manually by UPI:** send money to the shop's UPI ID, enter the transaction ID (UTR),
  and an admin approves it. Use this until Razorpay is set up.
- **Profile:** My Bids (winning, outbid, won, lost) and My Orders with payment status;
  light/dark/system theme.
- **Admin tab (admins only):**
  - stats and a weekly chart
  - approve or reject Google Pay payments, with an audit log
  - add, edit and delete cacti, with photos from the gallery

## Tech stack

| Part | Technology |
|------|------------|
| Framework | **React Native 0.88 + Expo SDK 58** |
| Language | TypeScript, React 19 |
| Navigation | **Expo Router**: each file in `src/app/` is a screen |
| Styling | React Native `StyleSheet` + a shared theme (`src/lib/theme.ts`), DM Sans / DM Serif Display fonts |
| Login storage | `expo-secure-store` (encrypted Keychain/Keystore; `localStorage` in the browser preview) |
| Photos | `expo-image-picker` |
| Payments | Razorpay Checkout. On phones it opens inside `react-native-webview` (works in Expo Go); in the browser preview it loads Razorpay's script. The backend verifies every payment's signature. |
| Backend | The CactusMart **Node.js + Express + PostgreSQL** API, unchanged. The app sends `Authorization: Bearer <token>`. |

## Run it on your phone (development)

You need **Node.js 20+** on your computer, and the free **Expo Go** app on your phone
([Android](https://play.google.com/store/apps/details?id=host.exp.exponent) /
[iPhone](https://apps.apple.com/app/expo-go/id982107779)).

1. **Start the backend** from the website project. Its README covers PostgreSQL setup.
   ```powershell
   npm --prefix C:\Users\rg156\Downloads\PoojaNew\backend run dev
   ```
2. **Install and start this app** (from this folder):
   ```powershell
   npm install
   ```
   ```powershell
   npx expo start
   ```
3. **Open it on your phone.** Make sure the phone is on the **same Wi-Fi** as the computer.
   - Android: scan the QR code with Expo Go.
   - iPhone: scan it with the Camera app.

The app finds the backend automatically: it uses the computer's address (the one Expo Go
connected to) on port **3000**.

**If the phone can't reach the server:**
- Allow Node.js through Windows Firewall on private networks.
- Check that the backend is running.
- Or set the address yourself in `.env` (copy `.env.example`), then restart `npx expo start`:
  `EXPO_PUBLIC_API_URL=http://<your-PC-IP>:3000`

### Browser preview (optional)

`npx expo start --web` runs the same app in a browser at http://localhost:8081. The
backend must allow that origin, so add this to `PoojaNew\backend\.env` and restart it:

```
FRONTEND_URL=http://localhost:8081
```

## Settings (`.env`, optional)

| Variable | Purpose |
|----------|---------|
| `EXPO_PUBLIC_API_URL` | Backend address. Leave empty in development. Set it to your deployed `https://` API for real users. |
| `EXPO_PUBLIC_UPI_ID` | Your UPI ID for manual payments. Shows a "Pay ₹… in a UPI app" button at checkout, pre-filled with the amount. |

Razorpay keys are **not** set here. They belong in the backend's `.env`
(`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`); see the website's README. The app asks the
server (`GET /api/config`) whether online payments are on. Until they are, checkout
offers only the manual UPI option.

`EXPO_PUBLIC_*` values are built into the app and visible to anyone who has it. Never put
secrets here.

## Project structure

```
src/
├── app/                      Screens (Expo Router: file = screen)
│   ├── _layout.tsx           Fonts, splash screen, providers, screen stack
│   ├── (tabs)/               Bottom tabs: index (Home), auctions, cart, profile, admin
│   ├── cactus/[id].tsx       Plant page with buy / bid
│   ├── checkout.tsx          3-step checkout
│   ├── order/[id].tsx        Order confirmation / details
│   ├── login.tsx             Log in / register (modal)
│   └── admin/cactus-form.tsx Add / edit a cactus
├── api/                      HTTP client + one function per backend endpoint
├── context/                  Auth, cart, theme and toast state
├── components/               Reusable UI (buttons, cards, inputs, badges…)
└── lib/                      Config, storage, theme, formatting, types, care guide
```

## Useful commands

| Command | What it does |
|---------|--------------|
| `npx expo start` | Start the dev server (QR code for Expo Go) |
| `npx expo start --web` | Browser preview |
| `npm run typecheck` | TypeScript check |
| `npx expo-doctor` | Check that Expo packages and config are healthy |
| `npx expo install <pkg>` | Add a package (picks the SDK-compatible version) |

## Publishing to the app stores

Builds happen in Expo's cloud (**EAS Build**), so you don't need a Mac or Android Studio.

1. Change `ios.bundleIdentifier` and `android.package` in `app.json` from
   `com.cactusmart.app` to an ID you own, e.g. `com.yourname.cactusmart`. It can't be
   changed after you publish.
2. Deploy the backend online with **HTTPS**, then set `EXPO_PUBLIC_API_URL` to it. A
   phone in someone else's pocket can't reach your computer.
3. Create a free Expo account, then:
   ```powershell
   npx eas-cli@latest login
   ```
   ```powershell
   npx eas-cli@latest build --platform android
   ```
4. **Google Play:** a developer account costs a one-time $25.
   **Apple App Store:** the Apple Developer Program costs $99/year. EAS builds and
   signs the iPhone app in the cloud.
5. Replace `assets/icon.png`, `assets/splash-icon.png` and the Android icon files with
   CactusMart artwork. They are still the Expo template's placeholders.

## Known gaps

- **Razorpay on a real phone is untested so far.** It was tested in the browser preview
  against the backend with a stand-in Razorpay server. Before going live, do a test
  payment on an Android phone and an iPhone with your Razorpay **test keys**. In
  particular, check that UPI apps open from the payment window. If UPI-app payments don't
  work well inside the WebView, move to the official `react-native-razorpay` SDK; that
  needs an EAS development build instead of Expo Go.
- **Manual UPI payments** depend on an admin checking each transaction ID by hand.
- **Promo codes:** the website's cart shows promo codes (CACTUS10 etc.), but the server
  never applies them, so the app leaves them out.
- **No push notifications** yet. Order and payment updates appear when you refresh.
