//! Audio capture pipeline: cpal input -> rubato resample to 16 kHz mono
//! s16le, bounded in-memory ring buffer (18.3 MiB for 10 min), 100 ms
//! chunks (1,600 frames / 3,200 bytes). Audio NEVER touches disk.

use std::sync::{mpsc, Arc, Mutex};

use rubato::Resampler;

/// Samples per second after resampling (Gemini Live requirement).
pub const TARGET_SAMPLE_RATE: u32 = 16_000;
/// Bytes per sample: signed 16-bit little-endian mono.
pub const BYTES_PER_SAMPLE: usize = 2;
/// Maximum buffered audio: 10 minutes.
pub const MAX_SECONDS: usize = 600;
/// Ring buffer capacity in bytes: 16,000 * 2 * 600 = 19,200,000 (~18.3 MiB).
pub const RING_BUFFER_BYTES: usize = TARGET_SAMPLE_RATE as usize * BYTES_PER_SAMPLE * MAX_SECONDS;
/// Chunk duration emitted downstream.
pub const CHUNK_MS: u64 = 100;
/// Frames per emitted chunk: 16,000 * 0.1 = 1,600.
pub const CHUNK_FRAMES: usize = (TARGET_SAMPLE_RATE as usize * CHUNK_MS as usize) / 1000;
/// Bytes per emitted chunk.
pub const CHUNK_BYTES: usize = CHUNK_FRAMES * BYTES_PER_SAMPLE;
/// Drain window after stream-end so the final SMART transcript completes.
/// Gemini Live typically emits finalized inputTranscription ~600 ms after audioStreamEnd.
pub const DRAIN_WINDOW_MS: u64 = 2500;

/// Bounded ring buffer holding PCM audio in RAM only. Oldest data is
/// dropped when full — the buffer can never exceed RING_BUFFER_BYTES.
pub struct AudioRingBuffer {
    buf: Vec<u8>,
    capacity: usize,
    write_pos: usize,
    len: usize,
}

impl AudioRingBuffer {
    pub fn new() -> Self {
        Self::with_capacity(RING_BUFFER_BYTES)
    }

    fn with_capacity(capacity: usize) -> Self {
        Self {
            buf: vec![0u8; capacity],
            capacity,
            write_pos: 0,
            len: 0,
        }
    }

    #[cfg(test)]
    fn with_capacity_for_test(capacity: usize) -> Self {
        Self::with_capacity(capacity)
    }

    /// Append PCM bytes; oldest data is dropped when full.
    pub fn push(&mut self, data: &[u8]) {
        for &b in data {
            if self.len < self.capacity {
                self.len += 1;
            }
            self.buf[self.write_pos] = b;
            self.write_pos = (self.write_pos + 1) % self.capacity;
        }
    }

    /// Drain all buffered bytes in order (batch fallback path).
    pub fn drain(&mut self) -> Vec<u8> {
        let mut out = Vec::with_capacity(self.len);
        let start = (self.write_pos + self.capacity - self.len) % self.capacity;
        for i in 0..self.len {
            out.push(self.buf[(start + i) % self.capacity]);
        }
        self.len = 0;
        out
    }

    pub fn len(&self) -> usize {
        self.len
    }

    pub fn is_empty(&self) -> bool {
        self.len == 0
    }
}

impl Default for AudioRingBuffer {
    fn default() -> Self {
        Self::new()
    }
}

/// Accumulates arbitrary PCM byte input and emits fixed-size chunks of
/// CHUNK_BYTES (1,600 frames = 100 ms at 16 kHz). Tail bytes shorter than
/// a full chunk are held until `flush`.
pub struct PcmChunker {
    pending: Vec<u8>,
}

impl PcmChunker {
    pub fn new() -> Self {
        Self {
            pending: Vec::with_capacity(CHUNK_BYTES * 2),
        }
    }

    /// Feed PCM bytes; returns all complete chunks now ready.
    pub fn push(&mut self, data: &[u8]) -> Vec<Vec<u8>> {
        self.pending.extend_from_slice(data);
        let mut out = Vec::new();
        while self.pending.len() >= CHUNK_BYTES {
            let chunk: Vec<u8> = self.pending.drain(..CHUNK_BYTES).collect();
            out.push(chunk);
        }
        out
    }

