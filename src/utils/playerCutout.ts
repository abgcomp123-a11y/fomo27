// Fast, crash-free HTML5 <canvas> background remover with IndexedDB caching (player_cutouts_v1)
// Concurrency-limited (max 3 at once) to protect mobile RAM and 60 FPS.

const DB_NAME = 'player_cutouts_v1';
const STORE_NAME = 'cutouts';

let dbPromise: Promise<IDBDatabase | null> | null = null;

function getDB(): Promise<IDBDatabase | null> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') {
        resolve(null);
        return;
      }
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      request.onsuccess = (event) => {
        resolve((event.target as IDBOpenDBRequest).result);
      };
      request.onerror = () => {
        resolve(null);
      };
    } catch {
      resolve(null);
    }
  });
  return dbPromise;
}

export async function getCachedCutout(key: string): Promise<string | null> {
  try {
    const db = await getDB();
    if (!db) return null;
    return await new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.get(key);
        req.onsuccess = () => {
          const res = req.result;
          if (res instanceof Blob) {
            resolve(URL.createObjectURL(res));
          } else {
            resolve(null);
          }
        };
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  } catch {
    return null;
  }
}

export async function cacheCutout(key: string, blob: Blob): Promise<void> {
  try {
    const db = await getDB();
    if (!db) return;
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        store.put(blob, key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  } catch {
    // ignore
  }
}

// Concurrency queue (max 3 active processing)
let activeCount = 0;
const queue: (() => void)[] = [];

function enqueueTask<T>(task: () => Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const run = async () => {
      activeCount++;
      try {
        const res = await task();
        resolve(res);
      } catch (err) {
        reject(err);
      } finally {
        activeCount--;
        if (queue.length > 0 && activeCount < 3) {
          const next = queue.shift();
          if (next) next();
        }
      }
    };

    if (activeCount < 3) {
      run();
    } else {
      queue.push(run);
    }
  });
}

