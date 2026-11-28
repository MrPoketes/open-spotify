// What a fake Spotify endpoint answers: the HTTP status and the JSON body.
export type FakeResponse = readonly [status: number, body: unknown]
