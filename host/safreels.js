// Mobile host module. Do not inject into the mini-app WebView.
const launch = 'https://reels.elsai.space/launch'
const reels = 'https://www.instagram.com/reels/'
const explore = 'https://www.instagram.com/explore/'

// Construct once per consented mini-app presentation, using trusted registry
// data. present() must use the OS browser UI, never the app's privileged WebView.
export function createSafReels({registeredLaunchUrl, present, onError}) {
  const enabled = registeredLaunchUrl === launch
  let initial = true
  let presenting = false
  function open(destination) {
    if (presenting) return
    presenting = true
    Promise.resolve().then(() => present(destination))
      .catch(() => onError())
      .finally(() => { presenting = false })
  }
  return {
    // true means cancel WebView navigation. false means run normal host policy.
    // afterExchange comes from the host's own launch state, never the page.
    intercept({url, topLevel, userInitiated, afterExchange}) {
      if (!enabled || topLevel !== true) return false
      const firstReels = initial && afterExchange === true && url === reels
      if (userInitiated !== true && !firstReels) return false
      if (url !== reels && url !== explore) return false
      initial = false
      open(url === reels ? reels : explore)
      return true
    }
  }
}
