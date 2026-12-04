import {isVideoId, type VideoContext} from '../../domain/video.ts'

export function getVideoId(value: string | undefined): string | null {
  if (!value) return null

  try {
    const url = new URL(value)
    if (url.origin !== 'https://www.youtube.com' || url.pathname !== '/watch') return null
    const videoId = url.searchParams.get('v')
    return isVideoId(videoId) ? videoId : null
  } catch {
    return null
  }
}

export function readActiveVideo(videoId: string): VideoContext | null {
  if (typeof document === 'undefined' || !isVideoId(videoId) || getVideoId(location.href) !== videoId) return null
  const heading = document.querySelector(`ytd-watch-flexy[video-id="${videoId}"] ytd-watch-metadata h1`)
  const title = heading?.textContent?.trim()
  if (!title || !heading?.getClientRects().length) return null
  return {videoId, title, durationMs: null}
}
