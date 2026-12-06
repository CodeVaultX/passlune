// Google sign-in through browser.identity.launchWebAuthFlow (lib/drive.js) with
// a "Web application" OAuth client: Firefox, and Edge, which lacks
// chrome.identity.getAuthToken. Google requires a client secret for that
// client type, so the official builds keep it in a small stateless relay and
// this package only points at that relay. To use your own Google Cloud
// project, see GOOGLE_SETUP.md.
export const webClientId = '';
export const brokerUrl = '';