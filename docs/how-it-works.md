# How it works

YouTube Transcript Downloader exports captions that YouTube already provides, including auto-generated captions. It does not download audio or run speech recognition. The extension talks directly to YouTube and builds the export in the browser, without a separate backend.

## Where the code runs

| Component | Role |
| --- | --- |
| [Popup](../src/popup/PopupApp.tsx) | Shows caption tracks, export options, and playlist progress. It requests single-video data from the YouTube tab. |
| [Content script](../src/content/entry.ts) | Runs in the YouTube tab. It loads single-video transcripts, reads the native transcript panel when requested, and adds the download button to the page. |
| [Background](../src/background/entry.ts) | Starts browser downloads and runs the playlist queue even when the popup is closed. It runs as a service worker on Chromium and a background script on Firefox. |

## Single-video pipeline

```mermaid
flowchart TD
    A[Popup or page button] --> B[Content script: inspect watch page]
    B --> C[Select a caption track]
    B -->|No tracks found or track discovery failed| F
    C --> D[Fetch and parse timedtext]
    D -->|Captions loaded| E[Normalize caption segments]
    D -->|Track load fails| F[Offer Use YouTube transcript]
    F -->|User selects it| G[Read rows from the YouTube panel]
    G --> E
    E --> H[Export as TXT, SRT, or VTT]
```

### 1. Find and select a track

The [YouTube adapter](../src/infrastructure/youtube/video-source.ts) fetches `/watch?v=VIDEO_ID` and parses `ytInitialPlayerResponse` from the HTML. This embedded JSON provides video metadata and the list of caption tracks. A track has a language, a type (manual or automatic), and a `baseUrl` for its caption data. The URL stays inside the adapter; the UI gets only track metadata.

The [default selection](../src/domain/select-track.ts) tries the preferred language (or the browser language if none is set), then English, then any available track. For each language it checks an exact locale before matching the base language, and prefers manual captions within the matching group. The user can select a different track for a single video.

### 2. Fetch the caption data

The adapter checks that the track URL points to `www.youtube.com/api/timedtext` and matches the video, language, and track type. Requests include browser credentials where allowed, reject redirects, and time out after 15 seconds per request.

| Response | What happens next |
| --- | --- |
| Valid caption data | [The parser](../src/infrastructure/youtube/timedtext-source.ts) reads JSON3 or XML. The first request asks for `fmt=json3`. |
| Empty or invalid caption data | Retry the same URL without `fmt` to get YouTube's default format. An HTTP `200` with an empty body is not a successful transcript. |
| HTTP `401`, `403`, or `410` | Reload the watch page and try a fresh URL for the same track. |
| Empty or invalid data, or one of those HTTP errors remains | [Ask YouTube's player endpoint](../src/infrastructure/youtube/mobile-caption-source.ts) for track metadata using its iOS and then Android client profiles. If a matching track is found, fetch its text from `timedtext`. |

Track discovery and caption delivery are separate: a language can appear in the list even when YouTube does not return its text. A video with no discoverable tracks does not enter the track-download pipeline.

A sign-in or age gate reported by the watch page is shown as an access error. An empty caption response or a gate reported only by a mobile client does not establish that the video is blocked in the user's tab.

### 3. Read the native panel if requested

**Use YouTube transcript** is a manual fallback when no tracks are listed, track loading fails, or track discovery fails but the extension can identify the open video from the tab. The [panel reader](../src/infrastructure/youtube/panel/panel-source.ts) opens or reuses YouTube's transcript panel and scrolls through it to collect the rendered rows. It stops rather than returning a partial result if it detects an active search filter or a gap while scrolling.

The panel provides start times only. Each segment ends at the next distinct start time; the last ends at the video duration, or five seconds after it starts if the duration is unknown. The result is marked **estimated** and has no verified language.

### 4. Format and export

Both sources produce segments shaped like `{ startMs, endMs, text }`. [Normalization](../src/domain/normalize-cues.ts) validates timing, cleans whitespace, removes exact duplicates, and sorts by start time. The [export formatter](../src/application/prepare-export.ts) creates TXT, SRT, or VTT for download or copying. TXT can include the title, link, and timestamps.

The tab keeps loaded tracks in memory, so exporting in another format does not fetch captions again. Changing videos cancels in-flight requests and clears the cache so an old response cannot replace the new video's transcript.

## Playlist pipeline

1. **Read the playlist.** The background reads `ytInitialData` from the [playlist page](../src/infrastructure/youtube/playlist-source.ts), then fetches more entries from `/youtubei/v1/browse` using continuation tokens.
2. **Process one video at a time.** The [queue](../src/application/download-queue.ts) saves the export settings when the batch starts. Each job discovers and selects a track, then saves one file with the video's playlist position in its name.
3. **Retry from a tab when needed.** If the background gets an empty or invalid transcript, it can [repeat the same fetch from an open YouTube tab](../src/infrastructure/browser/playlist-transcript.ts) without navigating that tab to the target video. The queue does not read the native transcript panel.
4. **Recover progress.** Local extension storage holds queue metadata and download IDs, not transcript text. Alarms and download events wake the queue, which checks browser download status before continuing. Temporary network errors can trigger one retry; HTTP `429` pauses the queue for one minute.
