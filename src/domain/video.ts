export type VideoContext = {
  readonly videoId: string
  readonly title: string
  readonly durationMs: number | null
}

export function isVideoId(value: unknown): value is string {
  return typeof value === 'string' && /^[\w-]{11}$/u.test(value)
}

export type CaptionTrack = {
  readonly id: string
  readonly languageCode: string
  readonly label: string
  readonly kind: 'manual' | 'auto'
}

export type VideoInspection = {
  readonly video: VideoContext
  readonly tracks: readonly CaptionTrack[]
  readonly discoveryError?: CaptionDiscoveryError
}

export type CaptionDiscoveryError = 'network' | 'timeout' | 'page-data'

export function isCaptionDiscoveryError(code: unknown): code is CaptionDiscoveryError {
  return code === 'network' || code === 'timeout' || code === 'page-data'
}

export type VideoErrorCode =
  | 'network'
  | 'timeout'
  | 'page-data'
  | 'unavailable'
  | 'login-required'
  | 'age-restricted'
  | 'video-changed'
  | 'connection'
  | 'empty-transcript'
  | 'invalid-transcript'
  | 'track-unavailable'
  | 'panel-unavailable'
  | 'panel-incomplete'
  | 'panel-filtered'
  | 'cancelled'

export class VideoInspectionError extends Error {
  readonly code: VideoErrorCode
  readonly httpStatus: number | null

  constructor(code: VideoErrorCode, httpStatus: number | null = null) {
    super(code)
    this.name = 'VideoInspectionError'
    this.code = code
    this.httpStatus = httpStatus
  }
}
