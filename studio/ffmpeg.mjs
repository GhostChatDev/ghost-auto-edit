// ffmpeg, when it is there: clips that Chrome can't open become ones it can, and the film's sound becomes AAC, which plays
// everywhere. Without it the editor works too, with fewer kinds of clips and with Opus sound.
import { execFile, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, renameSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const program = (name) => process.env[name.toUpperCase()] || name;
let there;
export const hasFfmpeg = () => (there ??= ['ffmpeg', 'ffprobe'].every((n) => spawnSync(program(n), ['-version'], { stdio: 'ignore' }).status === 0));
const run = (name, args, signal) => new Promise((ok, no) => execFile(program(name), args, { signal, maxBuffer: 1 << 24 }, (e, out, err) => (e ? no(new Error(String(err || e.message).trim().split('\n').pop())) : ok(out))));

/** What is in a file, as ffprobe sees it; null when it can't say. */
export async function probe(file) {
  if (!hasFfmpeg()) return null;
  try {
    const { streams, format } = JSON.parse(await run('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', file])), v = streams.find((s) => s.codec_type === 'video'), a = streams.find((s) => s.codec_type === 'audio');
    return { seconds: Number(format.duration) || 0, video: v && { codec: v.codec_name, width: v.width, height: v.height }, audio: a && { codec: a.codec_name } };
  } catch { return null; }
}

/** The same clip in a form every Chrome opens, kept for the next time. picture: the picture too, or only the sound. */
export async function readable(file, { picture }, signal) {
  const s = statSync(file), folder = join(tmpdir(), `auto-edit-clips-${process.getuid?.() ?? 0}`), to = join(folder, `${createHash('sha256').update(`${file}|${s.size}|${s.mtimeMs}|${picture}`).digest('hex').slice(0, 24)}.mp4`);
  if (existsSync(to)) return to;
  mkdirSync(folder, { recursive: true, mode: 0o700 });
  const part = `${to}.${process.pid}.mp4`;
  const look = picture ? ['-vf', "scale='min(1920,iw)':'min(1920,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2", '-pix_fmt', 'yuv420p', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '17', '-g', '30'] : ['-c:v', 'copy'];
  try { await run('ffmpeg', ['-v', 'error', '-y', '-i', file, '-map', '0:v:0', '-map', '0:a:0?', ...look, '-c:a', 'libopus', '-b:a', '160k', '-ac', '2', part], signal); renameSync(part, to); return to; } catch (e) { rmSync(part, { force: true }); throw e; }
}

/** A song or a sound as a WAV, for kinds that not every Chrome plays; kept for the next time. */
export async function playable(file, signal) {
  if (/\.(wav|mp3|ogg|opus|flac)$/i.test(file) || !hasFfmpeg()) return file;
  const s = statSync(file), folder = join(tmpdir(), `auto-edit-clips-${process.getuid?.() ?? 0}`), to = join(folder, `${createHash('sha256').update(`${file}|${s.size}|${s.mtimeMs}|sound`).digest('hex').slice(0, 24)}.wav`);
  if (existsSync(to)) return to;
  mkdirSync(folder, { recursive: true, mode: 0o700 });
  const part = `${to}.${process.pid}.wav`;
  try { await run('ffmpeg', ['-v', 'error', '-y', '-i', file, '-vn', '-t', '300', '-ac', '2', '-ar', '44100', part], signal); renameSync(part, to); return to; } catch { rmSync(part, { force: true }); return file; }
}

/** The sound of a file as numbers, one channel, 16000 a second; empty when it has none. */
export const numbers = (file, seconds, signal) => new Promise((ok, no) => execFile(program('ffmpeg'), ['-v', 'error', '-i', file, '-map', '0:a:0?', '-t', String(seconds), '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'], { signal, maxBuffer: 1 << 28, encoding: 'buffer' }, (e, out, err) => {
  if (e && !/does not contain any stream|matches no streams/.test(String(err))) return no(new Error(String(err || e.message).trim().split('\n').pop()));
  ok(new Float32Array(out.buffer.slice(out.byteOffset, out.byteOffset + (out.length & ~3))));
}));

/** The film with AAC sound, in the place of the one with Opus. The picture is copied as it is. */
export async function withAac(file, signal) {
  const part = `${file}.part.mp4`;
  try { await run('ffmpeg', ['-v', 'error', '-y', '-i', file, '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', part], signal); renameSync(part, file); return true; } catch { rmSync(part, { force: true }); return false; }
}

/** The film made small enough, in two passes at the rate that fits; the sound stays. False: it could not be done. */
export async function shrink(file, mb, seconds, signal) {
  const rate = Math.floor((mb * 8_000_000 * 0.94) / seconds - 200_000), part = `${file}.part.mp4`, log = `${file}.pass`;
  if (rate < 250_000) return false; // mud
  const look = ['-c:v', 'libx264', '-preset', 'medium', '-b:v', String(rate), '-maxrate', String(Math.round(rate * 1.6)), '-bufsize', String(rate * 2), '-pix_fmt', 'yuv420p', '-passlogfile', log];
  try {
    await run('ffmpeg', ['-v', 'error', '-y', '-i', file, ...look, '-pass', '1', '-an', '-f', 'null', '-'], signal);
    await run('ffmpeg', ['-v', 'error', '-y', '-i', file, ...look, '-pass', '2', '-c:a', 'copy', '-movflags', '+faststart', part], signal);
    if (statSync(part).size > mb * 1e6) return false;
    renameSync(part, file); return true;
  } catch { return false; } finally { rmSync(part, { force: true }); for (const e of ['-0.log', '-0.log.mbtree']) rmSync(log + e, { force: true }); }
}

/** What an ear and an eye would complain about, measured on the finished file. */
export async function measure(file, signal) {
  const both = await new Promise((ok) => execFile(program('ffmpeg'), ['-hide_banner', '-i', file, '-vf', 'blackdetect=d=0.3:pix_th=0.06', '-af', 'silencedetect=n=-45dB:d=1.5,loudnorm=print_format=json', '-f', 'null', '-'], { signal, maxBuffer: 1 << 24 }, (_, __, err) => ok(String(err))));
  const loud = /"input_i"\s*:\s*"(-?[\d.]+|-inf)"/.exec(both), peak = /"input_tp"\s*:\s*"(-?[\d.]+|-inf)"/.exec(both);
  return { loudness: loud && Number(loud[1]), peak: peak && Number(peak[1]), black: [...both.matchAll(/black_start:([\d.]+) black_end:([\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]), silent: [...both.matchAll(/silence_start: ([\d.]+)/g)].map((m) => Number(m[1])) };
}
