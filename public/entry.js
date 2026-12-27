export const reelsURL='https://www.instagram.com/reels/'
export const exploreURL='https://www.instagram.com/explore/'

// Keep the original, clean home entry for Back. No URL from the query string,
// SSO transaction or a pasted Reel can become a navigation target.
export function openEntry(page){
 const {location,history}=page
 const target=location.hash==='#ig'?reelsURL:location.hash==='#explore'?exploreURL:null
 if(!target||page.top!==page)return false
 history.replaceState(null,'',location.pathname)
 try{location.assign(target)}catch{return false}
 return true
}