    /// Flush the tail as a final (possibly short) chunk.
    pub fn flush(&mut self) -> Option<Vec<u8>> {
        if self.pending.is_empty() {
            None
        } else {
            Some(std::mem::take(&mut self.pending))
        }
    }

    /// Discard buffered tail (cancel path).
    pub fn clear(&mut self) {
        self.pending.clear();
    }
}

impl Default for PcmChunker {
    fn default() -> Self {
        Self::new()
    }
}

fn sinc_params() -> rubato::SincInterpolationParameters {
    rubato::SincInterpolationParameters {
        sinc_len: 128,
        f_cutoff: 0.95,
        interpolation: rubato::SincInterpolationType::Linear,
        oversampling_factor: 128,
        window: rubato::WindowFunction::BlackmanHarris2,
    }
}

const RESAMPLER_CHUNK: usize = 1024;

/// Persistent streaming resampler: feed arbitrary-length mono f32 chunks,
/// get 16 kHz mono f32 out. Holds state across calls (no boundary
/// artifacts, no per-callback realloc).
pub struct ResamplePipeline {
    resampler: rubato::SincFixedIn<f32>,
    input_rate: u32,
    pending: Vec<f32>,
}

impl ResamplePipeline {
    pub fn new(input_rate: u32) -> Result<Self, rubato::ResamplerConstructionError> {
        let resampler = rubato::SincFixedIn::<f32>::new(
            TARGET_SAMPLE_RATE as f64 / input_rate as f64,
            2.0,
            sinc_params(),
            RESAMPLER_CHUNK,
            1,
        )?;
        Ok(Self {
            resampler,
            input_rate,
            pending: Vec::with_capacity(RESAMPLER_CHUNK * 2),
        })
    }

    /// Whether this pipeline is a passthrough (input already 16 kHz).
    pub fn is_passthrough(&self) -> bool {
        self.input_rate == TARGET_SAMPLE_RATE
    }

    /// Feed mono f32 samples; returns resampled output (may be empty while
    /// the resampler accumulates its window).
    pub fn process(&mut self, input: &[f32]) -> Vec<f32> {
        if self.is_passthrough() {
            return input.to_vec();
        }
        if input.is_empty() {
            return Vec::new();
        }
        self.pending.extend_from_slice(input);
        let mut out = Vec::new();
        while self.pending.len() >= RESAMPLER_CHUNK {
            let block: Vec<f32> = self.pending.drain(..RESAMPLER_CHUNK).collect();
            if let Ok(mut w) = self.resampler.process(&[block], None) {
                if let Some(ch) = w.pop() {
                    out.extend(ch);
                }
            }
        }
        out
    }

    /// Flush resampler tail (call when capture stops).
    pub fn flush(&mut self) -> Vec<f32> {
        if self.is_passthrough() {
            return Vec::new();
        }
        let mut out = Vec::new();
        if !self.pending.is_empty() {
            let wave_in = [std::mem::take(&mut self.pending)];
            if let Ok(mut w) = self.resampler.process_partial(Some(&wave_in), None) {
                if let Some(ch) = w.pop() {
                    out.extend(ch);
                }
            }
        }
        if let Ok(mut tail) = self.resampler.process_partial::<&[f32]>(None, None) {
            if let Some(ch) = tail.pop() {
                out.extend(ch);
            }
        }
        out
    }
}

/// One-shot convenience wrapper (tests, batch paths).
pub fn resample_to_target(input: &[f32], input_rate: u32) -> Vec<f32> {
    if input_rate == TARGET_SAMPLE_RATE {
        return input.to_vec();
    }
    if input.is_empty() {
        return Vec::new();
    }
    let mut pipe = match ResamplePipeline::new(input_rate) {
        Ok(p) => p,
        Err(_) => return Vec::new(),
    };
    let mut out = pipe.process(input);
    out.extend(pipe.flush());
    out
}

/// Split a capture handle into its parts so the orchestrator can own the
/// chunk receiver, ring buffer, and stream independently.
pub fn split_capture(handle: CaptureHandle) -> CaptureParts {
    CaptureParts {
        chunks_rx: handle.chunks_rx,
        ring: handle.ring,
        stream: handle._stream,
    }
}

