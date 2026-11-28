// The item's page on Spotify's website, which offers to open the Spotify app.
export const spotifyWebLink = (kind: "artist" | "playlist" | "track", id: string) =>
  `https://open.spotify.com/${kind}/${encodeURIComponent(id)}`