export async function processPlayerCutout(imageUrl: string, cacheKey: string): Promise<string> {
  // Check IndexedDB cache first
  const cachedUrl = await getCachedCutout(cacheKey);
  if (cachedUrl) return cachedUrl;

  return enqueueTask(async () => {
    // Re-check cache inside queue
    const cachedAgain = await getCachedCutout(cacheKey);
    if (cachedAgain) return cachedAgain;

    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';

      let timeoutId: number | null = window.setTimeout(() => {
        // Fallback on timeout
        resolve(imageUrl);
      }, 7000);

      img.onload = async () => {
        if (timeoutId !== null) clearTimeout(timeoutId);
        try {
          const maxWidth = 240;
          const maxHeight = 300;
          let w = img.naturalWidth || img.width || 200;
          let h = img.naturalHeight || img.height || 250;

          const ratio = Math.min(maxWidth / w, maxHeight / h, 1);
          w = Math.round(w * ratio);
          h = Math.round(h * ratio);

          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          if (!ctx) {
            resolve(imageUrl);
            return;
          }

          ctx.drawImage(img, 0, 0, w, h);

          let imgData: ImageData;
          try {
            imgData = ctx.getImageData(0, 0, w, h);
          } catch {
            // Tainted canvas (CORS issue) -> fallback to original URL
            resolve(imageUrl);
            return;
          }

          const data = imgData.data;

          // Sample background color from top corners and top edge
          const sampleColors: [number, number, number][] = [];
          for (let x = 0; x < w; x += Math.max(1, Math.floor(w / 10))) {
            // top row
            const i = (0 * w + x) * 4;
            sampleColors.push([data[i], data[i + 1], data[i + 2]]);
            // bottom-left / bottom-right corners
            const ib1 = (Math.floor(h * 0.95) * w + x) * 4;
            sampleColors.push([data[ib1], data[ib1 + 1], data[ib1 + 2]]);
          }

          // Compute average background color
          let avgR = 0, avgG = 0, avgB = 0;
          sampleColors.forEach(([r, g, b]) => {
            avgR += r;
            avgG += g;
            avgB += b;
          });
          const count = sampleColors.length || 1;
          avgR = Math.round(avgR / count);
          avgG = Math.round(avgG / count);
          avgB = Math.round(avgB / count);

          // Edge-connected floodfill for background removal
          // Tolerance ~38 RGB distance
          const tolerance = 38;
          const visited = new Uint8Array(w * h);
          const queueIndices: number[] = [];

          const colorDist = (r1: number, g1: number, b1: number, r2: number, g2: number, b2: number) => {
            return Math.abs(r1 - r2) + Math.abs(g1 - g2) + Math.abs(b1 - b2);
          };

          // Seed queue with border pixels matching background
          for (let x = 0; x < w; x++) {
            // top edge
            const idxTop = x;
            if (colorDist(data[idxTop * 4], data[idxTop * 4 + 1], data[idxTop * 4 + 2], avgR, avgG, avgB) < tolerance + 15) {
              visited[idxTop] = 1;
              queueIndices.push(idxTop);
            }
            // left & right edges
            for (let y = 0; y < h; y += 2) {
              const leftIdx = y * w;
              const rightIdx = y * w + (w - 1);
              if (!visited[leftIdx] && colorDist(data[leftIdx * 4], data[leftIdx * 4 + 1], data[leftIdx * 4 + 2], avgR, avgG, avgB) < tolerance) {
                visited[leftIdx] = 1;
                queueIndices.push(leftIdx);
              }
              if (!visited[rightIdx] && colorDist(data[rightIdx * 4], data[rightIdx * 4 + 1], data[rightIdx * 4 + 2], avgR, avgG, avgB) < tolerance) {
                visited[rightIdx] = 1;
                queueIndices.push(rightIdx);
              }
            }
          }

          // BFS floodfill
          let head = 0;
          while (head < queueIndices.length && queueIndices.length < 500000) {
            const cur = queueIndices[head++];
            const cx = cur % w;
            const cy = Math.floor(cur / w);

            // Make transparent
            const pi = cur * 4;
            data[pi + 3] = 0; // alpha = 0

            // Check 4 neighbors
            const neighbors = [
              cx > 0 ? cur - 1 : -1,
              cx < w - 1 ? cur + 1 : -1,
              cy > 0 ? cur - w : -1,
              cy < h - 1 ? cur + w : -1,
            ];

            for (const n of neighbors) {
              if (n !== -1 && !visited[n]) {
                visited[n] = 1;
                const ni = n * 4;
                if (data[ni + 3] > 0) {
                  if (colorDist(data[ni], data[ni + 1], data[ni + 2], avgR, avgG, avgB) <= tolerance) {
                    queueIndices.push(n);
                  }
                }
              }
            }
          }

          // Smooth bottom & side elliptical alpha fade & vignette
          const centerX = w / 2;
          const centerY = h * 0.45;
          const radiusX = w * 0.48;
          const radiusY = h * 0.52;

          for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
              const i = (y * w + x) * 4;
              if (data[i + 3] === 0) continue;

              // Distance from center for radial fade near extreme borders
              const dx = (x - centerX) / radiusX;
              const dy = (y - centerY) / radiusY;
              const distSq = dx * dx + dy * dy;

              if (distSq > 0.85) {
                const fade = Math.max(0, 1 - (distSq - 0.85) / 0.25);
                data[i + 3] = Math.round(data[i + 3] * fade);
              }

              // Bottom fade (feet / shoulders dissolve smoothly)
              if (y > h * 0.82) {
                const bottomFade = Math.max(0, 1 - (y - h * 0.82) / (h * 0.18));
                data[i + 3] = Math.round(data[i + 3] * bottomFade);
              }
            }
          }

          ctx.putImageData(imgData, 0, 0);

          canvas.toBlob(async (blob) => {
            if (blob) {
              await cacheCutout(cacheKey, blob);
              const objectUrl = URL.createObjectURL(blob);
              resolve(objectUrl);
            } else {
              resolve(imageUrl);
            }
          }, 'image/png');
        } catch {
          resolve(imageUrl);
        }
      };

      img.onerror = () => {
        if (timeoutId !== null) clearTimeout(timeoutId);
        resolve(imageUrl);
      };

      img.src = imageUrl;
    });
  });
}
