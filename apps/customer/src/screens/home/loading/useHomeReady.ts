// Coverage allows the feed to mount beneath HomeFeedReadiness. That boundary
// observes its real requests and image events without fetching a second feed.
export function useHomeReady(storeReady: boolean): boolean {
  return storeReady;
}
