// Jolpica(Ergast 호환) 호출 모듈: 호출 간격 유지 + 재시도 + data/raw 원본 캐시.
// 한도: 초당 4회·시간당 500회 안팎 → 호출 사이 400ms를 둔다. 시간당 한도(429)에 걸리면 RateLimitError로 멈춘다. 캐시가 있으면 호출하지 않는다.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE = 'https://api.jolpi.ca/ergast/f1';
const CACHE_DIR = fileURLToPath(new URL('../../data/raw/jolpica/', import.meta.url)); // pathname은 한글 경로를 %인코딩해 버린다
const GAP_MS = 400;
// 클라이언트 이름을 밝힌다. Node 기본 요청은 12.01 기준 Cloudflare가 계속 403으로 막았다(curl은 200).
const HEADERS = { 'User-Agent': 'f1-pitwall/1.0 (student course project)' };

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let lastCall = 0;

// 429: 순간 한도(초당 4회)는 몇 번 짧게 재시도하고, 계속되면 시간당 한도(500회 안팎)로 보고 RateLimitError를 던진다.
// 호출하는 쪽은 여기서 멈추고 나중에 다시 실행한다(받은 데이터는 data/raw에 캐시되어 이어받기가 된다).
export class RateLimitError extends Error {
  rateLimited = true;
}

async function fetchJson(url, tries = 4) {
  let failures = 0, bursts = 0;
  while (true) {
    const wait = lastCall + GAP_MS - Date.now();
    if (wait > 0) await sleep(wait);
    lastCall = Date.now();
    try {
      const res = await fetch(url, { headers: HEADERS });
      if (res.ok) return await res.json();
      // 403은 Cloudflare가 막는 경우라 429와 같이 기다렸다 재시도한다
      if (res.status === 429 || res.status === 403) {
        if (++bursts > 3) throw new RateLimitError(`호출 한도(${res.status}): ${url}`);
        console.warn(`  ${res.status} — ${bursts * 15}초 대기 후 재시도 ${bursts}/3`);
        await sleep(bursts * 15_000);
        continue;
      }
      if (res.status < 500) throw new Error(`HTTP ${res.status}`); // 재시도 무의미
      throw new Error(`서버 오류 ${res.status}`);
    } catch (e) {
      if (e.rateLimited || e.message.startsWith('HTTP ')) throw e.rateLimited ? e : new Error(`${e.message} ${url}`);
      if (++failures >= tries) throw new Error(`재시도 초과: ${url} (${e.message})`);
      console.warn(`  재시도 ${failures}/${tries}: ${e.message}`);
      await sleep(2000 * failures);
    }
  }
}

/**
 * 시즌 경로(`/2026/1/results`)를 가져와 MRData를 돌려준다. 원본은 data/raw에 저장한다.
 * - 이미 저장돼 있으면 호출하지 않는다(이어받기). refresh면 무시한다.
 * - 아직 결과가 없는 응답(Races 빈 배열)은 저장하지 않는다 → 나중에 다시 받는다.
 */
export async function getJolpica(route, { refresh = false, offset = 0 } = {}) {
  const file = path.join(CACHE_DIR, `${route.replace(/\//g, '_')}${offset ? `_off${offset}` : ''}.json`);
  if (!refresh) {
    try {
      return JSON.parse(await readFile(file, 'utf8'));
    } catch {
      /* 캐시 없음 */
    }
  }
  const data = (await fetchJson(`${BASE}/${route}.json?limit=100${offset ? `&offset=${offset}` : ''}`)).MRData;
  const hasData = (data.RaceTable?.Races?.length ?? 0) > 0;
  if (hasData) {
    await mkdir(CACHE_DIR, { recursive: true });
    await writeFile(file, JSON.stringify(data));
  }
  return data;
}

// "1:22.670" → 82670, "22.670" → 22670, 없으면 null
export function toMs(time) {
  if (!time) return null;
  const m = /^(?:(\d+):)?(\d+)\.(\d{3})$/.exec(time);
  return m ? Number(m[1] ?? 0) * 60000 + Number(m[2]) * 1000 + Number(m[3]) : null;
}

/**
 * 100행씩 나뉜 응답(랩 등)을 끝까지 받아 한 레이스 객체로 합친다. 페이지마다 캐시되므로 중단 후 이어받을 수 있다.
 * listKey: 'Laps' | 'PitStops'. 결과가 아직 없으면 null.
 */
export async function getJolpicaAll(route, listKey, opt = {}) {
  let race = null;
  for (let offset = 0; ; offset += 100) {
    const data = await getJolpica(route, { ...opt, offset });
    const page = data.RaceTable?.Races?.[0];
    if (!page) return race;
    race ??= { ...page, [listKey]: [] };
    // 랩은 페이지 경계에서 같은 랩 번호가 둘로 쪼개져 올 수 있어 번호로 합친다.
    for (const item of page[listKey]) {
      const same = listKey === 'Laps' ? race.Laps.find((l) => l.number === item.number) : null;
      if (same) same.Timings.push(...item.Timings);
      else race[listKey].push(item);
    }
    if (offset + 100 >= Number(data.total)) return race;
  }
}