/// Owned pieces of a capture session. Dropping `stream` stops capture.
pub struct CaptureParts {
    pub chunks_rx: mpsc::Receiver<Vec<u8>>,
    pub ring: Arc<Mutex<AudioRingBuffer>>,
    /// Kept alive for the session; dropping it stops the mic stream.
    pub stream: cpal::Stream,
}

/// Handle to a live capture stream. Dropping stops the stream and frees
/// the ring buffer.
pub struct CaptureHandle {
    /// Chunks of 16 kHz mono s16le PCM, CHUNK_BYTES each.
    pub chunks_rx: mpsc::Receiver<Vec<u8>>,
    /// Shared RAM ring buffer (18.3 MiB max) for the batch fallback path.
    pub ring: Arc<Mutex<AudioRingBuffer>>,
    _stream: cpal::Stream,
}

/// Per-stream PCM encoder owned by the audio callback: mono f32 ->
/// resample to 16 kHz -> s16le -> 100 ms chunks -> ring buffer + channel.
struct PcmEncoder {
    pipe: ResamplePipeline,
    chunker: PcmChunker,
    ring: Arc<Mutex<AudioRingBuffer>>,
    tx: mpsc::SyncSender<Vec<u8>>,
}

impl PcmEncoder {
    fn feed_mono(&mut self, mono: &[f32]) {
        let resampled = self.pipe.process(mono);
        let pcm: Vec<u8> = resampled
            .iter()
            .flat_map(|s| {
                let v = (s.clamp(-1.0, 1.0) * i16::MAX as f32) as i16;
                v.to_le_bytes()
            })
            .collect();
        if let Ok(mut ring) = self.ring.lock() {
            ring.push(&pcm);
        }
        for chunk in self.chunker.push(&pcm) {
            let _ = self.tx.try_send(chunk);
        }
    }
}

/// Start capturing from the default input device (or `device_name` when
/// Some). Returns an error on headless/no-device systems — callers must
/// surface a fix-it message.
pub fn start_capture(device_name: Option<&str>) -> Result<CaptureHandle, CaptureError> {
    use cpal::traits::{DeviceTrait, HostTrait, StreamTrait};

    let host = cpal::default_host();
    let device = match device_name {
        Some(name) => host
            .devices()
            .map_err(CaptureError::Device)?
            .find(|d| d.name().map(|n| n.contains(name)).unwrap_or(false))
            .ok_or_else(|| CaptureError::DeviceNotFound(name.to_string()))?,
        None => host
            .default_input_device()
            .ok_or(CaptureError::NoInputDevice)?,
    };

    let supported = device
        .default_input_config()
        .map_err(CaptureError::Config)?;
    let input_rate = supported.sample_rate().0;
    let channels = supported.channels() as usize;
    let sample_format = supported.sample_format();
    let config: cpal::StreamConfig = supported.into();

    let ring = Arc::new(Mutex::new(AudioRingBuffer::new()));
    let (tx, rx) = mpsc::sync_channel::<Vec<u8>>(64);
    let err_fn = |err| eprintln!("brevox audio error: {err}");

    let new_encoder = |tx: mpsc::SyncSender<Vec<u8>>| -> Result<PcmEncoder, CaptureError> {
        Ok(PcmEncoder {
            pipe: ResamplePipeline::new(input_rate)
                .map_err(|e| CaptureError::Resampler(e.to_string()))?,
            chunker: PcmChunker::new(),
            ring: Arc::clone(&ring),
            tx,
        })
    };

    let stream = match sample_format {
        cpal::SampleFormat::F32 => {
            let mut enc = new_encoder(tx)?;
            device
                .build_input_stream(
                    &config,
                    move |data: &[f32], _| {
                        let mono: Vec<f32> = data
                            .chunks(channels)
                            .map(|frame| frame.iter().sum::<f32>() / channels as f32)
                            .collect();
                        enc.feed_mono(&mono);
                    },
                    err_fn,
                    None,
                )
                .map_err(CaptureError::Stream)?
        }
        cpal::SampleFormat::I16 => {
            let mut enc = new_encoder(tx)?;
            device
                .build_input_stream(
                    &config,
                    move |data: &[i16], _| {
                        let mono: Vec<f32> = data
                            .chunks(channels)
                            .map(|frame| {
                                frame
                                    .iter()
                                    .map(|s| *s as f32 / i16::MAX as f32)
                                    .sum::<f32>()
                                    / channels as f32
                            })
                            .collect();
                        enc.feed_mono(&mono);
                    },
                    err_fn,
                    None,
                )
                .map_err(CaptureError::Stream)?
        }
        other => return Err(CaptureError::UnsupportedFormat(format!("{other:?}"))),
    };

    stream.play().map_err(CaptureError::Play)?;
    Ok(CaptureHandle {
        chunks_rx: rx,
        ring,
        _stream: stream,
    })
}

