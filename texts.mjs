// The support pages and privacy policies, by app. The texts are HTML. Change the date of a policy with its text.
/** The pages of apps marked `plain` in apps.mjs. */
export const about = {
  'homestock': {
    description: 'HomeStock keeps track of a family’s things with RFID tags, and checks that a bag is fully packed.',
    lead: 'HomeStock helps a family keep track of its things, and check that nothing is missing from a bag before leaving home.',
    parts: [
      ['What it does', 'You give things a name, a picture and an RFID tag, and combine them into kits such as a backpack. A handheld RFID scanner then shows what is there, what is missing and what should not be inside. The iPhone app shows and edits the same list, without scanning.'],
      ['Why it asks for Google Drive', 'Connecting Google Drive is optional. HomeStock then saves the list and its pictures in a folder called HomeStock in your own Google Drive, so that your devices show the same things. It can only open files it created itself, and none of your other files.'],
      ['Who it is for', 'HomeStock is a private app for one family. It is not offered for download.'],
    ],
  },
};

export const privacy = {
  'homestock': {
    date: '1 January 2027',
    parts: [
      ['In short', 'Your inventory stays on your devices, and in your own Google Drive if you connect it. There is no advertising and no tracking. The developer runs no server that receives your data, and does not collect or sell it.'],
      ['What is saved', 'On your device: the things and kits you add with their names, notes, pictures and tag numbers, the history of your checks, and your settings. If you back up your device, this data can be part of the backup.'],
      ['Camera and pictures', 'The app uses the camera or opens a picture only when you add one to an item.'],
      ['Google Drive, only if you connect it', 'The inventory, its pictures, the history of checks and the names of your devices are then also stored in a folder called HomeStock in your own Google Drive, to bring them to your other devices. The app asks only for access to files it created itself. It cannot see any of your other files. Google’s access token is kept on your device. The data goes directly between your device and Google, whose own privacy policy applies. Anyone who can use that Google account can see the folder.'],
      ['How Google data is used', 'Only to keep the inventory the same on your devices. It is not passed on to anyone, not used for advertising, and no person reads it. HomeStock’s use of information received from Google APIs follows the <a href="https://developers.google.com/terms/api-services-user-data-policy">Google API Services User Data Policy</a>, including the Limited Use requirements.'],
      ['Deleting your data', 'Deleting the app deletes what it saved on the device. The data in Google Drive stays until you delete the HomeStock folder there. You can withdraw the access at <a href="https://myaccount.google.com/connections">myaccount.google.com/connections</a>.'],
      ['Changes and questions', 'Changes to this policy are posted here with a new date. For questions, see the <a href="../support/">support page</a>.'],
    ],
  },
  'bay-area-places': {
    date: '28 December 2026',
    parts: [
      ['In short', 'There is no account, no advertising and no tracking. Your location stays on your device. The words you search photos with are sent to our server, without your name or anything else that says who you are.'],
      ['Your location', 'Only if you allow it, your location is used to show you on the map and to work out how far away places are. This happens on your device. We do not receive it.'],
      ['Photo search', 'When you search by what is in the photos, your words go to our server, which runs at Supabase. Words it has not seen before are passed to Google’s Gemini API, which turns them into numbers that can be compared with the photos. We keep the words, those numbers and the time the words were first searched, so that the same search is quick the next time. We do not keep who searched with them. Please do not type private details there. The normal text search works on your device and sends nothing.'],
      ['What is loaded from elsewhere', 'Photos come from Wikimedia Commons, and small copies and the list of places from oftensoft.com, which is hosted by GitHub. The map comes from Apple in the app, and from map providers such as OpenStreetMap on the website. As with every download, these services can see your IP address, and map services can see which area you look at. Their own privacy policies apply.'],
      ['Links', 'Links to directions, Google Maps, official websites and photo pages open that service only when you tap them.'],
      ['What is saved', 'Your settings, such as language and photo size, and copies of photos you have seen are saved on your device. Deleting the app, or the website’s data in your browser, deletes them.'],
      ['Changes and questions', 'Changes to this policy are posted here with a new date. For questions, see the <a href="../support/">support page</a>.'],
    ],
  },
  'caller-directory': {
    date: '23 December 2026',
    parts: [
      ['In short', 'What you add and look up stays on your iPhone. There is no account, no advertising and no tracking. The developer runs no server that receives your data, and does not collect or sell it.'],
      ['Your calls', 'The app cannot see your calls. It gives iOS a list of numbers and names, and iOS compares incoming calls with that list on the iPhone. The app is not told who called, or whether a name was shown.'],
      ['What is saved', 'On your iPhone: the callers and groups you add or import, your changes to names, your settings, and the numbers you recently looked up. You can delete single look-ups or all of them on the Home tab. If you back up your iPhone, this data can be part of the backup.'],
      ['When something leaves the iPhone', 'Only when you ask for it. Search Google opens your browser and sends the number to Google. A website, map, email or license link opens that address, and its operator can see your IP address. An exported group goes where you send it. The privacy policies of those services apply.'],
      ['Pasting a number', 'The app reads the clipboard only when you tap the paste button.'],
      ['The built-in lists', 'The app contains contact details of businesses in the San Francisco Bay Area. They come from <a href="https://overturemaps.org">Overture Maps Foundation</a>, which publishes open map data, and from the public license records of the <a href="https://www.cslb.ca.gov">California Contractors State License Board</a>. Many contractors work under their own name, so an entry can contain a person’s name. For contractors who are sole owners, the app leaves out the mailing address on the license. They are used only to show who a business number belongs to.', 'If your business is listed and you want the entry corrected or removed, see the <a href="../support/">support page</a>. The change comes with the next update of the app.'],
      ['Deleting your data', 'Deleting the app deletes everything it saved on the iPhone.'],
      ['Changes and questions', 'Changes to this policy are posted here with a new date. For questions, see the <a href="../support/">support page</a>.'],
    ],
  },
  'vocabulary-highlighter': {
    date: '18 December 2026',
    parts: [
      ['In short', 'Your words stay in your browser, and in your own Google Drive if you connect it. There is no account, no advertising and no tracking. The developer runs no server that receives your data, and does not collect or sell it.'],
      ['Web pages', 'The extension runs on the websites you visit, to highlight the words you saved and to explain a word you point at or select. This happens in your browser. Pages are not saved or sent anywhere. On YouTube it also reads the English captions of the video, for the same purpose.', 'You can turn it off for single websites or everywhere.'],
      ['Looking up words', 'To explain a word, the extension sends that word or short phrase to Youdao, an online dictionary (dict.youdao.com), and loads the pronunciation from there. By default this happens when you rest the pointer on a word. You can have it wait for a key, or turn it off. The page’s address and text are not sent. As with any request, Youdao can see your IP address. Youdao’s own privacy policy applies.'],
      ['Reading aloud', 'The speaker buttons read words, sentences and translations aloud. If you choose a speech model, it is downloaded once from Hugging Face (huggingface.co), which can see your IP address then. It runs on your computer, and the text it reads is not sent anywhere. Voices of your computer also work without sending the text, but voices marked “online” in the voice settings send it to their maker. Chinese translations are sent to Youdao to be read aloud if you choose its voice, or if your computer has no Chinese voice.'],
      ['What is saved', 'In your browser: the words you save with their dictionary entries, notes, labels and the history of label changes, your settings, and the list of websites where you disabled the extension. If you save the sentence a word was in, the sentence, the page’s title and its address are kept with the word.'],
      ['Google Drive, only if you connect it', 'The data above is then also stored in your own Google Drive, to bring it to your other devices, and so are the word lists you choose to save there. The extension asks only for access to its own hidden folder in Google Drive. It cannot see any of your other files. It also reads your email address, to show which account is connected. The address and Google’s access token are kept in your browser. The data goes directly between your browser and Google.', 'The extension’s use and transfer of information received from Google APIs adheres to the <a href="https://developers.google.com/terms/api-services-user-data-policy">Google API Services User Data Policy</a>, including the Limited Use requirements.'],
      ['Ready-made word lists', 'If you load one, it is downloaded from oftensoft.com, which is hosted on GitHub Pages. GitHub may log visitors’ IP addresses for security.'],
      ['Sharing', 'Apart from what is sent to Youdao or to an online voice as described above, and the data in your own Google Drive, nothing is passed on to anyone. Data is used only for the features described here, never for advertising or to judge creditworthiness, and no person reads it. This complies with the Chrome Web Store User Data Policy, including the Limited Use requirements.'],
      ['Deleting your data', 'Removing the extension from Chrome deletes what it saved in the browser. The data in Google Drive stays until you delete it: open Google Drive, then Settings, Manage apps, and choose to delete the hidden app data. You can withdraw the access at <a href="https://myaccount.google.com/connections">myaccount.google.com/connections</a>.'],
      ['The iPhone app', 'Vocabulary Highlighter for iPhone works in the same way, with these differences. Everything is kept on the iPhone instead of in a browser, and it does not read web pages. It does not use Youdao. Its dictionary is inside the app, so looking up or adding a word sends nothing to anyone, except to your own Google Drive if you connect it. If you load a ready-made word list, it is downloaded from oftensoft.com as described above. When you tap UK or US beside a word, the app looks for a recording at kaikki.org and Wikimedia Commons and downloads it from there. They receive that word and, as with any request, can see your IP address. Their own privacy policies apply. The recording is then kept on the iPhone. With TTS, words, translations and sentences are read aloud on the iPhone, with its own voices or a speech model downloaded from Hugging Face, and are not sent anywhere.', 'Deleting the app deletes the words on that iPhone. If you connected Google Drive, choose Disconnect in the app’s Settings first, because iOS can keep the saved sign-in after an app is deleted. The data in Google Drive is deleted as described above.'],
      ['Changes and questions', 'Changes to this policy are posted here with a new date. For questions, see the <a href="../support/">support page</a>.'],
    ],
  },
};

