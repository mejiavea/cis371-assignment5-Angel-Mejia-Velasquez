# Project Details

Hello students! For detailed instructions and requirements regarding this project, please click on the link below:

[Details](https://harviu.github.io/CIS371/bpc)

Ensure you read and understand all the instructions before starting your work. If you have any questions or clarifications, please reach out.

Happy coding!

## Firebase setup

`src/firebase.ts` exports `auth` and `db` for Firebase Authentication and
Firestore. The `bases`, `creamers`, and `syrups` collections are readable by
the app; ingredient writes require administrative access. Beverage documents
in `beverages` must have a `userId` field equal to the signed-in user's UID.
Queries for beverages must filter `userId` to that UID.

The store loads ingredients from Firestore before the interface is mounted.
It watches authentication changes and listens for beverages belonging to the
current user; saved beverages are no longer stored in browser storage. Sign in
with Google to save and view beverages. Google sign-in must be enabled in the
Firebase console, and the site's domain must be authorized for Firebase Auth.
For GitHub Pages, add `mejiavea.github.io` under Authentication > Settings >
Authorized domains in the Firebase console.

Run the store tests with `node --test tests/beverageStore.test.cjs`.
