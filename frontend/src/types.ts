import type { Art, Form, RingArt } from "../../shared/print-engine.mjs";

export type { Art, RingArt };

export interface AlbumSummary {
  albumId: string;
  name: string;
  artistName: string;
  artistId?: string;
  artworkUrl: string;
  genre: string;
  releaseDate?: string;
  albumUrl: string;
}

export interface Track {
  id: string;
  name: string;
  durationMs: number;
  previewUrl: string;
}

export interface Album extends AlbumSummary {
  tracks: Track[];
  palette: string[];
}

/** What Wikipedia and Wikidata say about an album or artist. */
export interface Story {
  /** Paragraphs from Wikipedia, or none if there is no article. */
  text: string[];
  source: { title: string; url: string } | null;
  facts: { label: string; value: string }[];
}

export interface AlbumStory extends Story {
  /** Many soundtracks have no article of their own, but the film does. */
  kind: "album" | "film";
  spotifyId: string | null;
  youtubeId: string | null;
}

export interface Photo {
  url: string;
  width: number;
  height: number;
  credit: string;
  license: string;
  licenseUrl: string | null;
  page: string;
}

export interface ArtistStory extends Story {
  photo: Photo | null;
  website: string | null;
}

export interface ArtistAlbum {
  albumId: string;
  name: string;
  artworkUrl: string;
  releaseDate?: string;
  printCount: number;
  averageRating: number | null;
}

export interface ArtistDetails {
  artist: { artistId: string; name: string; genre: string; appleUrl: string; palette: string[] };
  /** Newest first. */
  albums: ArtistAlbum[];
  prints: Print[];
}

export interface FeaturedAlbum {
  albumId: string;
  name: string;
  artistName: string;
  artworkUrl: string;
  palette: string[];
  bands: number[];
}

export interface Print {
  id: string;
  user: { username: string; handle: string };
  isOwner: boolean;
  albumId: string;
  albumName: string;
  artistName: string;
  favouriteTrackName: string;
  listenedOn: string;
  listenNumber: number;
  note: string;
  noteVisibility?: "everyone" | "me";
  /** Yours, and hidden from everyone else until your club finishes. */
  isSealed?: boolean;
  art: Art;
  likes?: number;
  comments?: number;
  /** Whether you liked it. */
  iLike?: boolean;
}

export interface Comment {
  id: string;
  user: { username: string; handle: string };
  text: string;
  at: string;
  isMine: boolean;
  canDelete: boolean;
}

export interface Activity {
  id: string;
  kind: "like" | "comment" | "reply" | "follow";
  at: string;
  person: { username: string; handle: string };
  print?: { id: string; albumName: string; art: Art };
  text?: string;
}

/** One of someone's four favourite albums. */
export interface Pick {
  albumId: string;
  albumName: string;
  artistName: string;
  art: Art;
}

export interface AlbumList {
  id: string;
  title: string;
  about: string;
  isPublic: boolean;
  isOwner: boolean;
  user: { username: string; handle: string };
  count: number;
  /** All of them on the list's own page, the first few anywhere else. */
  albums: { albumId: string; name: string; artistName: string; artworkUrl: string; palette: string[]; note: string }[];
}

/** What the composer sends to the server. */
export interface LogInput {
  albumId: string;
  rating: number;
  energy: number;
  light: number;
  favouriteTrack: number | null;
  seed: number;
  listenedOn: string;
  note: string;
  noteVisibility: "everyone" | "me";
  clubId?: string;
}

export interface User {
  id: string;
  username: string;
  handle: string;
  email: string;
  bio: string;
  hasPassword?: boolean;
  hasGoogle?: boolean;
}

export interface Favorite extends AlbumSummary {
  _id: string;
  albumName: string;
}

export interface Person {
  id: string;
  username: string;
  handle: string;
}

/** How a gallery's owner and the person looking at it are connected. */
export interface Connection {
  followers: number;
  following: number;
  isFollowing: boolean;
  followsYou: boolean;
  isBlocked: boolean;
}

export interface FoundPerson {
  username: string;
  handle: string;
  printCount: number;
  latest: Art | null;
  isFollowing: boolean;
  /** Why they are suggested to you. */
  reason?: string;
}

export interface Year {
  owner: { username: string; handle: string };
  year: number;
  facts: {
    listens: number;
    albums: number;
    seconds: number;
    top: Print[];
    artist: { name: string; albums: number } | null;
    mood: Form | null;
    month: { index: number; listens: number } | null;
  };
  prints: Print[];
  art: RingArt | null;
}

export interface Pair {
  left: Print;
  right: Print;
}

export interface Duet {
  people: [FoundPerson, FoundPerson];
  /** How many albums each person has printed. */
  counts: [number, number];
  isReady: boolean;
  /** How alike they heard the albums they share, or null if they share none. */
  percent: number | null;
  sharedCount: number;
  agree: Pair[];
  fight: Pair[];
  artists: string[];
  forLeft: Print[];
  forRight: Print[];
  art: RingArt | null;
}

export interface Round {
  id: string;
  number: number;
  albumId: string;
  albumName: string;
  artistName: string;
  artworkUrl: string;
  pickedBy: string;
  endsAt: string;
}

export interface ClubDetails {
  club: {
    id: string;
    name: string;
    isOwner: boolean;
    inviteCode: string;
    isFull: boolean;
    members: Person[];
    nextPicker: Person;
  };
  current: (Round & { members: (Person & { isDone: boolean })[]; myPrint: Print | null; canCancel: boolean }) | null;
  past: (Round & { prints: Print[] })[];
}

export interface ClubSummary {
  id: string;
  name: string;
  memberCount: number;
  round: { id: string; albumId: string; albumName: string; isOpen: boolean } | null;
  iAmDone: boolean;
  waitingFor: number;
}