export const support = {
  'homestock': [
    ['Devices do not show the same things', 'Connect every device to the same Google account in Settings, and check that it is online.'],
    ['“Google hasn’t verified this app”', 'HomeStock is a private family app and has not been through Google’s review. Continue only if you belong to the family that uses it.'],
    ['Questions', 'HomeStock is used by one family only. Please ask the family member who set it up for you.'],
  ],
  'bay-area-places': [
    ['How do I search by what is in the photos?', 'Tap the picture icon in the search box, type what you want to see, such as “lighthouse”, and press Return. It needs a connection.'],
    ['How do I see what is near me?', 'Open the map and tap the arrow button, or choose a distance under Filter. Allow the location when you are asked. If you said no before, you can change it in your device’s settings.'],
    ['A photo stays blurred for a moment', 'A small copy is shown first, and the sharp photo follows from Wikimedia Commons. After fast scrolling this can take some seconds.'],
    ['How do I change the language?', 'Open View and choose English or 中文.'],
    ['Who took the photos?', 'Open a photo to see its author and license, with a link to its page on Wikimedia Commons.'],
    ['Hours, tickets and closures', 'They change, and the texts here can be out of date. Check the official website of a place before you go.'],
    ['Something is wrong, or one of the photos is yours', 'Write on <a href="https://github.com/aishiqi/homepage/issues">GitHub</a>, and say that it is about Bay Area Places. Posts there are public, so leave out private details.'],
  ],
  'caller-directory': [
    ['No names appear on calls', 'Open the app’s Settings tab and tap “Open phone call settings”. Switch on Caller Directory there. Then check in the Directory tab that the group you want is switched on. After the first start or a change, iOS can need a moment to load the names.'],
    ['A call shows only a number', 'The number is not in a group that is switched on. The lists do not have every business, and many companies call from numbers they do not publish. You can add the number yourself.'],
    ['A name is wrong or out of date', 'Open the caller and tap Edit. Your version is saved in My Callers and used for calls, if that group is above the others in the Directory tab. To go back, open the caller and tap “Delete my version”.'],
    ['How do I look up a missed call?', 'In the Phone app, touch and hold the number under Recents and copy it. Then tap the paste button on the Home tab. iOS does not let the app read your calls itself.'],
    ['A number is in several groups', 'Calls use the highest group in the Directory tab that is switched on. To change the order, open the … menu there and tap “Reorder groups”.'],
    ['Which columns does a CSV file need?', '<code>number</code> and <code>name</code>. You can add <code>company</code>, <code>category</code> (person, business or spam) and <code>notes</code>. Your own groups can hold 10,000 callers in all.'],
    ['Can it block calls?', 'No. It only shows names.'],
    ['My business is listed. How do I correct or remove it?', 'Write on GitHub, as described below, with the name of the business and what should change. Posts there are public, so leave out private details.'],
    ['Report a problem or ask a question', 'Write on <a href="https://github.com/aishiqi/homepage/issues">GitHub</a>, and say that it is about Caller Directory. Posts there are public, so leave out private details.'],
  ],
  'vocabulary-highlighter': [
    ['Nothing is highlighted, and no card appears', 'Reload the page: tabs that were open before the extension was installed or updated need that once. Then open the extension’s button in the toolbar and look in Settings whether it is turned off, everywhere or on this website. Chrome does not let extensions run on its own pages, in the Chrome Web Store or in PDF files.'],
    ['A saved word is not highlighted', 'Only words with a label that is switched on under Highlighting in Settings are highlighted. At first that is “Unknown”.'],
    ['The card opens too often', 'In Settings, under Explanations, choose a longer delay, or have the card wait until you press a key.'],
    ['How do I add many words at once?', 'In Settings, choose Import CSV. There you can open your own file or, in the extension, choose Load preset for a ready-made list such as CET-4, TOEFL, IELTS or GRE. You see what will change before anything is saved.'],
    ['How do I get my words on another computer?', 'In Settings, under Cloud sync, connect Google Drive, on both computers with the same Google account. The extension only sees its own hidden folder there, none of your other files. Without Google Drive, use Back up on one computer and Restore on the other.'],
    ['It asks me to sign in to Google again', 'Google’s permission lasts an hour. The extension renews it by itself while you are signed in to that Google account in Chrome. If you are not, click Sign in to Google in Settings. Your changes are kept until then.'],
    ['Nothing shows on YouTube', 'Turn on the video’s captions. The video needs English captions, and “Show my words on YouTube videos” must be on in Settings.'],
    ['How do I keep my words safe?', 'Removing the extension deletes the words in that browser. Connect Google Drive, or save a backup file in Settings first.'],
    ['iPhone: how do I start?', 'On the Words tab, tap “Add a word”, or the + button, and type a word. From version 1.1 the app fills in the meaning from its <a href="../dictionary/">dictionary</a>; you can also write your own. To add a whole list, open a CSV file under Settings, Import words. The Study tab shows the same words as flashcards.'],
    ['iPhone: how do I get the words from my computer?', 'In Settings, connect Google Drive on both, with the same Google account. Or save a backup in one and restore it in the other.'],
    ['iPhone: a speech model does not download', 'It needs a connection and enough free space, 28 to 400 MB for each model. Keep the app open until it is done. Until then, and if a model fails, the iPhone’s own voice reads.'],
    ['Report a problem or ask a question', 'Write on <a href="https://github.com/aishiqi/homepage/issues">GitHub</a>, and say that it is about Vocabulary Highlighter. Posts there are public, so leave out private details.'],
  ],
};

