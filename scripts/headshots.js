// OpenF1 drivers의 headshot_url(F1 공식 프로필 사진 주소)을 driver.headshot에 저장한다. 실행: npm run collect:photos
// OpenF1은 2023년부터라 2023~현재 시즌의 지난 결승을 모두 보고, 오래된 것부터 덮어써 가장 최근 사진이 남는다
// (시즌 중 교체된 드라이버도 포함). 3글자 코드는 시즌 안에서만 유일하므로 그 시즌 엔트리의 코드로 연결한다.
import { pool, query } from '../server/db.js';
import { openf1 } from './lib/openf1.js';

const FIRST_YEAR = 2023;
const photos = new Map(); // driver.id → url
const now = Date.now();

try {
  for (let year = FIRST_YEAR; year <= new Date().getUTCFullYear(); year++) {
    const { rows } = await query(
      'SELECT DISTINCT d.id, upper(d.code) AS code FROM entry e JOIN driver d ON d.id = e.driver_id WHERE e.season = $1', [year]);
    const idByCode = new Map(rows.map((r) => [r.code, r.id]));
    const races = (await openf1('sessions', { year, session_name: 'Race' }))
      .filter((s) => +new Date(s.date_start) < now)
      .sort((a, b) => a.date_start.localeCompare(b.date_start));
    for (const s of races) {
      for (const d of await openf1('drivers', { session_key: s.session_key })) {
        const id = idByCode.get(d.name_acronym);
        if (id && d.headshot_url) photos.set(id, d.headshot_url);
      }
    }
    console.log(`${year}: 결승 ${races.length}개 확인, 누적 사진 ${photos.size}명`);
  }
  const ids = [...photos.keys()];
  const { rowCount } = await query(
    'UPDATE driver SET headshot = v.url FROM unnest($1::text[], $2::text[]) AS v(id, url) WHERE driver.id = v.id',
    [ids, ids.map((id) => photos.get(id))]);
  console.log(`저장 ${rowCount}명`);
} finally {
  await pool.end();
}
