# PlayZense Global Hub — standalone version

This folder is the same hub you use on claude.ai, set up to run on its own website.

| Piece | Runs on |
|---|---|
| The website | **Vercel** (free plan is fine) |
| Sign-in (Google, or an emailed link) | **Firebase Authentication** |
| All records (invoices, staff, leave…) | **Firebase Firestore** |
| Uploaded receipts, CVs, signed copies | **Firebase Storage** |
| Drive backups and the live Google Sheet | **Google Drive and Sheets APIs**, through the admin's own Google account |

Who can get in: **anyone with an @playzense.com address**, plus any email an admin invites under **Run › Invite staff**. Only **kanishka@playzense.com** can set the hub up the first time.

Setup takes about 45 minutes. You need the kanishka@playzense.com Google account and a payment card (only for Firebase's pay-as-you-go plan; a team your size normally stays inside the free allowance).

---

## 1. Create the Firebase project (15 min)

1. Go to **console.firebase.google.com**, signed in as kanishka@playzense.com, and choose **Create a project**. Name it `playzense-hub`. You can switch Google Analytics off.
2. **Authentication** (left menu, under Build) › **Get started** › **Sign-in method**:
   - Turn on **Google**, then Save.
   - Turn on **Email/Password**, then switch on **Email link (passwordless sign-in)** inside it, then Save.
3. **Firestore Database** › **Create database** › choose **Production mode** › location **asia-south1 (Mumbai)**, the closest to Sri Lanka. The location can't be changed later.
4. Upgrade the plan: click **Spark** at the bottom of the left menu › **Upgrade** to **Blaze** and add a billing account. Then, in Google Cloud Billing › **Budgets & alerts**, add a budget of about USD 5 a month so you're emailed if usage ever grows.
5. **Storage** › **Get started** › Production mode › the same region.
6. Paste in the security rules:
   - **Firestore Database › Rules**: delete everything, paste the contents of `firestore.rules`, then click **Publish**.
   - **Storage › Rules**: paste the contents of `storage.rules`, then click **Publish**.
7. Register the website: **Project settings** (gear icon) › **General** › **Your apps** › the web icon **</>** › nickname `PlayZense Hub` › Register. Firebase shows a `firebaseConfig` block. Keep it open for step 3.

## 2. Allow Google Drive and Sheets (10 min, needed for backups)

1. Go to **console.cloud.google.com** and pick the `playzense-hub` project at the top.
2. **APIs & Services › Library**: search for and **Enable** both **Google Drive API** and **Google Sheets API**.
3. **APIs & Services › OAuth consent screen** (also called Google Auth Platform › Branding): choose **Internal** (playzense.com users only), app name `PlayZense Global Hub`, and your support email.
4. **APIs & Services › Credentials**: open **Web client (auto created by Google Service)**. Copy its **Client ID** (it ends in `.apps.googleusercontent.com`). You'll add the website address here in step 4.

## 3. Fill in `public/firebase-config.js`

Open `public/firebase-config.js` and copy the values from the Firebase `firebaseConfig` block: `apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId`, `appId`. Then paste the Client ID from step 2 into `googleClientId`.

These values are not secrets. Every website using Firebase publishes them; the security rules are what protect your data.

## 4. Put it on Vercel (10 min)

1. On **github.com**, create a **New repository** named `playzense-hub` and set it to **Private**. Choose **uploading an existing file** and drag in everything in this folder: `public`, `vercel.json`, the two rules files and this README. Click **Commit**.
2. On **vercel.com**, choose **Add New › Project** › **Import** the `playzense-hub` repository › Framework preset **Other** › **Deploy**.
3. Vercel gives you an address like `playzense-hub.vercel.app`. Add it in two places:
   - **Firebase › Authentication › Settings › Authorized domains** › Add domain.
   - **Google Cloud › Credentials › Web client** › **Authorized JavaScript origins** › `https://playzense-hub.vercel.app` › Save.
4. Optional, your own address such as `hub.playzense.com`:
   1. Add it in **Vercel › Project › Settings › Domains** and create the DNS record Vercel shows you at your domain provider.
   2. Add the same domain in both places from step 3.

## 5. First sign-in

1. Open the site and choose **Continue with Google** as kanishka@playzense.com, then **Set up the hub**.
2. On the company setup page, use **Import a backup (.json)** and pick `playzense-settings-import.json`. It brings across your company details and leave policy from the claude.ai hub. To move the full claude.ai data later instead: open the claude.ai hub, go to **Run › Data & backups › Download full backup (.json)**, then import that file here under **Run › Data & backups**.
3. Create your profile.
4. Go to **Run › Invite staff**:
   - Check the domain list shows `playzense.com`.
   - Add any outside emails.
   - Copy the invite message and send it to the team.
5. Make other admins under **Run › Invite staff › Admins** once they've created their profiles.

## Checking the rules (recommended, 5 min)

In **Firestore Database › Rules**, open **Rules Playground** and confirm these:

| Simulate | Location | Signed in as | Expect |
|---|---|---|---|
| get | `org/settings` | not signed in | Denied |
| get | `fin/main/invoices/x` | a staff member (not admin) | Denied |
| get | `leave/<their own id>` | a staff member | Allowed |
| get | anything | a Gmail address that isn't invited | Denied |

## Updating the hub later

When the hub changes, replace `public/index.html` in the GitHub repository (open the file › pencil › or **Add file › Upload files**). Vercel redeploys within a minute. Keep your edited `firebase-config.js`.

## Good to know

- Uploaded receipts and CVs are opened through long, unguessable links. Anyone who is given one of those links can open that one file, so don't forward them outside the company.
- Google asks admins to allow Drive and Sheets access the first time they back up. After that it remembers until the browser tab is closed.
- The claude.ai version keeps working on its own. The two versions don't sync; pick one as the live system once you've moved over.
