// 공통 헤더·푸터. 페이지마다 mountLayout()만 호출한다.
import { h, s, mount } from './dom.js';
import { api, urlParam, setUrlParams } from './api.js';
import { getAuth, setAuth, send } from './auth.js';
import { kstDate } from './format.js';

const NAV = [
  { key: 'home', href: '/', label: '대시보드' },
  { key: 'schedule', href: '/schedule.html', label: '일정·결과·순위' },
  { key: 'profiles', href: '/drivers.html', label: '드라이버·팀·서킷' },
  { key: 'analysis', href: '/consistency.html', label: '분석' },
  { key: 'ai', href: '/ai.html', label: 'AI' },
  { key: 'fantasy', href: '/fantasy.html', label: 'Fantasy' },
  { key: 'news', href: '/news.html', label: '뉴스' },
  { key: 'board', href: '/board.html', label: '게시판' },
];

// 테마 전환 아이콘: 다크일 때는 해(라이트로), 라이트일 때는 달(다크로). 선은 글자색을 따른다.
const SUN_RAYS = [[12, 1, 12, 3], [12, 21, 12, 23], [4.2, 4.2, 5.6, 5.6], [18.4, 18.4, 19.8, 19.8], [1, 12, 3, 12], [21, 12, 23, 12], [4.2, 19.8, 5.6, 18.4], [18.4, 5.6, 19.8, 4.2]];
const icon = (...kids) => s('svg', { viewBox: '0 0 24 24', width: 18, height: 18, fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'aria-hidden': 'true' }, ...kids);
const sunIcon = () => icon(s('circle', { cx: 12, cy: 12, r: 4.5 }), SUN_RAYS.map(([x1, y1, x2, y2]) => s('line', { x1, y1, x2, y2 })));
const moonIcon = () => icon(s('path', { d: 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z' }));

const starIcon = () => icon(s('path', { d: 'M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5-4.8-4.6 6.6-.9z', 'stroke-linejoin': 'round' }));
const bellIcon = () => icon(s('path', { d: 'M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9', 'stroke-linejoin': 'round' }), s('path', { d: 'M13.7 21a2 2 0 0 1-3.4 0' }));

// 로그인 상태: 로그아웃 상태면 로그인 링크, 로그인 상태면 즐겨찾기(별)·알림(종) 아이콘, 닉네임, 로그아웃 버튼
function authBox() {
  const auth = getAuth();
  if (!auth) return h('a', { class: 'btn', href: `/login.html?next=${encodeURIComponent(location.pathname + location.search)}` }, '로그인');
  const here = (path) => (location.pathname === path ? 'page' : null);
  const star = h('a', { class: 'btn icon-btn', href: '/favorites.html', 'aria-label': '즐겨찾기', title: '즐겨찾기', 'aria-current': here('/favorites.html') }, starIcon());
  // 알림 종: 안 읽은 개수를 30초마다 조회해 배지로 보여 준다(폴링).
  const badge = h('span', { class: 'badge', hidden: true, 'aria-hidden': 'true' });
  const bell = h('a', { class: 'btn icon-btn', href: '/notifications.html', 'aria-label': '알림', title: '알림', 'aria-current': here('/notifications.html') }, bellIcon(), badge);
  const poll = () => send('GET', '/notifications').then((d) => { badge.textContent = d.unread > 99 ? '99+' : d.unread; badge.hidden = !d.unread; bell.setAttribute('aria-label', d.unread ? `알림 ${d.unread}개 안 읽음` : '알림'); }).catch(() => {});
  poll(); setInterval(poll, 30_000);
  return h('span', { class: 'auth-state' }, star, bell, profileMenu(auth.user));
}

// 프로필 창: 닉네임을 누르면 열린다(<details>). 처음 열 때 /auth/me로 내 정보·활동 요약을 불러오고, 바깥을 누르면 닫힌다.
function profileMenu(user) {
  const body = h('div', { class: 'profile-body' }, h('p', { class: 'muted' }, '불러오는 중…'));
  const out = h('button', { class: 'btn', type: 'button' }, '로그아웃');
  out.addEventListener('click', () => { setAuth(null); location.reload(); });
  const box = h('details', { class: 'profile' },
    h('summary', { class: 'btn', 'aria-label': `${user.nickname} 프로필` }, h('b', null, user.nickname)),
    h('div', { class: 'profile-panel' }, body, out));
  const stat = (label, value, href) => h(href ? 'a' : 'div', { class: 'profile-stat', href }, h('b', { class: 'num' }, value), h('span', null, label));
  let loaded = false;
  box.addEventListener('toggle', () => {
    if (!box.open || loaded) return;
    loaded = true;
    send('GET', '/auth/me').then(({ user: u, stats: st }) => mount(body,
      h('div', { class: 'profile-head' }, h('b', null, u.nickname), h('span', { class: 'muted' }, u.email),
        u.createdUtc && h('small', { class: 'muted' }, `가입 ${new Date(u.createdUtc).getFullYear()}년 ${kstDate(u.createdUtc)}`)),
      h('div', { class: 'profile-stats' },
        stat('게시글', st.posts, '/board.html'), stat('댓글', st.comments),
        stat('즐겨찾기', st.favorites, '/favorites.html'), stat(`${st.season} Fantasy`, `${st.fantasy}점`, '/fantasy.html'))))
      .catch((e) => { loaded = false; mount(body, h('p', { class: 'muted' }, e.message)); });
  });
  document.addEventListener('click', (e) => { if (box.open && !box.contains(e.target)) box.open = false; });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && box.open) { box.open = false; box.querySelector('summary').focus(); } });
  return box;
}

