# Pushpayan Nursery: mobile app

The Pushpayan Nursery shop as a phone app for **Android and iPhone**, built from one codebase.
It uses the same backend, database and accounts as the Pushpayan website
(repo `rahulghosh111111/MyWebsite.com`). A cart, order or bid made in the app shows
up on the website too.

The project started as "CactusMart". Some internal names still say so and are safe to
leave: the `cactusmart` URL scheme and package ID in `app.json`, the `cactus/` routes,
the `CACTUSMART_BACKEND_DIR` setting and the saved-data keys on the phone (renaming
those would log everyone out). Customers never see them.

## Features

- **Sign in:** "Continue with Google", or register with a Gmail address and a strong
  password, confirmed with a 6-digit code sent by email.
- **Browse:** search, category filter and an endless grid of plants, pots and supplies.
  Sold-out products show **Out of stock** and a **Notify me** button; the back-in-stock
  email's Shop Now button opens the product right here in the app.
- **Product page:** photo gallery, rating, care guide, video link, add to cart / buy now.
- **Live auctions:** ticking countdowns, quick bid choices, bid history.
- **Cart and checkout:** a 3-step checkout (address → payment → review). Prices are in
  **₹ (INR)**; shipping and tax rules come from the server. The address (or the phone's
  current location) must be within **40 km** of the nursery.
- **Pay online with Razorpay:** UPI / Google Pay, cards, netbanking and wallets, all in
  Razorpay's own secure window. A closed window leaves the order saved with a **Pay now**
  button.
- **Pay manually by UPI:** send money to the shop's UPI ID, enter the transaction ID (UTR),
  and an admin approves it. Use this until Razorpay is set up.
- **Profile:** My Bids (winning, outbid, won, lost) and My Orders with payment status;
  light/dark/system theme.
- **Track order:** a 6-stage timeline (Order Confirmed → Nursery Quality Check → Safely
  Packed → Out for Delivery / Ready for Pickup → Delivered → Plant Care Tips), the delivery
  date, the delivery person's name with a Call button, and **Chat on WhatsApp** with the
  order ID filled in. Refreshes by itself every few seconds.
- **Cancel order** from My Orders or the tracking screen, until the order leaves the nursery.
  All products are non-refundable (shown on product pages, checkout and the cancel prompt).
- **Product page extras:** related products, recently viewed, shop by category, and care
  tips that open when tapped.
- **Deliveries tab (delivery staff only):** the orders assigned to you with address, phone,
  products and Maps, and **Mark as Delivered**.
- **Offline mode:** with no connection to the server, the app shows what it last loaded
  (catalogue, plant pages, auctions, your cart, bids and orders), marked
  "📡 Offline: Saved …". An "You're offline" bar appears, and the app reconnects by itself
  within about 10 seconds of the server coming back. Buying, bidding and admin actions need
  a connection. Logging out deletes your saved personal data from the phone.
- **Server address setting** (Profile → Server): point the app at any backend without
  rebuilding it, e.g. a public address so it works over mobile data.
- **Admin tab (admins only):**
  - **Orders**: counts for today / check payment / to deliver / delivered / not paid, the
    latest orders, and per order the stage, delivery date and delivery person; a pop-up
    when a new order arrives
  - **Delivery staff**: add or remove people (name, email, mobile)
  - **In Stock / Out of Stock** per product, and 🔔 Notify for people waiting
  - stats and a weekly chart
  - approve or reject Google Pay payments, with an audit log
  - add, edit and delete products, with photos from the gallery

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
| Backend | The Pushpayan **Node.js + Express + PostgreSQL** API, unchanged. The app sends `Authorization: Bearer <token>`. |

## How the app and the website are connected

The app has **no backend of its own**. It uses the website's backend
(`PoojaNew/backend`), so there's one backend, one database and one set of accounts.

| If you change… | …the app gets it | How |
|---|---|---|
| Backend code (`PoojaNew/backend`) | ✅ immediately | `npm run dev` runs the backend with auto-restart; the app calls it on every request |
| Data: products, prices, orders, users | ✅ immediately | Same database |
| Shipping, tax, Razorpay on/off | ✅ immediately | The app reads them from `GET /api/config` |
| The backend's `PORT` (in its `.env`) | ✅ next `npm run dev` | `npm run dev` reads it and passes it to the app |
| Renaming or removing API fields or endpoints | ❌ needs an app update | The app's code uses those names; add new fields instead of renaming |
| Website screens (`PoojaNew/frontend`) | ❌ separate code | Make the same change in the app's screens |

