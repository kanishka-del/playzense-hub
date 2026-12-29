/* PlayZense Global Hub — settings for this copy of the hub.
   These Firebase values are public by design (they identify the project; the security rules protect the data). */
window.PZ_CONFIG = {
  companyName: 'PlayZense Global',
  ownerEmail: 'kanishka@playzense.com',   // the only account that can set the hub up the first time
  domain: 'playzense.com',                // anyone with this email domain can sign in as staff
  emailLink: true,                        // also offer "Email me a sign-in link"

  // From Firebase console › Project settings › Your apps › Web app › SDK setup and configuration
  apiKey: 'AIzaSyC7gu9JPqRGJnhGt0--r8iRrrO7HDVSp7Q',
  authDomain: 'playzense-app.firebaseapp.com',
  projectId: 'playzense-app',
  storageBucket: 'playzense-app.firebasestorage.app',
  messagingSenderId: '248059323697',
  appId: '1:248059323697:web:32c69731eae58f6cee7c10',

  // From Google Cloud console › APIs & Services › Credentials › OAuth 2.0 Client IDs (Web client)
  googleClientId: '248059323697-3vjmtmadcn5elcjrur3b21dmhl4lf7pi.apps.googleusercontent.com'
};
