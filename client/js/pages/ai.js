// AI 어시스턴트 페이지: 질문 박스(ai-chat.js)를 화면 전체로 보여 준다.
import { h, mount } from '../dom.js';
import { mountLayout } from '../layout.js';
import { getAuth } from '../auth.js';
import { chatBox } from '../ai-chat.js';

mountLayout('ai');

const { log, form } = chatBox({
  intro: 'F1 결과·순위·랩·피트스톱 데이터를 물어보세요. 답의 숫자는 사이트 DB에서 조회한 값입니다.',
  examples: [
    '2025 시즌 드라이버 챔피언과 2위의 점수 차는?',
    '2026 영국 그랑프리 우승자와 가장 빠른 피트스톱은?',
    '2026 이탈리아 그랑프리 노리스의 최고 랩과 평균 랩타임은?',
  ],
  placeholder: '예: 2025 시즌 컨스트럭터 순위 알려줘',
});

mount(document.getElementById('app'),
  h('div', { class: 'page-head' }, h('div', null, h('h1', null, 'AI 어시스턴트'),
    h('div', { class: 'sub' }, `사이트 DB를 조회해 답합니다 · ${getAuth() ? '로그인: 하루 30회' : '비로그인: 하루 5회 (로그인 시 30회)'}`))),
  h('div', { class: 'stack' }, log, form,
    h('p', { class: 'muted small' }, 'AI가 생성한 문장은 틀릴 수 있습니다. 숫자는 "근거 데이터"에서 확인하세요. 질문 내용은 Google Gemini API로 전송됩니다.')));
