import { firebaseConfig } from "../character-manager/firebase-config.js";
import { getUserProfile } from "../character-manager/auth.js";

ProfileUI.accountLink(document.getElementById("home-account"), null, null, "auth.html?auth=login");

async function initialize() {
  try {
    const [appModule, authModule, firestoreModule] = await Promise.all([
      import("https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js"),
      import("https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js"),
      import("https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js")
    ]);
    const app = appModule.getApps().length ? appModule.getApp() : appModule.initializeApp(firebaseConfig);
    const auth = authModule.getAuth(app);
    const db = firestoreModule.getFirestore(app);
    authModule.onAuthStateChanged(auth, (user) => {
      document.getElementById("home-auth-links").hidden = Boolean(user);
      document.getElementById("home-account-area").hidden = false;
      if (!user) { ProfileUI.accountLink(document.getElementById("home-account"), null, null, "auth.html?auth=login"); return; }
      ProfileUI.accountLink(document.getElementById("home-account"), user, null, "mypage.html");
      void getUserProfile(firestoreModule, db, user).then((profile) => {
        if (auth.currentUser?.uid === user.uid) ProfileUI.accountLink(document.getElementById("home-account"), user, profile, "mypage.html");
      }).catch((error) => console.error("プロフィールの取得", error));
    });
  } catch (error) { console.error("Firebaseの初期化", error); }
}
void initialize();
