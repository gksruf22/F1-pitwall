// 대시보드: 히어로 캐러셀(다음 GP + 즐겨찾기 드라이버·팀, 없으면 드라이버·컨스트럭터 1위), 직전 포디움, 요약 카드, 순위 Top 5.
import { h } from '../dom.js';
import { api, urlParam } from '../api.js';
import { mountLayout } from '../layout.js';
import { load, table, colorBar, change, skeleton, photo } from '../ui.js';
import { getAuth, send } from '../auth.js';
import { teamColor } from '../teams.js';
import { kstDate, kstTime, parts, points, codeName } from '../format.js';
import { newsItem } from '../news-item.js';
import { mount } from '../dom.js';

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
function slideNextRace(race) {
  if (!race) {
    return h('div', { class: 'slide feature', style: '--c:var(--accent)' },
      h('div', { class: 'ghost', 'aria-hidden': 'true' }, 'SEASON END'),
      h('div', { class: 'info' }, h('span', { class: 'chip' }, '다음 그랑프리'), h('div', { class: 'sub' }, '이번 시즌 일정이 모두 끝났습니다')));
  }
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

// 드라이버·팀 슬라이드: 배경에 큰 반투명 대문자(드라이버 성·팀 이름), 오른쪽에 사진이 그라데이션으로 사라지고,
// 왼쪽 아래에 라운드별 포인트 막대·순위·승수·포인트를 둔다. 슬라이드 전체가 상세 페이지 링크.
const pad2 = (n) => String(n).padStart(2, '0');
function sparkBars(values) {
  const max = Math.max(1, ...values);
  return h('div', { class: 'spark', 'aria-hidden': 'true' },
    values.map((v) => h('i', { class: v ? null : 'zero', style: `height:${v ? Math.max(8, (v / max) * 100) : 6}%` })));
}
function featureSlide({ href, color, ghost, image, imageClass, label, title, sub, badge, bars, st }) {
  return h('a', { class: 'slide feature', href, style: `--c:${color}`, 'aria-label': title }, // 이름은 배경 글자로만 보여 준다
    h('div', { class: 'ghost', 'aria-hidden': 'true' }, ghost),
    photo(image, '', imageClass),
    h('div', { class: 'info' },
      h('span', { class: 'chip' }, label),
      badge,
      h('div', { class: 'sub' }, sub),
      bars.length ? sparkBars(bars) : null,
      h('div', { class: 'facts' },
        h('span', null, h('b', { class: 'num' }, st ? pad2(st.position) : '–'), ' 위'),
        h('span', null, h('b', { class: 'num' }, pad2(st?.wins ?? 0)), ' 승')),
      h('div', { class: 'pts' }, h('b', { class: 'num' }, points(st?.points ?? 0)), h('span', null, 'PTS'))));
}
function slideDriver(d, fav) {
  const { driver, entry, standing } = d;
  return featureSlide({
    href: `/driver.html?id=${encodeURIComponent(driver.id)}&season=${d.season}`,
    color: teamColor(entry?.teamId, entry?.color),
    ghost: codeName(driver.name, driver.code).toUpperCase(), // 3글자 코드가 가리키는 성(ANT → ANTONELLI)
    image: driver.portrait, imageClass: 'portrait',
    label: fav ? '즐겨찾기 드라이버' : '드라이버 챔피언십 선두',
    title: driver.name,
    sub: [entry?.teamName, entry?.number && `#${entry.number}`].filter(Boolean).join(' · '),
    bars: d.results.filter((r) => r.position != null).map((r) => (r.points ?? 0) + (r.sprintPoints ?? 0)),
    st: standing,
  });
}
function slideTeam(t, fav) {
  const { team, standing } = t;
  return featureSlide({
    href: `/team.html?id=${encodeURIComponent(team.id)}&season=${t.season}`,
    color: teamColor(team.id, team.color),
    ghost: team.name.toUpperCase(),
    image: team.car, imageClass: 'car',
    label: fav ? '즐겨찾기 팀' : '컨스트럭터 챔피언십 선두',
    badge: h('div', { class: 'team-id' }, photo(team.logo, `${team.name} 로고`, 'team-logo'),
      t.drivers.filter((x) => x.number).slice(0, 3).map((x) => h('b', { class: 'num' }, x.number))),
    title: team.name,
    sub: t.drivers.map((x) => x.code).filter(Boolean).join(' · '),
    bars: t.results.map((r) => r.points),
    st: standing,
  });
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
    ? [list[i].kind === 'driver' ? slideDriver(r.value, favs.length > 0) : slideTeam(r.value, favs.length > 0)] : []));
}

function carousel(slides) {
  const wrap = h('section', { class: 'hero', 'aria-roledescription': 'carousel', 'aria-label': '시즌 하이라이트' });
  const dots = h('div', { class: 'dots' });
  let i = 0, timer;
  const show = (n) => {
    i = (n + slides.length) % slides.length;
    slides.forEach((el, k) => el.classList.toggle('on', k === i));
    [...dots.children].forEach((d, k) => d.setAttribute('aria-current', k === i ? 'true' : 'false'));
  };
  slides.forEach((_, k) => dots.append(h('button', { 'aria-label': `${k + 1}번 슬라이드`, onclick: () => { show(k); restart(); } })));
  const restart = () => {
    clearInterval(timer);
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      timer = setInterval(() => (wrap.isConnected ? show(i + 1) : clearInterval(timer)), 7000); // 교체된 캐러셀은 멈춘다
    }
  };
  wrap.append(...slides,
    h('button', { class: 'arrow prev', 'aria-label': '이전', onclick: () => { show(i - 1); restart(); } }, '‹'),
    h('button', { class: 'arrow next', 'aria-label': '다음', onclick: () => { show(i + 1); restart(); } }, '›'),
    dots);
  show(0); restart();
  return wrap;
}

// 페이지는 바로 그리고, 드라이버·팀 슬라이드는 상세 API가 오면 캐러셀을 다시 만들어 채운다(실패하면 다음 GP만).
function heroBox(next, season, c) {
  const box = h('div', null, carousel([slideNextRace(next)]));
  featureSlides(season, c).then((f) => { if (f.length) mount(box, carousel([slideNextRace(next), ...f])); }, () => {});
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
    heroBox(next, season, c),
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
