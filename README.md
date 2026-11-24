# CactusMart Mobile 🌵

The CactusMart shop as a phone app for **Android and iPhone**, built from one codebase.
It uses the same backend, database and accounts as the CactusMart website
(repo `rahulghosh111111/MyWebsite.com`). A cart, order or bid made in the app shows
up on the website too.

## Features

- **Browse:** search, category filter and an endless grid of cacti.
- **Plant page:** photo gallery, rating, care guide, video link, add to cart / buy now.
- **Live auctions:** ticking countdowns, quick bid choices, bid history.
- **Cart and checkout:** a 3-step checkout (address → payment → review).
- **Google Pay (UPI):** enter the transaction ID (UTR); the order waits for admin
  approval. Optionally, an "Open Google Pay" button.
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
| `EXPO_PUBLIC_UPI_ID` | Your UPI ID. Shows an "Open Google Pay" button at checkout. |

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

## Known gaps (same as the website)

- **Card, PayPal and Apple Pay are simulated.** No money is charged. Connect a real
  provider (Razorpay or Stripe) before taking real orders, and never collect raw card
  numbers yourself.
- **Google Pay is manual verification.** Prices are in **$** but UPI pays in **₹**, so
  the Google Pay button doesn't pre-fill an amount. Decide on one currency.
- **Promo codes:** the website's cart shows promo codes (CACTUS10 etc.), but the server
  never applies them, so the app leaves them out.
- **No push notifications** yet. Order and payment updates appear when you refresh.