// The dictionary inside the iPhone app. Its licence asks for this page: see ios/dictionary/README.md in the app's project.
export const dictionary = {
  'vocabulary-highlighter': [
    ['Download', '<a href="dictionary.sqlite" download>Download dictionary.sqlite</a> (21 MB)'],
    ['Sources', '<a href="https://en.wiktionary.org">Wiktionary</a> and its <a href="https://zh.wiktionary.org">Chinese edition</a>, by their contributors, as extracted by Wiktextract at <a href="https://kaikki.org">kaikki.org</a>, and <a href="https://cc-cedict.org">CC-CEDICT</a>, published by MDBG. Retrieved on 18 December 2026.'],
    ['What was changed', 'Entries were selected, shortened and put together, meanings were converted to simplified characters, and CC-CEDICT, a Chinese–English dictionary, was turned round to fill gaps.'],
    ['Licence', 'Like its sources, the dictionary is available under <a href="https://creativecommons.org/licenses/by-sa/4.0/">Creative Commons Attribution-ShareAlike 4.0</a>. It comes without any warranty.'],
    ['Format', 'An SQLite file with one table, <code>pack</code>. Each row holds up to 100 entries in alphabetical order: <code>first</code> is the first word, <code>data</code> is a JSON object of entries by lower-case word, compressed with raw DEFLATE.'],
  ],
};
