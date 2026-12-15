import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { parseFragment, serialize } from 'parse5';
import { htmlText, renderDocument } from '../scripts/render.mjs';

test('a paragraph immediately after a Markdown table stays outside the table', async t => {
  const outputDir = await mkdtemp(path.join(os.tmpdir(), '51allai-tables-'));
  t.after(() => rm(outputDir, { recursive: true, force: true }));
  const source = [
    '套餐 | 订阅价格 | 默认档 | 最快档',
    '--- | --- | ---: | ---:',
    'Pro 500 | 500／月 | 约 25 小时／周 | 约 2.7 小时／周',
    '| Business Premium | 125／人／月 | 约 5 小时／周 | — |',
    '| 待补充 |',
    '内含额度用完后，默认档每分钟 **50 积分**。符号 \\| 按原文展示。',
  ].join('\n');

  const { article, report } = await renderDocument(source, { outputDir });
  assert.equal(report.complete, true);
  const blocks = parseFragment(article).childNodes[0].childNodes.filter(node => node.tagName);
  assert.deepEqual(blocks.map(node => node.tagName), ['table', 'p']);
  const [table, paragraph] = blocks;
  const rows = table.childNodes.find(node => node.tagName === 'tbody').childNodes.filter(node => node.tagName === 'tr');
  assert.equal(rows.length, 3);
  assert.equal(rows[2].childNodes.length, 4);
  assert.equal(htmlText(serialize(rows[2])), '待补充');
  assert.ok(paragraph.childNodes.some(node => node.tagName === 'strong'));
  assert.equal(htmlText(serialize(paragraph)), '内含额度用完后，默认档每分钟 50 积分。符号 | 按原文展示。');
});

test('a paragraph immediately after a wide Markdown table stays outside its row sections', async t => {
  const outputDir = await mkdtemp(path.join(os.tmpdir(), '51allai-wide-tables-'));
  t.after(() => rm(outputDir, { recursive: true, force: true }));
  const source = [
    '| 套餐 | 价格 | 默认档 | 最快档 | 备注 |',
    '| --- | --- | --- | --- | --- |',
    '| Pro 500 | 500／月 | 25 小时 | 2.7 小时 | — |',
    '内含额度用完后，按秒计费。',
  ].join('\n');

  const { article, report } = await renderDocument(source, { outputDir });
  assert.equal(report.complete, true);
  const blocks = parseFragment(article).childNodes[0].childNodes.filter(node => node.tagName);
  assert.deepEqual(blocks.map(node => node.tagName), ['section', 'p']);
  const [table, paragraph] = blocks;
  assert.match(htmlText(serialize(table)), /备注：—/);
  assert.equal(htmlText(serialize(paragraph)), '内含额度用完后，按秒计费。');
});
