# Google Sheets backend for standalone HTML assignment interface

The app in Index.html is served by Google Apps Script, not GitHub Pages, because it uses google.script.run for direct authenticated read/write access.

## Setup
1. Open the linked spreadsheet: https://docs.google.com/spreadsheets/d/1iEWDzOscED4As21pb4vy8cNIL5PxPTTO/edit
2. Extensions > Apps Script.
3. Add Code.gs content from this repository.
4. Add an HTML file named Index and paste Index.html.
5. Save and run getInitialData once to authorize Spreadsheet access.
6. Deploy > New deployment > Web app. Execute as Me. Access: Anyone with link or your school account policy.
7. Open the deployed Web App URL.

The first tab is read as roster input. The app creates a separate tab named "שיבוצי התרמה" and writes assignment records there. The roster tab is not overwritten.