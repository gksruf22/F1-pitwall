// 내 즐겨찾기(로그인 필요): 드라이버/팀 탭을 고르면 홈 히어로와 같은 캐러셀로 보여 준다.
// 슬라이드 내용은 드라이버·팀 상세 API를 재사용하고, 한 번 불러온 탭은 다시 부르지 않는다.
import { h, mount } from '../dom.js';
import { api, urlParam } from '../api.js';
import { mountLayout } from '../layout.js';
import { load, emptyState, tabs } from '../ui.js';
import { getAuth, send } from '../auth.js';
import { slideDriver, slideTeam, carousel } from '../hero.js';

mountLayout('');
const app = document.getElementById('app');
if (!getAuth()) location.replace('/login.html?next=/favorites.html');

const season = urlParam('season');
const KINDS = { driver: { label: '드라이버', path: 'drivers', slide: slideDriver }, team: { label: '팀', path: 'teams', slide: slideTeam } };
const body = h('div', { class: 'stack' });
app.append(h('div', { class: 'page-head' }, h('div', null, h('h1', null, '즐겨찾기'), h('div', { class: 'sub' }, '드라이버·팀 상세 화면의 ★ 버튼으로 추가합니다'))), body);

load(body, () => send('GET', '/favorites'), ({ favorites }) => {
  if (!favorites.length) return emptyState('아직 즐겨찾기가 없습니다. 드라이버나 팀 상세 화면에서 ★를 눌러 추가해 보세요.');
  const of = (k) => favorites.filter((f) => f.kind === k);
  const nav = h('div');
  const stage = h('div');
  const cache = {};
  const select = (kind) => {
    mount(nav, tabs(Object.entries(KINDS).map(([key, k]) => ({ key, label: `${k.label} ${of(key).length}` })), kind, select));
    const list = of(kind), k = KINDS[kind];
    if (!list.length) return mount(stage, emptyState(`즐겨찾기한 ${k.label}가 없습니다.`));
    cache[kind] ??= Promise.allSettled(list.map((f) => api(`/${k.path}/${encodeURIComponent(f.id)}`, { season })))
      .then((rs) => rs.flatMap((r) => (r.status === 'fulfilled' ? [k.slide(r.value, `즐겨찾기 ${k.label}`)] : [])));
    load(stage, () => cache[kind], (slides) => (slides.length ? carousel(slides, `즐겨찾기 ${k.label}`) : emptyState('정보를 불러오지 못했습니다.')));
  };
  select(of('driver').length ? 'driver' : 'team');
  return [nav, stage];
});
