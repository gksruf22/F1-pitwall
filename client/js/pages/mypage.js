// 마이페이지(로그인 필요): 내 정보, 활동 요약(글·댓글·즐겨찾기·Fantasy), 최근 내 글·댓글.
import { h } from '../dom.js';
import { mountLayout } from '../layout.js';
import { load, emptyState } from '../ui.js';
import { getAuth, send } from '../auth.js';
import { kstDate } from '../format.js';

mountLayout('');
const app = document.getElementById('app');
if (!getAuth()) location.replace('/login.html?next=/mypage.html');

const body = h('div', { class: 'stack' });
app.append(body);

const stat = (label, value, href) => h(href ? 'a' : 'div', { class: 'card', href },
  h('div', { class: 'label' }, label), h('div', { class: 'big num' }, value));
const section = (title, more, content) => h('section', null,
  h('div', { class: 'section-title' }, h('h2', null, title), more), content);

load(body, () => send('GET', '/auth/me'), ({ user, stats, recentPosts, recentComments }) => {
  return [
    h('div', { class: 'page-head' },
      h('div', null, h('h1', null, user.nickname),
        h('div', { class: 'sub' }, [user.email, user.createdUtc && `가입 ${new Date(user.createdUtc).getFullYear()}년 ${kstDate(user.createdUtc)}`].filter(Boolean).join(' · ')))),
    h('div', { class: 'mypage-stats' },
      stat('게시글', stats.posts),
      stat('댓글', stats.comments),
      stat('즐겨찾기', stats.favorites, '/favorites.html'),
      stat(`${stats.season} Fantasy`, `${stats.fantasy}점`, '/fantasy.html')),
    section('내 게시글', h('a', { href: '/write.html' }, '글쓰기 →'),
      recentPosts.length ? h('ul', { class: 'feed' }, recentPosts.map((p) => h('li', null,
        h('a', { href: `/post.html?id=${p.id}` }, p.title), p.comments > 0 && h('span', { class: 'chip' }, `댓글 ${p.comments}`),
        h('span', { class: 'muted', style: 'margin-left:auto;white-space:nowrap' }, kstDate(p.createdUtc)))))
        : emptyState('아직 쓴 글이 없습니다.')),
    section('내 댓글', null,
      recentComments.length ? h('ul', { class: 'feed comments' }, recentComments.map((c) => h('li', null,
        h('a', { class: 'comment-snippet', href: `/post.html?id=${c.postId}` }, c.body),
        h('small', { class: 'muted' }, `${c.postTitle} · ${kstDate(c.createdUtc)}`))))
        : emptyState('아직 쓴 댓글이 없습니다.')),
  ];
});
