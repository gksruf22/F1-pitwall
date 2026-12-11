// 히어로 슬라이드·캐러셀(홈, 즐겨찾기에서 같이 쓴다).
import { h } from './dom.js';
import { photo } from './ui.js';
import { teamColor } from './teams.js';
import { points, codeName } from './format.js';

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
export function slideDriver(d, label) {
  const { driver, entry, standing } = d;
  return featureSlide({
    href: `/driver.html?id=${encodeURIComponent(driver.id)}&season=${d.season}`,
    color: teamColor(entry?.teamId, entry?.color),
    ghost: codeName(driver.name, driver.code).toUpperCase(), // 3글자 코드가 가리키는 성(ANT → ANTONELLI)
    image: driver.portrait, imageClass: 'portrait',
    label,
    title: driver.name,
    sub: [entry?.teamName, entry?.number && `#${entry.number}`].filter(Boolean).join(' · '),
    bars: d.results.filter((r) => r.position != null).map((r) => (r.points ?? 0) + (r.sprintPoints ?? 0)),
    st: standing,
  });
}
export function slideTeam(t, label) {
  const { team, standing } = t;
  return featureSlide({
    href: `/team.html?id=${encodeURIComponent(team.id)}&season=${t.season}`,
    color: teamColor(team.id, team.color),
    ghost: team.name.toUpperCase(),
    image: team.car, imageClass: 'car',
    label,
    badge: h('div', { class: 'team-id' }, photo(team.logo, `${team.name} 로고`, 'team-logo'),
      t.drivers.filter((x) => x.number).slice(0, 3).map((x) => h('b', { class: 'num' }, x.number))),
    title: team.name,
    sub: t.drivers.map((x) => x.code).filter(Boolean).join(' · '),
    bars: t.results.map((r) => r.points),
    st: standing,
  });
}

// 슬라이드가 하나면 화살표·점은 그리지 않는다.
export function carousel(slides, label = '시즌 하이라이트') {
  const wrap = h('section', { class: 'hero', 'aria-roledescription': 'carousel', 'aria-label': label });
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
  wrap.append(...slides);
  if (slides.length > 1) {
    wrap.append(
      h('button', { class: 'arrow prev', 'aria-label': '이전', onclick: () => { show(i - 1); restart(); } }, '‹'),
      h('button', { class: 'arrow next', 'aria-label': '다음', onclick: () => { show(i + 1); restart(); } }, '›'),
      dots);
  }
  show(0); if (slides.length > 1) restart();
  return wrap;
}
