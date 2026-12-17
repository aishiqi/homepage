// The support pages and privacy policies, by app. The texts are HTML. Change the date of a policy with its text.
export const privacy = {
  'vocabulary-highlighter': {
    date: '17 December 2026',
    parts: [
      ['In short', 'Your words stay in your browser, and in your own Google Drive if you connect it. There is no account, no advertising and no tracking. The developer runs no server that receives your data, and does not collect or sell it.'],
      ['Web pages', 'The extension runs on the websites you visit, to highlight the words you saved and to explain a word you point at or select. This happens in your browser. Pages are not saved or sent anywhere. On YouTube it also reads the English captions of the video, for the same purpose.', 'You can turn it off for single websites or everywhere.'],
      ['Looking up words', 'To explain a word, the extension sends that word or short phrase to Youdao, an online dictionary (dict.youdao.com), and loads the pronunciation from there. By default this happens when you rest the pointer on a word. You can have it wait for a key, or turn it off. The page’s address and text are not sent. As with any request, Youdao can see your IP address. Youdao’s own privacy policy applies.'],
      ['What is saved', 'In your browser: the words you save with their dictionary entries, notes, labels and the history of label changes, your settings, and the list of websites where you disabled the extension. If you save the sentence a word was in, the sentence, the page’s title and its address are kept with the word.'],
      ['Google Drive, only if you connect it', 'The data above is then also stored in your own Google Drive, to bring it to your other devices, and so are the word lists you choose to save there. The extension asks only for access to its own hidden folder in Google Drive. It cannot see any of your other files. It also reads your email address, to show which account is connected. The address and Google’s access token are kept in your browser. The data goes directly between your browser and Google.', 'The extension’s use and transfer of information received from Google APIs adheres to the <a href="https://developers.google.com/terms/api-services-user-data-policy">Google API Services User Data Policy</a>, including the Limited Use requirements.'],
      ['Ready-made word lists', 'If you load one, it is downloaded from oftensoft.com, which is hosted on GitHub Pages. GitHub may log visitors’ IP addresses for security.'],
      ['Sharing', 'Apart from the words sent to Youdao and the data in your own Google Drive, nothing is passed on to anyone. Data is used only for the features described here, never for advertising or to judge creditworthiness, and no person reads it. This complies with the Chrome Web Store User Data Policy, including the Limited Use requirements.'],
      ['Deleting your data', 'Removing the extension from Chrome deletes what it saved in the browser. The data in Google Drive stays until you delete it: open Google Drive, then Settings, Manage apps, and choose to delete the hidden app data. You can withdraw the access at <a href="https://myaccount.google.com/connections">myaccount.google.com/connections</a>.'],
      ['Changes and questions', 'Changes to this policy are posted here with a new date. For questions, see the <a href="../support/">support page</a>.'],
    ],
  },
};

export const support = {
  'vocabulary-highlighter': [
    ['Nothing is highlighted, and no card appears', 'Reload the page: tabs that were open before the extension was installed or updated need that once. Then open the extension’s button in the toolbar and look in Settings whether it is turned off, everywhere or on this website. Chrome does not let extensions run on its own pages, in the Chrome Web Store or in PDF files.'],
    ['A saved word is not highlighted', 'Only words with a label that is switched on under Highlighting in Settings are highlighted. At first that is “Unknown”.'],
    ['The card opens too often', 'In Settings, under Explanations, choose a longer delay, or have the card wait until you press a key.'],
    ['How do I add many words at once?', 'In Settings, choose Import CSV. There you can open your own file, or choose Load preset for a ready-made list such as CET-4, TOEFL, IELTS or GRE. You see what will change before anything is saved.'],
    ['How do I get my words on another computer?', 'In Settings, under Cloud sync, connect Google Drive, on both computers with the same Google account. The extension only sees its own hidden folder there, none of your other files. Without Google Drive, use Back up on one computer and Restore on the other.'],
    ['It asks me to sign in to Google again', 'Google’s permission lasts an hour. The extension renews it by itself while you are signed in to that Google account in Chrome. If you are not, click Sign in to Google in Settings. Your changes are kept until then.'],
    ['Nothing shows on YouTube', 'Turn on the video’s captions. The video needs English captions, and “Show my words on YouTube videos” must be on in Settings.'],
    ['How do I keep my words safe?', 'Removing the extension deletes the words in that browser. Connect Google Drive, or save a backup file in Settings first.'],
    ['Report a problem or ask a question', 'Write on <a href="https://github.com/aishiqi/homepage/issues">GitHub</a>, and say that it is about Vocabulary Highlighter. Posts there are public, so leave out private details.'],
  ],
};
