// codeName: 2026 드라이버 전원 + 성 앞에 붙는 말·코드가 성과 다른 경우
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { codeName } from './format.js';

test('codeName', () => {
  const cases = [
    ['Andrea Kimi Antonelli', 'ANT', 'Antonelli'], ['Carlos Sainz', 'SAI', 'Sainz'], ['Max Verstappen', 'VER', 'Verstappen'],
    ['Nico Hülkenberg', 'HUL', 'Hülkenberg'], ['Sergio Pérez', 'PER', 'Pérez'], ['Arvid Lindblad', 'LIN', 'Lindblad'],
    ['Alexander Albon', 'ALB', 'Albon'], ['Charles Leclerc', 'LEC', 'Leclerc'], ['Esteban Ocon', 'OCO', 'Ocon'],
    ['Fernando Alonso', 'ALO', 'Alonso'], ['Franco Colapinto', 'COL', 'Colapinto'], ['Gabriel Bortoleto', 'BOR', 'Bortoleto'],
    ['George Russell', 'RUS', 'Russell'], ['Isack Hadjar', 'HAD', 'Hadjar'], ['Lance Stroll', 'STR', 'Stroll'],
    ['Lando Norris', 'NOR', 'Norris'], ['Lewis Hamilton', 'HAM', 'Hamilton'], ['Liam Lawson', 'LAW', 'Lawson'],
    ['Oliver Bearman', 'BEA', 'Bearman'], ['Oscar Piastri', 'PIA', 'Piastri'], ['Pierre Gasly', 'GAS', 'Gasly'],
    ['Rafael Camara', 'CAM', 'Camara'], ['Ryo Hirakawa', 'HIR', 'Hirakawa'], ['Valtteri Bottas', 'BOT', 'Bottas'],
    ['Yuki Tsunoda', 'TSU', 'Tsunoda'],
    ['Nyck de Vries', 'DEV', 'de Vries'], ['Michael Schumacher', 'MSC', 'Schumacher'], ['Kimi Räikkönen', null, 'Räikkönen'],
  ];
  for (const [name, code, want] of cases) assert.equal(codeName(name, code), want, `${name} ${code}`);
});
