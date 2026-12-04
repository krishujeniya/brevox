//! Audio capture pipeline: cpal input -> rubato resample to 16 kHz mono s16le,
//! bounded in-memory ring buffer (18.3 MiB for 10 min), 100 ms chunks (1,600 frames).
//! Audio NEVER touches disk.

/// Samples per second after resampling (Gemini Live requirement).
pub const TARGET_SAMPLE_RATE: u32 = 16_000;
/// Bytes per sample: signed 16-bit little-endian mono.
pub const BYTES_PER_SAMPLE: usize = 2;
/// Maximum buffered audio: 10 minutes.
pub const MAX_SECONDS: usize = 600;
/// Ring buffer capacity in bytes: 16,000 * 2 * 600 = 18.3 MiB.
pub const RING_BUFFER_BYTES: usize = TARGET_SAMPLE_RATE as usize * BYTES_PER_SAMPLE * MAX_SECONDS;
/// Chunk duration emitted downstream.
pub const CHUNK_MS: u64 = 100;
/// Frames per emitted chunk: 16,000 * 0.1 = 1,600.
pub const CHUNK_FRAMES: usize = (TARGET_SAMPLE_RATE as usize * CHUNK_MS as usize) / 1000;

/// Bounded ring buffer holding PCM audio in RAM only.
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

    /// Drain all buffered bytes in order (used by the batch fallback path).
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

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn ring_buffer_capacity_is_183_mib() {
        // 16,000 samples/s * 2 bytes * 600 s = 19,200,000 bytes (~18.3 MiB).
        assert_eq!(RING_BUFFER_BYTES, 19_200_000);
        assert_eq!(CHUNK_FRAMES, 1_600);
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
}
