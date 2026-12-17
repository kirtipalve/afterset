/**
 * Spotify serves each artist photo at 640, 320 and 160px under ids that differ only in a size code.
 * Photos saved from the search list are the small one; covers ask for the 640px one.
 */
export function largeArtistImage(url: string): string {
  return url.replace(/(i\.scdn\.co\/image\/ab676161)0000(?:f178|5174)/, "$10000e5eb");
}
