// 대시보드: 히어로 캐러셀(다음 GP + 즐겨찾기 드라이버·팀, 없으면 드라이버·컨스트럭터 1위), 직전 포디움, 요약 카드, 순위 Top 5.
import { h } from '../dom.js';
import { api, urlParam } from '../api.js';
import { mountLayout } from '../layout.js';
import { load, table, colorBar, change, skeleton, photo } from '../ui.js';
import { getAuth, send } from '../auth.js';
import { teamColor } from '../teams.js';
import { kstDate, kstTime, parts, points } from '../format.js';
import { newsItem } from '../news-item.js';
import { mount } from '../dom.js';
import { slideDriver, slideTeam, carousel } from '../hero.js';

mountLayout('home');
const app = document.getElementById('app');
const root = h('div', { class: 'stack' });
app.append(root);

// ---- 히어로 ----
function countdown(startUtc) {
  const cells = { d: h('b'), h: h('b'), m: h('b'), s: h('b') };
  const box = h('div', { class: 'cd', role: 'timer' },
    ...[['d', '일'], ['h', '시간'], ['m', '분'], ['s', '초']].map(([k, label]) => h('div', null, cells[k], h('span', null, label))));
  const tick = () => {
    const p = parts(new Date(startUtc) - Date.now());
    for (const k of Object.keys(cells)) cells[k].textContent = String(p[k]).padStart(2, '0');
  };
  tick();
  setInterval(tick, 1000);
  return box;
}

// 다음 그랑프리: 드라이버·팀 슬라이드와 같은 구성 — 도시 이름을 큰 반투명 대문자로, 오른쪽에 공식 트랙 지도,
// 왼쪽 아래에 라운드·GP·서킷·결승 시각(KST)과 큰 카운트다운. 슬라이드 전체가 서킷 상세 링크.
function slideNextRace(race, summary) {
  if (!race) return slideSeasonEnd(summary);
  const start = race.sessions?.find((x) => x.type === 'R')?.startUtc;
  return h('a', { class: 'slide feature', href: `/circuit.html?id=${encodeURIComponent(race.circuit_id)}`, style: '--c:var(--accent)', 'aria-label': race.name },
    h('div', { class: 'ghost', 'aria-hidden': 'true' }, (race.locality ?? race.circuit_name ?? race.name).toUpperCase()),
    photo(race.map, `${race.circuit_name} 트랙 지도`, 'track'),
    h('div', { class: 'info' },
      h('span', { class: 'chip' }, '다음 그랑프리'),
      h('div', { class: 'sub' }, `R${race.round} · ${race.name}`),
      h('div', { class: 'sub' }, race.circuit_name ?? ''),
      start && h('div', { class: 'facts' }, h('span', null, h('b', { class: 'num' }, kstDate(start)), ` ${kstTime(start)} KST`)),
      start && countdown(start)));
}

// 히어로에 띄울 대상: 로그인했고 즐겨찾기가 있으면 즐겨찾기(최대 6개), 아니면 드라이버·컨스트럭터 1위.
// 각 대상은 상세 API(드라이버·팀)를 재사용하고, 하나가 실패해도 나머지는 보여 준다.
async function featureSlides(season, c) {
  let favs = [];
  if (getAuth()) { try { favs = (await send('GET', '/favorites')).favorites; } catch { /* 비로그인과 같이 처리 */ } }
  const list = favs.length ? favs.slice(0, 6) : [
    c.driverLeader && { kind: 'driver', id: c.driverLeader.id },
    c.constructorLeader && { kind: 'team', id: c.constructorLeader.id },
  ].filter(Boolean);
  const loaded = await Promise.allSettled(list.map((f) =>
    api(`/${f.kind === 'driver' ? 'drivers' : 'teams'}/${encodeURIComponent(f.id)}`, { season })));
  return loaded.flatMap((r, i) => (r.status === 'fulfilled'
    ? [list[i].kind === 'driver' ? slideDriver(r.value, favs.length ? '즐겨찾기 드라이버' : '드라이버 챔피언십 선두') : slideTeam(r.value, favs.length ? '즐겨찾기 팀' : '컨스트럭터 챔피언십 선두')] : []));
}

