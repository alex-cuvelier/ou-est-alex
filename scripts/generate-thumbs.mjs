/**
 * Generates the small WebP images of every quest photo.
 *
 *   public/images/12.JPEG  ──►  public/images/thumbs/12.webp    (the photo, max 480px, ~20 KB)
 *                          ──►  public/images/closeups/12.webp  (Alex alone, 240px, ~5 KB)
 *
 * Thumbnails are used for the blurred backdrop, the photo grid, the level cards and the
 * end-of-level mosaic, so the full photos are only loaded when actually playing.
 * Close-ups show Alex where he hides, once found.
 * Existing images newer than their photo are skipped: delete a close-up after changing its coordinates.
 *
 * Usage: npm run thumbs   (also runs automatically before `npm run build`)
 */
import { readFile, mkdir, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import sharp from 'sharp';
import { alexRing } from '../src/utils/utils.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const publicDir = path.join(root, 'public');
const thumbsDir = path.join(publicDir, 'images', 'thumbs');
const closeUpsDir = path.join(publicDir, 'images', 'closeups');
const MAX_SIZE = 480;
const CLOSE_UP_SIZE = 240;
const CLOSE_UP_MIN_CROP = 56; // px of the photo: under this, Alex is only a few blurred squares

const quests = JSON.parse(await readFile(path.join(root, 'src', 'quests.json'), 'utf8'));

async function isUpToDate(source, target) {
    try {
        const [src, dst] = await Promise.all([stat(source), stat(target)]);
        return dst.mtimeMs >= src.mtimeMs;
    } catch {
        return false;
    }
}

async function createThumb(source, target) {
    await sharp(source).rotate().resize(MAX_SIZE, MAX_SIZE, { fit: 'inside' }).webp({ quality: 72 }).toFile(target);
}

async function createCloseUp(source, target, quest) {
    // Rotated first: the coordinates are those of the photo as displayed
    const { data, info } = await sharp(source).rotate().toBuffer({ resolveWithObject: true });
    const ring = alexRing(quest, { hug: true });
    const size = Math.min(info.width, info.height, Math.round(Math.max((ring.width / 100) * info.width, CLOSE_UP_MIN_CROP)));
    const start = (percent, length) => Math.max(0, Math.min(length - size, Math.round((percent / 100) * length - size / 2)));
    await sharp(data)
        .extract({ left: start(ring.x, info.width), top: start(ring.y, info.height), width: size, height: size })
        .resize(CLOSE_UP_SIZE, CLOSE_UP_SIZE)
        .webp({ quality: 78 })
        .toFile(target);
}

await mkdir(thumbsDir, { recursive: true });
await mkdir(closeUpsDir, { recursive: true });

const photos = quests.filter((quest) => quest.url);
let thumbs = 0;
let closeUps = 0;
for (const quest of photos) {
    const source = path.join(publicDir, quest.url);
    const file = path.parse(quest.url).name + '.webp';

    if (!(await isUpToDate(source, path.join(thumbsDir, file)))) {
        await createThumb(source, path.join(thumbsDir, file));
        thumbs++;
    }

    if (quest.coords && !(await isUpToDate(source, path.join(closeUpsDir, file)))) {
        await createCloseUp(source, path.join(closeUpsDir, file), quest);
        closeUps++;
    }
}

console.log(`thumbs: ${thumbs} created, close-ups: ${closeUps} created (${photos.length} photos)`);