function themeButton() {
  const btn = h('button', { class: 'btn icon-btn' });
  const sync = () => {
    const light = document.documentElement.dataset.theme === 'light';
    const label = light ? '다크 모드로 전환' : '라이트 모드로 전환';
    btn.replaceChildren(light ? moonIcon() : sunIcon());
    btn.setAttribute('aria-label', label);
    btn.title = label;
  };
  btn.addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem('theme', next); } catch { /* 저장 불가 시 이번 방문에만 적용 */ }
    sync();
  });
  sync();
  return btn;
}

// 시즌 선택기: 선택값은 URL(?season=)에 둔다. 값이 없으면 서버가 최신 시즌을 쓴다.
function seasonSelect() {
  const sel = h('select', { 'aria-label': '시즌', title: '시즌' });
  sel.addEventListener('change', () => setUrlParams({ season: sel.value, round: null, race: null }));
  api('/seasons').then(({ seasons }) => {
    const cur = urlParam('season') ?? String(seasons[0]);
    sel.replaceChildren(...seasons.map((y) => h('option', { value: y, selected: String(y) === cur }, String(y))));
  }).catch(() => sel.replaceChildren(h('option', null, '시즌')));
  return sel;
}

// 통합 검색: 입력하고 Enter → /search.html?q=
function searchBox() {
  const input = h('input', { class: 'search', type: 'search', name: 'q', placeholder: '검색', 'aria-label': '통합 검색', minlength: 2, maxlength: 50, value: location.pathname === '/search.html' ? (urlParam('q') ?? '') : '' });
  return h('form', { action: '/search.html', role: 'search' }, input);
}

export function mountLayout(active) {
  const header = document.getElementById('app-header');
  header.className = 'site-header';
  mount(header,
    h('a', { class: 'logo', href: '/' }, 'F1 ', h('b', null, 'PITWALL')),
    h('nav', { class: 'nav', 'aria-label': '주 메뉴' }, NAV.map((n) =>
      h('a', { href: n.href, 'aria-current': n.key === active ? 'page' : null }, n.label))),
    h('div', { class: 'tools' }, searchBox(), seasonSelect(), authBox(), themeButton()));

  const footer = document.getElementById('app-footer');
  footer.className = 'site-footer';
  mount(footer,
    h('span', null, 'F1 PITWALL은 비공식 팬 프로젝트이며 Formula 1과 제휴 관계가 없습니다.'),
    h('span', null, '데이터: Jolpica F1 · 시간은 한국 시간(KST)'));
}

// 일정·결과·순위 페이지 공통 탭 (같은 시즌을 유지)
export function sectionTabs(active) {
  const season = urlParam('season');
  const q = season ? `?season=${encodeURIComponent(season)}` : '';
  return h('nav', { class: 'tabs', 'aria-label': '일정·결과·순위' }, [
    ['schedule', '/schedule.html', '일정'],
    ['results', '/results.html', '결과'],
    ['standings', '/standings.html', '순위'],
  ].map(([key, href, label]) => h('a', { href: href + q, 'aria-current': key === active ? 'page' : null }, label)));
}

// 드라이버·팀·서킷 페이지 공통 탭
export function profileTabs(active) {
  const season = urlParam('season');
  const q = season ? `?season=${encodeURIComponent(season)}` : '';
  return h('nav', { class: 'tabs', 'aria-label': '드라이버·팀·서킷' }, [
    ['drivers', '/drivers.html', '드라이버'],
    ['teams', '/teams.html', '팀'],
    ['circuits', '/circuits.html', '서킷'],
  ].map(([key, href, label]) => h('a', { href: href + q, 'aria-current': key === active ? 'page' : null }, label)));
}

// 레이스 서브내비: 결과·분석·라이브·리플레이가 같은 레이스(race id)를 유지한 채 오간다.
// race: { id, collected } — OpenF1 수집 레이스(collected)만 스틴트·라이브·리플레이를 가진다.
export function raceTabs(active, race) {
  const season = urlParam('season');
  const href = (path, extra = {}) => `${path}?${new URLSearchParams({ ...(season ? { season } : {}), race: race.id, ...extra })}`;
  const items = [
    ['results', href('/results.html'), '결과', true],
    ['pace', href('/strategy.html'), '레이스 페이스', true],
    ['stint', href('/strategy.html', { tab: 'stint' }), '스틴트·스피드트랩', race.collected],
    ['pit', href('/strategy.html', { tab: 'pit' }), '피트스톱', true],
    ['live', href('/live.html'), '라이브(시뮬)', race.collected],
    ['replay', href('/replay.html'), '리플레이', race.collected],
  ];
  return h('nav', { class: 'tabs', 'aria-label': '레이스' }, items.filter((i) => i[3]).map(([key, to, label]) =>
    h('a', { href: to, 'aria-current': key === active ? 'page' : null }, label)));
}

// 분석 페이지 공통 탭 (일관성 · 드라이버 비교 · 언더컷/오버컷)
export function analysisTabs(active) {
  const season = urlParam('season');
  const q = season ? `?season=${encodeURIComponent(season)}` : '';
  return h('nav', { class: 'tabs', 'aria-label': '분석' }, [
    ['consistency', '/consistency.html', '일관성'],
    ['h2h', '/h2h.html', '드라이버 비교'],
    ['undercut', '/undercut.html', '언더컷/오버컷'],
  ].map(([key, href, label]) => h('a', { href: href + q, 'aria-current': key === active ? 'page' : null }, label)));
}
