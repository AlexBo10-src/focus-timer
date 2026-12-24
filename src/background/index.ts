chrome.runtime.onInstalled.addListener(({ reason }) => {
  console.info(`Service worker ready (${reason}).`);
});