#[derive(Debug, thiserror::Error)]
pub enum CaptureError {
    #[error("no audio input device found")]
    NoInputDevice,
    #[error("audio device '{0}' not found")]
    DeviceNotFound(String),
    #[error("failed to enumerate audio devices: {0}")]
    Device(#[source] cpal::DevicesError),
    #[error("failed to query default input config: {0}")]
    Config(#[source] cpal::DefaultStreamConfigError),
    #[error("unsupported sample format: {0}")]
    UnsupportedFormat(String),
    #[error("failed to build audio stream: {0}")]
    Stream(#[source] cpal::BuildStreamError),
    #[error("failed to start audio stream: {0}")]
    Play(#[source] cpal::PlayStreamError),
    #[error("resampler init failed: {0}")]
    Resampler(String),
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn ring_buffer_capacity_is_183_mib() {
        // 16,000 samples/s * 2 bytes * 600 s = 19,200,000 bytes (~18.3 MiB).
        assert_eq!(RING_BUFFER_BYTES, 19_200_000);
        assert_eq!(CHUNK_FRAMES, 1_600);
        assert_eq!(CHUNK_BYTES, 3_200);
    }

    #[test]
    fn ring_buffer_fifo_order() {
        let mut rb = AudioRingBuffer::new();
        rb.push(&[1, 2, 3]);
        rb.push(&[4, 5]);
        assert_eq!(rb.drain(), vec![1, 2, 3, 4, 5]);
        assert!(rb.is_empty());
    }

    #[test]
    fn ring_buffer_overwrites_oldest_when_full() {
        let mut rb = AudioRingBuffer::with_capacity_for_test(4);
        rb.push(&[1, 2, 3, 4]);
        rb.push(&[5, 6]);
        assert_eq!(rb.drain(), vec![3, 4, 5, 6]);
    }

    #[test]
    fn ring_buffer_never_exceeds_capacity() {
        let mut rb = AudioRingBuffer::with_capacity_for_test(8);
        rb.push(&[0u8; 100]);
        assert_eq!(rb.len(), 8);
    }

    #[test]
    fn chunker_emits_3200_byte_chunks() {
        let mut c = PcmChunker::new();
        let data = vec![0xABu8; CHUNK_BYTES * 2 + 100];
        let chunks = c.push(data.as_slice());
        assert_eq!(chunks.len(), 2);
        assert!(chunks.iter().all(|ch| ch.len() == CHUNK_BYTES));
        let tail = c.flush().unwrap();
        assert_eq!(tail.len(), 100);
    }

    #[test]
    fn chunker_holds_partial_until_enough_data() {
        let mut c = PcmChunker::new();
        let almost = vec![0u8; CHUNK_BYTES - 1];
        assert!(c.push(almost.as_slice()).is_empty());
        let two = [0u8; 2];
        let chunks = c.push(&two);
        assert_eq!(chunks.len(), 1);
    }

    #[test]
    fn chunker_clear_discards_tail() {
        let mut c = PcmChunker::new();
        let ten = [0u8; 10];
        c.push(&ten);
        c.clear();
        assert!(c.flush().is_none());
    }

    #[test]
    fn resample_passthrough_at_target_rate() {
        let input = vec![0.0f32, 0.5, -0.5, 1.0];
        let out = resample_to_target(&input, TARGET_SAMPLE_RATE);
        assert_eq!(out, input);
    }

    #[test]
    fn resample_produces_approx_target_length() {
        // 1 second at 48 kHz -> ~16k samples at 16 kHz.
        let input: Vec<f32> = (0..48_000).map(|i| (i as f32 * 0.01).sin()).collect();
        let out = resample_to_target(&input, 48_000);
        let expected = 16_000usize;
        // Sinc resampler adds group-delay padding; ~2% tolerance.
        assert!((out.len() as i64 - expected as i64).abs() < 400);
    }
}