// 시즌 종료(다음 그랑프리 없음): 챔피언과 최종 순위 Top 3. 바탕은 챔피언 팀 컬러, 배경 글자는 시즌 연도.
// 다음 시즌 일정이 들어오면 /races/next가 그 레이스를 주므로 자동으로 다음 그랑프리 슬라이드로 바뀐다.
function slideSeasonEnd(summary) {
  const champ = summary?.championship?.driverLeader;
  const top = (summary?.topDrivers ?? []).slice(0, 3);
  if (!champ) {
    return h('div', { class: 'slide feature', style: '--c:var(--accent)' },
      h('div', { class: 'info' }, h('span', { class: 'chip' }, '시즌 종료'), h('div', { class: 'sub' }, '이번 시즌 일정이 모두 끝났습니다')));
  }
  const y = summary.season;
  return h('a', { class: 'slide feature season-end', href: `/standings.html?season=${y}`, style: `--c:${teamColor(champ.teamId, champ.color)}`, 'aria-label': `${y} 시즌 최종 순위` },
    h('div', { class: 'ghost', 'aria-hidden': 'true' }, String(y)),
    h('ol', { class: 'final-top' }, top.map((d) =>
      h('li', { style: `--t:${teamColor(d.teamId, d.color)}` },
        h('span', { class: 'p num' }, d.position),
        h('span', { class: 'nm' }, h('b', null, d.code), h('small', null, d.teamName ?? '')),
        h('span', { class: 'pt num' }, points(d.points), h('small', null, 'PTS'))))),
    h('div', { class: 'info' },
      h('span', { class: 'chip' }, `${y} 시즌 종료`),
      h('div', { class: 'sub' }, `월드 챔피언 · ${champ.teamName ?? ''}`),
      h('div', { class: 'champ' }, champ.name),
      h('div', { class: 'facts' },
        h('span', null, h('b', { class: 'num' }, String(champ.wins ?? 0).padStart(2, '0')), ' 승'),
        summary.championship.driverGap != null && h('span', null, h('b', { class: 'num' }, `+${points(summary.championship.driverGap)}`), ' 점 차'))));
}

// 페이지는 바로 그리고, 드라이버·팀 슬라이드는 상세 API가 오면 캐러셀을 다시 만들어 채운다(실패하면 다음 GP만).
function heroBox(next, season, summary) {
  const c = summary.championship;
  const box = h('div', null, carousel([slideNextRace(next, summary)]));
  featureSlides(season, c).then((f) => { if (f.length) mount(box, carousel([slideNextRace(next, summary), ...f])); }, () => {});
  return box;
}

// ---- 본문 ----
function podium(lastRace, season) {
  if (!lastRace) return h('div', { class: 'state' }, h('p', null, '아직 결과가 나온 레이스가 없습니다.'));
  return h('div', null,
    h('div', { class: 'section-title' }, h('h2', null, `직전 포디움 · ${lastRace.name}`),
      h('a', { href: `/results.html?race=${lastRace.raceId}&season=${season}` }, '전체 결과 →')),
    h('div', { class: 'podium' }, lastRace.podium.map((p) =>
      h('div', { class: `card${p.position === 1 ? ' lead' : ''}` },
        h('div', { class: 'who' }, colorBar(teamColor(p.teamId, p.color)), h('span', { class: 'p num' }, p.position)),
        h('b', null, p.driverName), h('div', { class: 'muted' }, p.teamName ?? '')))));
}

const statCard = (label, value, note, extra) =>
  h('div', { class: 'card' }, h('div', { class: 'label' }, label), h('div', { class: 'big num' }, value),
    h('div', { class: 'muted' }, note), extra);

