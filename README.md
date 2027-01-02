# oftensoft.com

Home page for the oftensoft apps and extensions, served by GitHub Pages from `docs/`.

Everything about the apps is in `apps.mjs`. After a change there or in `build.mjs`, run:

    node build.mjs

It rewrites the HTML in `docs/`. The style, script and pictures in `docs/` are edited directly. Run it after changing the style or script too, so that browsers load the new version.

- **An extension is in the Chrome Web Store:** set its `store` to the store address. The inactive button becomes a link.
- **A Mac app is ready:** set its `download` to the address of the file.
- **An iPhone app is in the App Store:** set its `appStore` to the store address.
- **A web app is online:** set its `open` to its address.
- **A new app:** add an entry, and put its icon and screenshots in `docs/img`. It then appears in the gallery and the Apps menu.

`docs/vocabulary-highlighter/presets/` holds the word lists that the Vocabulary apps offer under *Load preset*. The apps read them from there, so keep the address. To offer another list, add its CSV file and name it in `index.json`.

`docs/vocabulary-highlighter/dictionary/dictionary.sqlite` is the dictionary inside the iPhone app, which its licence asks to offer here. Replace it when the app gets a new one, and keep the address.

`docs/pdfdiff/app/` is the built Free PDF Diff web app. To update it, run `npm run build` in the PDFDiff project and copy its `dist/` over the folder. Leave the previous `assets/index-*.js` in place for a while, because a browser may still open the previous start page once.

`docs/bay-area-places/` is the Bay Area Places website, which has no page about it (`ownPage` in `apps.mjs`). To update it, run `tools/publish.sh` in the BayAreaPlaceToGo project, then `node build.mjs` here.

`docs/bay-area-chinese-food/` is the Bay Area Chinese Food website, also without a page about it. It is `unlisted` in `apps.mjs`: its address works, but the home page and menus do not link to it. To update it, run `tools/publish.sh` in the BayAreaRestaurant project, then `node build.mjs` here.

`docs/homestock/` is only for the Google sign-in of HomeStock, a private family app, which needs a home page and a privacy policy. It is `unlisted` and `plain` in `apps.mjs`: text only, and not on the home page, in the menus or in the sitemap.

- **Support pages and privacy policies** are in `texts.mjs`.

To look at it locally: `python3 -m http.server -d docs 8123`
