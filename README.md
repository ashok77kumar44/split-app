# Split with friends

Add what each person paid and see who owes whom. A static page for GitHub Pages, with shared data in Cloud Firestore.

- `index.html`: the app
- `font.css`, `OFL.txt`: the Public Sans typeface and its licence
- `money.js`: splits, balances and who pays whom, in whole paise/cents
- `db.js`: the Firestore connection
- `firestore.rules`: who can read and change what. After editing, paste it into Firebase → Firestore → Rules and publish.

Each group has a long random code in its link. Anyone with the link can view and edit that group, so share it only with the group.

## Tests

`node --test test/money.test.js` checks the money maths. To check the access rules too (needs Java):

    npx firebase-tools emulators:exec --only firestore --project split-app-3e053 "node --test"