load(root, async () => {
  const season = urlParam('season');
  const [summary, next] = await Promise.all([api('/summary', { season }), api('/races/next')]);
  return { summary, next: next.race, season };
}, ({ summary, next, season }) => {
  const { progress, championship: c, lastRace, topDrivers } = summary;
  const pct = Math.round((progress.done / progress.total) * 100);
  return [
    heroBox(next, season, summary),
    podium(lastRace, summary.season),
    h('div', { class: 'grid cols-4' },
      statCard('시즌 진행률', `${progress.done}/${progress.total}`, `${pct}% 완료`,
        h('div', { class: 'progress' }, h('i', { style: `width:${pct}%` }))),
      statCard('드라이버 1·2위 격차', c.driverGap == null ? '–' : `${points(c.driverGap)}점`,
        c.driverLeader ? `${c.driverLeader.name} 선두` : ''),
      statCard('컨스트럭터 1·2위 격차', c.constructorGap == null ? '–' : `${points(c.constructorGap)}점`,
        c.constructorLeader ? `${c.constructorLeader.name} 선두` : ''),
      statCard('최단 피트스톱', summary.fastestPit ? `${(summary.fastestPit.laneMs / 1000).toFixed(3)}초` : '–',
        summary.fastestPit ? `${summary.fastestPit.code} · R${summary.fastestPit.round} ${summary.fastestPit.raceName} (피트레인 통과 시간)` : '피트스톱 데이터 없음')),
    h('section', null,
      h('div', { class: 'section-title' }, h('h2', null, '드라이버 순위 Top 5'), h('a', { href: '/standings.html' }, '전체 순위 →')),
      table([
        { label: '순위', render: (r) => h('span', { class: 'pos num' }, r.position) },
        { label: '드라이버', render: (r) => h('div', { class: 'who' }, colorBar(teamColor(r.teamId, r.color)), h('b', null, r.name)) },
        { label: '팀', render: (r) => r.teamName ?? '–', class: 'muted' },
        { label: '포인트', align: 'right', render: (r) => h('b', null, points(r.points)) },
        { label: '변동', align: 'right', render: (r) => change(r.change) },
      ], topDrivers)),
    highlightsSection(summary.season),
    newsSection(),
  ];
}, skeleton(4, 120));

// ---- 하이라이트 피드(규칙 기반 사실) + 필터 칩 ----
const FILTERS = [['all', '전체'], ['race', '레이스'], ['driver', '드라이버'], ['team', '팀']];

function highlightsSection(season) {
  const list = h('div');
  const chips = h('div', { class: 'chips', role: 'group', 'aria-label': '하이라이트 필터' });
  const draw = (filter) => {
    [...chips.children].forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.f === filter)));
    load(list, () => api('/highlights', { season, filter, limit: 8 }), ({ items }) => items.length
      ? h('ul', { class: 'feed' }, items.map((i) => h('li', null, h('span', { class: 'rnd num' }, `R${i.round}`),
        h('a', { href: `/results.html?race=${i.raceId}&season=${season}`, title: i.template ?? null }, i.text),
        i.ai && h('span', { class: 'chip', title: `AI가 다듬은 문장 · 원문: ${i.template}` }, 'AI'))))
      : h('div', { class: 'state' }, h('p', null, '해당하는 하이라이트가 없습니다.')), skeleton(3, 44));
  };
  chips.append(...FILTERS.map(([f, label]) => h('button', { class: 'chip', 'data-f': f, 'aria-pressed': 'false', onclick: () => draw(f) }, label)));
  draw('all');
  return h('section', null, h('div', { class: 'section-title' }, h('h2', null, '하이라이트')), chips, list);
}

function newsSection() {
  const list = h('div');
  load(list, () => api('/news', { limit: 5 }), ({ items }) => items.length
    ? h('ul', { class: 'feed' }, items.map(newsItem)) : h('div', { class: 'state' }, h('p', null, '저장된 뉴스가 없습니다.')), skeleton(3, 44));
  return h('section', null, h('div', { class: 'section-title' }, h('h2', null, '뉴스'), h('a', { href: '/news.html' }, '더 보기 →')), list);
}