**Settings files:** the backend's `.env` holds the secrets (database, JWT, Razorpay
secret) and stays on the server. This app's `.env` only says where the backend is.

### Linked on GitHub too

This repo includes the website repo (`rahulghosh111111/MyWebsite.com`) as a **git
submodule** in the `website/` folder. The link records exactly which website and backend
version the app works with, so the two repos can't silently drift apart.

- **On the computer where you edit the website** (`PoojaNew`), `.env` points
  `CACTUSMART_BACKEND_DIR` at `../PoojaNew/backend`. The app always runs your latest
  backend edits, and `npm run dev` tells you whether they match the linked version.
- **On a fresh computer**, leave `CACTUSMART_BACKEND_DIR` empty. `npm run dev` then uses
  the linked copy in `website/backend`.
- **After you push website or backend changes**, move the link to the new version:
  ```powershell
  npm run backend:update
  ```
  ```powershell
  git push
  ```
  `backend:update` fetches the newest website version from GitHub and saves the new link
  as a commit. If nothing changed, it says "Already up to date".
- Don't edit files inside `website/`. Edit the website in its own repo (`PoojaNew`),
  push, then run `npm run backend:update`.

## Run everything (development)

You need **Node.js 20+** and the free **Expo Go** app on your phone
([Android](https://play.google.com/store/apps/details?id=host.exp.exponent) /
[iPhone](https://apps.apple.com/app/expo-go/id982107779)).

First time only, from this folder:

```powershell
npm install
```
```powershell
Copy-Item .env.example .env
```

**On a fresh computer**, also:
1. Clone with the linked website included: `git clone --recurse-submodules <app repo URL>`.
   If you already cloned, `npm run dev` downloads it for you.
2. Create the backend's settings and database once, as described in `website/README.md`:
   copy `website/backend/.env.example` to `.env`, then run
   `npm --prefix website/backend run db:init`.

Then, each time, run this one command. It starts the **database**, the **backend** and the
**app** together:

```powershell
npm run dev
```

- If the backend is already running (e.g. you started it from the website project),
  `npm run dev` reuses it instead of starting a second copy.
- Backend log lines appear with a `[backend]` tag. Press **Ctrl+C** to stop everything.
- The backend folder comes from `CACTUSMART_BACKEND_DIR` in `.env`. Empty means the
  linked copy in `website/backend`.

**Open it on your phone.** Put the phone on the **same Wi-Fi** as the computer, then:
- Android: scan the QR code with Expo Go.
- iPhone: scan it with the Camera app.

The app finds the backend on your computer automatically.

**If the phone can't reach the server:**
- Allow Node.js through Windows Firewall on private networks.
- Or set the address yourself in `.env`, then restart `npm run dev`:
  `EXPO_PUBLIC_API_URL=http://<your-PC-IP>:3000`

### Using the app on mobile data (4G/5G)

The app uses whatever internet the phone has, Wi-Fi or mobile data. On mobile data it can
only reach a backend with a **public** address. Your PC's Wi-Fi address (e.g.
`http://10.x.x.x:3000`) works only for phones on the same Wi-Fi. So:

- **Put the backend online** (recommended): host it with HTTPS, then either rebuild the APK
  with that address (`EXPO_PUBLIC_API_URL` in `eas.json`), or type it into
  **Profile → Server** in the installed app.
- **For quick tests**, a tunnel such as Cloudflare Tunnel or ngrok gives your PC's backend a
  temporary public `https://…` address to type into Profile → Server. Your PC must stay on,
  and anyone with the link can reach the backend while the tunnel runs.

### Browser preview (optional)

```powershell
npm run dev -- --web
```

This opens the same app in a browser at http://localhost:8081. When `npm run dev` starts
the backend, it allows that address automatically (CORS).

## Settings (`.env`)

| Variable | Purpose |
|----------|---------|
| `CACTUSMART_BACKEND_DIR` | Which backend `npm run dev` starts. Empty = the linked copy in `website/backend`; on your editing computer `../PoojaNew/backend`. Not built into the app. |
| `EXPO_PUBLIC_API_URL` | Backend address. Leave empty in development. Set it to your deployed `https://` API for real users. |

Shop settings are **not** set here: the UPI ID (`UPI_ID`), shipping, tax and Razorpay all
live in the website's `backend/.env` and reach the app through `GET /api/config`. Change
them there once and both the website and the app follow (restart the backend).

Razorpay keys are **not** set here. They belong in the backend's `.env`
(`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`); see the website's README. The app asks the
server (`GET /api/config`) whether online payments are on. Until they are, checkout
offers only the manual UPI option.

`EXPO_PUBLIC_*` values are built into the app and visible to anyone who has it. Never put
secrets here.

## Project structure

```
website/                      The website repo, linked as a git submodule (don't edit here)
metro.config.js               Keeps website/ out of the app's bundle
scripts/dev.mjs               `npm run dev`: starts database + backend + app together
scripts/update-backend.mjs    `npm run backend:update`: link to the newest website version
src/
├── app/                      Screens (Expo Router: file = screen)
│   ├── _layout.tsx           Fonts, splash screen, providers, screen stack
│   ├── (tabs)/               Bottom tabs: index (Home), auctions, cart, profile, admin
│   ├── cactus/[id].tsx       Product page with buy / bid
│   ├── checkout.tsx          3-step checkout
│   ├── order/[id].tsx        Order confirmation / details
│   ├── login.tsx             Log in / register (modal)
│   └── admin/cactus-form.tsx Add / edit a product
├── api/                      HTTP client + one function per backend endpoint
├── context/                  Auth, cart, theme and toast state
├── components/               Reusable UI (buttons, cards, inputs, badges…)
└── lib/                      Config, storage, theme, formatting, types, care guide
```

## Useful commands

| Command | What it does |
|---------|--------------|
| `npm run dev` | Start the database, backend and app together (QR code for Expo Go) |
| `npm run backend:update` | Link the app to the newest website/backend version on GitHub (then `git push`) |
| `npx expo start` | Start only the app (when the backend is already running elsewhere) |
| `npx expo start --web` | Browser preview |
| `npm run typecheck` | TypeScript check |
| `npx expo-doctor` | Check that Expo packages and config are healthy |
| `npx expo install <pkg>` | Add a package (picks the SDK-compatible version) |

## Publishing to the app stores

Builds happen in Expo's cloud (**EAS Build**), so you don't need a Mac or Android Studio.

1. Change `ios.bundleIdentifier` and `android.package` in `app.json` from
   `com.cactusmart.app` to an ID you own, e.g. `com.pushpayan.app`. It can't be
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
5. The app icon, Android icon files and splash screen already use the Pushpayan logo
   (`assets/`). The logo used inside the app is `assets/brand/pushpayan-mark.png`.

## Known gaps

- **Plain HTTP is allowed** (`usesCleartextTraffic` in `app.json`), so test builds can
  reach the development backend on your PC (`http://…:3000`). Once your backend runs on
  `https://`, remove that `expo-build-properties` entry from `app.json` before building
  the Play Store version.

- **Razorpay on a real phone is untested so far.** It was tested in the browser preview
  against the backend with a stand-in Razorpay server. Before going live, do a test
  payment on an Android phone and an iPhone with your Razorpay **test keys**. In
  particular, check that UPI apps open from the payment window. If UPI-app payments don't
  work well inside the WebView, move to the official `react-native-razorpay` SDK; that
  needs an EAS development build instead of Expo Go.
- **Manual UPI payments** depend on an admin checking each transaction ID by hand.
- **Promo codes:** the website's cart shows promo codes (CACTUS10 etc.), but the server
  never applies them, so the app leaves them out.
- **No push notifications** yet. Tracking, Deliveries and the admin Orders list refresh
  every few seconds while open; other screens update when you pull to refresh.
- **Google sign-in needs the website online over https.** The app opens Google through
  the website's address; Google doesn't accept `http://192.168.x.x`. Setup steps are in the
  website README ("Sign in with Google").
- **Opening products from email links** needs the installed app (APK). In Expo Go the
  link opens the website instead.
- **New native modules** (location, secure browser for Google, crypto): an APK built
  before this change doesn't have them. Build a new one.
- **Offline copies are snapshots.** Saved prices, auction bids and order statuses can be
  out of date; the app labels them "Saved …" and refreshes when the connection returns.
