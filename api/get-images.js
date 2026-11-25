const VIBES = [
    { q: 'landscape scenic', category: 'nature' },
    { q: 'mountain landscape', category: 'nature' },
    { q: 'snowy mountains', category: 'nature' },
    { q: 'lake reflection', category: 'nature' },
    { q: 'dark forest', category: 'nature' },
    { q: 'forest fog', category: 'nature' },
    { q: 'autumn forest', category: 'nature' },
    { q: 'ocean coast', category: 'nature' },
    { q: 'waterfall', category: 'nature' },
    { q: 'desert dunes', category: 'nature' },
    { q: 'canyon', category: 'nature' },
    { q: 'sunset sky', category: 'nature' },
    { q: 'northern lights', category: 'nature' },
    { q: 'night sky stars', category: 'nature' },
    { q: 'cityscape night', category: 'places' },
    { q: 'skyline', category: 'places' },
    { q: 'modern architecture', category: 'buildings' },
    { q: 'minimalist building', category: 'buildings' },
    { q: 'urban geometry', category: 'buildings' }
];

const TIERS = [
    { editorsChoice: 'true', minLong: 3840 },
    { editorsChoice: 'false', minLong: 3840 },
    { editorsChoice: 'false', minLong: 2560 }
];

const TARGET = 30;
const ORIGINAL_FROM_WIDTH = 2200;
const MAX_ORIGINAL = 7000;

const BLOCKED = new Set([
    'person', 'people', 'man', 'men', 'woman', 'women', 'girl', 'girls', 'boy', 'boys',
    'child', 'children', 'kid', 'kids', 'baby', 'toddler', 'teen', 'teenager', 'lady', 'guy',
    'human', 'humans', 'couple', 'family', 'friends', 'crowd', 'selfie', 'bride', 'groom', 'wedding',
    'face', 'faces', 'portrait', 'model', 'models', 'fashion', 'beauty', 'makeup', 'hair', 'hairstyle',
    'lips', 'eye', 'eyes', 'mouth', 'nose', 'smile', 'smiling', 'beard', 'tattoo',
    'body', 'bodies', 'skin', 'hand', 'hands', 'finger', 'fingers', 'arm', 'arms', 'leg', 'legs',
    'foot', 'feet', 'torso', 'chest', 'muscle', 'muscles', 'pose', 'posing', 'silhouette',
    'nude', 'naked', 'nudity', 'topless', 'bikini', 'swimsuit', 'lingerie', 'underwear',
    'sexy', 'erotic', 'sensual', 'seductive', 'dress', 'clothes', 'clothing', 'costume', 'cosplay',
    'tourist', 'tourists', 'traveler', 'traveller', 'hiker', 'hikers', 'backpacker', 'climber',
    'surfer', 'swimmer', 'cyclist', 'runner', 'dancer', 'athlete', 'yoga', 'meditation',
    'walker', 'pedestrian', 'pedestrians', 'passenger', 'statue', 'sculpture', 'bust'
]);

function words(text) {
    return String(text || '').toLowerCase().split(/[^a-z]+/).filter(Boolean);
}

function slugOf(pageURL) {
    try {
        return new URL(pageURL).pathname;
    } catch {
        return '';
    }
}

function hasPeople(photo) {
    return words(`${photo.tags} ${slugOf(photo.pageURL)}`).some(word => BLOCKED.has(word));
}

function shapeOk(photo, horizontal) {
    const ratio = photo.imageWidth / photo.imageHeight;
    return horizontal ? ratio >= 1.3 : ratio <= 1 / 1.3;
}

function pickUrl(photo, wantOriginal) {
    const long = Math.max(photo.imageWidth, photo.imageHeight);
    if (wantOriginal && photo.imageURL && long <= MAX_ORIGINAL) return photo.imageURL;
    return photo.fullHDURL || photo.largeImageURL;
}

function shuffle(list) {
    const copy = list.slice();
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}

async function fetchHits(params) {
    const response = await fetch(`https://pixabay.com/api/?${new URLSearchParams(params)}`);
    if (response.status === 429) throw new Error('rate limited');
    if (!response.ok) return null;
    const data = await response.json();
    return Array.isArray(data.hits) ? data.hits : null;
}

async function collect(params) {
    const page = Math.random() < 0.5 ? 1 : 2;
    let hits = await fetchHits({ ...params, page: String(page) });
    if ((!hits || hits.length === 0) && page !== 1) {
        hits = await fetchHits({ ...params, page: '1' });
    }
    return hits || [];
}

export default async function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');

    try {
        const apiKey = process.env.PIXABAY_API_KEY;
        if (!apiKey) throw new Error('missing key');

        const horizontal = req.query.orientation !== 'vertical';
        const wantOriginal = (Number(req.query.w) || 0) >= ORIGINAL_FROM_WIDTH;
        const vibe = VIBES[Math.floor(Math.random() * VIBES.length)];

        const seen = new Set();
        const picked = [];

        for (const tier of TIERS) {
            const hits = await collect({
                key: apiKey,
                q: vibe.q,
                category: vibe.category,
                image_type: 'photo',
                orientation: horizontal ? 'horizontal' : 'vertical',
                safesearch: 'true',
                editors_choice: tier.editorsChoice,
                per_page: '200',
                [horizontal ? 'min_width' : 'min_height']: String(tier.minLong)
            });

            for (const photo of shuffle(hits)) {
                if (seen.has(photo.id)) continue;
                if (Math.max(photo.imageWidth, photo.imageHeight) < tier.minLong) continue;
                if (!shapeOk(photo, horizontal) || hasPeople(photo)) continue;
                const url = pickUrl(photo, wantOriginal);
                if (!url) continue;
                seen.add(photo.id);
                picked.push({
                    id: photo.id,
                    largeImageURL: url,
                    width: photo.imageWidth,
                    height: photo.imageHeight,
                    pageURL: photo.pageURL,
                    user: photo.user
                });
            }

            if (picked.length >= TARGET) break;
        }

        if (picked.length === 0) throw new Error('no usable images');

        res.status(200).json(shuffle(picked.slice(0, TARGET)));
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch images' });
    }
}
